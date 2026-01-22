
import React, { useState } from 'react';
import { LayoutDashboard, Users, User, Award, PieChart, Settings, Dumbbell, ShieldCheck, LogOut, UserCog, Menu, X, TrendingUp } from 'lucide-react';
import { Dashboard } from './pages/Dashboard';
import { AthleteManagement } from './pages/AthleteManagement';
import { CoachManagement } from './pages/CoachManagement';
import { HonorsManagement } from './pages/HonorsManagement';
import { StatsSummary } from './pages/StatsSummary';
import { PerformanceTracking } from './pages/PerformanceTracking';
import { AccountManagement } from './pages/AccountManagement';
import { Login } from './pages/Login';
import { UserAccount, UserRole } from './types';

export type View = 'dashboard' | 'coaches' | 'athletes' | 'honors' | 'stats' | 'performance' | 'accounts';

export interface NavigationPayload {
  view: View;
  targetId?: string;
  targetType?: 'athlete' | 'coach' | 'honor';
}

const SidebarItem = ({ 
  icon: Icon, 
  label, 
  active, 
  onClick 
}: { 
  icon: React.ComponentType<{ size?: number | string; strokeWidth?: number | string }>; 
  label: string; 
  active: boolean; 
  onClick: () => void 
}) => (
  <button 
    onClick={onClick}
    className={`w-full flex items-center gap-3 px-3 py-3 rounded-xl transition-all ${
      active 
        ? 'bg-primary text-white font-bold shadow-lg shadow-primary/30 translate-x-1' 
        : 'text-gray-500 hover:bg-gray-100 font-medium'
    }`}
  >
    <Icon size={20} strokeWidth={active ? 2.5 : 2} />
    <span className="text-sm">{label}</span>
  </button>
);

const App: React.FC = () => {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(null);
  const [currentView, setCurrentView] = useState<View>('dashboard');
  const [navPayload, setNavPayload] = useState<NavigationPayload | null>(null);
  const [isSidebarMobileOpen, setIsSidebarMobileOpen] = useState(false);

  const navigateWithPayload = (payload: NavigationPayload) => {
    setCurrentView(payload.view);
    setNavPayload(payload);
    // Close sidebar on mobile after navigation
    setIsSidebarMobileOpen(false);
  };

  const clearPayload = () => setNavPayload(null);

  const handleLoginSuccess = (user: UserAccount) => {
    setCurrentUser(user);
    setIsLoggedIn(true);
  };

  const renderContent = () => {
    if (!currentUser) return null;
    
    switch (currentView) {
      case 'dashboard': 
        return <Dashboard onNavigate={(payload) => typeof payload === 'string' ? navigateWithPayload({ view: payload as View }) : navigateWithPayload(payload)} role={currentUser.role} />;
      case 'athletes': 
        return <AthleteManagement payload={navPayload} onClearPayload={clearPayload} onNavigate={navigateWithPayload} role={currentUser.role} />;
      case 'coaches': 
        return <CoachManagement payload={navPayload} onClearPayload={clearPayload} onNavigate={navigateWithPayload} role={currentUser.role} />;
      case 'honors': 
        return <HonorsManagement payload={navPayload} onClearPayload={clearPayload} role={currentUser.role} />;
      case 'stats': 
        return <StatsSummary role={currentUser.role} />;
      case 'performance':
        return <PerformanceTracking />;
      case 'accounts':
        return currentUser.role === 'admin' ? <AccountManagement /> : <Dashboard onNavigate={(payload) => typeof payload === 'string' ? navigateWithPayload({ view: payload as View }) : navigateWithPayload(payload)} role={currentUser.role} />;
      default: 
        return <Dashboard onNavigate={(payload) => typeof payload === 'string' ? navigateWithPayload({ view: payload as View }) : navigateWithPayload(payload)} role={currentUser.role} />;
    }
  };

  if (!isLoggedIn) {
    return <Login onLogin={handleLoginSuccess} />;
  }

  return (
    <div className="flex min-h-screen bg-[#f8fafb] text-gray-900 font-sans relative overflow-x-hidden">
      {/* Mobile Toggle Button */}
      <button 
        onClick={() => setIsSidebarMobileOpen(!isSidebarMobileOpen)}
        className="fixed top-4 left-4 z-50 md:hidden p-2.5 bg-white text-gray-600 rounded-xl shadow-xl border border-gray-100 active:scale-95 transition-all"
      >
        {isSidebarMobileOpen ? <X size={22} /> : <Menu size={22} />}
      </button>

      {/* Mobile Overlay */}
      {isSidebarMobileOpen && (
        <div 
          className="fixed inset-0 bg-black/30 backdrop-blur-sm z-30 md:hidden animate-fade-in"
          onClick={() => setIsSidebarMobileOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside className={`w-64 bg-white border-r border-gray-100 flex flex-col fixed h-full z-40 transition-transform duration-300 ease-out md:translate-x-0 ${
        isSidebarMobileOpen ? 'translate-x-0' : '-translate-x-full'
      }`}>
        <div className="p-8">
          <div className="flex items-center gap-3 mb-12 cursor-pointer" onClick={() => navigateWithPayload({ view: 'dashboard' })}>
            <div className="bg-primary size-10 rounded-2xl flex items-center justify-center text-white shadow-xl shadow-primary/40 rotate-3">
              <Dumbbell size={24} />
            </div>
            <div className="flex flex-col">
              <h1 className="text-gray-900 text-lg font-black leading-tight tracking-tight">高水平体育</h1>
              <p className="text-primary text-[10px] font-bold uppercase tracking-widest">Smart Campus</p>
            </div>
          </div>
          
          <nav className="space-y-1.5">
            <SidebarItem icon={LayoutDashboard} label="首页统筹" active={currentView === 'dashboard'} onClick={() => navigateWithPayload({ view: 'dashboard' })} />
            <SidebarItem icon={ShieldCheck} label="教职人员" active={currentView === 'coaches'} onClick={() => navigateWithPayload({ view: 'coaches' })} />
            <SidebarItem icon={User} label="运动员档案" active={currentView === 'athletes'} onClick={() => navigateWithPayload({ view: 'athletes' })} />
            <SidebarItem icon={TrendingUp} label="成绩追踪" active={currentView === 'performance'} onClick={() => navigateWithPayload({ view: 'performance' })} />
            <SidebarItem icon={Award} label="荣誉勋章" active={currentView === 'honors'} onClick={() => navigateWithPayload({ view: 'honors' })} />
            <SidebarItem icon={PieChart} label="统筹统计" active={currentView === 'stats'} onClick={() => navigateWithPayload({ view: 'stats' })} />
            {currentUser?.role === 'admin' && (
              <SidebarItem icon={UserCog} label="账号管理" active={currentView === 'accounts'} onClick={() => navigateWithPayload({ view: 'accounts' })} />
            )}
          </nav>
        </div>

        <div className="mt-auto p-8 pt-0">
          <div className="p-4 bg-gray-900 rounded-2xl mb-6 relative overflow-hidden group">
            <div className="absolute top-0 right-0 p-2 opacity-10 group-hover:rotate-12 transition-transform">
              <ShieldCheck size={40} className="text-white" />
            </div>
            <p className="text-xs text-primary font-black mb-1">{currentUser?.role === 'admin' ? '系统管理员' : '教练员'}</p>
            <p className="text-[10px] text-gray-400 mb-3">{currentUser?.name}</p>
            <div className="flex gap-2">
              <button className="flex-1 py-2 bg-primary text-white text-[10px] font-black rounded-xl hover:opacity-90 transition-opacity uppercase tracking-widest">
                设置
              </button>
              <button 
                onClick={() => { setIsLoggedIn(false); setCurrentUser(null); }}
                className="size-8 flex items-center justify-center bg-red-500/20 text-red-500 rounded-xl hover:bg-red-500 hover:text-white transition-all"
                title="退出登录"
              >
                <LogOut size={16} />
              </button>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 min-h-screen relative md:ml-64">
        <div className="max-w-[1600px] mx-auto animate-fade-in pt-16 md:pt-0 p-6 md:p-8">
          {renderContent()}
        </div>
      </main>
    </div>
  );
};

export default App;
