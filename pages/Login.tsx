
import React, { useState } from 'react';
import { Lock, User, Eye, EyeOff, Dumbbell, ArrowRight, AlertCircle, Building2 } from 'lucide-react';
import { UserAccount } from '../types';
// import { DB } from '../services/db'; //不再需要本地模拟验证

interface LoginProps {
  onLogin: (user: UserAccount) => void;
}

export const Login: React.FC<LoginProps> = ({ onLogin }) => {
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  
  // 新增 schoolCode 字段，默认为空，建议测试时输入 'peiying'
  const [formData, setFormData] = useState({ 
    schoolCode: '', 
    username: '', 
    password: '' 
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError('');
    
    try {
      // 1. 调用真实后端接口 (本地开发环境)
      // 注意：生产环境应将此 URL 替换为 Cloudflare Worker 的发布域名
      const API_URL = 'http://localhost:8787/api/auth/login';

      const response = await fetch(API_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(formData),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || '登录验证失败');
      }

      // 2. 登录成功处理
      // 保存 Token (后续请求需在 Header 中携带: Authorization: Bearer <token>)
      localStorage.setItem('auth_token', data.token);
      
      // 更新应用状态
      // 后端返回的 user 对象可能缺少 password 字段，这里补全以符合 TS 类型，虽不安全但仅存于内存
      const userAccount: UserAccount = {
        ...data.user,
        password: '', // 前端无需保存真实密码
        lastLogin: new Date().toISOString()
      };
      
      onLogin(userAccount);

    } catch (err: any) {
      console.error('Login error:', err);
      // 如果 fetch 失败 (如后端没启动)，err.message 通常是 "Failed to fetch"
      if (err.message === 'Failed to fetch') {
         setError('无法连接到服务器，请确认后端服务已启动');
      } else {
         setError(err.message || '登录失败，请检查网络连接');
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#f8fafb] relative overflow-hidden font-sans">
      {/* 背景光晕 */}
      <div className="absolute top-[-10%] left-[-10%] size-[600px] bg-primary/5 rounded-full blur-[120px]"></div>
      <div className="absolute bottom-[-10%] right-[-10%] size-[600px] bg-blue-500/5 rounded-full blur-[120px]"></div>

      <div className="w-full max-w-[1050px] grid grid-cols-1 md:grid-cols-2 bg-white rounded-[48px] shadow-2xl overflow-hidden z-10 mx-4 border border-white/50">
        {/* 视觉侧 */}
        <div className="hidden md:flex bg-primary p-16 flex-col justify-center items-center text-center relative overflow-hidden">
          {/* 更新为田径场跑道实景图 */}
          <div className="absolute inset-0 bg-[url('https://images.unsplash.com/photo-1461896836934-ffe607ba8211?q=80&w=2000&auto=format&fit=crop')] bg-cover bg-center mix-blend-overlay opacity-40"></div>
          
          <div className="relative z-10 space-y-10">
            <div className="flex flex-col items-center gap-6">
              <div className="bg-white/20 backdrop-blur-xl size-24 rounded-[32px] flex items-center justify-center text-white border border-white/30 rotate-6 shadow-2xl animate-float">
                <Dumbbell size={48} />
              </div>
              <h1 className="text-white text-2xl font-black tracking-[0.2em] uppercase opacity-90">平沙培英竞技体系</h1>
            </div>
            
            <div className="space-y-6">
              <h2 className="text-5xl lg:text-7xl font-black text-white leading-tight tracking-tighter drop-shadow-2xl">
                数据驱动 <br /> 卓越竞技
              </h2>
              <div className="h-1.5 w-24 bg-white/40 mx-auto rounded-full"></div>
              <p className="text-white/80 text-lg font-medium max-w-sm mx-auto">
                综合性高水平运动员管理平台，为教练员提供科学化的训练决策支持。
              </p>
            </div>
          </div>
        </div>

        {/* 表单侧 */}
        <div className="p-10 md:p-20 flex flex-col justify-center bg-white relative">
          <div className="mb-10">
            <h3 className="text-4xl font-black text-gray-900 mb-3">系统登录</h3>
            <p className="text-gray-400 text-sm font-bold tracking-wide">请输入学校代码与专属凭证</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            
            {/* 新增：学校代码输入框 */}
            <div className="space-y-2">
              <label className="text-[11px] font-black text-gray-400 uppercase tracking-[0.15em] ml-1">学校代码 / School Code</label>
              <div className="relative group">
                <div className="absolute left-5 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-primary transition-colors">
                  <Building2 size={20} />
                </div>
                <input 
                  required
                  type="text"
                  placeholder="例如: peiying"
                  className="w-full bg-gray-50 border-2 border-transparent focus:border-primary/30 focus:bg-white pl-14 pr-4 py-4 rounded-[20px] text-sm font-bold text-gray-800 outline-none transition-all shadow-sm"
                  value={formData.schoolCode}
                  onChange={(e) => setFormData({...formData, schoolCode: e.target.value})}
                />
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-[11px] font-black text-gray-400 uppercase tracking-[0.15em] ml-1">用户名 / 账号</label>
              <div className="relative group">
                <div className="absolute left-5 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-primary transition-colors">
                  <User size={20} />
                </div>
                <input 
                  required
                  type="text"
                  placeholder="admin"
                  className="w-full bg-gray-50 border-2 border-transparent focus:border-primary/30 focus:bg-white pl-14 pr-4 py-4 rounded-[20px] text-sm font-bold text-gray-800 outline-none transition-all shadow-sm"
                  value={formData.username}
                  onChange={(e) => setFormData({...formData, username: e.target.value})}
                />
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-[11px] font-black text-gray-400 uppercase tracking-[0.15em] ml-1">安全密码</label>
              <div className="relative group">
                <div className="absolute left-5 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-primary transition-colors">
                  <Lock size={20} />
                </div>
                <input 
                  required
                  type={showPassword ? "text" : "password"}
                  placeholder="••••••••"
                  className="w-full bg-gray-50 border-2 border-transparent focus:border-primary/30 focus:bg-white pl-14 pr-14 py-4 rounded-[20px] text-sm font-bold text-gray-800 outline-none transition-all shadow-sm"
                  value={formData.password}
                  onChange={(e) => setFormData({...formData, password: e.target.value})}
                />
                <button 
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-primary transition-colors"
                >
                  {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                </button>
              </div>
            </div>

            {error && (
              <div className="flex items-center gap-3 bg-red-50 text-red-600 p-4 rounded-[20px] border border-red-100 animate-shake">
                <AlertCircle size={20} className="shrink-0" />
                <span className="text-xs font-black uppercase tracking-tight">{error}</span>
              </div>
            )}

            <button 
              disabled={isLoading}
              className="w-full py-5 bg-primary text-white rounded-[24px] font-black text-sm uppercase tracking-[0.2em] shadow-2xl shadow-primary/30 hover:bg-primary-dark hover:-translate-y-1 transition-all flex items-center justify-center gap-3 disabled:opacity-70 disabled:translate-y-0 mt-4"
            >
              {isLoading ? (
                <div className="size-6 border-3 border-white/30 border-t-white rounded-full animate-spin"></div>
              ) : (
                <>
                  认证并登录 <ArrowRight size={20} />
                </>
              )}
            </button>
          </form>

          <div className="mt-12 pt-6 border-t border-gray-100 flex items-center justify-between">
            <p className="text-[10px] text-gray-400 font-black uppercase tracking-widest">© 2026 平沙培英竞技实验室</p>
            <div className="flex gap-6">
              <span className="text-[10px] text-gray-400 font-black hover:text-primary cursor-pointer transition-colors">联系技术支持</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
