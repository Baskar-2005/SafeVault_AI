import { Router, Request, Response } from 'express';
import pool from '../db';
import { requireAuth } from '../middleware/auth';

const router = Router();

const actionIcons: Record<string, string> = {
  upload: 'upload_file',
  delete: 'delete',
  share: 'share',
  login: 'login',
  logout: 'logout',
  account_created: 'person_add',
  password_changed: 'lock_reset',
  default: 'history',
};

const actionColors: Record<string, string> = {
  upload: 'text-secondary',
  delete: 'text-error',
  share: 'text-primary',
  login: 'text-on-surface-variant',
  logout: 'text-on-surface-variant',
  account_created: 'text-secondary',
  password_changed: 'text-tertiary',
  default: 'text-on-surface-variant',
};

// GET /activity
router.get('/', requireAuth, async (req: Request, res: Response) => {
  const userId = (req.session as any).userId;
  try {
    const result = await pool.query(
      `SELECT al.*, d.title as doc_title
       FROM activity_log al
       LEFT JOIN documents d ON al.document_id = d.id
       WHERE al.user_id = $1
       ORDER BY al.created_at DESC
       LIMIT 50`,
      [userId]
    );

    const activities = result.rows.map((row) => ({
      ...row,
      icon: actionIcons[row.action] || actionIcons.default,
      color: actionColors[row.action] || actionColors.default,
    }));

    res.render('activity', {
      activities,
      userName: (req.session as any).userName,
    });
  } catch (err) {
    console.error('Activity error:', err);
    res.render('error', { message: 'Could not load activity history.' });
  }
});

export default router;
