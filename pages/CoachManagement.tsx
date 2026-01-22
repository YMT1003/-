
import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Search, UserPlus, Trophy, Users, X, Briefcase, Star, Phone, Mail, Edit2, Trash2, AlertTriangle, Camera, Upload, Loader2, Square, CheckSquare, RefreshCcw, Check, UserCheck, ChevronRight, User, LayoutGrid, List } from 'lucide-react';
import { Coach, Athlete, COACH_PROJECT_LIST, UserRole, HonorRecord } from '../types';
import { NavigationPayload } from '../App';
import { DB } from '../services/db';
import { Modal, SideDrawer, FormField } from '../components/UIComponents';

interface CoachManagementProps {
  payload: NavigationPayload | null;
  onClearPayload: () => void;
  onNavigate: (payload: NavigationPayload) => void;
  role: UserRole;
}

type DrawerTab = 'team' | 'honors';

export const CoachManagement: React.FC<CoachManagementProps> = ({ payload, onClearPayload, onNavigate, role }) => {
  const [coachList, setCoachList] = useState<Coach[]>([]);
  const [allAthletes, setAllAthletes] = useState<Athlete[]>([]);
  const [allHonors, setAllHonors] = useState<HonorRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedCoach, setSelectedCoach] = useState<Coach | null>(null);
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [isEditMode, setIsEditMode] = useState(false);
  const [itemToDelete, setItemToDelete] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [athleteSearchTerm, setAthleteSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [sportFilter, setSportFilter] = useState('');
  
  // New State for Coach Profile's Athlete List Tab (Active vs Archived Athletes)
  const [coachAthleteTab, setCoachAthleteTab] = useState<'active' | 'archived'>('active');
  // New State for Drawer Main Tabs (Team Management vs Honors)
  const [drawerTab, setDrawerTab] = useState<DrawerTab>('team');
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [formCoach, setFormCoach] = useState<Partial<Coach>>({
    name: '', title: '', sport: COACH_PROJECT_LIST[0], status: '在职', avatar: '', phone: '', email: '',
    workStartDate: new Date().toISOString().split('T')[0]
  });

  const loadData = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [coaches, athletes, honors] = await Promise.all([
        DB.getCoaches(),
        DB.getAthletes(),
        DB.getHonors()
      ]);
      setCoachList(coaches);
      setAllAthletes(athletes);
      setAllHonors(honors);
    } catch (err) {
      console.error("Failed to load coach data:", err);
      setError("无法加载教练员数据。");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    if (payload && payload.view === 'coaches' && payload.targetId) {
      const found = coachList.find(c => c.id === payload.targetId);
      if (found) {
          setSelectedCoach(found);
          setDrawerTab('honors'); // Navigate directly to honors tab if payload requests it
      }
      onClearPayload();
    }
  }, [payload, coachList]);

  const filteredCoaches = useMemo(() => {
    return coachList.filter(c => {
      const matchesSearch = c.name.includes(searchTerm) || c.title.includes(searchTerm) || c.sport.includes(searchTerm);
      const matchesStatus = statusFilter === '' || c.status === statusFilter;
      const matchesSport = sportFilter === '' || c.sport === sportFilter;
      return matchesSearch && matchesStatus && matchesSport;
    });
  }, [coachList, searchTerm, statusFilter, sportFilter]);

  // Real-time linking: Match honors by coach name inside array
  const coachHonors = useMemo(() => {
    if (!selectedCoach) return [];
    return allHonors.filter(h => 
      Array.isArray(h.coach) ? h.coach.includes(selectedCoach.name) : (h.coach as any).includes(selectedCoach.name)
    );
  }, [selectedCoach, allHonors]);

  // Filtered athletes for team management (Respecting Tab + Search)
  const filteredTeamAthletes = useMemo(() => {
    let base = allAthletes;
    
    // 1. Filter by Status (Tab)
    if (coachAthleteTab === 'active') {
      base = base.filter(a => a.status === '在训' || a.status === '试训');
    } else {
      base = base.filter(a => a.status === '输送');
    }

    // 2. Filter by Search Term
    if (!athleteSearchTerm) return base;
    return base.filter(a => a.name.includes(athleteSearchTerm) || a.projects.some(p => p.includes(athleteSearchTerm)));
  }, [allAthletes, athleteSearchTerm, coachAthleteTab]);

  const handleSaveCoach = async () => {
    try {
      const coachToSave = {
        ...formCoach,
        id: isEditMode ? formCoach.id : `C-${Date.now()}`,
        avatar: formCoach.avatar || `https://i.pravatar.cc/150?u=${Date.now()}`,
        workStartDate: formCoach.workStartDate || new Date().toISOString().split('T')[0],
        teamSize: allAthletes.filter(a => a.coachId === (isEditMode ? formCoach.id : `C-${Date.now()}`)).length,
        totalHonors: formCoach.totalHonors || 0,
        description: '', 
      } as Coach;

      await DB.saveCoach(coachToSave);
      await loadData();
      setIsFormModalOpen(false);
    } catch (err) {
      alert("保存失败");
    }
  };

  const handleToggleAthleteTeam = async (athlete: Athlete) => {
    if (!selectedCoach) return;
    const updatedAthlete = { ...athlete };
    if (athlete.coachId === selectedCoach.id) {
      updatedAthlete.coachId = '';
      updatedAthlete.coachName = '未分配';
    } else {
      updatedAthlete.coachId = selectedCoach.id;
      updatedAthlete.coachName = selectedCoach.name;
    }
    await DB.saveAthlete(updatedAthlete);
    // Refresh local state
    setAllAthletes(prev => prev.map(a => a.id === updatedAthlete.id ? updatedAthlete : a));
  };

  const confirmDeleteCoach = async () => {
    if (itemToDelete) {
      try {
        await DB.deleteCoach(itemToDelete);
        await loadData();
        setSelectedCoach(null);
        setItemToDelete(null);
        setIsFormModalOpen(false);
      } catch (err) {
        alert("删除失败");
      }
    }
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => setFormCoach(prev => ({ ...prev, avatar: reader.result as string }));
      reader.readAsDataURL(file);
    }
  };

  const calculateYears = (date: string) => {
    const start = new Date(date);
    const now = new Date();
    const diff = now.getFullYear() - start.getFullYear();
    return diff > 0 ? diff : 1;
  };

  const handleOpenCoachDetails = (coach: Coach) => {
      setSelectedCoach(coach);
      setDrawerTab('team'); // Default to Team Management
  };

  return (
    <div className="p-6 space-y-4 animate-fade-in">
      <header className="mb-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-black tracking-tight text-gray-900">教练员档案管理</h2>
          <p className="text-gray-500 text-xs mt-0.5">深度核查教职人员带队表现与勋章成就同步状态。</p>
        </div>
        <button 
          onClick={() => { 
            setFormCoach({ name: '', title: '', sport: COACH_PROJECT_LIST[0], status: '在职', avatar: '', phone: '', email: '', workStartDate: new Date().toISOString().split('T')[0] }); 
            setIsEditMode(false); 
            setIsFormModalOpen(true); 
          }} 
          className="px-6 py-2.5 bg-primary text-white rounded-xl text-xs font-bold shadow-lg shadow-primary/20 flex items-center gap-2 hover:bg-primary-dark hover:-translate-y-0.5 active:translate-y-0 transition-all"
        >
          <UserPlus size={16} /> 添加教练员
        </button>
      </header>

      <div className="mb-8 flex flex-col md:flex-row gap-4 bg-white p-5 rounded-xl border border-gray-100 shadow-sm">
        <div className="relative flex-1 group">
          <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-primary transition-colors" />
          <input value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="w-full pl-11 pr-4 py-2.5 bg-gray-50 border border-transparent rounded-xl text-sm focus:ring-4 focus:ring-primary/10 outline-none font-bold placeholder:text-gray-400 transition-all" placeholder="搜索教练姓名、职称、负责项目..." type="text" />
        </div>
        <div className="flex gap-3">
          <FormField label="" type="select" value={sportFilter} onChange={(e) => setSportFilter(e.target.value)} className="min-w-[160px] !space-y-0 !bg-gray-50 !border-transparent">
            <option value="">所有项目</option>
            {COACH_PROJECT_LIST.map(sport => <option key={sport} value={sport}>{sport}</option>)}
          </FormField>
          <FormField label="" type="select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="min-w-[140px] !space-y-0 !bg-gray-50 !border-transparent">
            <option value="">全部状态</option>
            <option value="在职">在职</option>
            <option value="实习">实习</option>
            <option value="离职">离职</option>
          </FormField>
        </div>
      </div>

      {isLoading ? (
        <div className="h-64 flex flex-col items-center justify-center text-gray-300 gap-3"><Loader2 className="animate-spin" size={40} /><span className="text-xs font-bold uppercase tracking-widest">同步师资库中...</span></div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filteredCoaches.map((coach) => {
            const matchedHonorsCount = allHonors.filter(h => 
              Array.isArray(h.coach) ? h.coach.includes(coach.name) : (h.coach as any).includes(coach.name)
            ).length;
            const currentTeamSize = allAthletes.filter(a => a.coachId === coach.id).length;
            return (
              <div key={coach.id} onClick={() => handleOpenCoachDetails(coach)} className={`bg-white rounded-xl border ${selectedCoach?.id === coach.id ? 'border-primary ring-2 ring-primary/20' : 'border-gray-100'} shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all group cursor-pointer overflow-hidden`}>
                <div className="p-5">
                  <div className="flex flex-col items-center">
                    <img src={coach.avatar} alt={coach.name} className="size-20 rounded-full object-cover border-4 border-gray-50 mb-3" />
                    <h3 className="text-lg font-black text-gray-900">{coach.name}</h3>
                    <p className="text-[10px] font-bold text-primary uppercase tracking-widest mb-4 truncate text-center w-full px-2">{coach.sport}</p>
                    <div className="w-full grid grid-cols-2 gap-2 mb-4">
                      <div className="bg-gray-50 p-2.5 rounded-xl text-center"><p className="text-[9px] text-gray-400 font-bold mb-1 uppercase">带队</p><p className="text-sm font-black text-gray-800">{currentTeamSize} 名</p></div>
                      <div className="bg-gray-50 p-2.5 rounded-xl text-center"><p className="text-[9px] text-gray-400 font-bold mb-1 uppercase">勋章</p><p className="text-sm font-black text-primary">{matchedHonorsCount} 项</p></div>
                    </div>
                    <button className="w-full py-2 bg-gray-50 text-gray-600 rounded-lg text-[10px] font-black uppercase tracking-widest hover:bg-gray-100 transition-colors">查看档案</button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Details SideDrawer */}
      <SideDrawer 
        isOpen={!!selectedCoach && !isFormModalOpen && !itemToDelete} 
        onClose={() => setSelectedCoach(null)}
        title={selectedCoach && <div className="text-lg font-black text-gray-900">教练员深度档案</div>}
        actions={selectedCoach && <button onClick={() => { setFormCoach(selectedCoach); setIsEditMode(true); setIsFormModalOpen(true); }} className="p-2 hover:bg-gray-100 rounded-full text-primary transition-colors"><Edit2 size={20} /></button>}
      >
        {selectedCoach && (
           <div className="space-y-6">
              <div className="flex items-start gap-6">
                <img src={selectedCoach.avatar} className="size-24 rounded-2xl object-cover shadow-xl border-4 border-white" />
                <div className="flex-1 pt-1">
                  <h4 className="text-2xl font-black text-gray-900 mb-1">{selectedCoach.name}</h4>
                  <p className="text-primary font-bold text-xs mb-3">{selectedCoach.title} · {selectedCoach.sport}</p>
                  <div className="bg-gray-50/50 p-3 rounded-xl border border-gray-100 space-y-2">
                    <div className="flex items-center gap-2 text-xs font-bold text-gray-700"><Phone size={14} className="text-primary" />{selectedCoach.phone || '未录入'}</div>
                    <div className="flex items-center gap-2 text-xs font-bold text-gray-700"><Mail size={14} className="text-primary" />{selectedCoach.email || '未录入'}</div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="bg-primary/5 p-3 rounded-xl border border-primary/10"><div className="text-[9px] font-bold text-primary uppercase mb-1">工龄</div><p className="text-lg font-black text-gray-900">{calculateYears(selectedCoach.workStartDate)} 年</p></div>
                <div className="bg-orange-50 p-3 rounded-xl border border-orange-100"><div className="text-[9px] font-bold text-orange-600 uppercase mb-1">队员</div><p className="text-lg font-black text-gray-900">{allAthletes.filter(a => a.coachId === selectedCoach.id).length} 名</p></div>
                <div className="bg-blue-50 p-3 rounded-xl border border-blue-100"><div className="text-[9px] font-bold text-blue-600 uppercase mb-1">实时勋章</div><p className="text-lg font-black text-gray-900">{coachHonors.length} 项</p></div>
              </div>

              {/* Drawer Tabs */}
              <div className="flex gap-1 bg-gray-100/50 p-1 rounded-xl w-fit mt-2">
                <button 
                  onClick={() => setDrawerTab('team')} 
                  className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-black transition-all ${drawerTab === 'team' ? 'bg-white text-primary shadow-sm' : 'text-gray-400 hover:text-gray-600'}`}
                >
                  <Users size={14} /> 队伍管理
                </button>
                <button 
                  onClick={() => setDrawerTab('honors')} 
                  className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-black transition-all ${drawerTab === 'honors' ? 'bg-white text-yellow-600 shadow-sm' : 'text-gray-400 hover:text-gray-600'}`}
                >
                  <Trophy size={14} /> 带队荣誉
                </button>
              </div>

              {/* Tab Content: Team Management */}
              {drawerTab === 'team' && (
                  <section className="bg-white rounded-2xl border border-gray-100 overflow-hidden animate-fade-in">
                    <div className="p-4 border-b border-gray-50 flex flex-col gap-4 bg-gray-50/50">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2 text-gray-900"><UserCheck size={18} className="text-primary" /><h5 className="font-black text-sm">队伍成员管理</h5></div>
                            <span className="text-[10px] font-bold text-gray-400">已勾选 {allAthletes.filter(a => a.coachId === selectedCoach.id).length} 名运动员</span>
                        </div>
                        
                        {/* New Tab Switcher for Athletes List */}
                        <div className="flex gap-1 bg-gray-200/50 p-1 rounded-xl w-fit">
                            <button 
                                onClick={() => setCoachAthleteTab('active')} 
                                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-black transition-all ${coachAthleteTab === 'active' ? 'bg-white shadow-sm text-primary' : 'text-gray-400'}`}
                            >
                                <LayoutGrid size={14} /> 现役梯队 ({allAthletes.filter(a => a.status !== '输送').length})
                            </button>
                            <button 
                                onClick={() => setCoachAthleteTab('archived')} 
                                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-black transition-all ${coachAthleteTab === 'archived' ? 'bg-white shadow-sm text-primary' : 'text-gray-400'}`}
                            >
                                <List size={14} /> 归档输送 ({allAthletes.filter(a => a.status === '输送').length})
                            </button>
                        </div>

                        <div className="relative">
                            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                            <input 
                                value={athleteSearchTerm} 
                                onChange={(e) => setAthleteSearchTerm(e.target.value)} 
                                placeholder={`在${coachAthleteTab === 'active' ? '现役' : '归档'}中搜索...`} 
                                className="w-full pl-9 pr-3 py-2 bg-white border border-gray-200 rounded-xl text-xs font-bold outline-none focus:ring-2 focus:ring-primary/20"
                            />
                        </div>
                    </div>
                    <div className="max-h-[500px] overflow-y-auto p-4 space-y-2 no-scrollbar">
                      {filteredTeamAthletes.map(athlete => {
                        const isMember = athlete.coachId === selectedCoach.id;
                        return (
                            <div 
                                key={athlete.id} 
                                onClick={() => handleToggleAthleteTeam(athlete)}
                                className={`flex items-center justify-between p-3 rounded-xl border transition-all cursor-pointer ${isMember ? 'bg-primary/5 border-primary/40' : 'bg-white border-transparent hover:bg-gray-50'}`}
                            >
                                <div className="flex items-center gap-3">
                                    <img src={athlete.avatar} className="size-8 rounded-lg object-cover" />
                                    <div>
                                        <p className={`text-xs font-bold ${isMember ? 'text-primary' : 'text-gray-700'}`}>{athlete.name}</p>
                                        <p className="text-[9px] text-gray-500">{athlete.projects.join(', ')} · {athlete.status}</p>
                                    </div>
                                </div>
                                <div className={`p-1.5 rounded-lg ${isMember ? 'bg-primary text-white' : 'bg-gray-100 text-gray-300'}`}>
                                    {isMember ? <CheckSquare size={14} /> : <Square size={14} />}
                                </div>
                            </div>
                        );
                      })}
                      {filteredTeamAthletes.length === 0 && (
                        <div className="p-8 text-center flex flex-col items-center gap-3">
                          <Search size={32} className="text-gray-200" />
                          <p className="text-xs text-gray-400 font-bold">未在{coachAthleteTab === 'active' ? '现役梯队' : '归档档案'}中找到匹配项</p>
                        </div>
                      )}
                    </div>
                  </section>
              )}

              {/* Tab Content: Honors */}
              {drawerTab === 'honors' && (
                  <section className="animate-fade-in">
                     <div className="flex items-center justify-between mb-4">
                        <div className="flex items-center gap-2 text-yellow-600"><Trophy size={20} /><h4 className="font-bold text-lg">带队荣誉展示</h4></div>
                        <span className="text-xs font-bold text-gray-400">核查指导记录</span>
                     </div>
                     {coachHonors.length > 0 ? (
                        <div className="space-y-3">
                           {coachHonors.map(h => (
                              <div key={h.id} className="p-4 bg-yellow-50/50 border border-yellow-100 rounded-xl flex justify-between items-center group cursor-pointer hover:bg-yellow-50 transition-colors" onClick={() => onNavigate({ view: 'honors', targetId: h.id })}>
                                 <div>
                                    <p className="text-[10px] text-yellow-700 font-black uppercase tracking-widest">{h.level}荣誉 · {h.date}</p>
                                    <h5 className="text-sm font-black text-gray-900">{h.competition}</h5>
                                    <p className="text-xs font-bold text-yellow-600">{h.title} · 主体: {h.type}</p>
                                 </div>
                                 <ChevronRight size={16} className="text-yellow-600" />
                              </div>
                           ))}
                        </div>
                     ) : (
                        <div className="p-12 text-center bg-gray-50 rounded-xl border border-dashed border-gray-200"><p className="text-xs text-gray-400 font-bold">暂无匹配的指导荣誉记录</p></div>
                     )}
                  </section>
              )}
           </div>
        )}
      </SideDrawer>

      {/* Add/Edit Modal */}
      <Modal
         isOpen={isFormModalOpen}
         onClose={() => setIsFormModalOpen(false)}
         title={isEditMode ? '编辑档案' : '录入新教练'}
         footer={<button onClick={handleSaveCoach} className="w-full py-4 bg-primary text-white rounded-2xl font-black text-sm uppercase tracking-widest shadow-lg shadow-primary/20 hover:opacity-90 flex items-center justify-center gap-2"><Check size={18} /> 确认保存</button>}
      >
          <div className="space-y-4">
              <div className="flex flex-col items-center gap-4 py-2">
                <div onClick={() => fileInputRef.current?.click()} className="relative size-28 rounded-full overflow-hidden cursor-pointer group ring-4 ring-primary/10 hover:ring-primary/30 transition-all shadow-lg">
                  {formCoach.avatar ? <img src={formCoach.avatar} alt="Avatar" className="size-full object-cover" /> : <div className="size-full bg-gray-50 flex flex-col items-center justify-center text-gray-400"><Camera size={28} /><span className="text-[10px] font-bold mt-1 uppercase tracking-widest">上传</span></div>}
                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center"><Upload className="text-white" size={20} /></div>
                </div>
                <input type="file" ref={fileInputRef} onChange={handleImageChange} accept="image/*" className="hidden" />
              </div>
              <FormField label="姓名" value={formCoach.name} onChange={e => setFormCoach({...formCoach, name: e.target.value})} />
              <FormField label="负责项目" type="select" value={formCoach.sport} onChange={e => setFormCoach({...formCoach, sport: e.target.value})}>
                {COACH_PROJECT_LIST.map(s => <option key={s} value={s}>{s}</option>)}
              </FormField>
              <FormField label="职称" value={formCoach.title} onChange={e => setFormCoach({...formCoach, title: e.target.value})} />
              <div className="grid grid-cols-2 gap-4">
                <FormField label="联系电话" value={formCoach.phone} onChange={e => setFormCoach({...formCoach, phone: e.target.value})} />
                <FormField label="电子邮箱" value={formCoach.email} onChange={e => setFormCoach({...formCoach, email: e.target.value})} />
              </div>
              <div className="grid grid-cols-2 gap-4">
                  <FormField label="入职时间" type="date" value={formCoach.workStartDate} onChange={e => setFormCoach({...formCoach, workStartDate: e.target.value})} />
                  <FormField label="状态" type="select" value={formCoach.status} onChange={e => setFormCoach({...formCoach, status: e.target.value as any})}>
                    <option value="在职">在职</option>
                    <option value="实习">实习</option>
                    <option value="离职">离职</option>
                  </FormField>
              </div>
          </div>
      </Modal>

      {/* Delete Modal */}
      <Modal isOpen={!!itemToDelete && !isFormModalOpen} onClose={() => setItemToDelete(null)} title="确认删除？" maxWidth="max-w-sm">
         <div className="text-center p-4">
            <AlertTriangle size={48} className="text-red-500 mx-auto mb-4" />
            <p className="text-sm text-gray-500 font-bold mb-8">此操作不可撤销，确认删除该教练员档案？</p>
            <div className="flex gap-4">
               <button onClick={() => setItemToDelete(null)} className="flex-1 py-3 bg-gray-100 text-gray-500 rounded-xl font-bold">取消</button>
               <button onClick={confirmDeleteCoach} className="flex-1 py-3 bg-red-500 text-white rounded-xl font-bold">确认删除</button>
            </div>
         </div>
      </Modal>
    </div>
  );
};
