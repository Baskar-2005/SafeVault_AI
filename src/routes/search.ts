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

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes}B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)}KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)}MB`;
}

// GET /search
router.get('/', requireAuth, async (req: Request, res: Response) => {
  const userId = (req.session as any).userId;
  const q = (req.query.q as string || '').trim();

  try {
    let documents: any[] = [];
    if (q.length >= 2) {
      const result = await pool.query(
        `SELECT * FROM documents
         WHERE user_id = $1
           AND (title ILIKE $2 OR original_filename ILIKE $2 OR category ILIKE $2 OR $3 = ANY(tags))
         ORDER BY created_at DESC
         LIMIT 20`,
        [userId, `%${q}%`, q]
      );
      documents = result.rows.map((doc) => ({
        ...doc,
        mime_label: getMimeLabel(doc.mime_type),
        file_size_label: formatFileSize(doc.file_size),
      }));
    }

    res.render('smart-search', {
      query: q,
      documents,
      userName: (req.session as any).userName,
    });
  } catch (err) {
    console.error('Search error:', err);
    res.render('smart-search', { query: q, documents: [], userName: (req.session as any).userName });
  }
});

export default router;
