import { Router, Request, Response } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { v4 as uuidv4 } from 'uuid';
import pool from '../db';
import { requireAuth } from '../middleware/auth';

const router = Router();

const UPLOAD_DIR = path.join(process.cwd(), 'uploads');
if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `${uuidv4()}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 50 * 1024 * 1024 }, // 50MB
  fileFilter: (_req, file, cb) => {
    const allowed = [
      'application/pdf', 'image/jpeg', 'image/png', 'image/gif', 'image/webp',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'text/plain',
    ];
    if (allowed.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('File type not supported. Upload PDF, image, Word, Excel, or text files.'));
    }
  },
});

function getCategoryIcon(category: string): string {
  const icons: Record<string, string> = {
    Identity: 'id_card',
    Finance: 'account_balance',
    Education: 'school',
    Medical: 'medical_information',
    Travel: 'travel_explore',
    Legal: 'gavel',
    Other: 'description',
  };
  return icons[category] || 'description';
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes}B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)}KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)}MB`;
}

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

function getDocumentStatus(doc: any): string {
  if (doc.expires_at) {
    const daysLeft = Math.ceil((new Date(doc.expires_at).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
    if (daysLeft <= 0) return 'expired';
    if (daysLeft <= 30) return 'expiring';
  }
  return doc.status;
}

// GET /documents
router.get('/', requireAuth, async (req: Request, res: Response) => {
  const userId = (req.session as any).userId;
  const category = req.query.category as string | undefined;
  const q = req.query.q as string | undefined;

  try {
    let query = 'SELECT * FROM documents WHERE user_id = $1';
    const params: any[] = [userId];

    if (category && category !== 'All') {
      query += ' AND category = $2';
      params.push(category);
    }
    if (q) {
      const idx = params.length + 1;
      query += ` AND (title ILIKE $${idx} OR original_filename ILIKE $${idx})`;
      params.push(`%${q}%`);
    }
    query += ' ORDER BY created_at DESC';

    const result = await pool.query(query, params);
    const docs = result.rows.map((doc) => ({
      ...doc,
      computed_status: getDocumentStatus(doc),
      file_size_label: formatFileSize(doc.file_size),
      mime_label: getMimeLabel(doc.mime_type),
      category_icon: getCategoryIcon(doc.category),
      days_until_expiry: doc.expires_at
        ? Math.ceil((new Date(doc.expires_at).getTime() - Date.now()) / (1000 * 60 * 60 * 24))
        : null,
    }));

    res.render('documents', {
      documents: docs,
      activeCategory: category || 'All',
      searchQuery: q || '',
      userName: (req.session as any).userName,
    });
  } catch (err) {
    console.error('Documents list error:', err);
    res.render('error', { message: 'Could not load documents.' });
  }
});

// GET /documents/upload
router.get('/upload', requireAuth, (_req: Request, res: Response) => {
  res.render('upload', { error: null, success: null });
});

// POST /documents/upload
router.post('/upload', requireAuth, upload.single('file'), async (req: Request, res: Response) => {
  const userId = (req.session as any).userId;

  if (!req.file) {
    res.render('upload', { error: 'Please select a file to upload.', success: null });
    return;
  }

  const { title, category, tags, expires_at } = req.body;
  const docTitle = title?.trim() || req.file.originalname;
  const docCategory = category || 'Other';
  const docTags = tags ? tags.split(',').map((t: string) => t.trim()).filter(Boolean) : [];
  const expiresAt = expires_at || null;

  try {
    const result = await pool.query(
      `INSERT INTO documents
        (user_id, title, original_filename, file_path, mime_type, file_size, category, tags, status, expires_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'verified', $9)
       RETURNING id`,
      [userId, docTitle, req.file.originalname, req.file.filename, req.file.mimetype, req.file.size, docCategory, docTags, expiresAt]
    );
    const docId = result.rows[0].id;

    await pool.query(
      'INSERT INTO activity_log (user_id, action, description, document_id) VALUES ($1, $2, $3, $4)',
      [userId, 'upload', `Uploaded "${docTitle}"`, docId]
    );

    res.redirect(`/documents/${docId}`);
  } catch (err) {
    console.error('Upload error:', err);
    // Clean up uploaded file on error
    fs.unlink(path.join(UPLOAD_DIR, req.file.filename), () => {});
    res.render('upload', { error: 'Upload failed. Please try again.', success: null });
  }
});

// GET /documents/:id
router.get('/:id', requireAuth, async (req: Request, res: Response) => {
  const userId = (req.session as any).userId;
  const { id } = req.params;

  try {
    const result = await pool.query('SELECT * FROM documents WHERE id = $1 AND user_id = $2', [id, userId]);
    if (result.rows.length === 0) {
      res.render('error', { message: 'Document not found.' });
      return;
    }
    const doc = result.rows[0];

    const sharesResult = await pool.query(
      'SELECT * FROM document_shares WHERE document_id = $1 ORDER BY created_at DESC',
      [id]
    );

    res.render('document-viewer', {
      document: {
        ...doc,
        computed_status: getDocumentStatus(doc),
        file_size_label: formatFileSize(doc.file_size),
        mime_label: getMimeLabel(doc.mime_type),
        category_icon: getCategoryIcon(doc.category),
        days_until_expiry: doc.expires_at
          ? Math.ceil((new Date(doc.expires_at).getTime() - Date.now()) / (1000 * 60 * 60 * 24))
          : null,
      },
      shares: sharesResult.rows,
      userName: (req.session as any).userName,
    });
  } catch (err) {
    console.error('Document viewer error:', err);
    res.render('error', { message: 'Could not load document.' });
  }
});

// POST /documents/:id/delete
router.post('/:id/delete', requireAuth, async (req: Request, res: Response) => {
  const userId = (req.session as any).userId;
  const { id } = req.params;

  try {
    const result = await pool.query('SELECT file_path, title FROM documents WHERE id = $1 AND user_id = $2', [id, userId]);
    if (result.rows.length === 0) {
      res.redirect('/documents');
      return;
    }
    const { file_path, title } = result.rows[0];
    await pool.query('DELETE FROM documents WHERE id = $1', [id]);
    await pool.query(
      'INSERT INTO activity_log (user_id, action, description) VALUES ($1, $2, $3)',
      [userId, 'delete', `Deleted document "${title}"`]
    );
    fs.unlink(path.join(UPLOAD_DIR, file_path), () => {});
    res.redirect('/documents');
  } catch (err) {
    console.error('Delete error:', err);
    res.redirect('/documents');
  }
});

// GET /documents/:id/download
router.get('/:id/download', requireAuth, async (req: Request, res: Response) => {
  const userId = (req.session as any).userId;
  const { id } = req.params;

  try {
    const result = await pool.query('SELECT * FROM documents WHERE id = $1 AND user_id = $2', [id, userId]);
    if (result.rows.length === 0) {
      res.status(404).send('Not found');
      return;
    }
    const doc = result.rows[0];
    const filePath = path.join(UPLOAD_DIR, doc.file_path);
    res.download(filePath, doc.original_filename);
  } catch (err) {
    console.error('Download error:', err);
    res.status(500).send('Download failed');
  }
});

export default router;
