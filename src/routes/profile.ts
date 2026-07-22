import { Router, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import pool from '../db';
import { requireAuth } from '../middleware/auth';

const router = Router();

// GET /profile
router.get('/', requireAuth, async (req: Request, res: Response) => {
  const userId = (req.session as any).userId;
  try {
    const result = await pool.query('SELECT * FROM users WHERE id = $1', [userId]);
    if (result.rows.length === 0) {
      req.session.destroy(() => res.redirect('/login'));
      return;
    }
    const docCount = await pool.query('SELECT COUNT(*) FROM documents WHERE user_id = $1', [userId]);
    const shareCount = await pool.query(
      'SELECT COUNT(*) FROM document_shares ds JOIN documents d ON ds.document_id = d.id WHERE d.user_id = $1',
      [userId]
    );
    res.render('profile', {
      user: result.rows[0],
      docCount: parseInt(docCount.rows[0].count),
      shareCount: parseInt(shareCount.rows[0].count),
      success: null,
      error: null,
      userName: (req.session as any).userName,
    });
  } catch (err) {
    console.error('Profile error:', err);
    res.render('error', { message: 'Could not load profile.' });
  }
});

// POST /profile/update
router.post('/update', requireAuth, async (req: Request, res: Response) => {
  const userId = (req.session as any).userId;
  const { full_name, email } = req.body;

  if (!full_name?.trim() || !email?.trim()) {
    const result = await pool.query('SELECT * FROM users WHERE id = $1', [userId]);
    const docCount = await pool.query('SELECT COUNT(*) FROM documents WHERE user_id = $1', [userId]);
    const shareCount = await pool.query(
      'SELECT COUNT(*) FROM document_shares ds JOIN documents d ON ds.document_id = d.id WHERE d.user_id = $1',
      [userId]
    );
    res.render('profile', {
      user: result.rows[0],
      docCount: parseInt(docCount.rows[0].count),
      shareCount: parseInt(shareCount.rows[0].count),
      success: null,
      error: 'Name and email are required.',
      userName: (req.session as any).userName,
    });
    return;
  }

  try {
    await pool.query(
      'UPDATE users SET full_name = $1, email = $2, updated_at = NOW() WHERE id = $3',
      [full_name.trim(), email.trim().toLowerCase(), userId]
    );
    (req.session as any).userName = full_name.trim();

    const result = await pool.query('SELECT * FROM users WHERE id = $1', [userId]);
    const docCount = await pool.query('SELECT COUNT(*) FROM documents WHERE user_id = $1', [userId]);
    const shareCount = await pool.query(
      'SELECT COUNT(*) FROM document_shares ds JOIN documents d ON ds.document_id = d.id WHERE d.user_id = $1',
      [userId]
    );
    res.render('profile', {
      user: result.rows[0],
      docCount: parseInt(docCount.rows[0].count),
      shareCount: parseInt(shareCount.rows[0].count),
      success: 'Profile updated successfully.',
      error: null,
      userName: full_name.trim(),
    });
  } catch (err) {
    console.error('Profile update error:', err);
    res.render('error', { message: 'Could not update profile.' });
  }
});

// POST /profile/change-password
router.post('/change-password', requireAuth, async (req: Request, res: Response) => {
  const userId = (req.session as any).userId;
  const { current_password, new_password, confirm_password } = req.body;

  const getProfileData = async () => {
    const result = await pool.query('SELECT * FROM users WHERE id = $1', [userId]);
    const docCount = await pool.query('SELECT COUNT(*) FROM documents WHERE user_id = $1', [userId]);
    const shareCount = await pool.query(
      'SELECT COUNT(*) FROM document_shares ds JOIN documents d ON ds.document_id = d.id WHERE d.user_id = $1',
      [userId]
    );
    return {
      user: result.rows[0],
      docCount: parseInt(docCount.rows[0].count),
      shareCount: parseInt(shareCount.rows[0].count),
    };
  };

  try {
    const data = await getProfileData();

    if (!current_password || !new_password || !confirm_password) {
      res.render('profile', { ...data, success: null, error: 'All password fields are required.', userName: (req.session as any).userName });
      return;
    }
    if (new_password !== confirm_password) {
      res.render('profile', { ...data, success: null, error: 'New passwords do not match.', userName: (req.session as any).userName });
      return;
    }
    if (new_password.length < 8) {
      res.render('profile', { ...data, success: null, error: 'New password must be at least 8 characters.', userName: (req.session as any).userName });
      return;
    }

    const valid = await bcrypt.compare(current_password, data.user.password_hash);
    if (!valid) {
      res.render('profile', { ...data, success: null, error: 'Current password is incorrect.', userName: (req.session as any).userName });
      return;
    }

    const hash = await bcrypt.hash(new_password, 12);
    await pool.query('UPDATE users SET password_hash = $1, updated_at = NOW() WHERE id = $2', [hash, userId]);
    await pool.query(
      'INSERT INTO activity_log (user_id, action, description) VALUES ($1, $2, $3)',
      [userId, 'password_changed', 'Password changed successfully.']
    );

    const freshData = await getProfileData();
    res.render('profile', { ...freshData, success: 'Password changed successfully.', error: null, userName: (req.session as any).userName });
  } catch (err) {
    console.error('Password change error:', err);
    res.render('error', { message: 'Could not change password.' });
  }
});

export default router;
