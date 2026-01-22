
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { 
  Search, Plus, BookOpen, Activity, 
  Trash2, User, AlertCircle, BarChart3, Upload, FileSpreadsheet, Download,
  ArrowUp, ArrowDown, Minus, Trophy, AlertTriangle, TrendingUp, Calendar, ChevronDown
} from 'lucide-react';
import { 
  XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, BarChart, Bar, Legend, LineChart, Line
} from 'recharts';
import * as XLSX from 'xlsx';
import { Athlete, PerformanceRecord, SPORTS_LIST, ATHLETICS_CATEGORIES, ACADEMIC_SUBJECTS } from '../types';
import { DB } from '../services/db';
import { Modal as AppModal, FormField } from '../components/UIComponents';

// --- Helper Functions ---

const getAthleticsType = (event: string) => {
  if (ATHLETICS_CATEGORIES.SHORT_HURDLES.includes(event)) return 'short_track';
  if (ATHLETICS_CATEGORIES.MIDDLE_LONG.includes(event)) return 'long_track';
  if (ATHLETICS_CATEGORIES.JUMPS.includes(event)) return 'jump';
  if (ATHLETICS_CATEGORIES.THROWS.includes(event)) return 'throw';
  return 'other';
};

// 格式化展示成绩
const formatPerformanceValue = (value: number, type: string) => {
  if (type === 'other') return `第 ${value} 名`;
  
  const isTime = type.includes('track');
  if (isTime) {
    if (value >= 60) {
      const mins = Math.floor(value / 60);
      const secs = (value % 60).toFixed(1);
      return `${mins}:${secs.padStart(4, '0')}`;
    }
    return `${value.toFixed(1)}s`;
  }
  // 距离类
  return `${value.toFixed(2)}m`;
};

const parseTimeResult = (result: string): number => {
  if (!result) return 0;
  const clean = String(result).replace(/s|秒/gi, '').trim();
  if (clean.includes(':')) {
    const parts = clean.split(':');
    if (parts.length === 2) {
      return parseFloat(parts[0]) * 60 + parseFloat(parts[1]);
    }
  }
  return parseFloat(clean) || 0;
};

const parseDistanceResult = (result: string): number => {
  if (!result) return 0;
  const clean = String(result).replace(/m|米/gi, '').trim();
  return parseFloat(clean) || 0;
};

const parseRankResult = (result: string): number => {
  if (!result) return 0;
  const match = result.match(/\d+/);
  return match ? parseInt(match[0]) : 0;
};

const GRADE_MAP: Record<string, number> = { 'A': 95, 'B': 85, 'C': 75, 'D': 65, 'E': 55, 'F': 45 };
const SUBJECT_COLORS: Record<string, string> = {
  '语文': '#ef4444', '数学': '#3b82f6', '外语': '#8b5cf6', '历史': '#f59e0b',
  '物理': '#10b981', '地理': '#06b6d4', '生物': '#84cc16', '道法': '#6366f1'
};

export const PerformanceTracking: React.FC = () => {
  const [athletes, setAthletes] = useState<Athlete[]>([]);
  const [selectedAthleteId, setSelectedAthleteId] = useState<string | null>(null);
  const [selectedProject, setSelectedProject] = useState<string>(''); // New State for specific project filter
  const [records, setRecords] = useState<PerformanceRecord[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const [activeTab, setActiveTab] = useState<'sports' | 'academic'>('sports');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [itemToDelete, setItemToDelete] = useState<string | null>(null);
  const [modalCategory, setModalCategory] = useState<'sports' | 'academic'>('sports');
  const [formRecord, setFormRecord] = useState<Partial<PerformanceRecord>>({
    category: 'sports',
    date: new Date().toISOString().split('T')[0],
    event: '',
    result: '',
    numericValue: 0,
    note: ''
  });
  const [academicGrade, setAcademicGrade] = useState('A');
  const [academicExamName, setAcademicExamName] = useState('');

  const loadData = async () => {
    try {
      const [dbAthletes, dbRecords] = await Promise.all([
        DB.getAthletes(),
        DB.getPerformanceRecords()
      ]);
      setAthletes(dbAthletes);
      setRecords(dbRecords);
      
      if (!selectedAthleteId && dbAthletes.length > 0) {
        const sorted = [...dbAthletes].sort((a, b) => a.name.localeCompare(b.name));
        if (sorted.length > 0) setSelectedAthleteId(sorted[0].id);
      }
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const selectedAthlete = useMemo(() => 
    athletes.find(a => a.id === selectedAthleteId), 
  [athletes, selectedAthleteId]);

  // Effect: Update selectedProject when selectedAthlete changes
  useEffect(() => {
    if (selectedAthlete && selectedAthlete.projects.length > 0) {
        setSelectedProject(selectedAthlete.projects[0]);
    } else {
        setSelectedProject('');
    }
  }, [selectedAthlete]);

  const filteredAthletes = useMemo(() => {
    return athletes
      .filter(a => 
        a.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
        a.projects.some(p => p.includes(searchTerm))
      );
  }, [athletes, searchTerm]);

  // 获取排序后的记录（旧 -> 新），用于计算趋势
  const athleteRecords = useMemo(() => 
    records.filter(r => r.athleteId === selectedAthleteId).sort((a,b) => new Date(a.date).getTime() - new Date(b.date).getTime()), 
  [records, selectedAthleteId]);

  const sportsRecords = useMemo(() => athleteRecords.filter(r => r.category === 'sports'), [athleteRecords]);
  const academicRecords = useMemo(() => athleteRecords.filter(r => r.category === 'academic'), [athleteRecords]);

  // Filter sports records based on SELECTED PROJECT
  const currentProjectRecords = useMemo(() => {
      if (!selectedProject) return [];
      return sportsRecords.filter(r => r.event === selectedProject);
  }, [sportsRecords, selectedProject]);

  // 反转用于表格展示（新 -> 旧）- Now using filtered project records
  const currentProjectRecordsDesc = useMemo(() => [...currentProjectRecords].reverse(), [currentProjectRecords]);
  const academicRecordsDesc = useMemo(() => [...academicRecords].reverse(), [academicRecords]);

  // 运动成绩图表数据（Based on Selected Project）
  const sportsChartData = useMemo(() => {
    if (!selectedAthlete || !selectedProject || currentProjectRecords.length === 0) return [];
    
    // Only chart valid numeric values
    return currentProjectRecords
        .filter(r => r.numericValue && r.numericValue > 0)
        .map(r => ({
            date: r.date,
            value: r.numericValue,
            display: r.result,
            event: r.event
        }));
  }, [currentProjectRecords, selectedAthlete, selectedProject]);

  // 判断是否需要反转Y轴（时间越短越好，名次越小越好 -> 反转后视觉上越高代表越好）
  const isInverseChart = useMemo(() => {
    if (!selectedProject) return false;
    const type = getAthleticsType(selectedProject);
    // Track (time) and Other (rank) implies lower numeric value is better performance
    return type.includes('track') || type === 'other';
  }, [selectedProject]);

  const handleOpenAddModal = (category: 'sports' | 'academic') => {
      setModalCategory(category);
      setFormRecord({
        category: category,
        date: new Date().toISOString().split('T')[0],
        event: category === 'sports' ? (selectedProject || selectedAthlete?.projects[0] || '') : ACADEMIC_SUBJECTS[0],
        result: '',
        numericValue: 0,
        note: ''
      });
      setIsModalOpen(true);
  };

  const handleSaveRecord = async () => {
    if (!selectedAthleteId) return;
    
    let finalNumericValue = Number(formRecord.numericValue);
    let finalResult = formRecord.result;
    let finalEvent = formRecord.event!;
    let finalNote = formRecord.note;

    if (modalCategory === 'sports') {
      const type = getAthleticsType(finalEvent);
      if (type !== 'other') {
        if (type.includes('track')) {
          finalNumericValue = parseTimeResult(finalResult);
        } else {
          finalNumericValue = parseDistanceResult(finalResult);
        }
      } else {
        finalNumericValue = parseRankResult(finalResult);
      }
    } else {
      finalResult = academicGrade;
      finalNumericValue = GRADE_MAP[academicGrade];
      finalNote = academicExamName;
    }

    const newRecord: PerformanceRecord = {
      id: `P-${Date.now()}`,
      athleteId: selectedAthleteId,
      category: modalCategory,
      date: formRecord.date!,
      event: finalEvent,
      result: finalResult,
      numericValue: finalNumericValue || 0,
      note: finalNote
    };

    await DB.savePerformanceRecord(newRecord);
    setRecords(prev => [...prev, newRecord]);
    setIsModalOpen(false);
  };

  const handleDeleteRecord = (id: string) => {
    setItemToDelete(id);
  };

  const confirmDelete = async () => {
    if (itemToDelete) {
      await DB.deletePerformanceRecord(itemToDelete);
      setRecords(prev => prev.filter(r => r.id !== itemToDelete));
      setItemToDelete(null);
    }
  };

  // Updated stats based on Selected Project
  const sportsStats = useMemo(() => {
    if (!selectedProject || currentProjectRecords.length === 0) return { best: '-', average: '-', analysis: '无数据' };
    
    const relevantRecords = currentProjectRecords.filter(r => r.numericValue && r.numericValue > 0);
    
    if (relevantRecords.length === 0) return { best: '-', average: '-', analysis: '暂无该项目数据' };

    const values = relevantRecords.map(d => d.numericValue!);
    const type = getAthleticsType(selectedProject);
    const isTime = type.includes('track');
    const isRank = type === 'other';
    
    let bestValNum, avgValNum;
    if (isRank || isTime) {
      bestValNum = Math.min(...values);
    } else {
      bestValNum = Math.max(...values);
    }
    avgValNum = values.reduce((a,b)=>a+b,0) / values.length;

    return { 
      best: formatPerformanceValue(bestValNum, type), 
      average: formatPerformanceValue(avgValNum, type),
      analysis: isTime ? "时间缩短即进步" : isRank ? "名次靠前即进步" : "距离增加即进步"
    };
  }, [currentProjectRecords, selectedProject]);

  const academicChartData = useMemo(() => {
    const grouped: Record<string, any> = {};
    academicRecords.forEach(r => {
      const key = `${r.date}`;
      if (!grouped[key]) grouped[key] = { date: r.date };
      grouped[key][r.event] = r.numericValue;
      grouped[key][`${r.event}_grade`] = r.result;
    });
    return Object.values(grouped).sort((a:any, b:any) => new Date(a.date).getTime() - new Date(b.date).getTime());
  }, [academicRecords]);

  // 计算趋势
  const renderTrend = (current: PerformanceRecord, index: number, allAsc: PerformanceRecord[]) => {
    const prevRecord = allAsc
        .filter(r => r.event === current.event && new Date(r.date) < new Date(current.date))
        .sort((a,b) => new Date(b.date).getTime() - new Date(a.date).getTime())[0];

    if (!prevRecord || !current.numericValue || !prevRecord.numericValue) {
        return <span className="text-gray-300"><Minus size={14} /></span>;
    }

    const type = getAthleticsType(current.event);
    const diff = current.numericValue - prevRecord.numericValue;
    const isBetter = type.includes('track') || type === 'other' ? diff < 0 : diff > 0;

    if (Math.abs(diff) < 0.01) return <span className="text-gray-300"><Minus size={14} /></span>;

    return (
        <div className={`flex items-center gap-1 text-xs font-bold ${isBetter ? 'text-green-500' : 'text-red-500'}`}>
            {isBetter ? <ArrowUp size={14} className={type.includes('track') || type === 'other' ? 'rotate-180' : ''} /> : <ArrowDown size={14} className={type.includes('track') || type === 'other' ? 'rotate-180' : ''} />}
            <span>{isBetter ? '进步' : '退步'}</span>
        </div>
    );
  };

  const downloadTemplate = () => {
    const headers = [['运动员姓名', '性别', '项目', '运动成绩1', '成绩日期', '运动成绩2', '成绩日期', '语文', '数学', '外语', '历史', '物理', '生物', '地理', '道法', '文化成绩日期']];
    const exampleRow = [
      '张三', '男', '100米', 
      '10.8', '2023/10/01', '10.6', '2023/11/05', '10.7', '2023/12/10', '', '', '', '', 
      'A', 'B', 'B', 'A', 'B', 'A', 'B', 'A', '2023/11/15'
    ];

    const worksheet = XLSX.utils.aoa_to_sheet([headers, exampleRow]);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "综合成绩录入模版");
    XLSX.writeFile(workbook, "综合成绩批量导入模版.xlsx");
  };

  const handleExport = () => {
    if (records.length === 0) {
      alert("暂无成绩记录可导出");
      return;
    }
    const exportData = records.map(r => ({
        '日期': r.date,
        '运动员ID': r.athleteId,
        '类型': r.category === 'sports' ? '运动' : '文化',
        '项目/科目': r.event,
        '结果': r.result,
        '备注': r.note || ''
    }));
    const worksheet = XLSX.utils.json_to_sheet(exportData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "全员成绩分析");
    XLSX.writeFile(workbook, `成绩数据分析表_${new Date().toISOString().split('T')[0]}.xlsx`);
  };

  const handleImport = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const data = e.target?.result;
        const workbook = XLSX.read(data, { type: 'binary' });
        // 使用 header: 1 读取为二维数组，方便处理重复表头（如多个'成绩日期'）
        const rows = XLSX.utils.sheet_to_json(workbook.Sheets[workbook.SheetNames[0]], { header: 1 }) as any[][];
        
        if (rows.length < 2) {
             alert('模版为空或格式错误');
             return;
        }

        const headers = rows[0].map(h => String(h).trim());
        const nameIdx = headers.indexOf('运动员姓名');
        const sportIdx = headers.indexOf('项目'); 
        const academicDateIdx = headers.indexOf('文化成绩日期');

        if (nameIdx === -1) {
             alert('无法找到“运动员姓名”列，请检查模版');
             return;
        }

        // 映射文化科目列索引
        const subjectMap = ACADEMIC_SUBJECTS.map(sub => ({
            name: sub,
            idx: headers.indexOf(sub)
        })).filter(s => s.idx !== -1);

        // 映射运动成绩列索引：支持 '运动成绩1' 到 '运动成绩20'
        // 逻辑：找到'运动成绩X'列后，认为其右侧紧邻的一列（idx + 1）为该成绩的日期
        const sportColGroups: { resultIdx: number, dateIdx: number }[] = [];
        for (let i = 1; i <= 20; i++) {
            const key = `运动成绩${i}`;
            const idx = headers.indexOf(key);
            if (idx !== -1) {
                sportColGroups.push({ resultIdx: idx, dateIdx: idx + 1 });
            }
        }

        let count = 0;
        const defaultDate = new Date().toISOString().split('T')[0];

        // 遍历数据行
        for (let i = 1; i < rows.length; i++) {
            const row = rows[i];
            const name = row[nameIdx];
            if (!name) continue;

            const athlete = athletes.find(a => a.name === String(name).trim());
            if (!athlete) continue;

            // Use first project or imported project as default
            const rowSport = row[sportIdx] ? String(row[sportIdx]).trim() : athlete.projects[0];

            // 1. 处理运动成绩
            for (const group of sportColGroups) {
                const val = row[group.resultIdx];
                if (val !== undefined && val !== null && String(val).trim() !== '') {
                    const resultStr = String(val).trim();
                    
                    // 解析日期
                    let recordDate = defaultDate;
                    if (group.dateIdx < row.length) {
                        const dateVal = row[group.dateIdx];
                        if (dateVal) {
                             if (typeof dateVal === 'number') {
                                 // Excel 序列号转日期
                                 const d = new Date((dateVal - (25567 + 2)) * 86400 * 1000);
                                 if (!isNaN(d.getTime())) recordDate = d.toISOString().split('T')[0];
                             } else {
                                 // 字符串日期解析
                                 const str = String(dateVal).trim().replace(/\//g, '-');
                                 if (str.match(/^\d{4}-\d{1,2}-\d{1,2}$/)) {
                                     recordDate = str;
                                 }
                             }
                        }
                    }

                    // 解析数值结果
                    const type = getAthleticsType(rowSport);
                    let numericValue = 0;
                    if (type.includes('track')) numericValue = parseTimeResult(resultStr);
                    else if (type !== 'other') numericValue = parseDistanceResult(resultStr);
                    else numericValue = parseRankResult(resultStr);

                    const newRecord: PerformanceRecord = {
                        id: `P-IMP-S-${Date.now()}-${Math.random().toString(36).substr(2,5)}`,
                        athleteId: athlete.id,
                        category: 'sports',
                        date: recordDate,
                        event: rowSport,
                        result: resultStr,
                        numericValue,
                        note: '批量导入'
                    };
                    await DB.savePerformanceRecord(newRecord);
                    count++;
                }
            }

            // 2. 处理文化成绩
            let academicDate = defaultDate;
            if (academicDateIdx !== -1) {
                 const dVal = row[academicDateIdx];
                 if (dVal) {
                      if (typeof dVal === 'number') {
                           const d = new Date((dVal - (25567 + 2)) * 86400 * 1000);
                           if (!isNaN(d.getTime())) academicDate = d.toISOString().split('T')[0];
                      } else {
                           const str = String(dVal).trim().replace(/\//g, '-');
                           if (str.match(/^\d{4}-\d{1,2}-\d{1,2}$/)) academicDate = str;
                      }
                 }
            }

            for (const sub of subjectMap) {
                const val = row[sub.idx];
                if (val !== undefined && val !== null && String(val).trim() !== '') {
                    const gradeStr = String(val).toUpperCase().trim();
                    const numericGrade = GRADE_MAP[gradeStr] || 0;
                    
                    const newRecord: PerformanceRecord = {
                        id: `P-IMP-A-${Date.now()}-${Math.random().toString(36).substr(2,5)}`,
                        athleteId: athlete.id,
                        category: 'academic',
                        date: academicDate,
                        event: sub.name,
                        result: gradeStr,
                        numericValue: numericGrade,
                        note: '批量导入'
                    };
                    await DB.savePerformanceRecord(newRecord);
                    count++;
                }
            }
        }
        await loadData();
        alert(`成功导入 ${count} 条成绩记录`);
      } catch (err) {
         console.error(err);
         alert('导入失败，请检查文件格式');
      }
    };
    reader.readAsBinaryString(file);
    event.target.value = '';
  };

  return (
    <div className="h-[calc(100vh-6rem)] flex flex-col p-6 animate-fade-in">
      {/* 全局头部 - Updated spacing to mb-8 */}
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 shrink-0 mb-8">
          <div>
            <h2 className="text-2xl font-black text-gray-900 tracking-tight">运动表现与成绩分析</h2>
            <p className="text-gray-500 text-xs mt-0.5">追踪 0.1s 级别的运动表现进步与文化课波动。</p>
          </div>
          <div className="flex flex-wrap gap-2">
             <input type="file" ref={fileInputRef} onChange={handleImport} className="hidden" accept=".xlsx, .xls" />
             <button onClick={downloadTemplate} className="flex items-center gap-2 px-4 py-2.5 bg-gray-100 text-gray-600 rounded-xl text-xs font-bold hover:bg-gray-200 hover:text-gray-900 transition-all active:scale-95">
                <FileSpreadsheet size={16} /> 模版
             </button>
             <button onClick={() => fileInputRef.current?.click()} className="flex items-center gap-2 px-4 py-2.5 bg-white border border-gray-200 text-gray-600 rounded-xl text-xs font-bold hover:border-primary/30 hover:text-primary hover:shadow-sm transition-all active:scale-95">
                <Upload size={16} /> 导入
             </button>
             <button onClick={handleExport} className="flex items-center gap-2 px-4 py-2.5 bg-gray-900 text-white rounded-xl text-xs font-bold hover:bg-gray-800 hover:-translate-y-0.5 active:translate-y-0 transition-all shadow-lg shadow-gray-900/20">
                <Download size={16} /> 导出
             </button>
          </div>
      </header>

      <div className="flex-1 flex flex-col md:flex-row gap-4 min-h-0 overflow-hidden">
        {/* 左侧名单 */}
        <div className="w-full md:w-64 bg-white rounded-xl border border-gray-100 shadow-sm flex flex-col overflow-hidden shrink-0">
          <div className="p-4 border-b border-gray-50">
             <div className="relative">
               <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
               <input value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} placeholder="查找运动员..." className="w-full pl-9 pr-3 py-2.5 bg-gray-50 rounded-xl text-xs font-bold outline-none focus:ring-4 focus:ring-primary/10 transition-all placeholder:text-gray-400" />
             </div>
          </div>
          <div className="flex-1 overflow-y-auto p-2 space-y-1 no-scrollbar">
            {filteredAthletes.map(athlete => (
              <div key={athlete.id} onClick={() => setSelectedAthleteId(athlete.id)} className={`p-3 rounded-xl flex items-center gap-3 cursor-pointer transition-all ${selectedAthleteId === athlete.id ? 'bg-primary/10 text-primary border border-primary/20 shadow-sm' : 'hover:bg-gray-50 border border-transparent'}`}>
                <img src={athlete.avatar} className="size-8 rounded-full object-cover border border-gray-100" />
                <div className="flex-1 min-w-0">
                    <p className="text-xs font-black truncate">{athlete.name}</p>
                    <p className="text-[10px] opacity-60 truncate font-bold uppercase tracking-widest">{athlete.projects[0]}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* 右侧核心看板 */}
        <div className="flex-1 flex flex-col gap-4 overflow-hidden min-h-0 bg-white rounded-xl border border-gray-100 shadow-sm">
           {selectedAthlete ? (
             <div className="flex flex-col h-full">
                {/* 运动员概览头部 */}
                <div className="px-6 py-4 border-b border-gray-50 flex items-center justify-between shrink-0 bg-gray-50/30">
                   <div className="flex items-center gap-4">
                      <img src={selectedAthlete.avatar} className="size-12 rounded-xl object-cover shadow-sm border border-gray-100" />
                      <div>
                         <h3 className="text-lg font-black text-gray-900">{selectedAthlete.name}</h3>
                         <div className="flex items-center gap-2 text-xs text-gray-500 font-bold">
                            <span className="bg-gray-100 px-1.5 py-0.5 rounded text-gray-600">{selectedAthlete.projects.join(', ')}</span>
                            <span>{selectedAthlete.level}</span>
                            <span>{selectedAthlete.grade}</span>
                         </div>
                      </div>
                   </div>
                   {/* Tabs 切换 */}
                   <div className="flex bg-gray-100 p-1 rounded-xl">
                      <button 
                         onClick={() => setActiveTab('sports')} 
                         className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-black transition-all ${activeTab === 'sports' ? 'bg-white text-primary shadow-sm' : 'text-gray-400 hover:text-gray-600'}`}
                      >
                         <Activity size={14} /> 运动表现
                      </button>
                      <button 
                         onClick={() => setActiveTab('academic')} 
                         className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-black transition-all ${activeTab === 'academic' ? 'bg-white text-orange-500 shadow-sm' : 'text-gray-400 hover:text-gray-600'}`}
                      >
                         <BookOpen size={14} /> 文化成绩
                      </button>
                   </div>
                </div>

                {/* 内容区域 (Scrollable) */}
                <div className="flex-1 overflow-y-auto p-6 space-y-6">
                   
                   {/* ---------------- 运动表现 TAB ---------------- */}
                   {activeTab === 'sports' && (
                      <>
                        {/* 上半部分：趋势图表 */}
                        <div className="w-full h-[320px] bg-white rounded-xl border border-gray-100 p-4 shadow-sm relative">
                           <div className="flex justify-between items-center mb-4">
                              <h4 className="text-sm font-black text-gray-800 flex items-center gap-2">
                                 <TrendingUp size={16} className="text-primary" />
                                 {/* Dropdown for Projects */}
                                 <div className="relative group">
                                    <select 
                                        value={selectedProject} 
                                        onChange={(e) => setSelectedProject(e.target.value)}
                                        className="appearance-none bg-transparent font-black border-b border-dashed border-gray-300 focus:border-primary outline-none cursor-pointer pr-5 py-0.5 hover:text-primary transition-colors"
                                    >
                                        {selectedAthlete.projects.map(p => (
                                            <option key={p} value={p}>{p}</option>
                                        ))}
                                    </select>
                                    <ChevronDown size={12} className="absolute right-0 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                                 </div>
                                 <span>成绩趋势</span>
                              </h4>
                              <div className="text-[10px] font-bold text-gray-400 bg-gray-50 px-2 py-1 rounded-lg">
                                 个人PB: <span className="text-primary ml-1">{sportsStats.best}</span>
                              </div>
                           </div>
                           {sportsChartData.length > 0 ? (
                              <ResponsiveContainer width="100%" height="85%">
                                 <LineChart data={sportsChartData}>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f3f4f6" />
                                    <XAxis dataKey="date" tick={{fontSize: 10, fill: '#9ca3af'}} tickLine={false} axisLine={false} dy={10} />
                                    <YAxis 
                                        reversed={isInverseChart} 
                                        tick={{fontSize: 10, fill: '#9ca3af'}} 
                                        tickLine={false} 
                                        axisLine={false} 
                                        domain={['auto', 'auto']} 
                                        width={30} 
                                    />
                                    <Tooltip 
                                       contentStyle={{borderRadius: '12px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)'}} 
                                       labelStyle={{color: '#9ca3af', fontSize: '12px', marginBottom: '4px'}}
                                    />
                                    <Line 
                                       type="monotone" 
                                       dataKey="value" 
                                       stroke="#1fadad" 
                                       strokeWidth={3} 
                                       dot={{r: 4, fill: '#1fadad', strokeWidth: 2, stroke: '#fff'}} 
                                       activeDot={{r: 6}} 
                                    />
                                 </LineChart>
                              </ResponsiveContainer>
                           ) : (
                              <div className="h-full flex flex-col items-center justify-center text-gray-300">
                                 <Activity size={32} className="opacity-20 mb-2" />
                                 <span className="text-xs font-bold uppercase tracking-widest">暂无 {selectedProject} 趋势数据</span>
                              </div>
                           )}
                        </div>

                        {/* 下半部分：详细表格 */}
                        <div className="bg-white rounded-xl border border-gray-100 overflow-hidden">
                           <div className="px-4 py-3 bg-gray-50/50 border-b border-gray-100 flex justify-between items-center">
                              <h4 className="text-xs font-black text-gray-500 uppercase tracking-widest">详细成绩记录 - {selectedProject}</h4>
                              <button onClick={() => handleOpenAddModal('sports')} className="flex items-center gap-1 text-primary hover:bg-primary/10 px-2 py-1 rounded-lg transition-colors text-xs font-bold">
                                 <Plus size={14} /> 新增
                              </button>
                           </div>
                           <table className="w-full text-left">
                              <thead className="bg-gray-50">
                                 <tr>
                                    <th className="px-4 py-3 text-[10px] font-black text-gray-400 uppercase">日期</th>
                                    <th className="px-4 py-3 text-[10px] font-black text-gray-400 uppercase">项目</th>
                                    <th className="px-4 py-3 text-[10px] font-black text-gray-400 uppercase">成绩</th>
                                    <th className="px-4 py-3 text-[10px] font-black text-gray-400 uppercase">趋势</th>
                                    <th className="px-4 py-3 text-[10px] font-black text-gray-400 uppercase hidden md:table-cell">备注</th>
                                    <th className="px-4 py-3 text-[10px] font-black text-gray-400 uppercase text-right">操作</th>
                                 </tr>
                              </thead>
                              <tbody>
                                 {currentProjectRecordsDesc.map((r, i) => (
                                    <tr key={r.id} className="border-b border-gray-50 last:border-0 hover:bg-gray-50/50 transition-colors group">
                                       <td className="px-4 py-3 text-xs font-bold text-gray-500">{r.date}</td>
                                       <td className="px-4 py-3 text-xs font-black text-gray-800">{r.event}</td>
                                       <td className="px-4 py-3 text-sm font-black text-primary">{r.result}</td>
                                       <td className="px-4 py-3">{renderTrend(r, i, currentProjectRecords)}</td>
                                       <td className="px-4 py-3 text-xs text-gray-400 hidden md:table-cell truncate max-w-[150px]">{r.note || '-'}</td>
                                       <td className="px-4 py-3 text-right">
                                          <button onClick={() => handleDeleteRecord(r.id)} className="p-1.5 text-gray-300 hover:text-red-500 rounded-lg opacity-0 group-hover:opacity-100 transition-all"><Trash2 size={14} /></button>
                                       </td>
                                    </tr>
                                 ))}
                                 {currentProjectRecordsDesc.length === 0 && (
                                    <tr><td colSpan={6} className="py-8 text-center text-xs text-gray-300 font-bold uppercase">暂无数据</td></tr>
                                 )}
                              </tbody>
                           </table>
                        </div>
                      </>
                   )}

                   {/* ---------------- 文化成绩 TAB ---------------- */}
                   {activeTab === 'academic' && (
                      <>
                        {/* 上半部分：柱状图表 */}
                        <div className="w-full h-[320px] bg-white rounded-xl border border-gray-100 p-4 shadow-sm relative">
                           <div className="flex justify-between items-center mb-4">
                              <h4 className="text-sm font-black text-gray-800 flex items-center gap-2">
                                 <BarChart3 size={16} className="text-orange-500" />
                                 学科成绩波动分析
                              </h4>
                           </div>
                           {academicChartData.length > 0 ? (
                              <ResponsiveContainer width="100%" height="85%">
                                 <BarChart data={academicChartData}>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f3f4f6" />
                                    <XAxis dataKey="date" tick={{fontSize: 10, fill: '#9ca3af'}} tickLine={false} axisLine={false} dy={10} />
                                    <YAxis tick={{fontSize: 10, fill: '#9ca3af'}} tickLine={false} axisLine={false} domain={[0, 100]} width={30} />
                                    <Tooltip contentStyle={{borderRadius: '12px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)'}} cursor={{fill: '#f3f4f6'}} />
                                    <Legend iconType="circle" wrapperStyle={{fontSize: '10px', paddingTop: '10px'}} />
                                    {ACADEMIC_SUBJECTS.map((sub) => (
                                       <Bar key={sub} dataKey={sub} fill={SUBJECT_COLORS[sub]} radius={[4, 4, 0, 0]} name={sub} barSize={12} />
                                    ))}
                                 </BarChart>
                              </ResponsiveContainer>
                           ) : (
                              <div className="h-full flex flex-col items-center justify-center text-gray-300">
                                 <BarChart3 size={32} className="opacity-20 mb-2" />
                                 <span className="text-xs font-bold uppercase tracking-widest">暂无考试数据</span>
                              </div>
                           )}
                        </div>

                        {/* 下半部分：详细表格 (原来是窄列表，现在改为全宽表格) */}
                        <div className="bg-white rounded-xl border border-gray-100 overflow-hidden">
                           <div className="px-4 py-3 bg-orange-50/30 border-b border-gray-100 flex justify-between items-center">
                              <h4 className="text-xs font-black text-gray-500 uppercase tracking-widest">历次考试明细</h4>
                              <button onClick={() => handleOpenAddModal('academic')} className="flex items-center gap-1 text-orange-600 hover:bg-orange-50 px-2 py-1 rounded-lg transition-colors text-xs font-bold">
                                 <Plus size={14} /> 新增
                              </button>
                           </div>
                           <table className="w-full text-left">
                              <thead className="bg-gray-50">
                                 <tr>
                                    <th className="px-4 py-3 text-[10px] font-black text-gray-400 uppercase">考试日期</th>
                                    <th className="px-4 py-3 text-[10px] font-black text-gray-400 uppercase">考试名称</th>
                                    <th className="px-4 py-3 text-[10px] font-black text-gray-400 uppercase">科目</th>
                                    <th className="px-4 py-3 text-[10px] font-black text-gray-400 uppercase">等级/评分</th>
                                    <th className="px-4 py-3 text-[10px] font-black text-gray-400 uppercase text-right">操作</th>
                                 </tr>
                              </thead>
                              <tbody>
                                 {academicRecordsDesc.map((r) => (
                                    <tr key={r.id} className="border-b border-gray-50 last:border-0 hover:bg-gray-50/50 transition-colors group">
                                       <td className="px-4 py-3 text-xs font-bold text-gray-500">{r.date}</td>
                                       <td className="px-4 py-3 text-xs font-black text-gray-800">{r.note || '未命名考试'}</td>
                                       <td className="px-4 py-3">
                                          <div className="flex items-center gap-2">
                                             <span className="size-2 rounded-full" style={{backgroundColor: SUBJECT_COLORS[r.event] || '#ccc'}}></span>
                                             <span className="text-xs font-bold text-gray-600">{r.event}</span>
                                          </div>
                                       </td>
                                       <td className="px-4 py-3">
                                          <span className={`px-2 py-0.5 rounded-md text-xs font-black ${['A','B'].includes(r.result) ? 'bg-green-100 text-green-600' : 'bg-gray-100 text-gray-600'}`}>
                                             {r.result} 级
                                          </span>
                                       </td>
                                       <td className="px-4 py-3 text-right">
                                          <button onClick={() => handleDeleteRecord(r.id)} className="p-1.5 text-gray-300 hover:text-red-500 rounded-lg opacity-0 group-hover:opacity-100 transition-all"><Trash2 size={14} /></button>
                                       </td>
                                    </tr>
                                 ))}
                                 {academicRecordsDesc.length === 0 && (
                                    <tr><td colSpan={5} className="py-8 text-center text-xs text-gray-300 font-bold uppercase">暂无考试数据</td></tr>
                                 )}
                              </tbody>
                           </table>
                        </div>
                      </>
                   )}
                </div>
             </div>
           ) : (
             <div className="flex-1 flex flex-col items-center justify-center text-gray-300">
                <div className="bg-gray-50 p-6 rounded-full mb-4">
                  <User size={48} className="opacity-10" />
                </div>
                <p className="font-black text-gray-400 uppercase tracking-widest">请在左侧选择一名运动员进行追踪分析</p>
             </div>
           )}
        </div>
      </div>

      <AppModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title={`录入成绩分析记录`}>
         <div className="space-y-4">
            <FormField label="数据日期" type="date" value={formRecord.date} onChange={e => setFormRecord({...formRecord, date: e.target.value})} />
            <FormField label="目标项目/科目" type="select" value={formRecord.event} onChange={e => setFormRecord({...formRecord, event: e.target.value})}>
               <option value="">请选择录入项...</option>
               {modalCategory === 'sports' ? (
                 SPORTS_LIST.map(s => <option key={s} value={s}>{s}</option>)
               ) : (
                 ACADEMIC_SUBJECTS.map(s => <option key={s} value={s}>{s}</option>)
               )}
            </FormField>
            
            {modalCategory === 'sports' ? (
              <>
                <FormField label="表现结果" value={formRecord.result} onChange={e => setFormRecord({...formRecord, result: e.target.value})} placeholder="例如: 10.5 或 1:15.2 或 5.25m" />
                <FormField label="赛事/备注" value={formRecord.note || ''} onChange={e => setFormRecord({...formRecord, note: e.target.value})} placeholder="例如: 校运会决赛" />
                
                <div className="p-3 bg-blue-50 text-blue-600 rounded-2xl text-[10px] font-bold leading-relaxed border border-blue-100 shadow-inner">
                  <div className="flex items-center gap-2 mb-1"><AlertCircle size={14} /> <span className="uppercase tracking-widest">数值录入规范</span></div>
                  <ul className="list-disc list-inside opacity-80">
                    <li>跑跨类：输入秒(10.5) 或 分:秒(1:15.5)</li>
                    <li>跳投类：输入米(如 5.25)</li>
                    <li>球类/排位：输入名次(如 第1名)</li>
                  </ul>
                </div>
              </>
            ) : (
              <>
                <FormField label="综合评价/分数" type="select" value={academicGrade} onChange={e => setAcademicGrade(e.target.value)}>
                    {Object.keys(GRADE_MAP).map(g => <option key={g} value={g}>{g} 级 (权重: {GRADE_MAP[g]})</option>)}
                </FormField>
                <FormField label="考试名称" value={academicExamName} onChange={e => setAcademicExamName(e.target.value)} placeholder="例如: 期中考试" />
              </>
            )}
            
            <button onClick={handleSaveRecord} className="w-full py-4 bg-primary text-white rounded-2xl font-black text-sm uppercase tracking-widest shadow-lg shadow-primary/20 hover:opacity-90 transition-all transform active:scale-[0.98]">
               确认并同步分析图表
            </button>
         </div>
      </AppModal>

      <AppModal isOpen={!!itemToDelete} onClose={() => setItemToDelete(null)} title="确认移除此记录？" maxWidth="max-w-sm">
         <div className="text-center p-4">
            <div className="size-16 bg-red-50 rounded-full flex items-center justify-center mx-auto mb-4">
               <AlertTriangle size={32} className="text-red-500" />
            </div>
            <p className="text-sm text-gray-500 font-bold mb-8">此操作将永久移除该条表现记录。</p>
            <div className="flex gap-3">
               <button onClick={() => setItemToDelete(null)} className="flex-1 py-3 bg-gray-100 text-gray-500 rounded-xl font-bold hover:bg-gray-200 transition-colors">保留记录</button>
               <button onClick={confirmDelete} className="flex-1 py-3 bg-red-500 text-white rounded-xl font-bold shadow-lg shadow-red-500/30 hover:bg-red-600 transition-all">确认删除</button>
            </div>
         </div>
      </AppModal>
    </div>
  );
};
