import React from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';

export default function Layout({ children, title }) {
  const navigate = useNavigate();
  const location = useLocation();
  const userString = localStorage.getItem('user');
  const user = userString ? JSON.parse(userString) : { name: 'Guest', role: 'employee' };

  const handleLogout = () => {
    localStorage.clear();
    navigate('/login');
  };

  const NavLink = ({ to, label, icon }) => {
    const active = location.pathname.startsWith(to) && to !== '/';
    return (
      <Link to={to} className={`flex items-center px-4 py-3 text-sm font-bold rounded-xl transition-all mb-1.5 ${active ? 'bg-indigo-50 text-indigo-700 shadow-sm' : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'}`}>
        <span className="mr-3 text-lg">{icon}</span>
        {label}
      </Link>
    );
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col font-sans">
      {/* Top Navigation */}
      <header className="h-16 bg-white border-b border-gray-200 flex items-center justify-between px-6 z-20 sticky top-0 shadow-sm">
        <div className="flex items-center">
          <div className="w-9 h-9 bg-gradient-to-br from-indigo-600 to-purple-600 rounded-lg flex items-center justify-center text-white font-black text-xl mr-3 shadow-sm">G</div>
          <span className="text-xl font-black text-transparent bg-clip-text bg-gradient-to-r from-gray-900 to-gray-700 tracking-tight hidden sm:block">Goal Intelligence Portal</span>
        </div>
        <div className="flex items-center space-x-5">
          <div className="text-right hidden sm:block">
            <div className="text-sm font-extrabold text-gray-900">{user.name}</div>
            <div className="text-xs text-gray-500 uppercase font-black flex items-center justify-end mt-0.5 tracking-wider">
              <span className={`inline-block w-2 h-2 rounded-full mr-1.5 ${user.role === 'admin' ? 'bg-indigo-500' : user.role === 'manager' ? 'bg-blue-500' : 'bg-green-500'}`}></span>
              {user.role}
            </div>
          </div>
          <button onClick={handleLogout} className="text-gray-500 hover:text-red-600 font-bold text-sm transition-colors border border-gray-200 px-4 py-2 rounded-lg hover:border-red-200 hover:bg-red-50 shadow-sm">
            Sign out
          </button>
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden">
        {/* Left Sidebar */}
        <aside className="w-64 bg-white border-r border-gray-200 flex-col hidden lg:flex overflow-y-auto">
          <nav className="flex-1 p-5">
            {user.role === 'employee' && (
              <>
                <div className="text-[10px] font-black text-gray-400 uppercase mb-3 px-4 tracking-widest">Employee Space</div>
                <NavLink to="/employee/dashboard" label="My Dashboard" icon="📊" />
                <NavLink to="/employee/goals/new" label="My Goals" icon="🎯" />
              </>
            )}

            {user.role === 'manager' && (
              <>
                <div className="text-[10px] font-black text-gray-400 uppercase mb-3 px-4 tracking-widest">Manager Space</div>
                <NavLink to="/manager/dashboard" label="Team Dashboard" icon="👥" />
                <NavLink to="/manager/shared-goals/create" label="Shared Goals" icon="🌟" />
                <NavLink to="/manager/analytics" label="Team Analytics" icon="📈" />
              </>
            )}

            {user.role === 'admin' && (
              <>
                <div className="text-[10px] font-black text-gray-400 uppercase mb-3 px-4 tracking-widest">Admin Space</div>
                <NavLink to="/admin/dashboard" label="Overview" icon="🌐" />
                <NavLink to="/admin/completion-dashboard" label="Completion" icon="✅" />
                <NavLink to="/admin/analytics" label="Analytics Hub" icon="📉" />
                <NavLink to="/admin/cycles" label="Goal Cycles" icon="🔄" />
                <NavLink to="/admin/users" label="Users" icon="👤" />
                <NavLink to="/admin/escalations" label="Escalations" icon="🚨" />
                <NavLink to="/admin/unlock" label="Unlock Goals" icon="🔓" />
                <NavLink to="/admin/audit" label="Audit Trail" icon="📋" />
                <NavLink to="/admin/export" label="Exports" icon="📥" />
              </>
            )}
          </nav>
        </aside>

        {/* Main Content Area */}
        <main className="flex-1 overflow-y-auto bg-gray-50/50 p-6 lg:p-10 relative">
          <div className="max-w-7xl mx-auto">
            {title && (
              <div className="mb-8">
                <h1 className="text-3xl font-black text-gray-900 tracking-tight">{title}</h1>
              </div>
            )}
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
