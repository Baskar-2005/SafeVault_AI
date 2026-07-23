import { Router, Request, Response } from 'express';
import pool from '../db';
import { requireAuth } from '../middleware/auth';

const router = Router();

function getMimeLabel(mime: string): string {
  const map: Record<string, string> = {
    'application/pdf': 'PDF',
    'image/jpeg': 'JPG',
    'image/png': 'PNG',
    'image/gif': 'GIF',
    'image/webp': 'WEBP',
    'application/msword': 'DOC',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'DOCX',
    'application/vnd.ms-excel': 'XLS',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'XLSX',
    'text/plain': 'TXT',
  };
  return map[mime] || 'FILE';
}

function getMimeIcon(mime: string): string {
  if (mime === 'application/pdf') return 'picture_as_pdf';
  if (mime.startsWith('image/')) return 'image';
  if (mime.includes('word')) return 'description';
  if (mime.includes('excel') || mime.includes('sheet')) return 'table_chart';
  return 'insert_drive_file';
}

function getMimeColor(mime: string): string {
  if (mime === 'application/pdf') return 'text-red-500';
  if (mime.startsWith('image/')) return 'text-blue-500';
  if (mime.includes('word')) return 'text-blue-700';
  if (mime.includes('excel') || mime.includes('sheet')) return 'text-green-600';
  return 'text-on-surface-variant';
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes}B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)}KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)}MB`;
}

function timeAgo(date: Date): string {
  const diff = Date.now() - new Date(date).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

// POST /search/ai — translate & understand natural language query via OpenRouter
router.post('/ai', requireAuth, async (req: Request, res: Response) => {
  const { query } = req.body as { query: string };
  if (!query || query.trim().length < 1) {
    return res.json({ keywords: [], interpretation: '', error: 'Empty query' });
  }

  try {
    const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${process.env.OPENROUTER_API_KEY}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': 'https://safevaultai.replit.app',
        'X-Title': 'SafeVault AI Search',
      },
      body: JSON.stringify({
        model: 'meta-llama/llama-3.1-8b-instruct:free',
        messages: [
          {
            role: 'system',
            content: `You are an intelligent document search assistant for SafeVault AI, a secure document manager used in India.

Users speak naturally — full sentences, questions, complaints — in Tamil, Hindi, Telugu, Malayalam, Kannada, English, or any mix. Your job is to understand their INTENT, not just spot keywords.

EXAMPLES of natural sentences and what to extract:
- "என்னோட பாஸ்போர்ட் எங்க இருக்குன்னு தெரியல அது எடுத்து தாரியா" → passport (user can't find their passport)
- "mera aadhaar card kahan hai" → aadhaar (user looking for their aadhaar)
- "last month ka bank statement chahiye" → bank statement (user needs bank statement)
- "driving licence renew panna iruku அது எங்க இருக்கு" → driving license
- "நான் hospital போனப்போ doctor கொடுத்த paper" → medical (hospital paper/document)
- "insurance claim file panna documents venum" → insurance
- "property registration document show me" → property
- "my PAN is needed for ITR filing" → pan card

RULES:
1. Understand the FULL SENTENCE meaning — the user may not say the document name directly
2. Infer the document type from context (hospital visit → medical, bank → bank statement, etc.)
3. Return 1-4 English keywords that will match document titles/categories in the database
4. Keep "interpretation" to one friendly English sentence under 12 words (e.g. "Looking for your passport document")
5. "category" should be one of: Identity, Finance, Medical, Legal, Travel, Insurance, Property, Education, or null

Tamil → English document mapping:
பாஸ்போர்ட் = passport | ஆதார் = aadhaar | பான் = pan card | ஓட்டுனர் உரிமம் = driving license
வாக்காளர் = voter id | வங்கி = bank | காப்பீடு = insurance | மருத்துவம் = medical
சொத்து = property | மின்சாரம் = electricity | பள்ளி/கல்லூரி = education | கடன் = loan

Respond ONLY with valid JSON like: {"keywords":["passport"],"interpretation":"Looking for your passport","category":"Travel"}`,
          },
          {
            role: 'user',
            content: query,
          },
        ],
        temperature: 0.2,
        max_tokens: 150,
      }),
    });

    const data = await response.json() as any;
    const text = data?.choices?.[0]?.message?.content || '{}';

    let parsed: any = {};
    try {
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      parsed = JSON.parse(jsonMatch ? jsonMatch[0] : text);
    } catch {
      parsed = { keywords: [query], interpretation: `Searching for: ${query}`, category: null };
    }

    return res.json({
      keywords: parsed.keywords || [query],
      interpretation: parsed.interpretation || '',
      category: parsed.category || null,
    });
  } catch (err) {
    console.error('OpenRouter error:', err);
    return res.json({ keywords: [query], interpretation: '', category: null });
  }
});

// GET /search
router.get('/', requireAuth, async (req: Request, res: Response) => {
  const userId = (req.session as any).userId;
  const q = (req.query.q as string || '').trim();
  const category = (req.query.category as string || '').trim();
  const fileType = (req.query.type as string || '').trim();
  const aiMode = req.query.ai === '1';
  const aiInterpretation = (req.query.interpretation as string || '').trim();

  // Parse keywords (for AI mode, keywords may differ from raw query)
  const keywordsParam = (req.query.keywords as string || '').trim();
  const keywords = keywordsParam ? keywordsParam.split(',').map(k => k.trim()).filter(Boolean) : [];

  try {
    let documents: any[] = [];
    const searchTerms = keywords.length > 0 ? keywords : [q];
    const hasQuery = q.length >= 1;

    if (hasQuery) {
      // Build dynamic WHERE clause
      const conditions: string[] = ['d.user_id = $1'];
      const params: any[] = [userId];
      let paramIdx = 2;

      // Text search across all terms
      const textConditions: string[] = [];
      for (const term of searchTerms) {
        if (term.length >= 1) {
          textConditions.push(
            `(d.title ILIKE $${paramIdx} OR d.original_filename ILIKE $${paramIdx} OR d.category ILIKE $${paramIdx} OR $${paramIdx + 1} = ANY(d.tags))`
          );
          params.push(`%${term}%`, term);
          paramIdx += 2;
        }
      }
      if (textConditions.length > 0) {
        conditions.push(`(${textConditions.join(' OR ')})`);
      }

      // Category filter
      if (category) {
        conditions.push(`d.category ILIKE $${paramIdx}`);
        params.push(`%${category}%`);
        paramIdx++;
      }

      // File type filter
      if (fileType) {
        const mimeMap: Record<string, string> = {
          pdf: 'application/pdf',
          image: 'image/',
          doc: 'application/vnd.openxmlformats',
          txt: 'text/plain',
        };
        const mimePattern = mimeMap[fileType];
        if (mimePattern) {
          conditions.push(`d.mime_type ILIKE $${paramIdx}`);
          params.push(`%${mimePattern}%`);
          paramIdx++;
        }
      }

      const sql = `
        SELECT d.* FROM documents d
        WHERE ${conditions.join(' AND ')}
        ORDER BY d.created_at DESC
        LIMIT 30
      `;

      const result = await pool.query(sql, params);
      documents = result.rows.map((doc) => ({
        ...doc,
        mime_label: getMimeLabel(doc.mime_type),
        mime_icon: getMimeIcon(doc.mime_type),
        mime_color: getMimeColor(doc.mime_type),
        file_size_label: formatFileSize(doc.file_size),
        time_ago: timeAgo(doc.created_at),
      }));
    }

    // Get categories for filter chips
    const catResult = await pool.query(
      `SELECT DISTINCT category FROM documents WHERE user_id = $1 AND category IS NOT NULL ORDER BY category`,
      [userId]
    );
    const categories = catResult.rows.map(r => r.category).filter(Boolean);

    res.render('smart-search', {
      query: q,
      documents,
      categories,
      activeCategory: category,
      activeType: fileType,
      aiMode,
      aiInterpretation,
      keywords: searchTerms,
      userName: (req.session as any).userName,
    });
  } catch (err) {
    console.error('Search error:', err);
    res.render('smart-search', {
      query: q,
      documents: [],
      categories: [],
      activeCategory: category,
      activeType: fileType,
      aiMode: false,
      aiInterpretation: '',
      keywords: [q],
      userName: (req.session as any).userName,
    });
  }
});

export default router;
