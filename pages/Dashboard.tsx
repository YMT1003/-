
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { AreaChart, Area, XAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { Trophy, Medal, Star, TrendingUp, MapPin, Layers, Loader2, AlertTriangle, RefreshCcw, Crown, ArrowRight, User, ShieldCheck, Award, ChevronDown, Pause, Play, ChevronRight, Check, BarChart3 } from 'lucide-react';
import { View, NavigationPayload } from '../App';
import { UserRole, HonorRecord, Coach, Facility, Athlete, PerformanceRecord, ATHLETICS_CATEGORIES, SPORTS_LIST } from '../types';
import { DB } from '../services/db';

// --- Helper for sorting ---
const getAthleticsType = (event: string) => {
  if (ATHLETICS_CATEGORIES.SHORT_HURDLES.includes(event)) return 'track'; // Time: Lower is better
  if (ATHLETICS_CATEGORIES.MIDDLE_LONG.includes(event)) return 'track';
  if (ATHLETICS_CATEGORIES.JUMPS.includes(event)) return 'field'; // Distance/Height: Higher is better
  if (ATHLETICS_CATEGORIES.THROWS.includes(event)) return 'field';
  return 'other'; // Rank: Lower is better (usually)
};

interface StatBoxProps {
  label: string;
  value: number;
  subValue?: string;
  icon: React.ComponentType<{ size?: number | string; className?: string }>;
  color: string;
  onClick?: () => void;
}

const StatBox: React.FC<StatBoxProps> = ({ label, value, subValue, icon: Icon, color, onClick }) => (
  <div 
    onClick={onClick}
    className="bg-white p-3.5 rounded-2xl border border-gray-100 shadow-sm flex items-center justify-between cursor-pointer hover:shadow-md hover:-translate-y-0.5 transition-all"
  >
    <div>
      <p className="text-gray-400 text-[10px] font-black uppercase tracking-widest mb-1">{label}</p>
      <h3 className="text-2xl font-black text-gray-900 tracking-tight leading-none">{value}</h3>
      {subValue && <p className="text-[9px] text-primary font-bold mt-1 flex items-center gap-1"><TrendingUp size={10}/> {subValue}</p>}
    </div>
    <div className={`p-2.5 rounded-xl ${color} bg-opacity-10 text-opacity-100`}>
      <Icon size={20} className={color.replace('bg-', 'text-')} />
    </div>
  </div>
);

interface DashboardProps {
  onNavigate: (payload: View | NavigationPayload) => void;
  role: UserRole;
}

export const Dashboard: React.FC<DashboardProps> = ({ onNavigate, role }) => {
  const [honors, setHonors] = useState<HonorRecord[]>([]);
  const [coaches, setCoaches] = useState<Coach[]>([]);
  const [athletes, setAthletes] = useState<Athlete[]>([]);
  const [facilities, setFacilities] = useState<Facility[]>([]);
  const [records, setRecords] = useState<PerformanceRecord[]>([]);
  
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Leaderboard Carousel State
  const [currentProjectIndex, setCurrentProjectIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const fetchData = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [dbHonors, dbCoaches, dbFacilities, dbAthletes, dbRecords] = await Promise.all([
        DB.getHonors(),
        DB.getCoaches(),
        DB.getFacilities(),
        DB.getAthletes(),
        DB.getPerformanceRecords() // Fetch performance records for leaderboard
      ]);
      setHonors(dbHonors);
      setCoaches(dbCoaches);
      setFacilities(dbFacilities);
      setAthletes(dbAthletes);
      setRecords(dbRecords);
    } catch (err) {
      console.error("Dashboard fetch error:", err);
      setError("无法加载仪表盘数据，请检查连接。");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // --- Logic 1: Filter Projects with Data ---
  // Only include projects that actually have records with numeric values
  const activeProjects = useMemo(() => {
    if (records.length === 0) return [];
    
    // Create a Set of event names that have at least one valid record
    const validEvents = new Set(
        records
        .filter(r => r.numericValue !== undefined && r.numericValue > 0)
        .map(r => r.event)
    );

    // Filter the master SPORTS_LIST to maintain order, but only keep valid ones
    return SPORTS_LIST.filter(sport => validEvents.has(sport));
  }, [records]);

  // Determine current project based on active list
  const currentProject = useMemo(() => {
      if (activeProjects.length === 0) return '';
      // Ensure index is within bounds (e.g. if data changed)
      const safeIndex = currentProjectIndex % activeProjects.length;
      return activeProjects[safeIndex];
  }, [activeProjects, currentProjectIndex]);

  // --- Logic 2: Smart Auto-play ---
  useEffect(() => {
    let interval: ReturnType<typeof setInterval>;
    
    // Only auto-play if we have active projects and not paused
    if (!isPaused && !isDropdownOpen && activeProjects.length > 0) {
        interval = setInterval(() => {
            setCurrentProjectIndex(prev => (prev + 1) % activeProjects.length);
        }, 5000); // 5 seconds per slide
    }
    return () => clearInterval(interval);
  }, [isPaused, isDropdownOpen, activeProjects]);


  const stats = useMemo(() => {
    return {
      total: honors.length,
      national: honors.filter(h => h.level === '国家级').length,
      provincial: honors.filter(h => h.level === '省级').length,
      city: honors.filter(h => h.level === '市级').length,
      district: honors.filter(h => h.level === '区级' || h.level === '校级').length,
    };
  }, [honors]);

  // Chart Data: Annual Honors Trend
  const dynamicYearlyData = useMemo(() => {
    const yearsMap: Record<string, number> = {};
    const currentYear = new Date().getFullYear();
    
    for(let i = 4; i >= 0; i--) {
        yearsMap[String(currentYear - i)] = 0;
    }

    honors.forEach(h => {
        const year = h.date.split('-')[0];
        if (yearsMap[year] !== undefined) {
            yearsMap[year]++;
        } else if (parseInt(year) > currentYear - 5) {
            yearsMap[year] = (yearsMap[year] || 0) + 1;
        }
    });

    return Object.keys(yearsMap).sort().map(year => ({
        name: year,
        value: yearsMap[year]
    }));
  }, [honors]);

  // Leaderboard Logic: Get Top 6 for selected project
  const topPerformers = useMemo(() => {
    if (!currentProject) return [];

    const projectRecords = records.filter(r => r.event === currentProject && r.numericValue && r.numericValue > 0);
    
    // Sort logic
    const type = getAthleticsType(currentProject);
    const sorted = [...projectRecords].sort((a, b) => {
        if (type === 'track' || type === 'other') return a.numericValue! - b.numericValue!; // Ascending for time/rank
        return b.numericValue! - a.numericValue!; // Descending for distance
    });

    // Deduplicate by Athlete (Keep best PB)
    const seenAthletes = new Set();
    const uniqueBest = [];
    for (const rec of sorted) {
        if (!seenAthletes.has(rec.athleteId)) {
            seenAthletes.add(rec.athleteId);
            const athleteInfo = athletes.find(a => a.id === rec.athleteId);
            if (athleteInfo) {
                uniqueBest.push({ ...rec, athlete: athleteInfo });
            }
        }
        if (uniqueBest.length >= 6) break; // Fetch up to 6
    }
    return uniqueBest;
  }, [records, currentProject, athletes]);

  // Assign positions for visual podium (2nd, 1st, 3rd)
  const podiumData = useMemo(() => {
      // Ensure we have 3 slots for the podium logic, even if empty
      const top3 = topPerformers.slice(0, 3);
      const padded = [...top3];
      while(padded.length < 3) padded.push(undefined as any);

      const p1 = padded[0];
      const p2 = padded[1];
      const p3 = padded[2];
      return [p2, p1, p3]; // Left(2), Center(1), Right(3)
  }, [topPerformers]);

  // List data for 4-6
  const rankingListData = useMemo(() => {
      return topPerformers.slice(3, 6);
  }, [topPerformers]);

  if (isLoading) {
     return (
       <div className="h-full flex flex-col items-center justify-center text-gray-300 gap-4 pt-20">
         <Loader2 className="animate-spin" size={40} />
         <p className="text-sm font-black uppercase tracking-widest">加载仪表盘数据...</p>
       </div>
     );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center h-[60vh] text-center p-8 animate-fade-in">
        <div className="bg-red-50 p-6 rounded-full mb-4 text-red-500">
          <AlertTriangle size={48} />
        </div>
        <h3 className="text-xl font-black text-gray-900 mb-2">加载失败</h3>
        <p className="text-gray-500 mb-6">{error}</p>
        <button 
          onClick={fetchData}
          className="flex items-center gap-2 px-6 py-3 bg-primary text-white rounded-2xl font-bold hover:bg-primary-dark transition-colors"
        >
          <RefreshCcw size={18} /> 重试
        </button>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-4 animate-fade-in pb-20">
      {/* Inject Styles for Animations */}
      <style>{`
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(4px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .animate-fade-in {
          animation: fadeIn 0.4s ease-out forwards;
        }
        @keyframes slideInRight {
          from { opacity: 0; transform: translateX(10px); }
          to { opacity: 1; transform: translateX(0); }
        }
        .animate-slide-in-right {
          animation: slideInRight 0.3s ease-out forwards;
        }
        @keyframes bounceSlow {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-3px); }
        }
        .animate-bounce-slow {
          animation: bounceSlow 2s infinite ease-in-out;
        }
      `}</style>

      <header className="mb-8">
        <h2 className="text-2xl font-black text-gray-900 tracking-tight">首页统筹</h2>
        <p className="text-gray-500 text-xs">实时监控各项运动训练与竞技发展数据。</p>
      </header>

      {/* Stats Row (Top) - Compact Grid */}
      <section className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          <StatBox onClick={() => onNavigate('honors')} label="荣誉总数" value={stats.total} subValue="最近更新" icon={Trophy} color="bg-primary" />
          <StatBox onClick={() => onNavigate('honors')} label="国家级" value={stats.national} subValue="最高级别" icon={Star} color="bg-red-500" />
          <StatBox onClick={() => onNavigate('honors')} label="省级" value={stats.provincial} subValue="中坚力量" icon={Medal} color="bg-orange-500" />
          <StatBox onClick={() => onNavigate('honors')} label="市级" value={stats.city} icon={Medal} color="bg-blue-500" />
          <StatBox onClick={() => onNavigate('honors')} label="区/校级" value={stats.district} icon={Layers} color="bg-gray-500" />
      </section>

      {/* MAIN CONTENT GRID */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
         
         {/* LEFT COLUMN: Trend + Leaderboard (Vertical Flex) */}
         <div className="lg:col-span-2 flex flex-col gap-4">
            
            {/* 1. Annual Growth Trend */}
            <div 
                className="bg-white rounded-[24px] border border-gray-100 shadow-sm p-5 flex flex-col relative overflow-hidden cursor-pointer hover:shadow-md transition-all h-[300px]" 
                onClick={() => onNavigate('honors')}
            >
                <div className="absolute top-0 right-0 size-64 bg-primary/5 rounded-full blur-[80px] -translate-y-1/2 translate-x-1/2 pointer-events-none"></div>
                <div className="flex items-center justify-between mb-4 relative z-10 shrink-0">
                    <div>
                        <h3 className="text-lg font-black text-gray-900">年度增长趋势</h3>
                        <p className="text-gray-400 text-[10px] font-bold mt-0.5">过去5年荣誉获取情况</p>
                    </div>
                    <div className="bg-gray-50 p-1.5 rounded-xl text-gray-400"><TrendingUp size={16} /></div>
                </div>
                <div className="flex-1 min-h-0 relative z-10">
                    {honors.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={dynamicYearlyData}>
                        <defs>
                        <linearGradient id="colorVal" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#1fadad" stopOpacity={0.2}/>
                            <stop offset="95%" stopColor="#1fadad" stopOpacity={0}/>
                        </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f3f4f6" />
                        <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fill: '#9ca3af', fontSize: 10, fontWeight: 600}} dy={10} />
                        <Tooltip cursor={{stroke: '#1fadad', strokeWidth: 1, strokeDasharray: '4 4'}} contentStyle={{borderRadius: '12px', border: 'none', boxShadow: '0 10px 20px -5px rgba(0,0,0,0.1)', fontFamily: 'inherit', fontSize: '12px'}} />
                        <Area type="monotone" dataKey="value" stroke="#1fadad" strokeWidth={3} fillOpacity={1} fill="url(#colorVal)" />
                    </AreaChart>
                    </ResponsiveContainer>
                    ) : (
                    <div className="h-full flex flex-col items-center justify-center text-gray-300 border-2 border-dashed border-gray-50 rounded-2xl">
                        <TrendingUp size={24} className="opacity-20 mb-2" />
                        <p className="text-[10px] font-bold uppercase tracking-widest">暂无趋势数据</p>
                    </div>
                    )}
                </div>
            </div>

            {/* 2. Leaderboard (Bottom) - Auto Carousel with Data Filtering */}
            <div 
                className="bg-white rounded-[24px] border border-gray-100 shadow-sm p-5 relative flex flex-col h-[240px] z-20"
                onMouseEnter={() => setIsPaused(true)}
                onMouseLeave={() => setIsPaused(false)}
            >
                {/* Header with Project Switcher */}
                <div className="flex items-center justify-between mb-0.5 shrink-0 relative z-30">
                    <h3 className="text-lg font-black text-gray-900 flex items-center gap-2">
                        项目排行榜 
                        {isPaused && !isDropdownOpen && activeProjects.length > 0 && <span className="text-[9px] font-bold bg-gray-100 text-gray-400 px-1.5 py-0.5 rounded-md flex items-center gap-1"><Pause size={8} fill="currentColor" /> 暂停中</span>}
                    </h3>
                    
                    {/* Compact Dropdown Selector - Only shows Active Projects */}
                    {activeProjects.length > 0 && (
                        <div className="relative" ref={dropdownRef}>
                            <button 
                                onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                                className="flex items-center gap-1.5 bg-gray-50 hover:bg-gray-100 text-gray-700 px-3 py-1.5 rounded-xl transition-all border border-transparent hover:border-gray-200"
                            >
                                <span className="text-xs font-black">{currentProject}</span>
                                <ChevronDown size={14} className={`transition-transform duration-200 ${isDropdownOpen ? 'rotate-180' : ''}`} />
                            </button>
                            
                            {isDropdownOpen && (
                                <div className="absolute top-full right-0 mt-2 w-48 bg-white rounded-xl shadow-xl border border-gray-100 max-h-64 overflow-y-auto no-scrollbar z-50 animate-fade-in p-1">
                                    {activeProjects.map((sport, index) => (
                                        <div 
                                            key={sport}
                                            onClick={() => {
                                                setCurrentProjectIndex(index);
                                                setIsDropdownOpen(false);
                                            }}
                                            className={`px-3 py-2 rounded-lg text-xs font-bold cursor-pointer transition-colors flex items-center justify-between ${
                                                currentProject === sport 
                                                ? 'bg-primary/5 text-primary' 
                                                : 'text-gray-600 hover:bg-gray-50'
                                            }`}
                                        >
                                            {sport}
                                            {currentProject === sport && <Check size={12} />}
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}
                </div>

                {/* Content Area */}
                {activeProjects.length > 0 ? (
                    <div key={currentProject} className="flex-1 flex gap-2 min-h-0 animate-fade-in">
                        {/* Left: Podium (60%) */}
                        <div className="w-[60%] flex justify-center items-end h-full pb-0 px-1">
                            {podiumData.map((data, index) => {
                                const rank = index === 1 ? 1 : index === 0 ? 2 : 3;
                                const isCenter = rank === 1;
                                
                                // Dynamic Step Styles
                                let stepHeight = 'h-[40px]';
                                let stepColor = 'bg-gray-50 border-gray-100';
                                let rankBadgeColor = 'bg-gray-400';

                                if (rank === 1) {
                                    stepHeight = 'h-[100px]'; // Tallest
                                    stepColor = 'bg-gradient-to-t from-teal-50/80 to-white border-teal-100/50';
                                    rankBadgeColor = 'bg-primary';
                                } else if (rank === 2) {
                                    stepHeight = 'h-[70px]'; // Medium
                                    stepColor = 'bg-gradient-to-t from-blue-50/80 to-white border-blue-100/50';
                                    rankBadgeColor = 'bg-blue-400';
                                } else {
                                    stepHeight = 'h-[45px]'; // Lowest
                                    stepColor = 'bg-gradient-to-t from-orange-50/50 to-white border-orange-100/50';
                                    rankBadgeColor = 'bg-orange-400';
                                }
                                
                                if (!data) {
                                    return (
                                        <div key={index} className="flex flex-col items-center justify-end w-1/3 h-full">
                                            <div className={`w-[90%] ${stepHeight} rounded-t-2xl border-t border-x mx-1 bg-gray-50/30 border-gray-100/50`}></div>
                                        </div>
                                    );
                                }

                                return (
                                    <div key={data.id} onClick={() => onNavigate('performance')} className="flex flex-col items-center justify-end w-1/3 group cursor-pointer h-full relative">
                                        <div className={`relative z-10 flex flex-col items-center transition-transform duration-300 group-hover:-translate-y-2 mb-[-12px]`}>
                                            {isCenter && <Crown size={20} className="text-yellow-400 mb-1 drop-shadow-sm animate-bounce-slow" fill="currentColor" />}
                                            <div className="relative">
                                                <div className={`rounded-full p-0.5 bg-white shadow-md ${isCenter ? 'size-14 ring-2 ring-primary/20' : 'size-11 ring-1 ring-gray-100'}`}>
                                                    <img src={data.athlete.avatar} alt={data.athlete.name} className="size-full rounded-full object-cover" />
                                                </div>
                                                <div className={`absolute -bottom-1 -right-1 size-4 rounded-full flex items-center justify-center text-[9px] font-black text-white shadow border border-white ${rankBadgeColor}`}>
                                                    {rank}
                                                </div>
                                            </div>
                                        </div>
                                        <div className={`w-[95%] rounded-t-2xl border-t border-x shadow-[0_-4px_10px_-4px_rgba(0,0,0,0.03)] flex flex-col items-center justify-start pt-5 pb-1 ${stepHeight} ${stepColor}`}>
                                            <div className="flex flex-col items-center gap-0.5 px-1 w-full animate-fade-in">
                                                <span className="text-[10px] font-bold text-gray-700 truncate w-full text-center leading-tight">
                                                    {data.athlete.name}
                                                </span>
                                                <span className="text-[11px] font-black text-primary leading-none mt-0.5">
                                                    {data.result}
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>

                        {/* Right: Rank 4-6 List (40%) */}
                        <div className="w-[40%] flex flex-col pl-3 border-l border-gray-100">
                            <h4 className="text-[9px] font-bold text-gray-300 mb-2 uppercase tracking-widest shrink-0 flex items-center justify-between">
                                <span>排名 4-6</span>
                            </h4>
                            <div className="space-y-2 overflow-y-auto no-scrollbar flex-1">
                                {rankingListData.length > 0 ? rankingListData.map((data, i) => (
                                    <div key={data.id} onClick={() => onNavigate('performance')} className="flex items-center justify-between p-2 bg-gray-50 rounded-xl group cursor-pointer hover:bg-gray-100 transition-colors animate-slide-in-right" style={{animationDelay: `${i * 100}ms`}}>
                                        <div className="flex items-center gap-2 min-w-0">
                                            <span className="text-[10px] font-black text-gray-300 w-3 text-center">{i + 4}</span>
                                            <img src={data.athlete.avatar} className="size-5 rounded-full object-cover border border-white shadow-sm" alt="avt" />
                                            <span className="text-[10px] font-bold text-gray-700 truncate">{data.athlete.name}</span>
                                        </div>
                                        <span className="text-[10px] font-black text-primary ml-1">{data.result}</span>
                                    </div>
                                )) : (
                                    <div className="text-[9px] text-gray-300 text-center py-4 flex flex-col items-center justify-center h-full">
                                        <span>无更多数据</span>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                ) : (
                    // --- No Data Placeholder ---
                    <div className="flex-1 flex flex-col items-center justify-center bg-gray-50 rounded-xl border border-dashed border-gray-200 mx-2 mb-2">
                        <div className="bg-white p-3 rounded-full mb-3 shadow-sm">
                            <BarChart3 size={24} className="text-gray-300" />
                        </div>
                        <p className="text-xs font-bold text-gray-400">暂无有效赛事数据</p>
                        <p className="text-[9px] text-gray-300 mt-1">请在成绩追踪中录入数据</p>
                    </div>
                )}

                <div className="mt-auto pt-2 border-t border-gray-50 text-center shrink-0">
                    <button onClick={() => onNavigate('performance')} className="text-[9px] font-bold text-gray-400 hover:text-primary transition-colors flex items-center justify-center gap-1 mx-auto">
                        查看完整排名 <ArrowRight size={10} />
                    </button>
                </div>
            </div>

         </div>

         {/* RIGHT COLUMN: Coach List (Full Height) */}
         <div className="lg:col-span-1 h-full">
             <div className="bg-white rounded-[24px] border border-gray-100 shadow-sm p-5 flex flex-col h-full min-h-[556px]"> 
                <div className="flex items-center justify-between mb-4 shrink-0">
                    <div>
                        <h3 className="text-lg font-black text-gray-900">教练员</h3>
                        <p className="text-gray-400 text-[10px] font-bold mt-0.5">精英师资团队</p>
                    </div>
                    <div className="bg-blue-50 p-1.5 rounded-xl text-blue-500"><ShieldCheck size={18} /></div>
                </div>
                <div className="flex-1 overflow-y-auto no-scrollbar space-y-3 pr-1">
                    {coaches.map(coach => {
                        const teamSize = athletes.filter(a => a.coachId === coach.id).length;
                        const honorCount = honors.filter(h => Array.isArray(h.coach) ? h.coach.includes(coach.name) : (h.coach as any).includes(coach.name)).length;
                        return (
                            <div key={coach.id} onClick={() => onNavigate({ view: 'coaches', targetId: coach.id })} className="flex items-center gap-3 p-2.5 rounded-2xl bg-gray-50 hover:bg-blue-50/50 hover:border-blue-100 border border-transparent transition-colors cursor-pointer group">
                                <img src={coach.avatar} className="size-10 rounded-xl object-cover border border-white shadow-sm" />
                                <div className="flex-1 min-w-0">
                                    <h4 className="text-sm font-black text-gray-900 group-hover:text-blue-600 transition-colors truncate">{coach.name}</h4>
                                    <p className="text-[9px] text-gray-400 font-bold truncate">{coach.sport} · {coach.title}</p>
                                </div>
                                <div className="flex flex-col items-end gap-1">
                                    <div className="flex items-center gap-1 bg-white px-1.5 py-0.5 rounded-md border border-gray-100 shadow-sm">
                                        <User size={10} className="text-gray-400" />
                                        <span className="text-[9px] font-black text-gray-600">{teamSize}</span>
                                    </div>
                                    <div className="flex items-center gap-1 bg-white px-1.5 py-0.5 rounded-md border border-gray-100 shadow-sm">
                                        <Award size={10} className="text-yellow-500" />
                                        <span className="text-[9px] font-black text-yellow-600">{honorCount}</span>
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                    {coaches.length === 0 && (
                        <div className="text-center py-20 text-gray-300 text-xs font-bold flex flex-col items-center">
                            <ShieldCheck size={32} className="opacity-20 mb-2" />
                            暂无教练数据
                        </div>
                    )}
                </div>
                <div className="mt-auto pt-4 border-t border-gray-50 text-center shrink-0">
                    <button onClick={() => onNavigate('coaches')} className="text-[9px] font-bold text-gray-400 hover:text-primary transition-colors flex items-center justify-center gap-1 mx-auto">
                        管理全部师资 <ArrowRight size={10} />
                    </button>
                </div>
             </div>
         </div>
      </div>

      {/* BOTTOM SECTION: Venue Usage (Full Width) */}
      <div 
        className="bg-white rounded-[24px] border border-gray-100 shadow-sm p-5 flex flex-col cursor-pointer hover:shadow-md transition-all" 
        onClick={() => onNavigate('stats')}
      >
        <div className="flex items-center justify-between mb-4">
            <div>
                <h3 className="text-lg font-black text-gray-900">场馆情况</h3>
                <p className="text-gray-400 text-[10px] font-bold mt-0.5">实时资源状态概览</p>
            </div>
            <div className="bg-green-50 p-1.5 rounded-xl text-green-500"><MapPin size={18} /></div>
        </div>
        
        {/* Horizontal Grid Layout for Venues */}
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3">
            {facilities.length > 0 ? facilities.map((f, i) => (
                <div key={i} className="flex flex-col p-3 rounded-2xl bg-gray-50 hover:bg-gray-100 transition-colors group border border-transparent hover:border-gray-200">
                    <div className="flex items-center justify-between mb-2">
                        <div className={`size-2 rounded-full ring-2 ${
                            f.status === '满负荷' ? 'bg-red-500 ring-red-100' : 
                            f.status === '空闲' ? 'bg-green-500 ring-green-100' : 
                            'bg-blue-500 ring-blue-100'
                        }`}></div>
                        <span className={`text-[9px] font-black px-1.5 py-0.5 rounded ${
                            f.status === '满负荷' ? 'bg-red-100 text-red-600' : 
                            f.status === '空闲' ? 'bg-green-100 text-green-600' : 
                            'bg-blue-100 text-blue-600'
                        }`}>{f.status}</span>
                    </div>
                    <p className="text-sm font-black text-gray-900 group-hover:text-primary transition-colors truncate">{f.label}</p>
                    <p className="text-[9px] text-gray-400 font-bold mt-0.5 truncate">{f.project}</p>
                    <div className="mt-2 text-[10px] font-bold text-gray-800 flex items-center gap-1">
                        <Layers size={10} className="text-gray-400" /> {f.value}
                    </div>
                </div>
            )) : (
                <div className="col-span-full py-6 text-center text-gray-300 flex flex-col items-center">
                    <MapPin size={20} className="opacity-20 mb-1" />
                    <span className="text-[10px] font-bold uppercase">无数据</span>
                </div>
            )}
        </div>
        
        <div className="mt-4 pt-3 border-t border-gray-50 text-center">
            <span className="text-[9px] font-bold text-gray-400 flex items-center justify-center gap-1 mx-auto">
                共监控 {facilities.length} 个运动设施节点
            </span>
        </div>
      </div>
    </div>
  );
};
