/**
 * 数据库模块 - 使用 Node.js 内置的 node:sqlite (v22.5+)
 * 迁移所有 JSON 文件存储到 SQLite 数据库
 */
const { DatabaseSync } = require('node:sqlite');
const path = require('path');
const fs = require('fs');

const DB_PATH = path.join(__dirname, '..', 'data.db');
const db = new DatabaseSync(DB_PATH);

// 启用外键约束
db.exec('PRAGMA foreign_keys = ON;');

// 事务辅助函数
function runInTransaction(fn) {
  db.exec('BEGIN');
  try {
    fn();
    db.exec('COMMIT');
  } catch (e) {
    try { db.exec('ROLLBACK'); } catch (rollbackErr) { /* ignore */ }
    throw e;
  }
}

// ============ 初始化表结构 ============
function initTables() {
  // 1. 题库列表
  db.exec(`
    CREATE TABLE IF NOT EXISTS question_banks (
      id INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      is_default INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now'))
    )
  `);

  // 2. 题目
  db.exec(`
    CREATE TABLE IF NOT EXISTS questions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      bank_id INTEGER NOT NULL DEFAULT 1,
      type TEXT NOT NULL DEFAULT 'single',
      content TEXT NOT NULL DEFAULT '',
      options TEXT,
      answer TEXT,
      key_points TEXT,
      blanks TEXT,
      enabled INTEGER DEFAULT 1,
      created_at TEXT DEFAULT (datetime('now'))
    )
  `);

  // 3. 考试配置
  db.exec(`
    CREATE TABLE IF NOT EXISTS exam_configs (
      id INTEGER PRIMARY KEY,
      name TEXT NOT NULL DEFAULT '未命名试卷',
      single INTEGER DEFAULT 10,
      multiple INTEGER DEFAULT 0,
      fill INTEGER DEFAULT 5,
      essay INTEGER DEFAULT 5,
      score_single INTEGER DEFAULT 5,
      score_multiple INTEGER DEFAULT 5,
      score_fill INTEGER DEFAULT 5,
      score_essay INTEGER DEFAULT 5,
      timeLimit INTEGER DEFAULT 0,
      bank_id INTEGER DEFAULT 1,
      status TEXT DEFAULT 'draft',
      publish_at TEXT,
      stop_at TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    )
  `);

  // 4. 考试结果
  db.exec(`
    CREATE TABLE IF NOT EXISTS exam_results (
      id INTEGER PRIMARY KEY,
      exam_id INTEGER,
      exam_name TEXT,
      user_name TEXT,
      user_uid TEXT,
      total_score REAL DEFAULT 0,
      max_score REAL DEFAULT 0,
      percentage REAL DEFAULT 0,
      answers TEXT,
      details TEXT,
      start_time TEXT,
      end_time TEXT,
      time_limit INTEGER DEFAULT 30,
      device_id TEXT,
      ip_address TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    )
  `);

  // 兼容旧表：添加 device_id 和 ip_address 列（如果表已存在但缺少这些列）
  try { db.exec(`ALTER TABLE exam_results ADD COLUMN device_id TEXT`); } catch (e) { /* ignore */ }
  try { db.exec(`ALTER TABLE exam_results ADD COLUMN ip_address TEXT`); } catch (e) { /* ignore */ }

  // 5. 课程包
  db.exec(`
    CREATE TABLE IF NOT EXISTS course_packages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      key TEXT UNIQUE,
      name TEXT NOT NULL DEFAULT '',
      description TEXT DEFAULT '',
      cooldown_days INTEGER DEFAULT 1,
      exam_config_id INTEGER,
      sort INTEGER DEFAULT 0,
      enabled INTEGER DEFAULT 1
    )
  `);

  // 6. 课程
  db.exec(`
    CREATE TABLE IF NOT EXISTS courses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      package_id INTEGER NOT NULL,
      title TEXT NOT NULL DEFAULT '',
      type TEXT NOT NULL DEFAULT 'video',
      video_path TEXT,
      content TEXT,
      duration_minutes INTEGER DEFAULT 0,
      sort INTEGER DEFAULT 0,
      enabled INTEGER DEFAULT 1,
      created_at TEXT DEFAULT (datetime('now'))
    )
  `);

  // 7. 课程学习进度
  db.exec(`
    CREATE TABLE IF NOT EXISTS course_progress (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      uid TEXT NOT NULL,
      nickname TEXT DEFAULT '',
      course_id INTEGER NOT NULL,
      watched_seconds REAL DEFAULT 0,
      progress_percent REAL DEFAULT 0,
      completed INTEGER DEFAULT 0,
      completed_at TEXT,
      updated_at TEXT,
      UNIQUE(uid, course_id)
    )
  `);

  // 8. 章节（章节模式由课包开关控制，旧课包保持原流程）
  db.exec(`
    CREATE TABLE IF NOT EXISTS course_chapters (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      package_id INTEGER NOT NULL,
      title TEXT NOT NULL DEFAULT '',
      description TEXT DEFAULT '',
      category TEXT NOT NULL DEFAULT 'required',
      sort INTEGER DEFAULT 0,
      exam_config_id INTEGER,
      enabled INTEGER DEFAULT 1,
      created_at TEXT DEFAULT (datetime('now'))
    )
  `);
  db.exec('CREATE INDEX IF NOT EXISTS idx_chapter_package ON course_chapters(package_id, sort, id)');
  db.exec('CREATE INDEX IF NOT EXISTS idx_chapter_exam ON course_chapters(exam_config_id)');

  // 9. 回收站
  db.exec(`
    CREATE TABLE IF NOT EXISTS recycle_bin (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      type TEXT NOT NULL,
      data TEXT NOT NULL,
      deleted_at TEXT DEFAULT (datetime('now')),
      expire_at TEXT
    )
  `);

  // 资质申请（考试通过后用户主动申请，管理员在培训师系统审核）
  db.exec(`
    CREATE TABLE IF NOT EXISTS qualification_applications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      uid TEXT NOT NULL,
      nickname TEXT,
      package_key TEXT NOT NULL,           -- sister / trainer
      exam_result_id INTEGER,
      percentage REAL,
      status TEXT NOT NULL DEFAULT 'pending',  -- pending / approved / rejected
      reason TEXT,                          -- 驳回原因
      created_at TEXT DEFAULT (datetime('now')),
      reviewed_at TEXT
    )
  `);
  db.exec('CREATE INDEX IF NOT EXISTS idx_qual_uid ON qualification_applications(uid, package_key)');

  db.exec(`
    CREATE TABLE IF NOT EXISTS qualification_grants (
      uid TEXT NOT NULL,
      package_key TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now')),
      UNIQUE(uid, package_key)
    )
  `);

  // 课程互动：点赞/拉踩
  db.exec(`
    CREATE TABLE IF NOT EXISTS course_likes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      uid TEXT NOT NULL,
      course_id INTEGER NOT NULL,
      value INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT DEFAULT (datetime('now')),
      UNIQUE(uid, course_id)
    )
  `);
  // 课程互动：评论
  db.exec(`
    CREATE TABLE IF NOT EXISTS course_comments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      course_id INTEGER NOT NULL,
      uid TEXT NOT NULL,
      nickname TEXT,
      content TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now'))
    )
  `);

  // 兼容旧数据的章节字段
  try { db.exec(`ALTER TABLE courses ADD COLUMN category TEXT DEFAULT 'required'`); } catch (e) { /* ignore */ }
  try { db.exec(`ALTER TABLE courses ADD COLUMN chapter_id INTEGER`); } catch (e) { /* ignore */ }
  try { db.exec(`ALTER TABLE courses ADD COLUMN image_path TEXT`); } catch (e) { /* ignore */ }
  try { db.exec(`ALTER TABLE course_packages ADD COLUMN chapter_mode INTEGER DEFAULT 0`); } catch (e) { /* ignore */ }
  try { db.exec(`ALTER TABLE exam_results ADD COLUMN chapter_id INTEGER`); } catch (e) { /* ignore */ }

  console.log('[DB] 表初始化完成');
}

// ============ 课包种子数据 ============
function seedCoursePackages() {
  const insert = db.prepare(`
    INSERT OR IGNORE INTO course_packages (key, name, description, cooldown_days, sort, enabled)
    VALUES (?, ?, ?, ?, ?, 1)
  `);
  insert.run('sister', '姐妹团课包', '新人必修课程，全部完成后解锁姐妹团考试', 1, 1);
  insert.run('trainer', '培训师课包', '晋级培训师必修课程，需先通过姐妹团考试', 2, 2);
}

function migrateChapterDefaults() {
  const packages = db.prepare('SELECT * FROM course_packages').all();
  runInTransaction(() => {
    for (const pkg of packages) {
      const courses = db.prepare('SELECT id, category FROM courses WHERE package_id=?').all(pkg.id);
      for (const category of ['required', 'optional']) {
        let chapter = db.prepare('SELECT * FROM course_chapters WHERE package_id=? AND category=? ORDER BY sort,id LIMIT 1').get(pkg.id, category);
        const hasCourses = courses.some(c => (c.category === 'optional' ? 'optional' : 'required') === category);
        if (!chapter && (hasCourses || (category === 'required' && pkg.exam_config_id))) {
          const result = db.prepare("INSERT INTO course_chapters (package_id,title,category,sort,exam_config_id) VALUES (?,?,?,?,?)")
            .run(pkg.id, category === 'required' ? '必修课程' : '选修课程', category, category === 'required' ? 1 : 100, category === 'required' ? pkg.exam_config_id : null);
          chapter = { id: result.lastInsertRowid };
        }
        if (chapter) {
          db.prepare('UPDATE courses SET chapter_id=? WHERE package_id=? AND chapter_id IS NULL AND COALESCE(category,\'required\')=?')
            .run(chapter.id, pkg.id, category);
        }
      }
      if (pkg.exam_config_id) {
        const chapter = db.prepare('SELECT id FROM course_chapters WHERE package_id=? AND category=\'required\' ORDER BY sort,id LIMIT 1').get(pkg.id);
        if (chapter) {
          db.prepare('UPDATE exam_results SET chapter_id=? WHERE exam_id=? AND chapter_id IS NULL').run(chapter.id, pkg.exam_config_id);
        }
      }
    }
  });
}

initTables();
seedCoursePackages();
migrateChapterDefaults();

// ============ 题库操作 ============

function loadQuestionBanks() {
  const stmt = db.prepare('SELECT * FROM question_banks ORDER BY id');
  return stmt.all().map(b => ({
    id: b.id,
    name: b.name,
    is_default: Boolean(b.is_default)
  }));
}

function saveQuestionBanks(banks) {
  const insert = db.prepare('INSERT OR REPLACE INTO question_banks (id, name, is_default) VALUES (?, ?, ?)');
  runInTransaction(() => {
    for (const b of banks) {
      insert.run(b.id, b.name, b.is_default ? 1 : 0);
    }
  })
}

function nextBankId() {
  const row = db.prepare('SELECT MAX(id) as max_id FROM question_banks').get();
  return (row.max_id || 0) + 1;
}

// ============ 题目操作 ============

function loadQuestionsByBank(bankId) {
  const stmt = db.prepare('SELECT * FROM questions WHERE bank_id = ? ORDER BY id');
  const rows = stmt.all(bankId);
  return {
    questions: rows.map(q => ({
      id: q.id,
      bank_id: q.bank_id,
      type: q.type,
      content: q.content,
      options: q.options ? JSON.parse(q.options) : [],
      answer: q.answer || '',
      key_points: q.key_points || '',
      blanks: q.blanks ? JSON.parse(q.blanks) : [],
      enabled: q.enabled !== 0
    }))
  };
}

function loadAllQuestions() {
  const stmt = db.prepare('SELECT * FROM questions ORDER BY id');
  const rows = stmt.all();
  return rows.map(q => ({
    id: q.id,
    bank_id: q.bank_id,
    type: q.type,
    content: q.content,
    options: q.options ? JSON.parse(q.options) : [],
    answer: q.answer || '',
    key_points: q.key_points || '',
    blanks: q.blanks ? JSON.parse(q.blanks) : [],
    enabled: q.enabled !== 0
  }));
}

function saveQuestion(question) {
  const stmt = db.prepare(`
    INSERT OR REPLACE INTO questions
    (id, bank_id, type, content, options, answer, key_points, blanks, enabled)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  stmt.run(
    question.id || null,
    question.bank_id || 1,
    question.type || 'single',
    question.content || '',
    question.options ? JSON.stringify(question.options) : null,
    question.answer || null,
    question.key_points || null,
    question.blanks ? JSON.stringify(question.blanks) : null,
    question.enabled !== false ? 1 : 0
  );
}

function deleteQuestion(id) {
  db.prepare('DELETE FROM questions WHERE id = ?').run(id);
}

function nextQuestionId() {
  const row = db.prepare('SELECT MAX(id) as max_id FROM questions').get();
  return (row.max_id || 0) + 1;
}

function deleteBank(id, cascade = false) {
  runInTransaction(() => {
    if (cascade) db.prepare('DELETE FROM questions WHERE bank_id = ?').run(id);
    db.prepare('DELETE FROM question_banks WHERE id = ?').run(id);
  });
}

function getTotalQuestionsCount(bankId) {
  if (bankId) {
    return db.prepare('SELECT COUNT(*) as count FROM questions WHERE bank_id = ?').get(bankId).count;
  }
  return db.prepare('SELECT COUNT(*) as count FROM questions').get().count;
}

function getQuestionCountsByType(bankId) {
  const stmt = db.prepare(`
    SELECT type, COUNT(*) as count FROM questions
    WHERE bank_id = ? GROUP BY type
  `);
  const rows = stmt.all(bankId);
  const counts = { single: 0, multiple: 0, fill: 0, essay: 0 };
  for (const r of rows) {
    counts[r.type] = r.count;
  }
  return counts;
}

function updateQuestionEnabled(id, enabled) {
  db.prepare('UPDATE questions SET enabled = ? WHERE id = ?').run(enabled ? 1 : 0, id);
}

// ============ 考试配置操作 ============

function loadExamConfigs() {
  const stmt = db.prepare('SELECT * FROM exam_configs ORDER BY created_at DESC');
  const rows = stmt.all();
  return rows.map(c => ({
    id: c.id,
    name: c.name,
    single: c.single,
    multiple: c.multiple,
    fill: c.fill,
    essay: c.essay,
    score_single: c.score_single,
    score_multiple: c.score_multiple,
    score_fill: c.score_fill,
    score_essay: c.score_essay,
    timeLimit: c.timeLimit,
    bank_id: c.bank_id,
    status: c.status,
    publish_at: c.publish_at,
    stop_at: c.stop_at,
    created_at: c.created_at
  }));
}

function saveExamConfig(config) {
  const stmt = db.prepare(`
    INSERT OR REPLACE INTO exam_configs
    (id, name, single, multiple, fill, essay, score_single, score_multiple, score_fill, score_essay, timeLimit, bank_id, status, publish_at, stop_at, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  stmt.run(
    config.id || null,
    config.name || '未命名试卷',
    config.single || 0,
    config.multiple || 0,
    config.fill || 0,
    config.essay || 0,
    config.score_single || 5,
    config.score_multiple || 5,
    config.score_fill || 5,
    config.score_essay || 5,
    config.timeLimit || 0,
    config.bank_id || 1,
    config.status || 'draft',
    config.publish_at || null,
    config.stop_at || null,
    config.created_at || new Date().toISOString()
  );
}

function saveExamConfigs(configs) {
  runInTransaction(() => {
    for (const c of configs) {
      saveExamConfig(c);
    }
  })
}

function deleteExamConfig(id) {
  runInTransaction(() => {
    db.prepare('UPDATE course_chapters SET exam_config_id=NULL WHERE exam_config_id=?').run(id);
    db.prepare('DELETE FROM exam_configs WHERE id = ?').run(id);
  });
}

function nextExamConfigId() {
  const row = db.prepare('SELECT MAX(id) as max_id FROM exam_configs').get();
  return (row.max_id || 0) + 1;
}

// ============ 考试结果操作 ============

function loadResults() {
  const stmt = db.prepare('SELECT * FROM exam_results ORDER BY created_at DESC');
  const rows = stmt.all();
  return rows.map(r => ({
    id: r.id,
    exam_id: r.exam_id,
    chapter_id: r.chapter_id || null,
    exam_name: r.exam_name,
    user_name: r.user_name,
    user_uid: r.user_uid,
    total_score: r.total_score,
    max_score: r.max_score,
    percentage: r.percentage,
    answers: r.answers ? JSON.parse(r.answers) : {},
    details: r.details ? JSON.parse(r.details) : [],
    start_time: r.start_time,
    end_time: r.end_time,
    time_limit: r.time_limit,
    device_id: r.device_id || '',
    ip_address: r.ip_address || '',
    created_at: r.created_at
  }));
}

function saveResult(result) {
  const stmt = db.prepare(`
    INSERT OR REPLACE INTO exam_results
    (id, exam_id, chapter_id, exam_name, user_name, user_uid, total_score, max_score, percentage, answers, details, start_time, end_time, time_limit, device_id, ip_address, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  stmt.run(
    result.id || null,
    result.exam_id || null,
    result.chapter_id || null,
    result.exam_name || '',
    result.user_name || '',
    result.user_uid || '',
    result.total_score || 0,
    result.max_score || 0,
    result.percentage || 0,
    result.answers ? JSON.stringify(result.answers) : '{}',
    result.details ? JSON.stringify(result.details) : '[]',
    result.start_time || null,
    result.end_time || null,
    result.time_limit || 30,
    result.device_id || '',
    result.ip_address || '',
    result.created_at || new Date().toISOString()
  );
}

function saveResults(results) {
  runInTransaction(() => {
    for (const r of results) {
      saveResult(r);
    }
  })
}

function deleteResult(id) {
  db.prepare('DELETE FROM exam_results WHERE id = ?').run(id);
}

// 删除同一 UID 的所有旧记录（用于补考覆盖）
function deleteResultsByUid(uid) {
  if (!uid) return 0;
  const stmt = db.prepare('DELETE FROM exam_results WHERE user_uid = ?');
  const result = stmt.run(uid);
  return result.changes || 0;
}

function nextResultId() {
  const row = db.prepare('SELECT MAX(id) as max_id FROM exam_results').get();
  return (row.max_id || 0) + 1;
}

function getResultsByUid(uid) {
  const stmt = db.prepare('SELECT * FROM exam_results WHERE user_uid = ? ORDER BY created_at DESC');
  const rows = stmt.all(uid);
  return rows.map(r => ({
    id: r.id,
    exam_id: r.exam_id,
    chapter_id: r.chapter_id || null,
    exam_name: r.exam_name,
    user_name: r.user_name,
    user_uid: r.user_uid,
    total_score: r.total_score,
    max_score: r.max_score,
    percentage: r.percentage,
    answers: r.answers ? JSON.parse(r.answers) : {},
    details: r.details ? JSON.parse(r.details) : [],
    start_time: r.start_time,
    end_time: r.end_time,
    time_limit: r.time_limit,
    device_id: r.device_id || '',
    ip_address: r.ip_address || '',
    created_at: r.created_at
  }));
}

// 检查某UID是否已参加过某试卷
function checkExamTaken(uid, examId) {
  if (!uid || !examId) return false;
  const stmt = db.prepare('SELECT id FROM exam_results WHERE user_uid = ? AND exam_id = ? LIMIT 1');
  return !!stmt.get(uid, examId);
}

// 检查设备指纹是否已被其他 UID 使用过
function checkDeviceUsed(deviceId, excludeUid) {
  if (!deviceId) return null;
  const stmt = db.prepare('SELECT user_uid, user_name, created_at FROM exam_results WHERE device_id = ? AND user_uid != ? LIMIT 1');
  return stmt.get(deviceId, excludeUid || '') || null;
}

// 检查同一 IP 在最近 N 小时内是否有大量不同 UID 提交（防批量代考）
function getRecentResultsByIp(ipAddress, hours = 24) {
  if (!ipAddress) return [];
  const since = new Date(Date.now() - hours * 60 * 60 * 1000).toISOString();
  const stmt = db.prepare('SELECT DISTINCT user_uid FROM exam_results WHERE ip_address = ? AND created_at > ?');
  return stmt.all(ipAddress, since);
}

// ============ 课程包操作 ============

function loadCoursePackages(onlyEnabled = false) {
  const stmt = onlyEnabled
    ? db.prepare('SELECT * FROM course_packages WHERE enabled = 1 ORDER BY sort, id')
    : db.prepare('SELECT * FROM course_packages ORDER BY sort, id');
  return stmt.all().map(p => ({
    id: p.id,
    key: p.key,
    name: p.name,
    description: p.description || '',
    cooldown_days: p.cooldown_days || 0,
    exam_config_id: p.exam_config_id || null,
    chapter_mode: p.chapter_mode === 1,
    sort: p.sort || 0,
    enabled: p.enabled !== 0
  }));
}

function getCoursePackageById(id) {
  const p = db.prepare('SELECT * FROM course_packages WHERE id = ?').get(id);
  if (!p) return null;
  return {
    id: p.id,
    key: p.key,
    name: p.name,
    description: p.description || '',
    cooldown_days: p.cooldown_days || 0,
    exam_config_id: p.exam_config_id || null,
    chapter_mode: p.chapter_mode === 1,
    sort: p.sort || 0,
    enabled: p.enabled !== 0
  };
}

function getCoursePackageByExamConfig(examConfigId) {
  if (!examConfigId) return null;
  const p = db.prepare('SELECT * FROM course_packages WHERE exam_config_id = ?').get(examConfigId);
  return p ? getCoursePackageById(p.id) : null;
}

function saveCoursePackage(pkg) {
  const stmt = db.prepare(`
    INSERT INTO course_packages (id, key, name, description, cooldown_days, exam_config_id, chapter_mode, sort, enabled)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      key = excluded.key,
      name = excluded.name,
      description = excluded.description,
      cooldown_days = excluded.cooldown_days,
      exam_config_id = excluded.exam_config_id,
      chapter_mode = excluded.chapter_mode,
      sort = excluded.sort,
      enabled = excluded.enabled
  `);
  const result = stmt.run(
    pkg.id || null,
    pkg.key || null,
    pkg.name || '',
    pkg.description || '',
    pkg.cooldown_days ?? 1,
    pkg.exam_config_id || null,
    pkg.chapter_mode ? 1 : 0,
    pkg.sort || 0,
    pkg.enabled !== false ? 1 : 0
  );
  return pkg.id || result.lastInsertRowid;
}

function deleteCoursePackage(id) {
  runInTransaction(() => {
    const courseIds = db.prepare('SELECT id FROM courses WHERE package_id = ?').all(id).map(c => c.id);
    for (const cid of courseIds) {
      db.prepare('DELETE FROM course_progress WHERE course_id = ?').run(cid);
    }
    db.prepare('DELETE FROM courses WHERE package_id = ?').run(id);
    db.prepare('DELETE FROM course_chapters WHERE package_id = ?').run(id);
    db.prepare('DELETE FROM course_packages WHERE id = ?').run(id);
  });
}

function nextPackageId() {
  const row = db.prepare('SELECT MAX(id) as max_id FROM course_packages').get();
  return (row.max_id || 0) + 1;
}

// ============ 章节操作 ============

function mapChapter(c) {
  return {
    id: c.id,
    package_id: c.package_id,
    title: c.title,
    description: c.description || '',
    category: c.category || 'required',
    sort: c.sort || 0,
    exam_config_id: c.exam_config_id || null,
    enabled: c.enabled !== 0,
    created_at: c.created_at
  };
}

function loadChapters(packageId, onlyEnabled = false) {
  let sql = 'SELECT * FROM course_chapters';
  const params = [];
  if (packageId) {
    sql += ' WHERE package_id=?';
    params.push(packageId);
    if (onlyEnabled) sql += ' AND enabled=1';
  } else if (onlyEnabled) {
    sql += ' WHERE enabled=1';
  }
  sql += ' ORDER BY CASE WHEN category=\'required\' THEN 0 ELSE 1 END, sort, id';
  return db.prepare(sql).all(...params).map(mapChapter);
}

function getChapterById(id) {
  const row = db.prepare('SELECT * FROM course_chapters WHERE id=?').get(id);
  return row ? mapChapter(row) : null;
}

function getChapterByExamConfig(examConfigId) {
  if (!examConfigId) return null;
  const row = db.prepare('SELECT * FROM course_chapters WHERE exam_config_id=? ORDER BY id LIMIT 1').get(examConfigId);
  return row ? mapChapter(row) : null;
}

function saveChapter(chapter) {
  const result = db.prepare(`
    INSERT INTO course_chapters (id, package_id, title, description, category, sort, exam_config_id, enabled)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      package_id=excluded.package_id, title=excluded.title, description=excluded.description,
      category=excluded.category, sort=excluded.sort, exam_config_id=excluded.exam_config_id,
      enabled=excluded.enabled
  `).run(
    chapter.id || null, chapter.package_id, chapter.title || '未命名章节',
    chapter.description || '', chapter.category === 'optional' ? 'optional' : 'required',
    chapter.sort || 0, chapter.exam_config_id || null, chapter.enabled !== false ? 1 : 0
  );
  return chapter.id || result.lastInsertRowid;
}

function deleteChapter(id) {
  const used = db.prepare('SELECT COUNT(*) AS count FROM courses WHERE chapter_id=?').get(id).count;
  if (used > 0) return false;
  db.prepare('DELETE FROM course_chapters WHERE id=?').run(id);
  return true;
}

function getLatestChapterResult(uid, chapterId) {
  if (!uid || !chapterId) return null;
  return db.prepare(`SELECT id, exam_id, chapter_id, exam_name, user_uid, total_score, max_score, percentage, created_at
    FROM exam_results WHERE user_uid=? AND chapter_id=? ORDER BY created_at DESC,id DESC LIMIT 1`).get(uid, chapterId) || null;
}

function hasPassedChapter(uid, chapterId) {
  const latest = getLatestChapterResult(uid, chapterId);
  return Boolean(latest && latest.percentage >= 60);
}

// ============ 课程操作 ============

function loadCourses(packageId, onlyEnabled = false) {
  let sql = 'SELECT * FROM courses';
  const params = [];
  if (packageId) {
    sql += ' WHERE package_id = ?';
    params.push(packageId);
    if (onlyEnabled) sql += ' AND enabled = 1';
  } else if (onlyEnabled) {
    sql += ' WHERE enabled = 1';
  }
  sql += ' ORDER BY sort, id';
  const stmt = db.prepare(sql);
  return stmt.all(...params).map(c => ({
    id: c.id,
    package_id: c.package_id,
    title: c.title,
    type: c.type,
    video_path: c.video_path || '',
    image_path: c.image_path || '',
    content: c.content || '',
    duration_minutes: c.duration_minutes || 0,
    sort: c.sort || 0,
    category: c.category || 'required',
    chapter_id: c.chapter_id || null,
    enabled: c.enabled !== 0,
    created_at: c.created_at
  }));
}

function getCourseById(id) {
  const c = db.prepare('SELECT * FROM courses WHERE id = ?').get(id);
  if (!c) return null;
  return {
    id: c.id,
    package_id: c.package_id,
    title: c.title,
    type: c.type,
    video_path: c.video_path || '',
    image_path: c.image_path || '',
    content: c.content || '',
    duration_minutes: c.duration_minutes || 0,
    sort: c.sort || 0,
    category: c.category || 'required',
    chapter_id: c.chapter_id || null,
    enabled: c.enabled !== 0,
    created_at: c.created_at
  };
}

function saveCourse(course) {
  const stmt = db.prepare(`
    INSERT INTO courses (id, package_id, title, type, video_path, image_path, content, duration_minutes, sort, category, chapter_id, enabled)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      package_id = excluded.package_id,
      title = excluded.title,
      type = excluded.type,
      video_path = excluded.video_path,
      image_path = excluded.image_path,
      content = excluded.content,
      duration_minutes = excluded.duration_minutes,
      sort = excluded.sort,
      category = excluded.category,
      chapter_id = excluded.chapter_id,
      enabled = excluded.enabled
  `);
  const result = stmt.run(
    course.id || null,
    course.package_id,
    course.title || '',
    course.type || 'video',
    course.video_path || '',
    course.image_path || '',
    course.content || '',
    course.duration_minutes || 0,
    course.sort || 0,
    course.category === 'optional' ? 'optional' : 'required',
    course.chapter_id || null,
    course.enabled !== false ? 1 : 0
  );
  return course.id || result.lastInsertRowid;
}

function deleteCourse(id) {
  runInTransaction(() => {
    db.prepare('DELETE FROM course_progress WHERE course_id = ?').run(id);
    db.prepare('DELETE FROM courses WHERE id = ?').run(id);
  });
}

function nextCourseId() {
  const row = db.prepare('SELECT MAX(id) as max_id FROM courses').get();
  return (row.max_id || 0) + 1;
}

// ============ 课程进度操作 ============

function getCourseProgress(uid, courseId) {
  return db.prepare('SELECT * FROM course_progress WHERE uid = ? AND course_id = ?').get(uid, courseId) || null;
}

function getProgressByUid(uid) {
  if (!uid) return [];
  return db.prepare('SELECT * FROM course_progress WHERE uid = ?').all(uid);
}

function getAllProgress() {
  return db.prepare('SELECT * FROM course_progress ORDER BY updated_at DESC').all();
}

// 累计图文课学习时长，达标自动完成，返回最新进度行
function addHeartbeat(uid, nickname, courseId, seconds, requiredSeconds) {
  const now = new Date().toISOString();
  const existing = getCourseProgress(uid, courseId);
  if (!existing) {
    const watched = Math.max(0, seconds);
    const completed = watched >= requiredSeconds ? 1 : 0;
    const percent = requiredSeconds > 0 ? Math.min(100, Math.round(watched / requiredSeconds * 1000) / 10) : (completed ? 100 : 0);
    db.prepare(`
      INSERT INTO course_progress (uid, nickname, course_id, watched_seconds, progress_percent, completed, completed_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(uid, nickname || '', courseId, watched, percent, completed, completed ? now : null, now);
  } else {
    const watched = existing.watched_seconds + Math.max(0, seconds);
    const completed = existing.completed === 1 || watched >= requiredSeconds ? 1 : 0;
    const percent = requiredSeconds > 0 ? Math.min(100, Math.round(watched / requiredSeconds * 1000) / 10) : (completed ? 100 : 0);
    db.prepare(`
      UPDATE course_progress
      SET watched_seconds = ?, progress_percent = ?, completed = ?,
          completed_at = CASE WHEN ? = 1 AND completed_at IS NULL THEN ? ELSE completed_at END,
          nickname = COALESCE(NULLIF(?, ''), nickname),
          updated_at = ?
      WHERE uid = ? AND course_id = ?
    `).run(watched, percent, completed, completed, now, nickname || '', now, uid, courseId);
  }
  return getCourseProgress(uid, courseId);
}

// 视频课进度上报（取累计最大值），>=90% 自动完成
function saveVideoProgress(uid, nickname, courseId, watchedSeconds, progressPercent) {
  const now = new Date().toISOString();
  const existing = getCourseProgress(uid, courseId);
  const watched = Math.max(existing ? existing.watched_seconds : 0, watchedSeconds || 0);
  const percent = Math.min(100, Math.max(existing ? existing.progress_percent : 0, progressPercent || 0));
  const completed = (existing && existing.completed === 1) || percent >= 90 ? 1 : 0;
  if (!existing) {
    db.prepare(`
      INSERT INTO course_progress (uid, nickname, course_id, watched_seconds, progress_percent, completed, completed_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(uid, nickname || '', courseId, watched, percent, completed, completed ? now : null, now);
  } else {
    db.prepare(`
      UPDATE course_progress
      SET watched_seconds = ?, progress_percent = ?, completed = ?,
          completed_at = CASE WHEN ? = 1 AND completed_at IS NULL THEN ? ELSE completed_at END,
          nickname = COALESCE(NULLIF(?, ''), nickname),
          updated_at = ?
      WHERE uid = ? AND course_id = ?
    `).run(watched, percent, completed, completed, now, nickname || '', now, uid, courseId);
  }
  return getCourseProgress(uid, courseId);
}

// 获取某 uid 在某试卷上的最新一条考试结果
function getLatestResult(uid, examId) {
  if (!uid || !examId) return null;
  return db.prepare(`
    SELECT id, exam_id, exam_name, user_name, user_uid, total_score, max_score, percentage, created_at
    FROM exam_results WHERE user_uid = ? AND exam_id = ?
    ORDER BY created_at DESC, id DESC LIMIT 1
  `).get(uid, examId) || null;
}

// ============ 回收站操作 ============

function loadRecycleBin() {
  const stmt = db.prepare('SELECT * FROM recycle_bin ORDER BY deleted_at DESC');
  const rows = stmt.all();
  return {
    items: rows.map(i => ({
      id: i.id,
      type: i.type,
      data: i.data ? JSON.parse(i.data) : null,
      deleted_at: i.deleted_at,
      expire_at: i.expire_at
    }))
  };
}

function addToRecycleBin(type, data) {
  const expireDays = 7; // 默认保留7天
  const expireAt = new Date(Date.now() + expireDays * 24 * 60 * 60 * 1000).toISOString();
  const stmt = db.prepare(`
    INSERT INTO recycle_bin (type, data, expire_at)
    VALUES (?, ?, ?)
  `);
  stmt.run(type, JSON.stringify(data), expireAt);
}

function restoreFromRecycleBin(id) {
  const row = db.prepare('SELECT * FROM recycle_bin WHERE id = ?').get(id);
  if (!row) return null;
  const data = JSON.parse(row.data);
  db.prepare('DELETE FROM recycle_bin WHERE id = ?').run(id);
  return { type: row.type, data };
}

function deleteRecycleBinItem(id) {
  db.prepare('DELETE FROM recycle_bin WHERE id = ?').run(id);
}

function cleanupExpiredRecycleBin() {
  const now = new Date().toISOString();
  const stmt = db.prepare('DELETE FROM recycle_bin WHERE expire_at < ?');
  stmt.run(now);
}

function getRecycleBinItemCount() {
  return db.prepare('SELECT COUNT(*) as count FROM recycle_bin').get().count;
}

// ============ 课程互动（点赞/评论） ============

function getCourseSocial(courseId, uid) {
  const likes = db.prepare("SELECT COUNT(*) AS c FROM course_likes WHERE course_id=? AND value=1").get(courseId).c;
  const dislikes = db.prepare("SELECT COUNT(*) AS c FROM course_likes WHERE course_id=? AND value=-1").get(courseId).c;
  const mine = uid ? (db.prepare('SELECT value FROM course_likes WHERE uid=? AND course_id=?').get(uid, courseId) || {}).value || 0 : 0;
  const comments = db.prepare('SELECT id, uid, nickname, content, created_at FROM course_comments WHERE course_id=? ORDER BY id DESC LIMIT 100').all(courseId);
  return { likes, dislikes, my_value: mine, comments, comment_count: comments.length };
}

function setCourseLike(uid, courseId, value) {
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO course_likes (uid, course_id, value, updated_at) VALUES (?, ?, ?, ?)
    ON CONFLICT(uid, course_id) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
  `).run(uid, courseId, value, now);
}

function addCourseComment(uid, nickname, courseId, content) {
  const r = db.prepare('INSERT INTO course_comments (course_id, uid, nickname, content) VALUES (?, ?, ?, ?)')
    .run(courseId, uid, nickname || '', content);
  return r.lastInsertRowid;
}

// ============ 资质申请操作 ============

function createApplication(app) {
  const stmt = db.prepare(`
    INSERT INTO qualification_applications (uid, nickname, package_key, exam_result_id, percentage)
    VALUES (?, ?, ?, ?, ?)
  `);
  const r = stmt.run(app.uid, app.nickname || '', app.package_key, app.exam_result_id || null, app.percentage || 0);
  return r.lastInsertRowid;
}

// 某 uid 在某课包最新一条申请
function getLatestApplication(uid, packageKey) {
  return db.prepare(
    'SELECT * FROM qualification_applications WHERE uid = ? AND package_key = ? ORDER BY id DESC LIMIT 1'
  ).get(uid, packageKey) || null;
}

// 有待审核/已通过的申请则视为在流程中
function hasActiveApplication(uid, packageKey) {
  return !!db.prepare(
    "SELECT id FROM qualification_applications WHERE uid = ? AND package_key = ? AND status IN ('pending','approved') LIMIT 1"
  ).get(uid, packageKey);
}

function loadApplications(status) {
  let sql = 'SELECT * FROM qualification_applications';
  const params = [];
  if (status) {
    sql += ' WHERE status = ?';
    params.push(status);
  }
  sql += ' ORDER BY id DESC';
  return db.prepare(sql).all(...params);
}

function reviewApplication(id, action, reason) {
  const status = action === 'approve' ? 'approved' : 'rejected';
  const r = db.prepare(
    "UPDATE qualification_applications SET status = ?, reason = ?, reviewed_at = datetime('now') WHERE id = ?"
  ).run(status, reason || '', id);
  return r.changes > 0;
}

function getQualificationGrant(uid, packageKey) {
  return db.prepare(
    'SELECT * FROM qualification_grants WHERE uid = ? AND package_key = ?'
  ).get(uid, packageKey) || null;
}

function syncQualificationGrants(uid, grants) {
  runInTransaction(() => {
    for (const packageKey of ['sister', 'trainer']) {
      if (grants[packageKey]) {
        db.prepare('INSERT INTO qualification_grants (uid, package_key) VALUES (?, ?) ON CONFLICT(uid, package_key) DO NOTHING')
          .run(uid, packageKey);
      } else {
        db.prepare('DELETE FROM qualification_grants WHERE uid = ? AND package_key = ?')
          .run(uid, packageKey);
      }
    }
  });
}

// ============ 数据迁移（从JSON到SQLite） ============
function migrateFromJSON() {
  // 检查是否已迁移（有数据则跳过）
  const bankCount = db.prepare('SELECT COUNT(*) as count FROM question_banks').get().count;
  if (bankCount > 0) {
    console.log('[DB] 已有数据，跳过JSON迁移');
    return;
  }

  console.log('[DB] 开始从JSON迁移到SQLite...');

  // 1. 迁移题库
  const banksPath = path.join(__dirname, '..', 'question_banks.json');
  if (fs.existsSync(banksPath)) {
    try {
      const banks = JSON.parse(fs.readFileSync(banksPath, 'utf-8'));
      const insert = db.prepare('INSERT INTO question_banks (id, name, is_default) VALUES (?, ?, ?)');
      runInTransaction(() => {
        for (const b of banks) {
          insert.run(b.id, b.name, b.is_default ? 1 : 0);
        }
      })
      console.log(`[DB] 迁移 ${banks.length} 个题库`);
    } catch (e) {
      console.log('[DB] 题库迁移失败:', e.message);
    }
  }

  // 2. 迁移题目
  const banks = loadQuestionBanks();
  for (const bank of banks) {
    const qPath = path.join(__dirname, '..', `questions_bank_${bank.id}.json`);
    if (fs.existsSync(qPath)) {
      try {
        const data = JSON.parse(fs.readFileSync(qPath, 'utf-8'));
        const questions = data.questions || [];
        const insert = db.prepare(`
          INSERT INTO questions (bank_id, type, content, options, answer, key_points, blanks, enabled)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `);
        runInTransaction(() => {
          for (const q of questions) {
            insert.run(
              bank.id,
              q.type || 'single',
              q.content || q.title || '',
              q.options ? JSON.stringify(q.options) : null,
              q.answer || null,
              q.key_points || q.keyPoints || null,
              q.blanks ? JSON.stringify(q.blanks) : null,
              q.enabled !== false ? 1 : 0
            );
          }
        })
        console.log(`[DB] 迁移题库 ${bank.id} 的 ${questions.length} 道题目`);
      } catch (e) {
        console.log(`[DB] 题库 ${bank.id} 题目迁移失败:`, e.message);
      }
    }
  }

  // 3. 迁移考试配置
  const configsPath = path.join(__dirname, '..', 'exam_configs.json');
  if (fs.existsSync(configsPath)) {
    try {
      const configs = JSON.parse(fs.readFileSync(configsPath, 'utf-8'));
      const insert = db.prepare(`
        INSERT INTO exam_configs (id, name, single, multiple, fill, essay, score_single, score_multiple, score_fill, score_essay, timeLimit, bank_id, status, publish_at, stop_at, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      runInTransaction(() => {
        for (const c of configs) {
          insert.run(
            c.id,
            c.name,
            c.single || 0,
            c.multiple || 0,
            c.fill || 0,
            c.essay || 0,
            c.score_single || 5,
            c.score_multiple || 5,
            c.score_fill || 5,
            c.score_essay || 5,
            c.timeLimit || 0,
            c.bank_id || 1,
            c.status || 'draft',
            c.publish_at || null,
            c.stop_at || null,
            c.created_at || new Date().toISOString()
          );
        }
      })
      console.log(`[DB] 迁移 ${configs.length} 个考试配置`);
    } catch (e) {
      console.log('[DB] 考试配置迁移失败:', e.message);
    }
  }

  // 4. 迁移考试结果
  const resultsPath = path.join(__dirname, '..', 'exam_results.json');
  if (fs.existsSync(resultsPath)) {
    try {
      const results = JSON.parse(fs.readFileSync(resultsPath, 'utf-8'));
      const insert = db.prepare(`
        INSERT INTO exam_results (id, exam_id, exam_name, user_name, user_uid, total_score, max_score, percentage, answers, details, start_time, end_time, time_limit, device_id, ip_address, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      runInTransaction(() => {
        for (const r of results) {
          insert.run(
            r.id,
            r.exam_id,
            r.exam_name || '',
            r.user_name || '',
            r.user_uid || '',
            r.total_score || 0,
            r.max_score || 0,
            r.percentage || 0,
            r.answers ? JSON.stringify(r.answers) : '{}',
            r.details ? JSON.stringify(r.details) : '[]',
            r.start_time || null,
            r.end_time || null,
            r.time_limit || 30,
            r.device_id || '',
            r.ip_address || '',
            r.created_at || new Date().toISOString()
          );
        }
      })
      console.log(`[DB] 迁移 ${results.length} 条考试结果`);
    } catch (e) {
      console.log('[DB] 考试结果迁移失败:', e.message);
    }
  }

  // 5. 迁移回收站
  const binPath = path.join(__dirname, '..', 'recycle_bin.json');
  if (fs.existsSync(binPath)) {
    try {
      const bin = JSON.parse(fs.readFileSync(binPath, 'utf-8'));
      const items = bin.items || [];
      const insert = db.prepare('INSERT INTO recycle_bin (type, data, deleted_at, expire_at) VALUES (?, ?, ?, ?)');
      runInTransaction(() => {
        for (const item of items) {
          insert.run(item.type, JSON.stringify(item.data), item.deleted_at, item.expire_at);
        }
      })
      console.log(`[DB] 迁移 ${items.length} 条回收站记录`);
    } catch (e) {
      console.log('[DB] 回收站迁移失败:', e.message);
    }
  }

  console.log('[DB] JSON迁移完成');
}

// 启动时自动迁移
migrateFromJSON();

module.exports = {
  db,
  // 题库
  loadQuestionBanks,
  saveQuestionBanks,
  nextBankId,
  deleteBank,
  // 题目
  loadQuestionsByBank,
  loadAllQuestions,
  saveQuestion,
  deleteQuestion,
  nextQuestionId,
  getTotalQuestionsCount,
  getQuestionCountsByType,
  updateQuestionEnabled,
  // 考试配置
  loadExamConfigs,
  saveExamConfig,
  saveExamConfigs,
  deleteExamConfig,
  nextExamConfigId,
  // 考试结果
  loadResults,
  saveResult,
  saveResults,
  deleteResult,
  deleteResultsByUid,
  nextResultId,
  getResultsByUid,
  checkDeviceUsed,
  checkExamTaken,
  getRecentResultsByIp,
  // 课程包
  loadCoursePackages,
  getCoursePackageById,
  getCoursePackageByExamConfig,
  saveCoursePackage,
  deleteCoursePackage,
  nextPackageId,
  // 章节
  loadChapters,
  getChapterById,
  getChapterByExamConfig,
  saveChapter,
  deleteChapter,
  getLatestChapterResult,
  hasPassedChapter,
  // 课程
  loadCourses,
  getCourseById,
  saveCourse,
  deleteCourse,
  nextCourseId,
  // 课程进度
  getCourseProgress,
  getProgressByUid,
  getAllProgress,
  addHeartbeat,
  saveVideoProgress,
  getLatestResult,
  // 回收站
  loadRecycleBin,
  addToRecycleBin,
  restoreFromRecycleBin,
  deleteRecycleBinItem,
  cleanupExpiredRecycleBin,
  getRecycleBinItemCount,
  // 课程互动
  getCourseSocial,
  setCourseLike,
  addCourseComment,
  // 资质申请
  createApplication,
  getLatestApplication,
  hasActiveApplication,
  loadApplications,
  reviewApplication,
  getQualificationGrant,
  syncQualificationGrants,
  // 迁移
  migrateFromJSON
};
