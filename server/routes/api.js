const express = require('express');
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const bcrypt = require('bcryptjs');
const sanitizeHtml = require('sanitize-html');
const db = require('../db');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

/* ================= upload ================= */
const UPLOAD_DIR = path.join(__dirname, '..', 'uploads');
if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });
const storage = multer.diskStorage({
  destination: UPLOAD_DIR,
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase().replace(/[^.a-z0-9]/g, '') || '.jpg';
    cb(null, Date.now() + '-' + Math.random().toString(36).slice(2, 8) + ext);
  }
});
const upload = multer({
  storage,
  limits: { fileSize: 8 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (!/^image\/(jpeg|png|webp|gif)$/.test(file.mimetype)) return cb(new Error('仅支持 jpg/png/webp/gif 图片'));
    cb(null, true);
  }
});

router.post('/upload', requireAuth, upload.single('file'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: '未收到文件' });
  res.json({ url: '/uploads/' + req.file.filename });
});

/* ---- video upload (max 200MB) ---- */
const uploadVideo = multer({
  storage,
  limits: { fileSize: 200 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (!/^video\/(mp4|webm|ogg|quicktime|x-matroska)$/.test(file.mimetype)) {
      return cb(new Error('仅支持 mp4 / webm / ogg / mov / mkv 视频'));
    }
    cb(null, true);
  }
});
router.post('/upload-video', requireAuth, (req, res) => {
  uploadVideo.single('file')(req, res, (err) => {
    if (err) return res.status(400).json({ error: err.message || '上传失败' });
    if (!req.file) return res.status(400).json({ error: '未收到文件' });
    res.json({ url: '/uploads/' + req.file.filename });
  });
});

/* ================= auth ================= */
router.post('/login', (req, res) => {
  const { username, password } = req.body || {};
  if (!username || !password) return res.status(400).json({ error: '请输入账号密码' });
  const u = db.prepare('SELECT * FROM users WHERE username = ?').get(username);
  if (!u || !bcrypt.compareSync(password, u.password_hash)) {
    return res.status(401).json({ error: '账号或密码错误' });
  }
  req.session.userId = u.id;
  req.session.username = u.username;
  res.json({ ok: true });
});

router.post('/logout', (req, res) => {
  req.session.destroy(() => res.json({ ok: true }));
});

router.post('/change-password', requireAuth, (req, res) => {
  const { oldPwd, newPwd } = req.body || {};
  if (!oldPwd || !newPwd || newPwd.length < 6) return res.status(400).json({ error: '新密码至少 6 位' });
  const u = db.prepare('SELECT * FROM users WHERE id = ?').get(req.session.userId);
  if (!u || !bcrypt.compareSync(oldPwd, u.password_hash)) return res.status(401).json({ error: '原密码错误' });
  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(bcrypt.hashSync(newPwd, 10), u.id);
  res.json({ ok: true });
});

/* ================= articles ================= */
const slugify = (s) => (s || '')
  .toString().trim().toLowerCase()
  .replace(/[^\u4e00-\u9fa5a-z0-9]+/g, '-')
  .replace(/^-+|-+$/g, '')
  .slice(0, 80) || ('post-' + Date.now());

const sanitizeArticle = (html) => sanitizeHtml(html || '', {
  allowedTags: ['p','h1','h2','h3','h4','strong','em','u','s','blockquote','ul','ol','li','a','img','br','hr','span','div','figure','figcaption','table','thead','tbody','tr','td','th','code','pre'],
  allowedAttributes: {
    a: ['href','target','rel'],
    img: ['src','alt','title','width','height','style'],
    span: ['style'],
    div: ['style','class'],
    table: ['style'], td: ['style','colspan','rowspan'], th: ['style','colspan','rowspan']
  },
  allowedSchemes: ['http','https','data','tel','mailto']
});

router.get('/articles', requireAuth, (req, res) => {
  const rows = db.prepare(`SELECT id,slug,title,summary,cover,published,published_at,updated_at FROM articles ORDER BY published_at DESC`).all();
  res.json(rows);
});

router.get('/articles/:id', requireAuth, (req, res) => {
  const row = db.prepare('SELECT * FROM articles WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: '文章不存在' });
  res.json(row);
});

router.post('/articles', requireAuth, (req, res) => {
  const { title, summary, cover, content, published, slug, published_at } = req.body || {};
  if (!title) return res.status(400).json({ error: '标题不能为空' });
  let s = slug ? slugify(slug) : slugify(title);
  // ensure unique slug
  const existing = db.prepare('SELECT id FROM articles WHERE slug = ?');
  let suffix = 0; let candidate = s;
  while (existing.get(candidate)) { suffix++; candidate = s + '-' + suffix; }
  const now = Date.now();
  const ts = published_at ? new Date(published_at).getTime() : now;
  const result = db.prepare(`INSERT INTO articles(slug,title,summary,cover,content,published,published_at,updated_at)
    VALUES (?,?,?,?,?,?,?,?)`)
    .run(candidate, title, summary || '', cover || '', sanitizeArticle(content), published ? 1 : 0, ts, now);
  res.json({ id: result.lastInsertRowid, slug: candidate });
});

router.put('/articles/:id', requireAuth, (req, res) => {
  const id = +req.params.id;
  const cur = db.prepare('SELECT * FROM articles WHERE id = ?').get(id);
  if (!cur) return res.status(404).json({ error: '文章不存在' });
  const { title, summary, cover, content, published, slug, published_at } = req.body || {};
  let s = cur.slug;
  if (slug && slugify(slug) !== cur.slug) {
    s = slugify(slug);
    const exist = db.prepare('SELECT id FROM articles WHERE slug = ? AND id <> ?').get(s, id);
    if (exist) return res.status(400).json({ error: 'slug 已被占用' });
  }
  const ts = published_at ? new Date(published_at).getTime() : cur.published_at;
  db.prepare(`UPDATE articles SET slug=?,title=?,summary=?,cover=?,content=?,published=?,published_at=?,updated_at=? WHERE id=?`)
    .run(s, title || cur.title, summary || '', cover || '', sanitizeArticle(content), published ? 1 : 0, ts, Date.now(), id);
  res.json({ ok: true });
});

router.delete('/articles/:id', requireAuth, (req, res) => {
  db.prepare('DELETE FROM articles WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

/* ================= settings ================= */
router.get('/settings', (req, res) => {
  const rows = db.prepare('SELECT key,value FROM settings').all();
  const obj = {};
  for (const r of rows) obj[r.key] = r.value;
  res.json(obj);
});

router.put('/settings', requireAuth, (req, res) => {
  const data = req.body || {};
  const stmt = db.prepare('INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value');
  const tx = db.transaction((entries) => {
    for (const [k, v] of entries) stmt.run(k, String(v ?? ''));
  });
  tx(Object.entries(data));
  res.json({ ok: true });
});

module.exports = router;
