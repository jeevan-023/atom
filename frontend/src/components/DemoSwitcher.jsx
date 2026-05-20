import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';

export default function DemoSwitcher() {
  const [isOpen, setIsOpen] = useState(false);
  const navigate = useNavigate();

  const switchRole = async (email, rolePath) => {
    try {
      const res = await fetch('https://goal-portal-backend.onrender.com/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password: 'password123' })
      });
      if (res.ok) {
        const data = await res.json();
        localStorage.setItem('token', data.token);
        localStorage.setItem('user', JSON.stringify(data.user));
        window.location.href = rolePath;
      }
    } catch(err) {
      console.error('Failed to switch role');
    }
  };

  return (
    <div className="fixed bottom-6 right-6 z-[9999]">
      {isOpen ? (
        <div className="bg-white p-5 rounded-2xl shadow-2xl border border-indigo-100 w-64 animate-fade-in-up">
          <div className="flex justify-between items-center mb-4">
            <h4 className="font-extrabold text-gray-900 text-xs tracking-wider uppercase">Demo Switcher</h4>
            <button onClick={() => setIsOpen(false)} className="text-gray-400 hover:text-red-500 transition-colors font-bold">✕</button>
          </div>
          <div className="flex flex-col gap-2.5">
            <button onClick={() => switchRole('employee@company.com', '/employee/dashboard')} className="w-full px-4 py-2.5 bg-green-50 hover:bg-green-100 text-green-800 font-bold rounded-lg text-sm text-left border border-green-200 transition-colors shadow-sm flex items-center">
              <span className="mr-2">👤</span> Switch to Employee
            </button>
            <button onClick={() => switchRole('manager@company.com', '/manager/dashboard')} className="w-full px-4 py-2.5 bg-blue-50 hover:bg-blue-100 text-blue-800 font-bold rounded-lg text-sm text-left border border-blue-200 transition-colors shadow-sm flex items-center">
              <span className="mr-2">👔</span> Switch to Manager
            </button>
            <button onClick={() => switchRole('admin@company.com', '/admin/dashboard')} className="w-full px-4 py-2.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 font-bold rounded-lg text-sm text-left border border-indigo-200 transition-colors shadow-sm flex items-center">
              <span className="mr-2">👑</span> Switch to Admin
            </button>
          </div>
        </div>
      ) : (
        <button 
          onClick={() => setIsOpen(true)}
          className="bg-indigo-600 text-white rounded-full p-4 shadow-xl hover:bg-indigo-700 transition-all hover:scale-105 flex items-center justify-center border-4 border-white"
          title="Demo Role Switcher"
        >
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" /></svg>
        </button>
      )}
    </div>
  );
}
