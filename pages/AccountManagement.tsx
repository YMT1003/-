
import React, { useState, useEffect } from 'react';
import { Plus, UserCog, Shield, Key, Search, X, Check, Trash2, Calendar, UserCheck, Loader2, Edit2, AlertTriangle, RefreshCcw } from 'lucide-react';
import { UserAccount, UserRole } from '../types';
import { DB } from '../services/db';

export const AccountManagement: React.FC = () => {
  const [accounts, setAccounts] = useState<UserAccount[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isEditMode, setIsEditMode] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [itemToDelete, setItemToDelete] = useState<UserAccount | null>(null);
  
  const [formData, setFormData] = useState<Partial<UserAccount>>({
    username: '', password: '', name: '', role: 'coach'
  });

  // 加载数据
  const loadAccounts = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await DB.getUsers();
      setAccounts(data);
    } catch (err) {
      console.error("Account load error:", err);
      setError("无法加载账号列表。");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadAccounts();
  }, []);

  const handleOpenAddModal = () => {
    setFormData({ username: '', password: '', name: '', role: 'coach' });
    setIsEditMode(false);
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (acc: UserAccount) => {
    setFormData(acc);
    setIsEditMode(true);
    setIsModalOpen(true);
  };

  const handleSave = async () => {
    if (!formData.username || !formData.password || !formData.name) {
      alert('请填写完整信息');
      return;
    }
    
    setIsSaving(true);
    try {
      const accToSave: UserAccount = {
        ...formData as UserAccount,
        id: isEditMode ? (formData.id as string) : Date.now().toString(),
        createdAt: isEditMode ? (formData.createdAt as string) : new Date().toISOString().split('T')[0]
      };
      
      await DB.saveUser(accToSave);
      await loadAccounts();
      setIsModalOpen(false);
    } catch (err) {
      alert("保存账号失败");
    } finally {
      setIsSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (itemToDelete) {
      try {
        await DB.deleteUser(itemToDelete.id);
        await loadAccounts();
        setItemToDelete(null);
      } catch (err) {
        alert("删除失败");
      }
    }
  };

  const filtered = accounts.filter(a => 
    a.username.toLowerCase().includes(searchTerm.toLowerCase()) || 
    a.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center h-[60vh] text-center p-8 animate-fade-in">
        <div className="bg-red-50 p-6 rounded-full mb-4 text-red-500">
          <AlertTriangle size={48} />
        </div>
        <h3 className="text-xl font-black text-gray-900 mb-2">数据加载异常</h3>
        <p className="text-gray-500 mb-6">{error}</p>
        <button 
          onClick={loadAccounts}
          className="flex items-center gap-2 px-6 py-3 bg-primary text-white rounded-2xl font-bold hover:bg-primary-dark transition-colors"
        >
          <RefreshCcw size={18} /> 重试
        </button>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-4 animate-fade-in">
      <header className="mb-6 flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-black text-gray-900 tracking-tight">账号管理与权限发放</h2>
          <p className="text-gray-500 text-xs mt-0.5">在此录入教练员信息并分发系统登录权限。</p>
        </div>
        <button 
          onClick={handleOpenAddModal}
          className="flex items-center gap-2 px-6 py-2.5 bg-primary text-white rounded-xl text-sm font-black uppercase tracking-widest shadow-lg shadow-primary/20 hover:bg-primary-dark hover:-translate-y-0.5 active:translate-y-0 transition-all"
        >
          <Plus size={16} /> 发放新账号
        </button>
      </header>

      <div className="bg-white p-5 rounded-xl border border-gray-100 shadow-sm flex items-center gap-4">
        <div className="relative flex-1">
          <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-300" />
          <input 
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-11 pr-4 py-2.5 bg-gray-50 border-none rounded-xl text-sm font-bold outline-none focus:ring-4 focus:ring-primary/10 transition-all placeholder:text-gray-400" 
            placeholder="按姓名或用户名搜索已有账号..." 
          />
        </div>
      </div>

      {isLoading ? (
        <div className="h-64 flex flex-col items-center justify-center text-gray-300 gap-4">
          <Loader2 className="animate-spin" size={48} />
          <p className="text-sm font-black uppercase tracking-widest">正在同步后端数据...</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map(acc => (
            <div key={acc.id} className="bg-white p-6 rounded-xl border border-gray-100 shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all group relative">
              <div className="flex items-start justify-between mb-6">
                <div className={`size-12 rounded-xl flex items-center justify-center ${acc.role === 'admin' ? 'bg-purple-100 text-purple-600' : 'bg-primary/10 text-primary'}`}>
                  {acc.role === 'admin' ? <Shield size={24} /> : <UserCog size={24} />}
                </div>
                <div className="flex flex-col items-end gap-2">
                  <span className={`px-3 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider ${acc.role === 'admin' ? 'bg-purple-100 text-purple-600' : 'bg-green-100 text-green-600'}`}>
                    {acc.role === 'admin' ? 'Super Admin' : 'Coach'}
                  </span>
                </div>
              </div>
              
              <h3 className="text-xl font-black text-gray-900 mb-1">{acc.name}</h3>
              <p className="text-xs text-gray-400 font-bold mb-6">UID: <span className="text-gray-700">{acc.username}</span></p>
              
              <div className="space-y-3 border-t border-gray-50 pt-6">
                <div className="flex items-center gap-3 text-[11px] text-gray-400 font-black uppercase tracking-widest">
                  <Calendar size={16} className="text-primary/40" /> 注册时间: <span className="text-gray-900">{acc.createdAt}</span>
                </div>
                <div className="flex items-center gap-3 text-[11px] text-gray-400 font-black uppercase tracking-widest">
                  <Key size={16} className="text-primary/40" /> 状态: <span className="text-green-500">已启用</span>
                </div>
              </div>

              {acc.username !== 'admin' && (
                <div className="absolute top-6 right-6 flex gap-2 opacity-0 group-hover:opacity-100 transition-all">
                  <button 
                    onClick={() => handleOpenEditModal(acc)}
                    className="p-2 text-gray-400 hover:text-primary transition-all bg-gray-50 rounded-lg"
                    title="编辑账号"
                  >
                    <Edit2 size={16} />
                  </button>
                  <button 
                    onClick={() => setItemToDelete(acc)}
                    className="p-2 text-gray-300 hover:text-red-500 transition-all bg-gray-50 rounded-lg"
                    title="注销账号"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* 账号编辑/创建弹窗 */}
      {isModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-md animate-fade-in">
          <div className="bg-white w-full max-w-lg rounded-2xl p-8 shadow-2xl animate-scale-in">
            <div className="flex justify-between items-center mb-6">
              <div>
                <h3 className="text-xl font-black text-gray-900">{isEditMode ? '修改账号信息' : '分发新账号'}</h3>
                <p className="text-xs text-gray-400 font-bold mt-1">{isEditMode ? '更新该人员的登录凭证或权限' : '创建后教练员即可立即登录'}</p>
              </div>
              <button onClick={() => setIsModalOpen(false)} className="p-2 hover:bg-gray-100 rounded-full text-gray-400 transition-colors"><X size={20} /></button>
            </div>
            
            <div className="space-y-4">
              <div className="space-y-2">
                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">真实姓名</label>
                <input value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} className="w-full bg-gray-50 border-none rounded-xl py-3 px-4 text-sm font-bold focus:ring-2 focus:ring-primary outline-none" placeholder="输入教练员姓名" />
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">登录用户名</label>
                <input value={formData.username} onChange={e => setFormData({...formData, username: e.target.value})} className="w-full bg-gray-50 border-none rounded-xl py-3 px-4 text-sm font-bold focus:ring-2 focus:ring-primary outline-none" placeholder="建议使用拼音或工号" />
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">登录密码</label>
                <input type="password" value={formData.password} onChange={e => setFormData({...formData, password: e.target.value})} className="w-full bg-gray-50 border-none rounded-xl py-3 px-4 text-sm font-bold focus:ring-2 focus:ring-primary outline-none" placeholder="设置密码" />
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">权限级别</label>
                <select value={formData.role} onChange={e => setFormData({...formData, role: e.target.value as UserRole})} className="w-full bg-gray-50 border-none rounded-xl py-3 px-4 text-sm font-bold focus:ring-2 focus:ring-primary outline-none">
                  <option value="coach">教练员 (基础业务权限)</option>
                  <option value="admin">管理员 (系统统筹权限)</option>
                </select>
              </div>
            </div>

            <button 
              onClick={handleSave} 
              disabled={isSaving}
              className="w-full mt-8 py-4 bg-primary text-white rounded-2xl font-black text-sm uppercase tracking-widest shadow-xl shadow-primary/30 hover:opacity-90 transition-all flex items-center justify-center gap-3"
            >
              {isSaving ? <Loader2 className="animate-spin" size={18} /> : <UserCheck size={18} />}
              {isSaving ? '正在同步数据...' : (isEditMode ? '保存修改' : '确认并分发账号')}
            </button>
          </div>
        </div>
      )}

      {/* 删除确认对话框 */}
      {itemToDelete && (
        <div className="fixed inset-0 z-[150] flex items-center justify-center bg-black/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-white w-full max-w-sm rounded-2xl p-8 shadow-2xl animate-scale-in text-center">
            <div className="size-20 bg-red-50 rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-inner shadow-red-200/50">
              <AlertTriangle size={40} className="text-red-500" />
            </div>
            <h3 className="text-xl font-black text-gray-900 mb-2">注销此账号？</h3>
            <p className="text-sm text-gray-400 font-bold mb-8 leading-relaxed px-4">
              您正在尝试注销人员 <span className="text-red-500 font-black">{itemToDelete.name}</span> 的登录权限。注销后该账号将立即失效且无法撤销。
            </p>
            <div className="flex gap-4">
              <button 
                onClick={() => setItemToDelete(null)}
                className="flex-1 py-3 bg-gray-100 text-gray-500 rounded-xl font-black text-xs uppercase tracking-widest hover:bg-gray-200 transition-all"
              >
                取消
              </button>
              <button 
                onClick={confirmDelete}
                className="flex-1 py-3 bg-red-500 text-white rounded-xl font-black text-xs uppercase tracking-widest hover:bg-red-600 shadow-xl shadow-red-500/30 transition-all"
              >
                确认注销
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
