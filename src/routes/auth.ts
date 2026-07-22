import { Router, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import pool from '../db';
import { redirectIfAuthenticated } from '../middleware/auth';

const router = Router();

// GET /login
router.get('/login', redirectIfAuthenticated, (_req: Request, res: Response) => {
  res.render('login', { error: null });
});

// GET /register
router.get('/register', redirectIfAuthenticated, (_req: Request, res: Response) => {
  res.render('register', { error: null });
});

// POST /register
router.post('/register', redirectIfAuthenticated, async (req: Request, res: Response) => {
  const { full_name, email, password } = req.body;
  if (!full_name || !email || !password) {
    res.render('register', { error: 'All fields are required.' });
    return;
  }
  if (password.length < 8) {
    res.render('register', { error: 'Password must be at least 8 characters.' });
    return;
  }
  try {
    const existing = await pool.query('SELECT id FROM users WHERE email = $1', [email.toLowerCase()]);
    if (existing.rows.length > 0) {
      res.render('register', { error: 'An account with this email already exists.' });
      return;
    }
    const hash = await bcrypt.hash(password, 12);
    const result = await pool.query(
      'INSERT INTO users (email, password_hash, full_name) VALUES ($1, $2, $3) RETURNING id',
      [email.toLowerCase(), hash, full_name]
    );
    const userId = result.rows[0].id;
    await pool.query(
      'INSERT INTO activity_log (user_id, action, description) VALUES ($1, $2, $3)',
      [userId, 'account_created', 'Account created and vault initialized.']
    );
    (req.session as any).userId = userId;
    (req.session as any).userName = full_name;
    res.redirect('/dashboard');
  } catch (err) {
    console.error('Register error:', err);
    res.render('register', { error: 'Something went wrong. Please try again.' });
  }
});

// POST /login
router.post('/login', redirectIfAuthenticated, async (req: Request, res: Response) => {
  const { email, password } = req.body;
  if (!email || !password) {
    res.render('login', { error: 'Email and password are required.' });
    return;
  }
  try {
    const result = await pool.query('SELECT * FROM users WHERE email = $1', [email.toLowerCase()]);
    if (result.rows.length === 0) {
      res.render('login', { error: 'Invalid email or password.' });
      return;
    }
    const user = result.rows[0];
    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) {
      res.render('login', { error: 'Invalid email or password.' });
      return;
    }
    (req.session as any).userId = user.id;
    (req.session as any).userName = user.full_name;
    await pool.query(
      'INSERT INTO activity_log (user_id, action, description) VALUES ($1, $2, $3)',
      [user.id, 'login', 'Signed in to SafeVault AI.']
    );
    res.redirect('/dashboard');
  } catch (err) {
    console.error('Login error:', err);
    res.render('login', { error: 'Something went wrong. Please try again.' });
  }
});

// POST /logout
router.post('/logout', (req: Request, res: Response) => {
  req.session.destroy(() => {
    res.redirect('/login');
  });
});

export default router;
