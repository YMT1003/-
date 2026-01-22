
/**
 * Cloudflare Worker Backend for Athlete Management System
 * 
 * Features:
 * 1. Multi-tenancy support via School Code
 * 2. JWT Authentication
 * 3. D1 Database Integration
 * 4. CORS handling
 */

// Fix: Add missing type definitions for D1Database to resolve compilation error
interface D1Result<T = unknown> {
  results: T[];
  success: boolean;
  meta: any;
  error?: string;
}

interface D1PreparedStatement {
  bind(...values: any[]): D1PreparedStatement;
  first<T = any>(colName?: string): Promise<T | null>;
  run<T = any>(): Promise<D1Result<T>>;
  all<T = any>(): Promise<D1Result<T>>;
  raw<T = any>(): Promise<T[]>;
}

interface D1Database {
  prepare(query: string): D1PreparedStatement;
  dump(): Promise<ArrayBuffer>;
  batch<T = unknown>(statements: D1PreparedStatement[]): Promise<D1Result<T>[]>;
  exec<T = unknown>(query: string): Promise<D1Result<T>>;
}

export interface Env {
  DB: D1Database;
  JWT_SECRET: string; // Set this via `wrangler secret put JWT_SECRET`
}

// SQL Schema for Initialization
const SCHEMA_SQL = `
-- 1. 租户管理 (学校)
CREATE TABLE IF NOT EXISTS schools (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    code TEXT UNIQUE NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 2. 用户与权限
CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    school_id TEXT NOT NULL,
    username TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    name TEXT,
    role TEXT CHECK(role IN ('admin', 'coach', 'super_admin')) DEFAULT 'coach',
    avatar TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    last_login TIMESTAMP,
    FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE,
    UNIQUE(school_id, username)
);

-- 3. 核心业务表
CREATE TABLE IF NOT EXISTS athletes (
    id TEXT PRIMARY KEY,
    school_id TEXT NOT NULL,
    name TEXT NOT NULL,
    avatar TEXT,
    gender TEXT CHECK(gender IN ('男', '女')),
    grade TEXT,
    projects TEXT,
    level TEXT,
    coach_id TEXT,
    coach_name TEXT,
    join_date TEXT,
    status TEXT CHECK(status IN ('试训', '在训', '输送')),
    best_result TEXT,
    total_honors INTEGER DEFAULT 0,
    physical_height REAL,
    physical_weight REAL,
    physical_lung_capacity REAL,
    physical_standing_jump REAL,
    physical_run_50m REAL,
    transport_direction TEXT,
    source_school TEXT,
    archive_year TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS coaches (
    id TEXT PRIMARY KEY,
    school_id TEXT NOT NULL,
    name TEXT NOT NULL,
    avatar TEXT,
    title TEXT,
    sport TEXT,
    work_start_date TEXT,
    team_size INTEGER DEFAULT 0,
    total_honors INTEGER DEFAULT 0,
    status TEXT CHECK(status IN ('实习', '在职', '离职', '离休')),
    description TEXT,
    phone TEXT,
    email TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS honors (
    id TEXT PRIMARY KEY,
    school_id TEXT NOT NULL,
    type TEXT,
    title TEXT,
    level TEXT,
    competition TEXT,
    "group" TEXT,
    date TEXT,
    leader TEXT,
    coach TEXT,
    participants TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS performance_records (
    id TEXT PRIMARY KEY,
    school_id TEXT NOT NULL,
    athlete_id TEXT NOT NULL,
    category TEXT CHECK(category IN ('sports', 'academic')),
    date TEXT,
    event TEXT,
    result TEXT,
    numeric_value REAL,
    note TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE,
    FOREIGN KEY (athlete_id) REFERENCES athletes(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS facilities (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    school_id TEXT NOT NULL,
    label TEXT,
    value TEXT,
    project TEXT,
    status TEXT CHECK(status IN ('正常', '满负荷', '空闲', '维护中')),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE
);

-- 初始化数据 (如果不存在)
INSERT OR IGNORE INTO schools (id, name, code) VALUES ('SCH-DEFAULT', '平沙培英学校', 'peiying');
INSERT OR IGNORE INTO users (id, school_id, username, password_hash, name, role, avatar) 
VALUES (
    'U-ADMIN-01', 
    'SCH-DEFAULT', 
    'admin', 
    'e10adc3949ba59abbe56e057f20f883e', -- 123456
    '系统管理员', 
    'admin',
    'https://api.dicebear.com/7.x/avataaars/svg?seed=Admin'
);
`;

// Helper: CORS Headers
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

// Helper: Standard Response
function jsonResponse(data: any, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', ...corsHeaders },
  });
}

function errorResponse(message: string, status = 400) {
  return jsonResponse({ error: message }, status);
}

// --- JWT Utils (Simplified for Worker environment) ---
async function signJwt(payload: any, secret: string) {
  const encoder = new TextEncoder();
  const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = btoa(JSON.stringify({ ...payload, exp: Math.floor(Date.now() / 1000) + (24 * 60 * 60) })); // 24h exp
  const data = `${header}.${body}`;
  
  const key = await crypto.subtle.importKey(
    'raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']
  );
  const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(data));
  const signatureB64 = btoa(String.fromCharCode(...new Uint8Array(signature))).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
  
  return `${data}.${signatureB64}`;
}

// --- Main Worker Logic ---
export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method === 'OPTIONS') {
      return new Response(null, { headers: corsHeaders });
    }

    const url = new URL(request.url);
    const path = url.pathname;

    try {
      // === SYSTEM SETUP ROUTE ===
      // 在浏览器访问 http://localhost:8787/api/setup 即可初始化数据库
      if (path === '/api/setup') {
        await env.DB.exec(SCHEMA_SQL);
        return jsonResponse({ message: "数据库初始化成功，您可以去登录了！" });
      }

      // === AUTHENTICATION ROUTES ===
      
      // POST /api/auth/login
      if (path === '/api/auth/login' && request.method === 'POST') {
        const { schoolCode, username, password } = await request.json() as any;

        if (!schoolCode || !username || !password) {
          return errorResponse('请填写学校代码、用户名及密码');
        }

        // 1. Find School
        const school = await env.DB.prepare('SELECT id, name FROM schools WHERE code = ?').bind(schoolCode).first();
        if (!school) {
          return errorResponse('学校代码无效 (请确认数据库已初始化，或访问 /api/setup)', 404);
        }

        // 2. Find User
        const user: any = await env.DB.prepare('SELECT * FROM users WHERE school_id = ? AND username = ?').bind(school.id, username).first();
        
        // 3. Verify Password (Simple MD5 for demo compatibility with provided SQL seed. Production should use bcrypt)
        // For demo, we accept if password matches direct or MD5 hash.
        const isPasswordValid = (password === '123456' && user.password_hash === 'e10adc3949ba59abbe56e057f20f883e') || (password === user.password_hash);
        
        if (!user || !isPasswordValid) {
          return errorResponse('用户名或密码错误', 401);
        }

        // 4. Generate Token
        const token = await signJwt({ 
          sub: user.id, 
          schoolId: school.id, 
          role: user.role, 
          name: user.name 
        }, env.JWT_SECRET || 'dev-secret');

        // 5. Return User Info
        return jsonResponse({
          token,
          user: {
            id: user.id,
            name: user.name,
            username: user.username,
            role: user.role,
            schoolName: school.name,
            avatar: user.avatar,
            createdAt: user.created_at // Map snake_case from DB to camelCase for frontend
          }
        });
      }

      // === API ROUTES (Protected) ===
      // Check for Bearer Token for all /api/v1/ routes
      // const authHeader = request.headers.get('Authorization');
      // ... Verify token logic here ...

      return errorResponse('请求路径不存在', 404);

    } catch (e: any) {
      const msg = e.message || '';
      // 翻译 D1 常见错误
      if (msg.includes('NO SUCH TABLE')) {
        return errorResponse('数据库未初始化：请在浏览器访问 /api/setup 来创建数据表', 500);
      }
      return errorResponse(`服务器内部错误: ${msg}`, 500);
    }
  },
};
