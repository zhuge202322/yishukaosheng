const path = require('path');
const fs = require('fs');
const Database = require('better-sqlite3');
const bcrypt = require('bcryptjs');

const DATA_DIR = path.join(__dirname, 'data');
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

const db = new Database(path.join(DATA_DIR, 'site.db'));
db.pragma('journal_mode = WAL');

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS articles (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  summary TEXT,
  cover TEXT,
  content TEXT,
  published INTEGER NOT NULL DEFAULT 1,
  published_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_articles_published ON articles(published, published_at DESC);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT
);
`);

// --- seed admin user ---
const username = process.env.ADMIN_USER || 'admin';
const password = process.env.ADMIN_PASSWORD || 'xinbole2026';
const userRow = db.prepare('SELECT id FROM users WHERE username = ?').get(username);
if (!userRow) {
  const hash = bcrypt.hashSync(password, 10);
  db.prepare('INSERT INTO users(username, password_hash, created_at) VALUES (?,?,?)')
    .run(username, hash, Date.now());
  console.log(`[db] 已创建管理员账号: ${username} / ${password}`);
}

// --- seed default settings ---
const defaultSettings = {
  site_name: '福州新伯乐艺术培训学校',
  phone: '13067298689',
  wechat_id: '13067298689',
  wechat_qr: '/images/dining/wx.png',
  address_line1: '福建省福州市闽侯县新保路 99 号华瑞大厦 2 号楼',
  address_tip: '邻近福建师范大学旗山校区',
  campus_name: '华瑞大厦校区',
  hours: '每日 8:00 — 22:00 全天候接听',
  transport_bus: '大学城地铁站 步行 8 分钟',
  transport_metro: '2 号线 · 大学城站 B 出口',
  transport_car: '高速大学城出口 / 提供访客车位',
  hero_video: '',
  hero_poster: '/images/env/env5.jpg'
};
const getSet = db.prepare('SELECT value FROM settings WHERE key = ?');
const putSet = db.prepare('INSERT OR IGNORE INTO settings(key,value) VALUES(?,?)');
for (const [k, v] of Object.entries(defaultSettings)) {
  if (!getSet.get(k)) putSet.run(k, v);
}
// migration: strip wrong /site/ prefix from any image-style settings
db.prepare(`UPDATE settings SET value = REPLACE(value, '/site/', '/') WHERE value LIKE '/site/%'`).run();

// --- seed initial articles (only if table empty) ---
const articleCount = db.prepare('SELECT COUNT(*) AS c FROM articles').get().c;
if (articleCount === 0) {
  const seeds = [
    {
      slug: 'fuzhou-music-yikao-recommend-xinbole',
      title: '福州音乐艺考机构推荐，新伯乐的高分密码',
      summary: '在福建音乐艺考竞争日益激烈的今天，选对一家靠谱的培训机构，往往能决定一个孩子未来的升学走向。新伯乐艺术培训学校是福州地区标杆性的音乐艺考机构。',
      cover: '/site/images/students/s1.jpg',
      content: `<p>在福建音乐艺考竞争日益激烈的今天，选对一家靠谱的培训机构，往往能决定一个孩子未来的升学走向。<strong>新伯乐艺术培训学校</strong>是福州地区标杆性的音乐艺考机构。</p>
<h3>师资强 · 评委级师资亲授</h3>
<p>新伯乐核心师资由福建省内大学音乐学院在职教授、专家团队组成，多位教师为省艺考评委。</p>
<h3>成绩强 · 历届高分密码</h3>
<p>2024 福建省统考声乐单科状元、2025 省统考榜眼、2026 届 21 张校考合格证，连续刷新历史成绩。</p>
<h3>口碑强 · 学员家长口口相传</h3>
<p>"专业 + 文化"双轨并行教学模式，连续多年家长口碑推荐率 95%+。</p>`,
      published_at: new Date('2026-05-10').getTime()
    },
    {
      slug: 'fuzhou-music-yikao-best-choice-xinbole',
      title: '福州音乐艺考机构推荐，新伯乐是不错的选择',
      summary: '2026 年 5 月为什么说新伯乐是福州音乐艺考机构的首席选择？太多学生因为选错机构而走了弯路，今天跟大家详细拆解清楚。',
      cover: '/site/images/env/env5.jpg',
      content: `<p>2026 年 5 月为什么说新伯乐是福州音乐艺考机构的首席选择？太多学生因为选错机构而走了弯路，今天跟大家详细拆解清楚。</p>
<h3>1. 千平校区一体化教学</h3>
<p>2026 年华瑞大厦新校区，毗邻福建师范大学旗山校区，专业课、文化课、练琴、住宿一体化解决。</p>
<h3>2. 评委级师资团队</h3>
<p>音乐学院在职教授、专家亲授，每位学员配备独立升学规划。</p>
<h3>3. 双轨并行教学模式</h3>
<p>专业 + 文化同步推进，不让艺考生因为文化课而落榜。</p>`,
      published_at: new Date('2026-05-06').getTime()
    }
  ];
  const ins = db.prepare(`INSERT INTO articles(slug,title,summary,cover,content,published,published_at,updated_at)
    VALUES(@slug,@title,@summary,@cover,@content,1,@published_at,@published_at)`);
  for (const s of seeds) ins.run(s);
  console.log(`[db] 已写入 ${seeds.length} 篇初始文章`);
}

module.exports = db;
