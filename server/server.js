require('dotenv').config();
const path = require('path');
const fs = require('fs');
const express = require('express');
const session = require('express-session');
const db = require('./db');
const api = require('./routes/api');
const { requireAuth } = require('./middleware/auth');

const app = express();
const PORT = process.env.PORT || 8088;
const SITE_DIR = path.join(__dirname, '..', 'site');

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(express.json({ limit: '8mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(session({
  secret: process.env.SESSION_SECRET || 'xinbole-secret-please-change',
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: 'lax', maxAge: 7 * 24 * 60 * 60 * 1000 }
}));

// helper: load settings into res.locals
app.use((req, res, next) => {
  const rows = db.prepare('SELECT key,value FROM settings').all();
  const obj = {}; for (const r of rows) obj[r.key] = r.value;
  res.locals.settings = obj;
  next();
});

// uploaded files
app.use('/uploads', express.static(path.join(__dirname, 'uploads'), { maxAge: '7d' }));
// admin static assets (only css/js — page routes are matched explicitly below)
app.get('/admin/admin.css', (req, res) => res.sendFile(path.join(__dirname, 'public', 'admin.css')));

/* ============== Public dynamic pages ============== */

app.get('/', (req, res) => res.redirect('/index.html'));

app.get('/news.html', (req, res) => {
  const articles = db.prepare(`SELECT id,slug,title,summary,cover,published_at FROM articles WHERE published = 1 ORDER BY published_at DESC`).all();
  res.render('news', { articles, active: 'news' });
});

app.get('/news/:slug', (req, res) => {
  const a = db.prepare('SELECT * FROM articles WHERE slug = ? AND published = 1').get(req.params.slug);
  if (!a) return res.status(404).render('404');
  // related: 3 most recent excluding self
  const related = db.prepare(`SELECT slug,title,cover,published_at FROM articles WHERE published = 1 AND id <> ? ORDER BY published_at DESC LIMIT 3`).all(a.id);
  res.render('news-detail', { a, related, active: 'news' });
});

app.get('/contact.html', (req, res) => {
  res.render('contact', { active: 'contact' });
});

/* ============== Admin pages ============== */
app.get('/admin', (req, res) => res.redirect('/admin/dashboard'));
app.get('/admin/login', (req, res) => {
  if (req.session && req.session.userId) return res.redirect('/admin/dashboard');
  res.render('admin/login', { error: null });
});
app.get('/admin/dashboard', requireAuth, (req, res) => {
  const total = db.prepare('SELECT COUNT(*) AS c FROM articles').get().c;
  const published = db.prepare('SELECT COUNT(*) AS c FROM articles WHERE published = 1').get().c;
  const recent = db.prepare(`SELECT id,title,published,published_at FROM articles ORDER BY updated_at DESC LIMIT 5`).all();
  res.render('admin/dashboard', { user: req.session.username, total, published, recent });
});
app.get('/admin/articles', requireAuth, (req, res) => {
  res.render('admin/articles', { user: req.session.username });
});
app.get('/admin/articles/new', requireAuth, (req, res) => {
  res.render('admin/article-edit', { user: req.session.username, articleId: 0 });
});
app.get('/admin/articles/:id/edit', requireAuth, (req, res) => {
  res.render('admin/article-edit', { user: req.session.username, articleId: +req.params.id });
});
app.get('/admin/settings', requireAuth, (req, res) => {
  res.render('admin/settings', { user: req.session.username });
});
app.get('/admin/password', requireAuth, (req, res) => {
  res.render('admin/password', { user: req.session.username });
});

/* ============== API ============== */
app.use('/api', api);

/* ============== Static fallback (existing site/*) ============== */
app.use(express.static(SITE_DIR, {
  extensions: ['html'],
  setHeaders: (res, filePath) => {
    if (/\.(jpg|jpeg|png|webp|gif|svg|ico)$/i.test(filePath)) res.setHeader('Cache-Control', 'public, max-age=604800');
  }
}));

/* ============== 404 ============== */
app.use((req, res) => res.status(404).render('404'));

app.listen(PORT, () => {
  console.log(`\n🚀 服务已启动: http://localhost:${PORT}`);
  console.log(`   网站首页:  http://localhost:${PORT}/`);
  console.log(`   后台地址:  http://localhost:${PORT}/admin\n`);
});
