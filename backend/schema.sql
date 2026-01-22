
-- ==========================================
-- 1. 租户管理 (学校)
-- ==========================================
DROP TABLE IF EXISTS schools;
CREATE TABLE schools (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    code TEXT UNIQUE NOT NULL, -- 登录用的学校代码 (如: "peiying")
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ==========================================
-- 2. 用户与权限
-- ==========================================
DROP TABLE IF EXISTS users;
CREATE TABLE users (
    id TEXT PRIMARY KEY,
    school_id TEXT NOT NULL,
    username TEXT NOT NULL,
    password_hash TEXT NOT NULL, -- 生产环境请务必使用 bcrypt/argon2
    name TEXT,
    role TEXT CHECK(role IN ('admin', 'coach', 'super_admin')) DEFAULT 'coach',
    avatar TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    last_login TIMESTAMP,
    FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE,
    UNIQUE(school_id, username) -- 同一学校内用户名唯一
);

-- ==========================================
-- 3. 核心业务表
-- ==========================================

-- 运动员档案
DROP TABLE IF EXISTS athletes;
CREATE TABLE athletes (
    id TEXT PRIMARY KEY,
    school_id TEXT NOT NULL,
    name TEXT NOT NULL,
    avatar TEXT,
    gender TEXT CHECK(gender IN ('男', '女')),
    grade TEXT,
    projects TEXT, -- JSON Array: ["100米", "跳远"]
    level TEXT,
    coach_id TEXT,
    coach_name TEXT,
    join_date TEXT,
    status TEXT CHECK(status IN ('试训', '在训', '输送')),
    best_result TEXT,
    total_honors INTEGER DEFAULT 0,
    -- 物理素质 (JSON 也可以，但独立字段方便查询统计)
    physical_height REAL,
    physical_weight REAL,
    physical_lung_capacity REAL,
    physical_standing_jump REAL,
    physical_run_50m REAL,
    -- 输送信息
    transport_direction TEXT,
    source_school TEXT,
    archive_year TEXT,
    
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE
);

-- 教练员档案
DROP TABLE IF EXISTS coaches;
CREATE TABLE coaches (
    id TEXT PRIMARY KEY,
    school_id TEXT NOT NULL,
    name TEXT NOT NULL,
    avatar TEXT,
    title TEXT,
    sport TEXT,
    work_start_date TEXT,
    team_size INTEGER DEFAULT 0, -- 可以通过 count 查询动态计算，这里作为缓存字段
    total_honors INTEGER DEFAULT 0,
    status TEXT CHECK(status IN ('实习', '在职', '离职', '离休')),
    description TEXT,
    phone TEXT,
    email TEXT,
    
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE
);

-- 荣誉记录
DROP TABLE IF EXISTS honors;
CREATE TABLE honors (
    id TEXT PRIMARY KEY,
    school_id TEXT NOT NULL,
    type TEXT, -- '团体' | '运动员个人' | '教练员个人'
    title TEXT,
    level TEXT,
    competition TEXT,
    "group" TEXT, -- group 是 SQL 关键字，需转义
    date TEXT,
    leader TEXT,
    coach TEXT, -- JSON Array: ["张三", "李四"]
    participants TEXT, -- JSON Array: ["王五", "赵六"]
    
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE
);

-- 成绩追踪记录 (运动 + 文化)
DROP TABLE IF EXISTS performance_records;
CREATE TABLE performance_records (
    id TEXT PRIMARY KEY,
    school_id TEXT NOT NULL,
    athlete_id TEXT NOT NULL,
    category TEXT CHECK(category IN ('sports', 'academic')),
    date TEXT,
    event TEXT, -- 100米 或 语文
    result TEXT, -- 展示用字符串 "10.5s" 或 "A"
    numeric_value REAL, -- 排序绘图用数值
    note TEXT,
    
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE,
    FOREIGN KEY (athlete_id) REFERENCES athletes(id) ON DELETE CASCADE
);

-- 场地设施
DROP TABLE IF EXISTS facilities;
CREATE TABLE facilities (
    id INTEGER PRIMARY KEY AUTOINCREMENT, -- 前端用的是 number ID
    school_id TEXT NOT NULL,
    label TEXT,
    value TEXT, -- 如 "400m 标准跑道"
    project TEXT,
    status TEXT CHECK(status IN ('正常', '满负荷', '空闲', '维护中')),
    
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE
);

-- ==========================================
-- 4. 初始化种子数据 (演示用)
-- ==========================================

-- 创建一个默认学校
INSERT INTO schools (id, name, code) VALUES ('SCH-DEFAULT', '平沙培英学校', 'peiying');

-- 创建一个默认管理员 (密码是 123456 的 MD5，实际请用 bcrypt)
-- 注意：为了演示方便，这里预置一个用户
INSERT INTO users (id, school_id, username, password_hash, name, role, avatar) 
VALUES (
    'U-ADMIN-01', 
    'SCH-DEFAULT', 
    'admin', 
    'e10adc3949ba59abbe56e057f20f883e', -- 123456
    '系统管理员', 
    'admin',
    'https://api.dicebear.com/7.x/avataaars/svg?seed=Admin'
);
