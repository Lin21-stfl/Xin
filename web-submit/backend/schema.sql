-- 业务唯一性由数据库兜底，学生身份只同本班姓名绑定。
CREATE TABLE IF NOT EXISTS classes (
 id INTEGER PRIMARY KEY, name TEXT NOT NULL, invite_code TEXT UNIQUE NOT NULL CHECK(length(invite_code)=8),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS students (
 id INTEGER PRIMARY KEY, class_id INTEGER NOT NULL REFERENCES classes(id), name TEXT NOT NULL,
 token TEXT UNIQUE NOT NULL, client_id TEXT UNIQUE NOT NULL, joined_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(class_id,name)
);
CREATE TABLE IF NOT EXISTS assignments (
 id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, description TEXT NOT NULL, due_at TEXT,
 is_active INTEGER NOT NULL DEFAULT 1, is_practice INTEGER NOT NULL DEFAULT 0,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
INSERT OR IGNORE INTO assignments(id,title,description,is_practice) VALUES(0,'课堂练习','课堂即时练习，无需教师发布',1);
CREATE TABLE IF NOT EXISTS submissions (
 id INTEGER PRIMARY KEY AUTOINCREMENT, assignment_id INTEGER NOT NULL REFERENCES assignments(id),
 class_id INTEGER NOT NULL REFERENCES classes(id), student_id INTEGER NOT NULL REFERENCES students(id),
 student_name TEXT NOT NULL, html_content TEXT NOT NULL, assets TEXT NOT NULL DEFAULT '{}',
 check_result TEXT NOT NULL DEFAULT '[]', checker_version TEXT NOT NULL DEFAULT '1.0',
 grade TEXT NOT NULL DEFAULT '', comment TEXT NOT NULL DEFAULT '', return_reason TEXT NOT NULL DEFAULT '',
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','graded','returned')),
 submit_count INTEGER NOT NULL DEFAULT 1, submitted_at TEXT NOT NULL, updated_at TEXT NOT NULL,
 UNIQUE(student_id,assignment_id)
);
CREATE INDEX IF NOT EXISTS idx_sub_class ON submissions(class_id);
CREATE INDEX IF NOT EXISTS idx_sub_task ON submissions(assignment_id);
CREATE TABLE IF NOT EXISTS rate_limits (
 key TEXT PRIMARY KEY, attempts INTEGER NOT NULL DEFAULT 0, window_start INTEGER NOT NULL
);
