import express from 'express';
import session from 'express-session';
import connectPgSimple from 'connect-pg-simple';
import path from 'path';
import dotenv from 'dotenv';
import pool from './db';
import authRoutes from './routes/auth';
import documentsRoutes from './routes/documents';
import searchRoutes from './routes/search';
import shareRoutes from './routes/share';
import profileRoutes from './routes/profile';
import activityRoutes from './routes/activity';

dotenv.config();

const app = express();
const PORT = parseInt(process.env.PORT || '5000', 10);

// View engine
app.set('view engine', 'ejs');
app.set('views', path.join(process.cwd(), 'views'));

// Static files
app.use(express.static(path.join(process.cwd(), 'public')));

// Body parsing
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

// Sessions
const PgSession = connectPgSimple(session);
app.use(session({
  store: new PgSession({
    pool,
    tableName: 'sessions',
    createTableIfMissing: false,
  }),
  secret: process.env.SESSION_SECRET || 'safevault-dev-secret',
  resave: false,
  saveUninitialized: false,
  cookie: {
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    httpOnly: true,
    secure: false, // set true behind HTTPS proxy in production
  },
}));

// Routes
app.use('/', authRoutes);
app.use('/documents', documentsRoutes);
app.use('/search', searchRoutes);
app.use('/share', shareRoutes);
app.use('/shared', shareRoutes);
app.use('/profile', profileRoutes);
app.use('/activity', activityRoutes);

// Dashboard redirect
app.get('/', (req, res) => {
  if ((req.session as any).userId) {
    res.redirect('/dashboard');
  } else {
    res.redirect('/login');
  }
});

// Dashboard
app.get('/dashboard', async (req, res) => {
  const userId = (req.session as any).userId;
  if (!userId) {
    res.redirect('/login');
    return;
  }
  try {
    const user = await pool.query('SELECT * FROM users WHERE id = $1', [userId]);
    if (user.rows.length === 0) {
      req.session.destroy(() => res.redirect('/login'));
      return;
    }
    const docCount = await pool.query('SELECT COUNT(*) FROM documents WHERE user_id = $1', [userId]);
    const recentDocs = await pool.query(
      'SELECT * FROM documents WHERE user_id = $1 ORDER BY created_at DESC LIMIT 6',
      [userId]
    );
    const recentActivity = await pool.query(
      `SELECT al.*, d.title as doc_title
       FROM activity_log al
       LEFT JOIN documents d ON al.document_id = d.id
       WHERE al.user_id = $1
       ORDER BY al.created_at DESC LIMIT 5`,
      [userId]
    );
    const expiringDocs = await pool.query(
      `SELECT * FROM documents
       WHERE user_id = $1 AND expires_at IS NOT NULL AND expires_at > NOW() AND expires_at < NOW() + INTERVAL '30 days'
       ORDER BY expires_at ASC LIMIT 3`,
      [userId]
    );

    res.render('dashboard', {
      user: user.rows[0],
      docCount: parseInt(docCount.rows[0].count),
      recentDocs: recentDocs.rows,
      recentActivity: recentActivity.rows,
      expiringDocs: expiringDocs.rows,
      userName: (req.session as any).userName,
    });
  } catch (err) {
    console.error('Dashboard error:', err);
    res.render('error', { message: 'Could not load dashboard.' });
  }
});

// Upgrade page
app.get('/upgrade', (req, res) => {
  if (!(req.session as any).userId) {
    res.redirect('/login');
    return;
  }
  res.render('upgrade', { userName: (req.session as any).userName });
});

// AI Assistant page
app.get('/assistant', (req, res) => {
  if (!(req.session as any).userId) {
    res.redirect('/login');
    return;
  }
  res.render('assistant', { userName: (req.session as any).userName });
});

// Intelligent scan page
app.get('/scan', (req, res) => {
  if (!(req.session as any).userId) {
    res.redirect('/login');
    return;
  }
  res.render('scan', { userName: (req.session as any).userName });
});

// Select Plan
app.get('/select-plan', (req, res) => {
  if (!(req.session as any).userId) { res.redirect('/login'); return; }
  res.render('select-plan', { userName: (req.session as any).userName });
});

// Purchase Success
app.get('/purchase-success', (req, res) => {
  if (!(req.session as any).userId) { res.redirect('/login'); return; }
  res.render('purchase-success', { userName: (req.session as any).userName });
});

// Referral Program
app.get('/referral', (req, res) => {
  if (!(req.session as any).userId) { res.redirect('/login'); return; }
  res.render('referral', { userName: (req.session as any).userName });
});

// Settings & Security
app.get('/settings', async (req, res) => {
  const userId = (req.session as any).userId;
  if (!userId) { res.redirect('/login'); return; }
  try {
    const result = await pool.query('SELECT * FROM users WHERE id = $1', [userId]);
    if (result.rows.length === 0) { req.session.destroy(() => res.redirect('/login')); return; }
    res.render('settings', { user: result.rows[0], userName: (req.session as any).userName });
  } catch (err) {
    console.error('Settings error:', err);
    res.render('error', { message: 'Could not load settings.' });
  }
});

// Verification Success
app.get('/verification-success', (req, res) => {
  if (!(req.session as any).userId) { res.redirect('/login'); return; }
  res.render('verification-success', { userName: (req.session as any).userName });
});

// Favicon
app.get('/favicon.ico', (_req, res) => res.status(204).end());

// 404
app.use((_req, res) => {
  res.status(404).render('error', { message: 'Page not found.' });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`SafeVault AI running on port ${PORT}`);
});
