
export type HonorLevel = '国家级' | '省级' | '市级' | '区级' | '校级';
export type AthleteStatus = '试训' | '在训' | '输送';
export type CoachStatus = '实习' | '在职' | '离职' | '离休';
export type AthleteLevel = '国际级运动健将' | '运动健将' | '一级运动员' | '二级运动员' | '三级运动员' | '无等级';
export type UserRole = 'admin' | 'coach';

// Updated Sports List: Athletics (Runs, Jumps, Throws) FIRST, then Ball Games
export const SPORTS_LIST = [
  // --- 田径类 (优先) ---
  '100米', '200米', '400米', 
  '100米栏', '110米栏', '400米栏',
  '800米', '1500米',
  '跳高', '跳远', '三级跳远',
  '铅球', '标枪',
  // --- 球类 (后置) ---
  '足球', '排球', '羽毛球', '匹克球', '网球', '乒乓球'
];

// Specific Project List for Coaches
export const COACH_PROJECT_LIST = [
  '田径-短跨跑',
  '田径中长跑',
  '田径跳类',
  '田径投掷类',
  '足球', 
  '排球', 
  '羽毛球', 
  '匹克球', 
  '网球', 
  '乒乓球'
];

export const ATHLETICS_CATEGORIES = {
  SHORT_HURDLES: ['100米', '200米', '400米', '100米栏', '110米栏', '400米栏'],
  MIDDLE_LONG: ['800米', '1500米'],
  JUMPS: ['跳高', '跳远', '三级跳远'],
  THROWS: ['铅球', '标枪']
};

export const ACADEMIC_SUBJECTS = ['语文', '数学', '外语', '历史', '物理', '地理', '生物', '道法'];

export const ATHLETE_LEVELS: AthleteLevel[] = [
  '国际级运动健将', '运动健将', '一级运动员', '二级运动员', '三级运动员', '无等级'
];

export interface UserAccount {
  id: string;
  username: string;
  password: string;
  name: string;
  role: UserRole;
  createdAt: string;
  lastLogin?: string;
}

export interface PhysicalStats {
  height: number;
  weight: number;
  lungCapacity: number;
  standingJump: number;
  run50m: number;
}

export interface Athlete {
  id: string;
  name: string;
  avatar: string;
  gender: '男' | '女';
  grade: string;
  projects: string[]; // Changed from sport: string to projects: string[]
  level: AthleteLevel;
  coachId: string;
  coachName: string;
  joinDate: string;
  status: AthleteStatus;
  bestResult: string;
  totalHonors: number;
  physical: PhysicalStats;
  transportDirection?: string;
  sourceSchool?: string;
  archiveYear?: string; // Used for grouping transported athletes
}

export interface Coach {
  id: string;
  name: string;
  avatar: string;
  title: string;
  sport: string;
  workStartDate: string;
  teamSize: number;
  totalHonors: number;
  status: CoachStatus;
  description: string;
  phone?: string;
  email?: string;
}

export interface HonorRecord {
  id: string;
  type: '团体' | '运动员个人' | '教练员个人';
  title: string;
  level: HonorLevel;
  competition: string;
  group: string;
  date: string;
  leader: string;
  coach: string[]; // Changed from string to string[] for multiple coaches
  participants: string[];
}

export interface PerformanceRecord {
  id: string;
  athleteId: string;
  category: 'sports' | 'academic';
  date: string;
  event: string; // For Sports: Event Name. For Academic: Subject.
  result: string; // Display string, e.g., "10.5s" or "A"
  numericValue?: number; // For charting
  note?: string; // For Academic: Exam Name (e.g. Mid-term)
}

export interface Facility {
  id: number;
  label: string;
  value: string;
  project: string;
  status: '正常' | '满负荷' | '空闲' | '维护中';
}
