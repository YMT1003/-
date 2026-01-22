
import React, { useState, useEffect, useMemo } from 'react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend } from 'recharts';
import { Building, Activity, Users, ShieldCheck, GraduationCap, Edit3, Plus, Trash2, Loader2, AlertTriangle, RefreshCcw, Check } from 'lucide-react';
import { UserRole, Athlete, Coach, Facility } from '../types';
import { DB } from '../services/db';
import { Modal, FormField } from '../components/UIComponents';

interface StatsSummaryProps {
  role: UserRole;
}

export const StatsSummary: React.FC<StatsSummaryProps> = ({ role }) => {
  const [facilities, setFacilities] = useState<Facility[]>([]);
  const [athletes, setAthletes] = useState<Athlete[]>([]);
  const [coaches, setCoaches] = useState<Coach[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editingFacility, setEditingFacility] = useState<Partial<Facility> | null>(null);
  const [isAddMode, setIsAddMode] = useState(false);

  const canEdit = role === 'admin';

  const loadData = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [dbFacilities, dbAthletes, dbCoaches] = await Promise.all([
        DB.getFacilities(),
        DB.getAthletes(),
        DB.getCoaches()
      ]);
      setFacilities(dbFacilities);
      setAthletes(dbAthletes);
      setCoaches(dbCoaches);
    } catch (err) {
      console.error("Stats fetch error:", err);
      setError("无法加载统计数据。");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const athleteStatusData = useMemo(() => {
    const counts = { '试训': 0, '在训': 0, '输送': 0 };
    athletes.forEach(a => {
      if (counts[a.status] !== undefined) counts[a.status]++;
    });
    return [
      { name: '试训中', value: counts['试训'], color: '#f59e0b' },
      { name: '正式在训', value: counts['在训'], color: '#1fadad' },
      { name: '成功输送', value: counts['输送'], color: '#3b82f6' },
    ];
  }, [athletes]);

  const coachStatusData = useMemo(() => {
    const counts = { '实习': 0, '在职': 0, '离职': 0, '离休': 0 };
    coaches.forEach(c => {
      if (counts[c.status] !== undefined) counts[c.status]++;
    });
    return [
      { name: '实习', value: counts['实习'], color: '#9ca3af' },
      { name: '正式在职', value: counts['在职'], color: '#1fadad' },
      { name: '离职/离休', value: counts['离职'] + counts['离休'], color: '#ef4444' },
    ];
  }, [coaches]);

  const handleUpdateFacility = async () => {
    if (!editingFacility || !editingFacility.label) return;

    try {
      const facilityToSave = {
        id: isAddMode ? Date.now() : editingFacility.id!,
        label: editingFacility.label!,
        value: editingFacility.value || '',
        project: editingFacility.project || '',
        status: editingFacility.status || '正常'
      } as Facility;
      
      await DB.saveFacility(facilityToSave);
      await loadData();
      setEditingFacility(null);
      setIsAddMode(false);
    } catch (err) {
      alert("保存失败");
    }
  };

  const handleDeleteFacility = async (id: number) => {
    if (confirm('确认删除该场地设施吗？')) {
      try {
        await DB.deleteFacility(id);
        await loadData();
        setEditingFacility(null);
      } catch (err) {
        alert("删除失败");
      }
    }
  };

  const openAddModal = () => {
    setEditingFacility({ label: '', value: '', project: '', status: '正常' });
    setIsAddMode(true);
  };

  if (isLoading) {
    return (
      <div className="h-full flex flex-col items-center justify-center text-gray-300 gap-4 pt-20">
        <Loader2 className="animate-spin" size={40} />
        <p className="text-sm font-black uppercase tracking-widest">正在分析全局数据...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center h-[60vh] text-center p-8 animate-fade-in">
        <div className="bg-red-50 p-6 rounded-full mb-4 text-red-500"><AlertTriangle size={48} /></div>
        <h3 className="text-xl font-black text-gray-900 mb-2">数据加载异常</h3>
        <p className="text-gray-500 mb-6">{error}</p>
        <button onClick={loadData} className="flex items-center gap-2 px-6 py-3 bg-primary text-white rounded-2xl font-bold hover:bg-primary-dark transition-colors"><RefreshCcw size={18} /> 重试</button>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-4 animate-fade-in">
       <header className="mb-2 flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-black text-gray-900 tracking-tight">统筹管理统计</h2>
          <p className="text-gray-500 text-xs mt-0.5">全局视角把控运动员发展动态、教练资源配置及场地利用情况。</p>
        </div>
        {canEdit && (
          <button onClick={openAddModal} className="flex items-center gap-2 px-6 py-2.5 bg-primary text-white rounded-xl text-xs font-bold shadow-lg shadow-primary/20 hover:bg-primary-dark hover:-translate-y-0.5 active:translate-y-0 transition-all"><Plus size={16} /> 新增场地</button>
        )}
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white p-5 rounded-xl border border-gray-100 shadow-sm flex flex-col">
          <div className="flex items-center justify-between mb-8"><div className="flex items-center gap-3"><div className="size-10 rounded-lg bg-primary/10 text-primary flex items-center justify-center"><GraduationCap size={20} /></div><h4 className="font-bold text-lg text-gray-900">运动员状态分布</h4></div><span className="text-xs font-bold text-gray-400">总计: {athletes.length} 名</span></div>
          <div className="h-[250px] w-full"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={athleteStatusData} cx="50%" cy="50%" innerRadius={60} outerRadius={100} paddingAngle={5} dataKey="value">{athleteStatusData.map((entry, index) => <Cell key={`cell-${index}`} fill={entry.color} />)}</Pie><Tooltip contentStyle={{borderRadius: '12px', border: 'none'}} /><Legend iconType="circle" /></PieChart></ResponsiveContainer></div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-gray-100 shadow-sm flex flex-col">
          <div className="flex items-center justify-between mb-8"><div className="flex items-center gap-3"><div className="size-10 rounded-lg bg-orange-100 text-orange-600 flex items-center justify-center"><ShieldCheck size={20} /></div><h4 className="font-bold text-lg text-gray-900">教职人员职级统计</h4></div><span className="text-xs font-bold text-gray-400">总计: {coaches.length} 位</span></div>
          <div className="h-[250px] w-full"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={coachStatusData} cx="50%" cy="50%" innerRadius={60} outerRadius={100} paddingAngle={5} dataKey="value">{coachStatusData.map((entry, index) => <Cell key={`cell-${index}`} fill={entry.color} />)}</Pie><Tooltip contentStyle={{borderRadius: '12px', border: 'none'}} /><Legend iconType="circle" /></PieChart></ResponsiveContainer></div>
        </div>

        <div className="lg:col-span-2 bg-white p-5 rounded-xl border border-gray-100 shadow-sm">
          <div className="flex items-center gap-3 mb-6"><div className="size-10 rounded-lg bg-blue-100 text-blue-600 flex items-center justify-center"><Building size={20} /></div><h4 className="font-bold text-lg text-gray-900">场地项目利用分布</h4></div>
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
            {facilities.map((item) => (
              <div key={item.id} className="bg-gray-50 p-4 rounded-xl hover:bg-primary/5 transition-colors group relative">
                {canEdit && (<button onClick={() => { setEditingFacility(item); setIsAddMode(false); }} className="absolute top-2 right-2 p-1 text-gray-300 hover:text-primary opacity-0 group-hover:opacity-100 transition-opacity"><Edit3 size={14} /></button>)}
                <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1 group-hover:text-primary">{item.label}</p>
                <h5 className="text-lg font-black text-gray-900">{item.value}</h5>
                <p className="text-xs text-gray-500 mt-2">{item.project}</p>
                <div className={`mt-3 text-[10px] font-bold px-2 py-0.5 rounded-full w-fit ${item.status === '满负荷' ? 'bg-red-50 text-red-600' : item.status === '空闲' ? 'bg-green-50 text-green-600' : item.status === '维护中' ? 'bg-orange-50 text-orange-600' : 'bg-blue-50 text-blue-600'}`}>{item.status}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <Modal
        isOpen={!!editingFacility && canEdit}
        onClose={() => setEditingFacility(null)}
        title={isAddMode ? '录入新场地' : '编辑场地信息'}
        maxWidth="max-w-sm"
        footer={
           <div className="flex gap-3">
              {!isAddMode && editingFacility?.id && (<button onClick={() => handleDeleteFacility(editingFacility.id!)} className="px-4 py-4 bg-red-50 text-red-500 rounded-2xl font-black text-sm uppercase tracking-widest hover:bg-red-500 hover:text-white transition-all"><Trash2 size={18} /></button>)}
              <button onClick={handleUpdateFacility} className="flex-1 py-4 bg-primary text-white rounded-2xl font-black text-sm uppercase tracking-widest shadow-lg shadow-primary/20 hover:opacity-90 transition-all flex items-center justify-center gap-2"><Check size={18} /> 保存更改</button>
           </div>
        }
      >
         <div className="space-y-4">
            <FormField label="场地名称" value={editingFacility?.label || ''} onChange={e => setEditingFacility({...editingFacility, label: e.target.value})} />
            <FormField label="负责项目" value={editingFacility?.project || ''} onChange={e => setEditingFacility({...editingFacility, project: e.target.value})} />
            <FormField label="状态" type="select" value={editingFacility?.status || '正常'} onChange={e => setEditingFacility({...editingFacility, status: e.target.value as any})}><option>正常</option><option>满负荷</option><option>空闲</option><option>维护中</option></FormField>
            <FormField label="数量/规模" value={editingFacility?.value || ''} onChange={e => setEditingFacility({...editingFacility, value: e.target.value})} />
         </div>
      </Modal>
    </div>
  );
};
