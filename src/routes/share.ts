import { Router, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import path from 'path';
import pool from '../db';
import { requireAuth } from '../middleware/auth';

const router = Router();

// GET /share/:id — share configuration page (authenticated owner)
router.get('/:id', requireAuth, async (req: Request, res: Response) => {
  const userId = (req.session as any).userId;
  const { id } = req.params;

  try {
    const result = await pool.query('SELECT * FROM documents WHERE id = $1 AND user_id = $2', [id, userId]);
    if (result.rows.length === 0) {
      res.render('error', { message: 'Document not found.' });
      return;
    }
    const sharesResult = await pool.query(
      'SELECT * FROM document_shares WHERE document_id = $1 ORDER BY created_at DESC LIMIT 5',
      [id]
    );
    res.render('sharing', {
      document: result.rows[0],
      shares: sharesResult.rows,
      shareLink: null,
      error: null,
      userName: (req.session as any).userName,
    });
  } catch (err) {
    console.error('Share page error:', err);
    res.render('error', { message: 'Could not load sharing options.' });
  }
});

// POST /share/:id/generate — generate a new share link (authenticated owner)
router.post('/:id/generate', requireAuth, async (req: Request, res: Response) => {
  const userId = (req.session as any).userId;
  const { id } = req.params;
  const { password, expiry, view_once } = req.body;

  try {
    const result = await pool.query('SELECT * FROM documents WHERE id = $1 AND user_id = $2', [id, userId]);
    if (result.rows.length === 0) {
      res.render('error', { message: 'Document not found.' });
      return;
    }
    const doc = result.rows[0];

    const token = crypto.randomBytes(32).toString('hex');
    let passwordHash: string | null = null;
    if (password && password.trim()) {
      passwordHash = await bcrypt.hash(password.trim(), 10);
    }

    const expiryMap: Record<string, number> = {
      '1h': 60 * 60 * 1000,
      '1d': 24 * 60 * 60 * 1000,
      '1w': 7 * 24 * 60 * 60 * 1000,
    };
    const expiresAt = expiry && expiryMap[expiry]
      ? new Date(Date.now() + expiryMap[expiry])
      : null;

    const isViewOnce = view_once === 'on' || view_once === 'true';

    await pool.query(
      `INSERT INTO document_shares (document_id, share_token, password_hash, expires_at, view_once)
       VALUES ($1, $2, $3, $4, $5)`,
      [id, token, passwordHash, expiresAt, isViewOnce]
    );

    await pool.query(
      'INSERT INTO activity_log (user_id, action, description, document_id) VALUES ($1, $2, $3, $4)',
      [userId, 'share', `Generated share link for "${doc.title}"`, id]
    );

    // Always use /shared/public/:token so the link is accessible without auth
    const proto = req.headers['x-forwarded-proto'] || req.protocol;
    const host = req.headers.host;
    const shareLink = `${proto}://${host}/shared/public/${token}`;

    const sharesResult = await pool.query(
      'SELECT * FROM document_shares WHERE document_id = $1 ORDER BY created_at DESC LIMIT 5',
      [id]
    );

    res.render('sharing', {
      document: doc,
      shares: sharesResult.rows,
      shareLink,
      error: null,
      userName: (req.session as any).userName,
    });
  } catch (err) {
    console.error('Share generate error:', err);
    res.render('error', { message: 'Could not generate share link.' });
  }
});

// ---------------------------------------------------------------------------
// Public (unauthenticated) shared-document routes
// ---------------------------------------------------------------------------

/** Validate a share token and return the row, or null with a reason. */
async function resolveShareToken(token: string): Promise<{ share: any; error?: string }> {
  const result = await pool.query(
    `SELECT ds.*, d.title, d.original_filename, d.mime_type, d.file_path
     FROM document_shares ds
     JOIN documents d ON ds.document_id = d.id
     WHERE ds.share_token = $1`,
    [token]
  );
  if (result.rows.length === 0) {
    return { share: null, error: 'This share link is invalid or has expired.' };
  }
  const share = result.rows[0];
  if (share.expires_at && new Date(share.expires_at) < new Date()) {
    return { share: null, error: 'This share link has expired.' };
  }
  if (share.view_once && share.viewed_at) {
    return { share: null, error: 'This link has already been used.' };
  }
  return { share };
}

// GET /shared/public/:token — show the shared document page
router.get('/public/:token', async (req: Request, res: Response) => {
  const token = req.params.token as string;
  try {
    const { share, error } = await resolveShareToken(token);
    if (!share) {
      res.render('shared-expired', { message: error });
      return;
    }

    // Password-protected: check if already unlocked in this session
    if (share.password_hash) {
      const unlocked: string[] = (req.session as any).unlockedTokens || [];
      if (!unlocked.includes(token)) {
        res.render('shared-password', { token, error: null });
        return;
      }
    }

    // Note: viewed_at is marked on download, not on page view, so one-time links
    // allow users to see the page and then download exactly once.
    res.render('shared-view', { share, token });
  } catch (err) {
    console.error('Shared view error:', err);
    res.render('shared-expired', { message: 'Something went wrong.' });
  }
});

// POST /shared/public/:token — submit password for a protected share link
router.post('/public/:token', async (req: Request, res: Response) => {
  const token = req.params.token as string;
  const { password } = req.body;

  try {
    const { share, error } = await resolveShareToken(token);
    if (!share) {
      res.render('shared-expired', { message: error });
      return;
    }

    if (!share.password_hash) {
      // No password needed — redirect to the view page
      res.redirect(`/shared/public/${token}`);
      return;
    }

    const valid = await bcrypt.compare(password || '', share.password_hash);
    if (!valid) {
      res.render('shared-password', { token, error: 'Incorrect password.' });
      return;
    }

    // Store the unlocked token in the session so the view and download routes
    // don't ask for the password again within this browser session.
    const unlocked: string[] = (req.session as any).unlockedTokens || [];
    if (!unlocked.includes(token)) {
      unlocked.push(token);
    }
    (req.session as any).unlockedTokens = unlocked;

    res.redirect(`/shared/public/${token}`);
  } catch (err) {
    console.error('Shared password error:', err);
    res.render('shared-expired', { message: 'Something went wrong.' });
  }
});

// GET /shared/download/:token — download the shared file
router.get('/download/:token', async (req: Request, res: Response) => {
  const token = req.params.token as string;

  try {
    const { share, error } = await resolveShareToken(token);
    if (!share) {
      res.render('shared-expired', { message: error });
      return;
    }

    // Password-protected: must have been unlocked via POST first
    if (share.password_hash) {
      const unlocked: string[] = (req.session as any).unlockedTokens || [];
      if (!unlocked.includes(token)) {
        res.render('shared-password', { token, error: 'Please enter the password before downloading.' });
        return;
      }
    }

    // Mark viewed_at here (on actual download) for one-time links
    if (share.view_once && !share.viewed_at) {
      await pool.query('UPDATE document_shares SET viewed_at = NOW() WHERE share_token = $1', [token]);
    }

    const filePath = path.join(process.cwd(), 'uploads', share.file_path);
    res.download(filePath, share.original_filename);
  } catch (err) {
    console.error('Shared download error:', err);
    res.render('shared-expired', { message: 'Download failed.' });
  }
});

export default router;
