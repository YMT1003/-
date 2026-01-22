
import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Plus, Trophy, Users, User, Search, Calendar, Award, X, Edit2, Archive, Loader2, AlertTriangle, RefreshCcw, Check, Upload, Download, FileSpreadsheet, Trash2, CheckSquare, Square } from 'lucide-react';
import * as XLSX from 'xlsx';
import { HonorRecord, UserRole, HonorLevel, Coach } from '../types';
import { NavigationPayload } from '../App';
import { DB } from '../services/db';
import { Modal, FormField } from '../components/UIComponents';

const HONOR_LEVELS = ['所有等级', '国家级', '省级', '市级', '区级', '校级'];

interface HonorsManagementProps {
  payload: NavigationPayload | null;
  onClearPayload: () => void;
  role: UserRole;
}

export const HonorsManagement: React.FC<HonorsManagementProps> = ({ payload, onClearPayload, role }) => {
  const [honorList, setHonorList] = useState<HonorRecord[]>([]);
  const [coaches, setCoaches] = useState<Coach[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isEditMode, setIsEditMode] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [highlightedId, setHighlightedId] = useState<string | null>(null);
  const [itemToDelete, setItemToDelete] = useState<string | null>(null);

  // Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState('全部');
  const [selectedYear, setSelectedYear] = useState<string>('所有年份');
  const [selectedLevel, setSelectedLevel] = useState<string>('所有等级');

  const fileInputRef = useRef<HTMLInputElement>(null);

  const [formHonor, setFormHonor] = useState<Partial<HonorRecord>>({
    type: '运动员个人', title: '', level: '校级', competition: '', group: '',
    date: new Date().toISOString().split('T')[0], coach: [], leader: '', participants: []
  });

  const loadData = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [data, coachData] = await Promise.all([
        DB.getHonors(),
        DB.getCoaches()
      ]);
      setHonorList(data);
      setCoaches(coachData);
    } catch (err) {
      console.error("Honors fetch error:", err);
      setError("无法加载荣誉记录。");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    if (payload && payload.view === 'honors' && payload.targetId) {
      setSearchTerm('');
      setSelectedYear('所有年份');
      setSelectedLevel('所有等级');
      setHighlightedId(payload.targetId);
      setTimeout(() => setHighlightedId(null), 3000);
      onClearPayload();
    }
  }, [payload]);

  const availableYears = useMemo(() => {
    const years = new Set<string>(honorList.map(h => h.date.split('-')[0]));
    return ['所有年份', ...Array.from(years).sort((a, b) => b.localeCompare(a))];
  }, [honorList]);

  const filteredHonors = useMemo(() => {
    return honorList
      .filter(h => {
        const term = searchTerm.toLowerCase();
        const matchesSearch = h.competition.toLowerCase().includes(term) || 
                             h.participants.join(' ').toLowerCase().includes(term) || 
                             h.title.toLowerCase().includes(term) || 
                             h.leader.toLowerCase().includes(term) || 
                             h.coach.join(' ').toLowerCase().includes(term);
        const matchesType = typeFilter === '全部' || h.type.includes(typeFilter);
        const matchesYear = selectedYear === '所有年份' || h.date.startsWith(selectedYear);
        const matchesLevel = selectedLevel === '所有等级' || h.level === selectedLevel;
        return matchesSearch && matchesType && matchesYear && matchesLevel;
      })
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [honorList, searchTerm, typeFilter, selectedYear, selectedLevel]);

  const handleSaveHonor = async () => {
    try {
      if (!formHonor.title || !formHonor.competition || !formHonor.coach || formHonor.coach.length === 0) {
        alert("请填写完整的奖项信息与指导教练");
        return;
      }

      const recordToSave = {
        ...formHonor,
        id: isEditMode && editingId ? editingId : `H-${Date.now()}`,
      } as HonorRecord;

      await DB.saveHonor(recordToSave);
      await loadData();
      
      setIsAddModalOpen(false);
      setIsEditMode(false);
      setEditingId(null);
    } catch (err) {
      alert("保存记录失败");
    }
  };

  const handleDeleteHonor = async () => {
    if (itemToDelete) {
      try {
        await DB.deleteHonor(itemToDelete);
        await loadData();
        setItemToDelete(null);
      } catch (err) {
        alert("删除记录失败");
      }
    }
  };

  const openEditModal = (h: HonorRecord) => {
    setFormHonor({
      ...h,
      coach: Array.isArray(h.coach) ? h.coach : [h.coach]
    });
    setEditingId(h.id);
    setIsEditMode(true);
    setIsAddModalOpen(true);
  };

  const openAddModal = () => {
    setFormHonor({
      type: '运动员个人', title: '', level: '校级', competition: '', group: '',
      date: new Date().toISOString().split('T')[0], coach: [], leader: '', participants: []
    });
    setIsEditMode(false);
    setIsAddModalOpen(true);
  };

  const toggleCoachSelection = (coachName: string) => {
    const currentCoaches = formHonor.coach || [];
    if (currentCoaches.includes(coachName)) {
      setFormHonor({ ...formHonor, coach: currentCoaches.filter(c => c !== coachName) });
    } else {
      setFormHonor({ ...formHonor, coach: [...currentCoaches, coachName] });
    }
  };

  const downloadTemplate = () => {
    const headers = [['获奖日期', '赛事名称', '赛事等级', '组别', '具体奖项', '获奖主体', '指导教练', '领队领导', '获奖人员']];
    const example = [['2025/3/12', '全国青少年田径锦标赛', '全国级', '男子甲组', '100米第一名', '运动员个人', '张教练, 李教练', '王校长', '陈晓东, 李明']];
    const worksheet = XLSX.utils.aoa_to_sheet([...headers, ...example]);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "荣誉录入模版");
    XLSX.writeFile(workbook, "荣誉记录导入模版.xlsx");
  };

  const handleExport = () => {
    if (honorList.length === 0) {
      alert("暂无数据可导出");
      return;
    }
    const exportData = honorList.map(h => ({
      '获奖日期': h.date,
      '赛事名称': h.competition,
      '赛事等级': h.level,
      '组别': h.group,
      '具体奖项': h.title,
      '获奖主体': h.type,
      '指导教练': h.coach.join(', '),
      '领队领导': h.leader,
      '获奖人员': h.participants.join(', ')
    }));
    const worksheet = XLSX.utils.json_to_sheet(exportData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "荣誉记录");
    XLSX.writeFile(workbook, `荣誉记录导出_${new Date().toISOString().split('T')[0]}.xlsx`);
  };

  const handleImport = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const data = e.target?.result;
        const workbook = XLSX.read(data, { type: 'binary' });
        const sheet = workbook.Sheets[workbook.SheetNames[0]];
        const rows: any[] = XLSX.utils.sheet_to_json(sheet);
        let count = 0;
        for (const row of rows) {
           let dateStr = new Date().toISOString().split('T')[0];
           if (row['获奖日期']) {
              if (typeof row['获奖日期'] === 'number') {
                 const date = new Date((row['获奖日期'] - (25567 + 2))*86400*1000); 
                 dateStr = date.toISOString().split('T')[0];
              } else {
                 const parts = String(row['获奖日期']).split(/[-/]/);
                 if (parts.length === 3) dateStr = `${parts[0]}-${parts[1].padStart(2, '0')}-${parts[2].padStart(2, '0')}`;
                 else dateStr = String(row['获奖日期']);
              }
           }
           let level: HonorLevel = '校级';
           const rawLevel = row['赛事等级'] || '';
           if (rawLevel.includes('全国') || rawLevel.includes('国家')) level = '国家级';
           else if (rawLevel.includes('省')) level = '省级';
           else if (rawLevel.includes('市')) level = '市级';
           else if (rawLevel.includes('区')) level = '区级';

           let type: any = '运动员个人';
           const rawType = row['获奖主体'] || '';
           if (rawType.includes('团体')) type = '团体';
           else if (rawType.includes('教练')) type = '教练员个人';

           const coachStr = row['指导教练'] || '';
           const coachArray = coachStr ? String(coachStr).split(/[,，、]/).map((s: string) => s.trim()) : [];

           const participantsStr = row['获奖人员'] || '';
           const participants = participantsStr ? String(participantsStr).split(/[,，、]/).map((s: string) => s.trim()) : [];
           if (!row['赛事名称'] || !row['具体奖项']) continue;

           const newHonor: HonorRecord = {
              id: `H-IMP-${Date.now()}-${Math.random().toString(36).substr(2,4)}`,
              date: dateStr,
              competition: row['赛事名称'],
              level: level,
              group: row['组别'] || '',
              title: row['具体奖项'],
              type: type,
              coach: coachArray,
              leader: row['领队领导'] || '',
              participants: participants
           };
           await DB.saveHonor(newHonor);
           count++;
        }
        await loadData();
        alert(`成功导入 ${count} 条荣誉记录，相关教练与运动员荣誉已同步。`);
      } catch (err) {
        alert('文件解析失败，请确保使用正确的Excel模版');
      }
    };
    reader.readAsBinaryString(file);
    event.target.value = '';
  };

  return (
    <div className="p-6 space-y-4 animate-fade-in">
      <header className="mb-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-black text-gray-900 tracking-tight">获奖记录归档</h2>
          <p className="text-gray-500 text-xs mt-0.5">系统实时管理荣誉勋章，自动关联教练员与运动员档案累计荣誉。</p>
        </div>
        <div className="flex items-center gap-2">
           <input type="file" ref={fileInputRef} onChange={handleImport} className="hidden" accept=".xlsx, .xls" />
           <button onClick={downloadTemplate} className="flex items-center gap-2 px-4 py-2.5 bg-gray-100 text-gray-600 rounded-xl text-xs font-bold hover:bg-gray-200 hover:text-gray-900 transition-all active:scale-95">
               <FileSpreadsheet size={16} /> 模版
           </button>
           <button onClick={() => fileInputRef.current?.click()} className="flex items-center gap-2 px-4 py-2.5 bg-white border border-gray-200 text-gray-600 rounded-xl text-xs font-bold hover:border-primary/30 hover:text-primary hover:shadow-sm transition-all active:scale-95">
               <Upload size={16} /> 导入
           </button>
           <button onClick={handleExport} className="flex items-center gap-2 px-6 py-2.5 bg-gray-900 text-white rounded-xl text-xs font-bold hover:bg-gray-800 hover:-translate-y-0.5 active:translate-y-0 transition-all shadow-lg shadow-gray-900/20">
               <Download size={16} /> 导出
           </button>
           <button onClick={openAddModal} className="flex items-center gap-2 px-6 py-2.5 bg-primary text-white rounded-xl text-xs font-bold shadow-lg shadow-primary/20 hover:bg-primary-dark hover:-translate-y-0.5 active:translate-y-0 transition-all">
            <Plus size={16} /> 录入新奖项
           </button>
        </div>
      </header>

      {/* Advanced Filter Bar */}
      <div className="bg-white p-5 rounded-xl border border-gray-100 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center gap-4 border-b border-gray-50 pb-4">
          <div className="flex items-center gap-2">
            <div className="bg-primary/5 p-2 rounded-lg text-primary"><Calendar size={18} /></div>
            <div className="flex flex-col"><span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">年份归档</span><select value={selectedYear} onChange={(e) => setSelectedYear(e.target.value)} className="bg-transparent text-sm font-black text-gray-900 outline-none cursor-pointer min-w-[100px]">{availableYears.map(y => <option key={y} value={y}>{y}</option>)}</select></div>
          </div>
          <div className="w-px h-8 bg-gray-100 mx-2 hidden md:block"></div>
          <div className="flex items-center gap-2">
            <div className="bg-orange-50 p-2 rounded-lg text-orange-500"><Award size={18} /></div>
            <div className="flex flex-col"><span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">荣誉等级</span><select value={selectedLevel} onChange={(e) => setSelectedLevel(e.target.value)} className="bg-transparent text-sm font-black text-gray-900 outline-none cursor-pointer min-w-[100px]">{HONOR_LEVELS.map(l => <option key={l} value={l}>{l}</option>)}</select></div>
          </div>
        </div>

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-2 bg-gray-50 p-1 rounded-xl w-fit">
             {['全部', '团体', '运动员个人', '教练员个人'].map((t) => (
              <button key={t} onClick={() => setTypeFilter(t)} className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${typeFilter === t ? 'bg-white shadow-sm text-primary' : 'text-gray-400 hover:text-gray-600'}`}>{t}</button>
            ))}
          </div>
          <div className="flex items-center gap-4 flex-1 justify-end">
            <p className="text-xs font-bold text-gray-400 hidden lg:block">共找到 <span className="text-primary">{filteredHonors.length}</span> 条记录</p>
            <div className="relative flex-1 max-w-xs">
              <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
              <input value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="w-full pl-11 pr-4 py-2.5 bg-gray-50 border-none rounded-xl text-sm font-bold outline-none focus:ring-4 focus:ring-primary/10 transition-all placeholder:text-gray-400" placeholder="搜索赛事、获奖人、教练..." />
            </div>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
        {isLoading ? (
          <div className="p-12 flex flex-col items-center justify-center text-gray-300"><Loader2 className="animate-spin mb-2" size={32} /><p className="text-xs font-bold uppercase">加载数据中...</p></div>
        ) : filteredHonors.length > 0 ? (
          <table className="w-full text-left">
            <thead>
              <tr className="bg-gray-50/50 border-b border-gray-100">
                <th className="px-6 py-4 text-[10px] font-black text-gray-400 uppercase tracking-widest w-[25%]">日期 / 赛事名称</th>
                <th className="px-6 py-4 text-[10px] font-black text-gray-400 uppercase tracking-widest w-[18%]">奖项信息</th>
                <th className="px-6 py-4 text-[10px] font-black text-gray-400 uppercase tracking-widest w-[22%]">获奖人员</th>
                <th className="px-6 py-4 text-[10px] font-black text-gray-400 uppercase tracking-widest w-[20%]">带队教练</th>
                <th className="px-6 py-4 text-[10px] font-black text-gray-400 uppercase tracking-widest text-right">管理</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {filteredHonors.map((r) => (
                <tr key={r.id} className={`hover:bg-gray-50/50 transition-colors group ${highlightedId === r.id ? 'bg-yellow-50 animate-pulse' : ''}`}>
                  <td className="px-6 py-5">
                    <div className="flex items-start gap-3">
                      <div className="flex flex-col items-center justify-center min-w-[50px] bg-white border border-gray-100 rounded-xl p-1 shadow-sm"><span className="text-[10px] font-bold text-gray-400 uppercase">{r.date.split('-')[1]}月</span><span className="text-lg font-black text-gray-900">{r.date.split('-')[2]}</span><span className="text-[9px] text-gray-300">{r.date.split('-')[0]}</span></div>
                      <div><p className="text-sm font-black text-gray-900 leading-tight mb-1">{r.competition}</p><span className="inline-block px-2 py-0.5 bg-gray-100 text-gray-500 rounded-md text-[10px] font-bold">{r.group}</span></div>
                    </div>
                  </td>
                  <td className="px-6 py-5">
                    <div className="flex flex-col gap-1.5 items-start">
                      <span className={`px-2.5 py-0.5 rounded-lg text-[10px] font-black uppercase tracking-wider ${r.level === '国家级' ? 'bg-red-50 text-red-600' : r.level === '省级' ? 'bg-orange-50 text-orange-600' : r.level === '市级' ? 'bg-blue-50 text-blue-600' : 'bg-gray-100 text-gray-600'}`}>{r.level}</span>
                      <p className="text-sm font-bold text-primary flex items-center gap-1.5"><Trophy size={14} className="flex-shrink-0" /> {r.title}</p>
                    </div>
                  </td>
                  <td className="px-6 py-5">
                    <div className="flex items-start gap-3">
                      <div className={`mt-0.5 p-1.5 rounded-lg flex-shrink-0 ${r.type === '团体' ? 'bg-purple-100 text-purple-600' : 'bg-blue-100 text-blue-600'}`}>{r.type === '团体' ? <Users size={14} /> : <User size={14} />}</div>
                      <div><p className="text-xs font-bold text-gray-800 line-clamp-2 leading-relaxed">{r.participants.join(", ")}</p><p className="text-xs text-gray-400 mt-0.5">{r.type}</p></div>
                    </div>
                  </td>
                  <td className="px-6 py-5">
                     <div className="space-y-1">
                        <div className="flex flex-wrap gap-1.5">
                           {(Array.isArray(r.coach) ? r.coach : [r.coach]).map((c, i) => (
                             <div key={i} className="flex items-center gap-1.5 bg-primary/5 px-2 py-0.5 rounded-lg"><span className="size-1.5 rounded-full bg-primary"></span><p className="text-[10px] text-gray-900 font-black">{c}</p></div>
                           ))}
                        </div>
                        {r.leader && (<div className="flex items-center gap-1.5 px-2"><span className="size-1.5 rounded-full bg-gray-200"></span><p className="text-[10px] text-gray-400 font-bold uppercase">领队: {r.leader}</p></div>)}
                     </div>
                  </td>
                  <td className="px-6 py-5 text-right">
                    <div className="flex items-center justify-end gap-2">
                       <button onClick={() => openEditModal(r)} className="p-2 text-primary opacity-0 group-hover:opacity-100 transition-all hover:bg-primary/10 rounded-lg transform hover:scale-110" title="编辑荣誉"><Edit2 size={16} /></button>
                       <button onClick={() => setItemToDelete(r.id)} className="p-2 text-red-400 opacity-0 group-hover:opacity-100 transition-all hover:bg-red-50 rounded-lg transform hover:scale-110" title="删除荣誉"><Trash2 size={16} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
           <div className="p-12 text-center flex flex-col items-center justify-center text-gray-400"><div className="bg-gray-50 p-4 rounded-full mb-3"><Archive size={32} /></div><p className="text-sm font-bold">荣誉勋章库暂无数据</p><p className="text-xs mt-1">请核对筛选条件或通过Excel批量导入</p></div>
        )}
      </div>

      <Modal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        title={isEditMode ? '修改勋章档案' : '录入新荣誉勋章'}
        footer={<button onClick={handleSaveHonor} className="w-full mt-2 py-4 bg-primary text-white rounded-2xl font-black text-sm uppercase tracking-widest shadow-lg shadow-primary/20 hover:opacity-90 transition-all flex items-center justify-center gap-2"><Check size={18} /> {isEditMode ? '保存修改并同步' : '确认录入并同步荣誉'}</button>}
      >
        <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
                <FormField label="获奖日期" type="date" value={formHonor.date} onChange={e => setFormHonor({...formHonor, date: e.target.value})} />
                <FormField label="获奖主体" type="select" value={formHonor.type} onChange={e => setFormHonor({...formHonor, type: e.target.value as any})}><option value="团体">团体荣誉</option><option value="运动员个人">运动员个人</option><option value="教练员个人">教练员个人</option></FormField>
            </div>
            <FormField label="赛事名称" value={formHonor.competition} onChange={e => setFormHonor({...formHonor, competition: e.target.value})} placeholder="例如：2024年市中学生田径锦标赛" />
            <div className="grid grid-cols-2 gap-4">
                <FormField label="等级" type="select" value={formHonor.level} onChange={e => setFormHonor({...formHonor, level: e.target.value as HonorLevel})}>{HONOR_LEVELS.filter(l => l !== '所有等级').map(l => <option key={l} value={l}>{l}</option>)}</FormField>
                <FormField label="组别" value={formHonor.group} onChange={e => setFormHonor({...formHonor, group: e.target.value})} placeholder="例如：男子甲组" />
            </div>
            <FormField label="具体奖项 (如: 第一名)" value={formHonor.title} onChange={e => setFormHonor({...formHonor, title: e.target.value})} />
            <div className="grid grid-cols-1 gap-4">
                <div className="space-y-2">
                   <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest ml-1">指导教练 (关联师资库 - 可多选)</label>
                   <div className="bg-gray-50 rounded-xl p-4 border border-transparent focus-within:border-primary/20 transition-all max-h-48 overflow-y-auto no-scrollbar space-y-2">
                      {coaches.map(c => {
                        const isSelected = formHonor.coach?.includes(c.name);
                        return (
                          <div 
                            key={c.id} 
                            onClick={() => toggleCoachSelection(c.name)}
                            className={`flex items-center justify-between p-2 rounded-lg cursor-pointer transition-all ${isSelected ? 'bg-primary/10 border border-primary/20' : 'hover:bg-gray-100 border border-transparent'}`}
                          >
                             <div className="flex items-center gap-3">
                               <div className="size-8 rounded-full bg-white flex items-center justify-center overflow-hidden border border-gray-100">
                                 {c.avatar ? <img src={c.avatar} className="size-full object-cover" alt={c.name} /> : <span className="text-[10px] font-bold text-primary">{c.name[0]}</span>}
                               </div>
                               <div>
                                 <p className={`text-xs font-bold ${isSelected ? 'text-primary' : 'text-gray-700'}`}>{c.name}</p>
                                 <p className="text-[9px] text-gray-400">{c.sport}</p>
                               </div>
                             </div>
                             {isSelected ? <CheckSquare size={16} className="text-primary" /> : <Square size={16} className="text-gray-300" />}
                          </div>
                        );
                      })}
                      {coaches.length === 0 && <p className="text-xs text-gray-400 italic py-2 text-center">师资库暂无教练</p>}
                   </div>
                </div>
                <FormField label="领队领导" value={formHonor.leader} onChange={e => setFormHonor({...formHonor, leader: e.target.value})} />
            </div>
            <div className="space-y-1">
                <FormField label="获奖人员 (多个请用逗号隔开)" type="textarea" value={formHonor.participants?.join(', ')} onChange={e => setFormHonor({...formHonor, participants: e.target.value.split(/[,，、]/).map(s => s.trim())})} placeholder="陈晓东, 李悦..." />
                <p className="text-[9px] text-gray-400 font-bold px-1">提示：姓名必须与“运动员档案”完全一致才能实时增加累计荣誉。</p>
            </div>
        </div>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal isOpen={!!itemToDelete} onClose={() => setItemToDelete(null)} title="确认删除荣誉？" maxWidth="max-w-sm">
         <div className="text-center p-4">
            <div className="size-20 bg-red-50 rounded-full flex items-center justify-center mx-auto mb-6 shadow-inner"><AlertTriangle size={40} className="text-red-500" /></div>
            <h3 className="text-lg font-black text-gray-900 mb-2">确认删除此条记录？</h3>
            <p className="text-sm text-gray-500 font-bold mb-8 leading-relaxed">此操作不可撤销，删除后关联教练员和运动员的累计荣誉数也将相应减少。</p>
            <div className="flex gap-4">
               <button onClick={() => setItemToDelete(null)} className="flex-1 py-3 bg-gray-100 text-gray-500 rounded-xl font-bold hover:bg-gray-200 transition-colors">取消</button>
               <button onClick={handleDeleteHonor} className="flex-1 py-3 bg-red-500 text-white rounded-xl font-bold shadow-lg shadow-red-500/30 hover:bg-red-600 transition-colors">确认删除</button>
            </div>
         </div>
      </Modal>
    </div>
  );
};
