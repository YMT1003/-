
import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Search, Filter, Plus, User, Activity, ArrowUpRight, ChevronRight, Check, Edit2, Trash2, Award, Camera, Upload, Shield, Home, Calendar, LayoutGrid, List, Briefcase, RefreshCcw, AlertTriangle, FileSpreadsheet, Download, Trophy, CheckSquare, Square, ClipboardList, Tag } from 'lucide-react';
import * as XLSX from 'xlsx';
import { Athlete, HonorRecord, SPORTS_LIST, ATHLETE_LEVELS, AthleteLevel, UserRole, AthleteStatus, Coach, PhysicalStats } from '../types';
import { NavigationPayload } from '../App';
import { DB } from '../services/db';
import { Modal, SideDrawer, StatsCard, FormField, MultiSelect, Toast } from '../components/UIComponents';

type TabView = 'active' | 'archived';
type DrawerTab = 'profile' | 'honors';

interface AthleteManagementProps {
  payload: NavigationPayload | null;
  onClearPayload: () => void;
  onNavigate: (payload: NavigationPayload) => void;
  role: UserRole;
}

export const AthleteManagement: React.FC<AthleteManagementProps> = ({ payload, onClearPayload, onNavigate, role }) => {
  const [athleteList, setAthleteList] = useState<Athlete[]>([]);
  const [coaches, setCoaches] = useState<Coach[]>([]);
  const [honors, setHonors] = useState<HonorRecord[]>([]);
  const [selectedAthlete, setSelectedAthlete] = useState<Athlete | null>(null);
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [isEditMode, setIsEditMode] = useState(false);
  const [itemToDelete, setItemToDelete] = useState<string | null>(null);
  
  // Selection State
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  
  // Toast State
  const [toast, setToast] = useState<{show: boolean, message: string, type: 'success' | 'error'}>({show: false, message: '', type: 'success'});
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const detailFileInputRef = useRef<HTMLInputElement>(null);
  const importInputRef = useRef<HTMLInputElement>(null);
  
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  // View State
  const [activeTab, setActiveTab] = useState<TabView>('active');
  const [drawerTab, setDrawerTab] = useState<DrawerTab>('profile'); // New state for Drawer Tabs
  const [searchTerm, setSearchTerm] = useState('');
  const [sportFilter, setSportFilter] = useState('所有项目');
  
  // New State for Physical Test Tab Switcher (Jump vs Run)
  const [physicalTestTab, setPhysicalTestTab] = useState<'jump' | 'run'>('jump');

  // Form state for New Entry Modal
  const [formAthlete, setFormAthlete] = useState<Partial<Athlete>>({
    name: '', projects: [], level: '无等级', gender: '男', status: '在训', grade: '', avatar: '',
    sourceSchool: '',
    physical: { height: 0, weight: 0, lungCapacity: 0, standingJump: 0, run50m: 0 },
    joinDate: new Date().toISOString().split('T')[0],
    transportDirection: '',
    archiveYear: new Date().getFullYear().toString(),
    coachId: '', coachName: '未分配'
  });

  // Init Data
  const initData = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [dbCoaches, dbAthletes, dbHonors] = await Promise.all([
        DB.getCoaches(),
        DB.getAthletes(),
        DB.getHonors()
      ]);
      setCoaches(dbCoaches);
      setAthleteList(dbAthletes);
      setHonors(dbHonors);
    } catch (err) {
      console.error("Failed to init athlete data:", err);
      setError("无法初始化运动员档案数据。");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    initData();
  }, []);

  useEffect(() => {
    if (payload && payload.view === 'athletes' && payload.targetId) {
      const found = athleteList.find(a => a.id === payload.targetId);
      if (found) {
        setSelectedAthlete(found);
        setDrawerTab('honors'); // If navigating from dashboard/honors, jump to honors tab
        if (found.status === '输送') {
          setActiveTab('archived');
        } else {
          setActiveTab('active');
        }
      }
      onClearPayload();
    }
  }, [payload, athleteList]);

  // Reset drawer tab when opening an athlete
  const handleOpenAthlete = (athlete: Athlete) => {
    setSelectedAthlete(athlete);
    setDrawerTab('profile');
    setPhysicalTestTab('jump'); // Reset physical tab default
  };

  // --- Logic: Active Squad (Tab 1) ---
  const activeSquad = useMemo(() => {
    let filtered = athleteList.filter(a => a.status === '在训' || a.status === '试训');
    filtered = filtered.filter(a => {
      const matchesSearch = a.name.includes(searchTerm) || a.id.includes(searchTerm) || a.projects.some(p => p.includes(searchTerm));
      const matchesSport = sportFilter === '所有项目' || a.projects.includes(sportFilter);
      return matchesSearch && matchesSport;
    });
    return filtered.sort((a, b) => {
      if (a.status === b.status) return new Date(b.joinDate).getTime() - new Date(a.joinDate).getTime();
      return a.status === '在训' ? -1 : 1;
    });
  }, [athleteList, searchTerm, sportFilter]);

  // --- Logic: Archived Squad (Tab 2) ---
  const archivedSquadGrouped = useMemo(() => {
    let filtered = athleteList.filter(a => a.status === '输送');
    filtered = filtered.filter(a => {
      const matchesSearch = a.name.includes(searchTerm) || a.id.includes(searchTerm) || a.projects.some(p => p.includes(searchTerm));
      const matchesSport = sportFilter === '所有项目' || a.projects.includes(sportFilter);
      return matchesSearch && matchesSport;
    });

    const groups: Record<string, Athlete[]> = {};
    filtered.forEach(athlete => {
      const year = athlete.archiveYear || '未归档年份';
      if (!groups[year]) groups[year] = [];
      groups[year].push(athlete);
    });

    const sortedYears = Object.keys(groups).sort((a, b) => b.localeCompare(a));
    return sortedYears.map(year => ({ year, athletes: groups[year] }));
  }, [athleteList, searchTerm, sportFilter]);

  // Combined current list for "Select All"
  const currentViewAthletes = useMemo(() => {
    if (activeTab === 'active') return activeSquad;
    return archivedSquadGrouped.flatMap(g => g.athletes);
  }, [activeTab, activeSquad, archivedSquadGrouped]);

  // Real-time linking: Filter honors based on athlete name
  const athleteHonors = useMemo(() => {
    if (!selectedAthlete) return [];
    return honors.filter(h => h.participants.includes(selectedAthlete.name));
  }, [selectedAthlete, honors]);

  // --- Handlers ---

  const handleToggleSelect = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    const newSelected = new Set(selectedIds);
    if (newSelected.has(id)) {
      newSelected.delete(id);
    } else {
      newSelected.add(id);
    }
    setSelectedIds(newSelected);
  };

  const handleToggleSelectAll = () => {
    if (selectedIds.size === currentViewAthletes.length && currentViewAthletes.length > 0) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(currentViewAthletes.map(a => a.id)));
    }
  };

  const handleExportProfiles = () => {
    if (selectedIds.size === 0) {
      alert("请先选择要导出的运动员");
      return;
    }

    const exportData = athleteList
      .filter(a => selectedIds.has(a.id))
      .map(a => ({
        '运动员姓名': a.name,
        '性别': a.gender,
        '项目': a.projects.join(', '), // Changed to join array
        '当前状态': a.status,
        '班级/年级': a.grade,
        '指导教练': a.coachName,
        '竞技等级': a.level,
        '加入日期': a.joinDate,
        '生源学校': a.sourceSchool || '未记录',
        '输送去向': a.transportDirection || '未输送',
        '累计荣誉数': a.totalHonors || 0,
        '身高(cm)': a.physical.height,
        '体重(kg)': a.physical.weight,
        '肺活量(ml)': a.physical.lungCapacity,
        '立定跳远(cm)': a.physical.standingJump,
        '50米跑(s)': a.physical.run50m
      }));

    const worksheet = XLSX.utils.json_to_sheet(exportData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "运动员详细档案");
    XLSX.writeFile(workbook, `运动员档案导出_${selectedIds.size}人_${new Date().toISOString().split('T')[0]}.xlsx`);
  };

  const handleCreateAthlete = async () => {
    try {
      const finalForm = { ...formAthlete };
      
      if (!finalForm.projects || finalForm.projects.length === 0) {
          alert("请至少选择一个运动项目");
          return;
      }

      const athleteToSave = {
        ...finalForm,
        id: `ATH-${Date.now()}`,
        avatar: finalForm.avatar || `https://i.pravatar.cc/150?u=${Date.now()}`,
        coachId: finalForm.coachId || '',
        coachName: finalForm.coachName || '未分配',
        totalHonors: 0,
        bestResult: '无',
      } as Athlete;

      await DB.saveAthlete(athleteToSave);
      await initData();
      setIsFormModalOpen(false);
      setToast({ show: true, message: '录入成功', type: 'success' });
    } catch (err) {
      alert("保存档案失败");
    }
  };

  const handleSaveInline = async () => {
    if (!selectedAthlete) return;
    try {
      if (selectedAthlete.projects.length === 0) {
          alert("请至少保留一个运动项目");
          return;
      }
      await DB.saveAthlete(selectedAthlete);
      await initData();
      setToast({ show: true, message: '保存成功', type: 'success' });
    } catch (err) {
      setToast({ show: true, message: '保存失败', type: 'error' });
    }
  };

  const confirmDeleteAthlete = async () => {
    if (itemToDelete) {
      try {
        await DB.deleteAthlete(itemToDelete);
        await initData();
        setSelectedAthlete(null);
        setItemToDelete(null);
        setIsFormModalOpen(false);
        // Clean selection
        const newSelected = new Set(selectedIds);
        newSelected.delete(itemToDelete);
        setSelectedIds(newSelected);
      } catch (err) {
        alert("删除失败");
      }
    }
  };

  const handleInlineUpdate = (field: keyof Athlete | string, value: any) => {
    if (!selectedAthlete) return;
    if (field.startsWith('physical.')) {
      const key = field.split('.')[1] as keyof PhysicalStats;
      setSelectedAthlete({
        ...selectedAthlete,
        physical: { ...selectedAthlete.physical, [key]: Number(value) }
      });
      return;
    }
    if (field === 'coachId') {
       const coach = coaches.find(c => c.id === value);
       setSelectedAthlete({
         ...selectedAthlete,
         coachId: value,
         coachName: coach ? coach.name : '未分配'
       });
       return;
    }
    setSelectedAthlete({ ...selectedAthlete, [field]: value });
  };

  // Helper for Multi-Select Toggle
  const toggleProject = (project: string, isInline: boolean = false) => {
    if (isInline) {
        if (!selectedAthlete) return;
        const currentProjects = selectedAthlete.projects || [];
        const newProjects = currentProjects.includes(project)
            ? currentProjects.filter(p => p !== project)
            : [...currentProjects, project];
        setSelectedAthlete({ ...selectedAthlete, projects: newProjects });
    } else {
        const currentProjects = formAthlete.projects || [];
        const newProjects = currentProjects.includes(project)
            ? currentProjects.filter(p => p !== project)
            : [...currentProjects, project];
        setFormAthlete({ ...formAthlete, projects: newProjects });
    }
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => setFormAthlete(prev => ({ ...prev, avatar: reader.result as string }));
      reader.readAsDataURL(file);
    }
  };

  const handleDetailImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && selectedAthlete) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setSelectedAthlete({
          ...selectedAthlete,
          avatar: reader.result as string
        });
      };
      reader.readAsDataURL(file);
    }
  };

  const downloadTemplate = () => {
    const headers = [['运动员姓名', '性别', '项目 (多个用逗号分隔)', '运动员状态', '班级年级', '所属教练', '运动员等级', '身高', '体重', '肺活量', '立定跳远', '50米跑', '生源学校', '输送发展']];
    const worksheet = XLSX.utils.aoa_to_sheet(headers);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "运动员批量录入");
    XLSX.writeFile(workbook, "运动员档案批量导入模版.xlsx");
 };

 const handleImport = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const data = e.target?.result;
        const workbook = XLSX.read(data, { type: 'binary' });
        const rows: any[] = XLSX.utils.sheet_to_json(workbook.Sheets[workbook.SheetNames[0]]);
        let count = 0;
        for (const row of rows) {
           const name = row['运动员姓名'];
           if (!name) continue;
           const matchedCoach = coaches.find(c => c.name === row['所属教练']);
           
           // Parse projects
           const rawProjects = row['项目 (多个用逗号分隔)'] || row['项目'] || '未定义';
           const projects = String(rawProjects).split(/[,，、]/).map(s => s.trim()).filter(Boolean);

           const newAthlete: Athlete = {
              id: `ATH-IMP-${Date.now()}-${Math.random().toString(36).substr(2,4)}`,
              name: name,
              gender: row['性别'] === '女' ? '女' : '男',
              projects: projects.length > 0 ? projects : ['未定义'],
              status: ['在训', '试训', '输送'].includes(row['运动员状态']) ? row['运动员状态'] : '在训',
              grade: row['班级年级'] || '',
              level: ATHLETE_LEVELS.includes(row['运动员等级']) ? row['运动员等级'] : '无等级',
              coachId: matchedCoach ? matchedCoach.id : '',
              coachName: matchedCoach ? matchedCoach.name : (row['所属教练'] || '未分配'),
              joinDate: new Date().toISOString().split('T')[0],
              avatar: `https://i.pravatar.cc/150?u=${name}`,
              bestResult: '无',
              totalHonors: 0,
              sourceSchool: row['生源学校'] || '',
              transportDirection: row['输送发展'] || '',
              physical: {
                height: Number(row['身高']) || 0,
                weight: Number(row['体重']) || 0,
                lungCapacity: Number(row['肺活量']) || 0,
                standingJump: Number(row['立定跳远']) || 0,
                run50m: Number(row['50米跑']) || 0,
              },
              archiveYear: new Date().getFullYear().toString()
           };
           await DB.saveAthlete(newAthlete);
           count++;
        }
        await initData();
        setToast({ show: true, message: `成功导入 ${count} 名运动员档案`, type: 'success' });
      } catch (err) {
        console.error(err);
        setToast({ show: true, message: '导入失败，请检查模版格式', type: 'error' });
      }
    };
    reader.readAsBinaryString(file);
    event.target.value = '';
  };

  const renderAthleteCard = (a: Athlete) => {
    const matchedHonorsCount = honors.filter(h => h.participants.includes(a.name)).length;
    const isSelected = selectedIds.has(a.id);
    const displayProjects = a.projects.slice(0, 2);
    const extraProjects = a.projects.length - 2;

    return (
      <div 
        key={a.id} 
        onClick={() => handleOpenAthlete(a)} 
        className={`bg-white rounded-xl border relative ${
          isSelected 
            ? 'border-primary ring-2 ring-primary/20 bg-primary/5' 
            : selectedAthlete?.id === a.id 
              ? 'border-primary ring-2 ring-primary/20' 
              : 'border-gray-100'
        } p-3 shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all cursor-pointer group`}
      >
        {/* Selection Checkbox */}
        <button 
          onClick={(e) => handleToggleSelect(e, a.id)}
          className={`absolute top-2 left-2 p-0.5 rounded-lg transition-all z-10 ${
            isSelected ? 'text-primary' : 'text-gray-300 opacity-0 group-hover:opacity-100 hover:text-primary'
          }`}
        >
          {isSelected ? <CheckSquare size={18} /> : <Square size={18} />}
        </button>

        <div className="flex justify-between items-start mb-2 pl-6">
          <div className="size-10">
            <img src={a.avatar} alt={a.name} className="size-full rounded-xl object-cover bg-gray-100 shadow-sm" />
          </div>
          <div className="flex flex-col items-end gap-1">
            <span className={`px-1.5 py-0.5 rounded-md text-[9px] font-black uppercase tracking-wider ${
              a.status === '在训' ? 'bg-green-100 text-green-600' : 
              a.status === '试训' ? 'bg-orange-100 text-orange-600' : 'bg-blue-100 text-blue-600'
            }`}>{a.status}</span>
            {a.level !== '无等级' && (
              <span className="bg-primary/10 text-primary px-1.5 py-0.5 rounded text-[8px] font-bold border border-primary/20 truncate max-w-[80px]">{a.level}</span>
            )}
          </div>
        </div>
        
        {/* Athlete Name and Gender Icon */}
        <div className="flex items-center gap-1">
          <h3 className="text-sm font-black text-gray-900 truncate">{a.name}</h3>
          <span className={`text-xs font-bold ${a.gender === '男' ? 'text-blue-400' : 'text-pink-400'}`}>
            {a.gender === '男' ? '♂' : '♀'}
          </span>
        </div>

        {/* Grade and Projects Tags */}
        <div className="mb-2 mt-0.5">
             <p className="text-[10px] text-gray-400 font-medium mb-1.5">{a.grade || '年级未录入'}</p>
             <div className="flex flex-wrap gap-1">
                {displayProjects.map(p => (
                    <span key={p} className="inline-flex items-center px-1.5 py-0.5 rounded bg-primary/10 text-primary text-[9px] font-bold">
                        {p}
                    </span>
                ))}
                {extraProjects > 0 && (
                    <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-gray-100 text-gray-500 text-[9px] font-bold">
                        +{extraProjects}
                    </span>
                )}
             </div>
        </div>

        <div className="space-y-1 mb-1 pt-2 border-t border-gray-50">
          <div className="flex justify-between text-[9px]"><span className="text-gray-400">所属教练</span><span className="font-bold text-gray-700 truncate max-w-[60px]">{a.coachName}</span></div>
          <div className="flex justify-between text-[9px]"><span className="text-gray-400">档案勋章</span><span className="font-bold text-primary">{matchedHonorsCount}</span></div>
        </div>
      </div>
    );
  };

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center h-[60vh] text-center p-8 animate-fade-in">
        <div className="bg-red-50 p-6 rounded-full mb-4 text-red-500"><AlertTriangle size={48} /></div>
        <h3 className="text-xl font-black text-gray-900 mb-2">数据初始化失败</h3>
        <p className="text-gray-500 mb-6">{error}</p>
        <button onClick={initData} className="flex items-center gap-2 px-6 py-3 bg-primary text-white rounded-2xl font-bold hover:bg-primary-dark transition-colors"><RefreshCcw size={18} /> 重试</button>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-8">
      {/* Toast Notification Container */}
      {toast.show && (
        <Toast 
          message={toast.message} 
          type={toast.type} 
          onClose={() => setToast({...toast, show: false})} 
        />
      )}

      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-black text-gray-900 tracking-tight">运动员档案管理</h2>
          <p className="text-gray-500 text-xs">综合管理个人、梯队身体与勋章资质档案。</p>
        </div>
        <div className="flex items-center gap-2">
          {selectedIds.size > 0 && (
            <button 
              onClick={handleExportProfiles}
              className="flex items-center gap-2 px-6 py-2.5 bg-gray-900 text-white rounded-xl text-xs font-bold shadow-xl shadow-gray-900/20 hover:bg-gray-800 hover:-translate-y-0.5 active:translate-y-0 transition-all"
            >
              <Download size={16} /> 导出 ({selectedIds.size})
            </button>
          )}
          <input type="file" ref={importInputRef} onChange={handleImport} className="hidden" accept=".xlsx, .xls" />
          <button onClick={downloadTemplate} className="flex items-center gap-2 px-4 py-2.5 bg-gray-100 text-gray-600 rounded-xl text-xs font-bold hover:bg-gray-200 hover:text-gray-900 transition-all active:scale-95">
             <FileSpreadsheet size={16} /> 模版
          </button>
          <button onClick={() => importInputRef.current?.click()} className="flex items-center gap-2 px-4 py-2.5 bg-white border border-gray-200 text-gray-600 rounded-xl text-xs font-bold hover:border-primary/30 hover:text-primary hover:shadow-sm transition-all active:scale-95">
             <Upload size={16} /> 导入
          </button>
          <button onClick={() => { setFormAthlete({ ...formAthlete, name: '', projects: [] }); setIsEditMode(false); setIsFormModalOpen(true); }} className="flex items-center gap-2 px-6 py-2.5 bg-primary text-white rounded-xl text-xs font-bold shadow-lg shadow-primary/20 hover:bg-primary-dark hover:-translate-y-0.5 active:translate-y-0 transition-all">
            <Plus size={16} /> 新增
          </button>
        </div>
      </header>

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
        <StatsCard icon={User} label="在训队员" value={`${athleteList.filter(a => a.status === '在训').length} 名`} colorTheme="blue" />
        <StatsCard icon={Activity} label="试训选拔" value={`${athleteList.filter(a => a.status === '试训').length} 名`} colorTheme="orange" />
        <StatsCard icon={ArrowUpRight} label="成功输送" value={`${athleteList.filter(a => a.status === '输送').length} 名`} colorTheme="green" />
      </div>

      <div className="bg-white p-5 rounded-xl border border-gray-100 shadow-sm flex flex-col gap-4">
        <div className="flex gap-1 bg-gray-100/50 p-1 rounded-xl w-fit">
          <button onClick={() => { setActiveTab('active'); setSelectedIds(new Set()); }} className={`flex items-center gap-2 px-5 py-2 rounded-lg text-xs font-bold transition-all ${activeTab === 'active' ? 'bg-white shadow-sm text-primary' : 'text-gray-400 hover:text-gray-600'}`}><LayoutGrid size={16} /> 现役梯队</button>
          <button onClick={() => { setActiveTab('archived'); setSelectedIds(new Set()); }} className={`flex items-center gap-2 px-5 py-2 rounded-lg text-xs font-bold transition-all ${activeTab === 'archived' ? 'bg-white shadow-sm text-primary' : 'text-gray-400 hover:text-gray-600'}`}><List size={16} /> 荣誉与归档</button>
        </div>

        <div className="flex flex-wrap gap-4 items-center">
          <div className="relative flex-1 min-w-[300px]">
            <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
            <input value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="w-full pl-11 pr-4 py-2.5 bg-gray-50 border-none rounded-xl text-sm font-bold outline-none focus:ring-4 focus:ring-primary/10 transition-all placeholder:text-gray-400" placeholder="输入运动员姓名、项目或档案编号..." />
          </div>
          <div className="flex items-center gap-4">
            <button 
              onClick={handleToggleSelectAll}
              className="flex items-center gap-2 px-4 py-2.5 bg-gray-50 text-gray-500 rounded-xl text-xs font-bold hover:bg-gray-100 transition-all"
            >
              {selectedIds.size === currentViewAthletes.length && currentViewAthletes.length > 0 ? (
                <><CheckSquare size={16} className="text-primary" /> 取消全选</>
              ) : (
                <><Square size={16} /> 本页全选</>
              )}
            </button>

            <FormField label="" type="select" value={sportFilter} onChange={(e) => setSportFilter(e.target.value)} className="min-w-[150px] !space-y-0 !bg-gray-50">
               <option>所有项目</option>
               {SPORTS_LIST.map(sport => <option key={sport} value={sport}>{sport}</option>)}
            </FormField>
          </div>
        </div>
      </div>

      {activeTab === 'active' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 animate-fade-in">
          {activeSquad.length > 0 ? activeSquad.map(renderAthleteCard) : (
             <div className="col-span-full py-12 text-center text-gray-400"><div className="inline-block p-4 bg-gray-50 rounded-full mb-3"><User size={32} /></div><p className="text-sm font-bold">暂无符合条件的现役运动员</p></div>
          )}
        </div>
      ) : (
        <div className="space-y-8 animate-fade-in">
          {archivedSquadGrouped.length > 0 ? archivedSquadGrouped.map(({ year, athletes }) => (
            <div key={year} className="space-y-4">
              <div className="flex items-center gap-3"><div className="px-3 py-1 bg-primary/10 text-primary text-xs font-black rounded-lg border border-primary/20">{year} 年度输送批次</div><div className="h-px bg-gray-200 flex-1"></div><span className="text-xs font-bold text-gray-400">共 {athletes.length} 人</span></div>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">{athletes.map(renderAthleteCard)}</div>
            </div>
          )) : (
            <div className="py-12 text-center text-gray-400 bg-white rounded-xl border border-gray-100 border-dashed"><div className="inline-block p-4 bg-gray-50 rounded-full mb-3"><ArrowUpRight size={32} /></div><p className="text-sm font-bold">暂无输送记录</p></div>
          )}
        </div>
      )}

      {/* Modal for Creating New Athlete */}
      <Modal 
        isOpen={isFormModalOpen} 
        onClose={() => setIsFormModalOpen(false)} 
        title="录入新运动员"
        maxWidth="max-w-2xl"
        footer={<button onClick={handleCreateAthlete} className="w-full py-4 bg-primary text-white rounded-2xl font-black text-sm uppercase tracking-widest shadow-lg shadow-primary/20 hover:opacity-90 transition-all flex items-center justify-center gap-2"><Check size={18} /> 确认录入档案</button>}
      >
        <div className="space-y-6 pb-4">
           <section className="flex flex-col items-center gap-4 py-4">
              <div onClick={() => fileInputRef.current?.click()} className="relative size-32 rounded-3xl overflow-hidden cursor-pointer group ring-4 ring-primary/10 hover:ring-primary/30 transition-all shadow-xl">
                 {formAthlete.avatar ? <img src={formAthlete.avatar} alt="Avatar" className="size-full object-cover" /> : <div className="size-full bg-gray-50 flex flex-col items-center justify-center text-gray-400"><Camera size={32} /><span className="text-[10px] font-bold mt-1 uppercase tracking-widest">上传</span></div>}
                 <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center"><Upload className="text-white" size={24} /></div>
              </div>
              <input type="file" ref={fileInputRef} onChange={handleImageChange} accept="image/*" className="hidden" />
           </section>
           <div className="grid grid-cols-2 gap-4">
              <FormField label="姓名" value={formAthlete.name} onChange={e => setFormAthlete({...formAthlete, name: e.target.value})} />
              <FormField label="性别" type="select" value={formAthlete.gender} onChange={e => setFormAthlete({...formAthlete, gender: e.target.value as any})}><option>男</option><option>女</option></FormField>
              <FormField label="状态" type="select" value={formAthlete.status} onChange={e => setFormAthlete({...formAthlete, status: e.target.value as any})}><option value="试训">试训</option><option value="在训">在训</option><option value="输送">输送</option></FormField>
              <FormField label="生源学校" value={formAthlete.sourceSchool} onChange={e => setFormAthlete({...formAthlete, sourceSchool: e.target.value})} placeholder="例如：某某小学" />
           </div>
           
           <MultiSelect 
             label="运动项目 (多选)"
             value={formAthlete.projects || []} 
             onChange={(val) => setFormAthlete({...formAthlete, projects: val})}
             options={SPORTS_LIST}
           />

           <div className="grid grid-cols-2 gap-4">
               <FormField label="输送发展" value={formAthlete.transportDirection} onChange={e => setFormAthlete({...formAthlete, transportDirection: e.target.value})} placeholder="例如：某市体校" />
               <FormField label="指导教练" type="select" value={formAthlete.coachId} onChange={e => setFormAthlete({...formAthlete, coachId: e.target.value})}><option value="">未分配</option>{coaches.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</FormField>
           </div>
        </div>
      </Modal>

      {/* SideDrawer for Details with real-time Honors */}
      <SideDrawer
        isOpen={!!selectedAthlete && !isFormModalOpen && !itemToDelete}
        onClose={() => setSelectedAthlete(null)}
        title={selectedAthlete && (
            <div className="flex items-center gap-6">
               <div 
                  className="relative size-16 group cursor-pointer" 
                  onClick={() => detailFileInputRef.current?.click()}
                  title="点击上传新头像"
               >
                  <img src={selectedAthlete.avatar} className="size-full rounded-2xl object-cover shadow-lg" />
                  <div className="absolute inset-0 bg-black/30 rounded-2xl opacity-0 group-hover:opacity-100 flex items-center justify-center transition-all">
                    <Camera size={20} className="text-white" />
                  </div>
               </div>
               <input 
                  type="file" 
                  ref={detailFileInputRef} 
                  className="hidden" 
                  accept="image/*"
                  onChange={handleDetailImageChange}
               />
               <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <h3 className="text-2xl font-black text-gray-900">{selectedAthlete.name}</h3>
                    <button 
                      onClick={() => handleInlineUpdate('gender', selectedAthlete.gender === '男' ? '女' : '男')}
                      className={`text-xl font-bold transition-all hover:scale-110 active:scale-95 ${selectedAthlete.gender === '男' ? 'text-blue-500' : 'text-pink-500'}`}
                      title="点击切换性别"
                    >
                      {selectedAthlete.gender === '男' ? '♂' : '♀'}
                    </button>
                  </div>
                  <p className="text-gray-500 text-sm font-medium">ID: {selectedAthlete.id}</p>
               </div>
            </div>
        )}
        footer={selectedAthlete && (
            <div className="flex gap-4">
               <button onClick={handleSaveInline} className="flex-1 py-3 bg-primary text-white rounded-2xl font-bold text-sm hover:opacity-90 transition-opacity flex items-center justify-center gap-2"><Check size={18} /> 保存更改</button>
               <button onClick={() => setItemToDelete(selectedAthlete.id)} className="px-6 py-3 border border-gray-200 text-gray-400 rounded-2xl font-bold text-sm hover:bg-red-50 hover:text-red-500 transition-colors"><Trash2 size={18} /></button>
            </div>
        )}
      >
        {selectedAthlete && (
           <div className="space-y-6">
              {/* Drawer Tabs */}
              <div className="flex gap-1 bg-gray-100/50 p-1 rounded-xl w-fit">
                <button 
                  onClick={() => setDrawerTab('profile')} 
                  className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-black transition-all ${drawerTab === 'profile' ? 'bg-white text-primary shadow-sm' : 'text-gray-400 hover:text-gray-600'}`}
                >
                  <ClipboardList size={14} /> 档案详情
                </button>
                <button 
                  onClick={() => setDrawerTab('honors')} 
                  className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-black transition-all ${drawerTab === 'honors' ? 'bg-white text-yellow-600 shadow-sm' : 'text-gray-400 hover:text-gray-600'}`}
                >
                  <Trophy size={14} /> 荣誉勋章
                </button>
              </div>

              {/* Tab Content: Profile */}
              {drawerTab === 'profile' && (
                <div className="space-y-8 animate-fade-in">
                  <section className="space-y-4">
                      <div className="flex items-center gap-2 mb-2 text-primary"><Shield size={20} /><h4 className="font-bold text-lg">个人档案</h4></div>
                      <div className="bg-gray-50/50 p-4 rounded-2xl border border-gray-100 space-y-4">
                          <div className="grid grid-cols-2 gap-4">
                              <FormField label="性别" type="select" value={selectedAthlete.gender} onChange={e => handleInlineUpdate('gender', e.target.value)}>
                                 <option value="男">男</option>
                                 <option value="女">女</option>
                              </FormField>
                              <FormField label="当前状态" type="select" value={selectedAthlete.status} onChange={e => handleInlineUpdate('status', e.target.value)}><option value="试训">试训</option><option value="在训">在训</option><option value="输送">输送</option></FormField>
                              <MultiSelect 
                                label="运动项目 (多选)"
                                value={selectedAthlete.projects} 
                                onChange={(val) => handleInlineUpdate('projects', val)}
                                options={SPORTS_LIST}
                                className="col-span-1" 
                              />
                              <FormField label="指导教练" type="select" value={selectedAthlete.coachId} onChange={e => handleInlineUpdate('coachId', e.target.value)}><option value="">未分配</option>{coaches.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</FormField>
                              <FormField label="竞技等级" type="select" value={selectedAthlete.level} onChange={e => handleInlineUpdate('level', e.target.value)}>{ATHLETE_LEVELS.map(l => <option key={l} value={l}>{l}</option>)}</FormField>
                              <FormField label="班级/年级" value={selectedAthlete.grade} onChange={e => handleInlineUpdate('grade', e.target.value)} />
                          </div>
                      </div>
                  </section>

                  <section>
                    <div className="flex items-center gap-2 mb-4 text-primary"><Activity size={20} /><h4 className="font-bold text-lg">体能素质档案</h4></div>
                    <div className="grid grid-cols-2 gap-4">
                        <FormField label="身高 (cm)" type="number" value={selectedAthlete.physical.height} onChange={e => handleInlineUpdate('physical.height', e.target.value)} />
                        <FormField label="体重 (kg)" type="number" value={selectedAthlete.physical.weight} onChange={e => handleInlineUpdate('physical.weight', e.target.value)} />
                        <FormField label="肺活量 (ml)" type="number" value={selectedAthlete.physical.lungCapacity} onChange={e => handleInlineUpdate('physical.lungCapacity', e.target.value)} />
                        
                        {/* Dynamic Field: Jump or Run */}
                        <div className="space-y-1.5">
                           <div className="flex items-center justify-between">
                              <div className="flex bg-gray-100 p-0.5 rounded-lg">
                                 <button 
                                   onClick={() => setPhysicalTestTab('jump')}
                                   className={`px-3 py-0.5 rounded-md text-[10px] font-bold transition-all ${physicalTestTab === 'jump' ? 'bg-primary text-white shadow-sm' : 'text-gray-400'}`}
                                 >
                                   立定跳远
                                 </button>
                                 <button 
                                   onClick={() => setPhysicalTestTab('run')}
                                   className={`px-3 py-0.5 rounded-md text-[10px] font-bold transition-all ${physicalTestTab === 'run' ? 'bg-primary text-white shadow-sm' : 'text-gray-400'}`}
                                 >
                                   50米
                                 </button>
                              </div>
                           </div>
                           
                           {physicalTestTab === 'jump' ? (
                              <input 
                                 type="number"
                                 className="w-full bg-gray-50 border border-transparent focus:border-primary/20 rounded-xl py-2.5 px-4 text-sm font-bold focus:ring-4 focus:ring-primary/10 outline-none transition-all placeholder:text-gray-400 text-gray-700"
                                 value={selectedAthlete.physical.standingJump || ''}
                                 onChange={e => handleInlineUpdate('physical.standingJump', e.target.value)}
                                 placeholder="0"
                              />
                           ) : (
                              <input 
                                 type="number"
                                 className="w-full bg-gray-50 border border-transparent focus:border-primary/20 rounded-xl py-2.5 px-4 text-sm font-bold focus:ring-4 focus:ring-primary/10 outline-none transition-all placeholder:text-gray-400 text-gray-700"
                                 value={selectedAthlete.physical.run50m || ''}
                                 onChange={e => handleInlineUpdate('physical.run50m', e.target.value)}
                                 placeholder="0"
                              />
                           )}
                        </div>
                    </div>
                  </section>

                  <section>
                    <div className="flex items-center gap-2 mb-4 text-primary"><Home size={20} /><h4 className="font-bold text-lg">生源与输送记录</h4></div>
                    <div className="space-y-4">
                        <FormField label="生源学校" value={selectedAthlete.sourceSchool || ''} onChange={e => handleInlineUpdate('sourceSchool', e.target.value)} placeholder="记录学生来源学校" />
                        <FormField label="输送发展/目的地" value={selectedAthlete.transportDirection || ''} onChange={e => handleInlineUpdate('transportDirection', e.target.value)} placeholder="记录学生输送后的去向" />
                    </div>
                  </section>
                </div>
              )}

              {/* Tab Content: Honors */}
              {drawerTab === 'honors' && (
                <div className="space-y-4 animate-fade-in">
                  <div className="flex items-center justify-between mb-4">
                      <div className="flex items-center gap-2 text-yellow-600"><Trophy size={20} /><h4 className="font-bold text-lg">赛事勋章墙</h4></div>
                      <span className="text-xs font-bold text-gray-400">实时匹配档案库</span>
                  </div>
                  {athleteHonors.length > 0 ? (
                      <div className="space-y-3">
                        {athleteHonors.map(h => (
                            <div key={h.id} className="p-4 bg-yellow-50/50 border border-yellow-100 rounded-2xl flex justify-between items-center group hover:bg-yellow-50 transition-colors">
                              <div>
                                  <p className="text-[10px] text-yellow-700 font-black uppercase tracking-widest">{h.level}勋章 · {h.date}</p>
                                  <h5 className="text-sm font-black text-gray-900">{h.competition}</h5>
                                  <p className="text-xs font-bold text-yellow-600">{h.title} ({h.group})</p>
                              </div>
                              <div className="p-2 bg-white rounded-lg opacity-0 group-hover:opacity-100 transition-opacity shadow-sm">
                                  <Award size={16} className="text-yellow-500" />
                              </div>
                            </div>
                        ))}
                      </div>
                  ) : (
                      <div className="p-12 text-center bg-gray-50 rounded-xl border border-dashed border-gray-200 flex flex-col items-center gap-3">
                        <Trophy size={32} className="text-gray-300" />
                        <p className="text-xs text-gray-400 font-bold">暂无匹配的勋章记录，请前往荣誉库核对姓名。</p>
                      </div>
                  )}
                </div>
              )}
           </div>
        )}
      </SideDrawer>

      <Modal isOpen={!!itemToDelete && !isFormModalOpen} onClose={() => setItemToDelete(null)} title="确认删除？" maxWidth="max-w-sm">
         <div className="text-center p-4">
            <AlertTriangle size={48} className="text-red-500 mx-auto mb-4" />
            <p className="text-sm text-gray-500 font-bold mb-8">此操作不可撤销，确认删除该运动员档案？</p>
            <div className="flex gap-4">
               <button onClick={() => setItemToDelete(null)} className="flex-1 py-3 bg-gray-100 text-gray-500 rounded-xl font-bold">取消</button>
               <button onClick={confirmDeleteAthlete} className="flex-1 py-3 bg-red-500 text-white rounded-xl font-bold">确认删除</button>
            </div>
         </div>
      </Modal>
    </div>
  );
};
