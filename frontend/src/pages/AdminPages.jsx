import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Layout from '../components/Layout';

export function AdminLayout({ children, title }) {
  return <Layout title={title}>{children}</Layout>;
}

export function AdminDashboard() {
  const [stats, setStats] = useState(null);
  
  useEffect(() => {
    fetch('https://goal-portal-backend.onrender.com/api/admin/summary', {
      headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
    }).then(res => res.json()).then(setStats);
  }, []);

  return (
    <AdminLayout title="Dashboard Summary">
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
          <p className="text-sm font-bold text-gray-500 uppercase">Total Employees</p>
          <p className="text-3xl font-extrabold text-indigo-600 mt-2">{stats?.totalEmployees || 0}</p>
        </div>
        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
          <p className="text-sm font-bold text-gray-500 uppercase">Goals Submitted</p>
          <p className="text-3xl font-extrabold text-blue-600 mt-2">{stats?.goalsSubmitted || 0}</p>
        </div>
        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
          <p className="text-sm font-bold text-gray-500 uppercase">Goals Approved</p>
          <p className="text-3xl font-extrabold text-green-600 mt-2">{stats?.goalsApproved || 0}</p>
        </div>
        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
          <p className="text-sm font-bold text-gray-500 uppercase">Check-ins (Quarter)</p>
          <p className="text-3xl font-extrabold text-orange-600 mt-2">{stats?.checkinsCompleted || 0}</p>
        </div>
      </div>

      <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
        <h3 className="font-bold text-gray-900 mb-4">Hackathon Demo Controls</h3>
        <p className="text-sm text-gray-500 mb-4">Manually cycle the system phase to test Check-in window locking logic.</p>
        <div className="flex flex-wrap gap-3">
          {['goal_setting', 'q1', 'q2', 'q3', 'q4'].map(p => (
            <button 
              key={p}
              onClick={async () => {
                await fetch('https://goal-portal-backend.onrender.com/api/admin/toggle-phase', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${localStorage.getItem('token')}` },
                  body: JSON.stringify({ phase: p })
                });
                alert(`Phase set to ${p}`);
              }}
              className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-800 font-bold rounded-lg text-sm transition-colors border border-gray-300"
            >
              Set Phase: {p.toUpperCase()}
            </button>
          ))}
        </div>
      </div>
    </AdminLayout>
  );
}

export function AdminCycles() {
  const [cycles, setCycles] = useState([]);
  
  const fetchCycles = () => {
    fetch('https://goal-portal-backend.onrender.com/api/admin/cycles', {
      headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
    }).then(res => res.json()).then(setCycles);
  };
  
  useEffect(() => { fetchCycles(); }, []);

  const handleSetActive = async (id) => {
    await fetch(`https://goal-portal-backend.onrender.com/api/admin/cycles/${id}/active`, {
      method: 'PUT',
      headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
    });
    fetchCycles();
  };

  return (
    <AdminLayout title="Goal Cycles">
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 uppercase">Cycle Name</th>
              <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 uppercase">Phase</th>
              <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 uppercase">Status</th>
              <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 uppercase">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {cycles.map(c => (
              <tr key={c.id}>
                <td className="px-6 py-4 font-medium text-gray-900">{c.name}</td>
                <td className="px-6 py-4 text-sm text-gray-500 uppercase">{c.phase}</td>
                <td className="px-6 py-4">
                  {c.is_active ? <span className="px-2 py-1 bg-green-100 text-green-800 text-xs font-bold rounded">ACTIVE</span> : <span className="px-2 py-1 bg-gray-100 text-gray-600 text-xs font-bold rounded">INACTIVE</span>}
                </td>
                <td className="px-6 py-4">
                  {!c.is_active && (
                    <button onClick={() => handleSetActive(c.id)} className="text-indigo-600 hover:text-indigo-900 text-sm font-bold">Set Active</button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AdminLayout>
  );
}

export function AdminUsers() {
  const [users, setUsers] = useState([]);
  
  useEffect(() => {
    fetch('https://goal-portal-backend.onrender.com/api/admin/users', {
      headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
    }).then(res => res.json()).then(setUsers);
  }, []);

  return (
    <AdminLayout title="User Management">
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 uppercase">Name</th>
              <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 uppercase">Email</th>
              <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 uppercase">Role</th>
              <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 uppercase">Manager</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {users.map(u => (
              <tr key={u.id}>
                <td className="px-6 py-4 font-medium text-gray-900">{u.name}</td>
                <td className="px-6 py-4 text-sm text-gray-500">{u.email}</td>
                <td className="px-6 py-4 text-sm font-bold text-gray-700 capitalize">{u.role}</td>
                <td className="px-6 py-4 text-sm text-gray-500">{u.manager_name || '-'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AdminLayout>
  );
}

export function AdminUnlock() {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);

  const search = async () => {
    const res = await fetch(`https://goal-portal-backend.onrender.com/api/admin/goals/search?q=${query}`, {
      headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
    });
    setResults(await res.json());
  };

  const handleUnlock = async (id) => {
    if (!window.confirm("Unlock this goal? It will be editable by the employee again.")) return;
    await fetch(`https://goal-portal-backend.onrender.com/api/admin/goals/${id}/unlock`, {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
    });
    alert('Goal unlocked. Audit log updated.');
    search();
  };

  return (
    <AdminLayout title="Unlock Goals">
      <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200 mb-6">
        <div className="flex space-x-4">
          <input 
            type="text" 
            value={query} 
            onChange={(e) => setQuery(e.target.value)} 
            placeholder="Search by Employee Name or Goal Title..." 
            className="flex-1 border border-gray-300 p-3 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
          />
          <button onClick={search} className="px-6 py-3 bg-indigo-600 text-white font-bold rounded-lg hover:bg-indigo-700">Search</button>
        </div>
      </div>

      {results.length > 0 && (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 uppercase">Employee</th>
                <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 uppercase">Goal Title</th>
                <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 uppercase">Sheet Status</th>
                <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 uppercase">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {results.map(r => (
                <tr key={r.id}>
                  <td className="px-6 py-4 font-medium text-gray-900">{r.employee_name}</td>
                  <td className="px-6 py-4 text-sm text-gray-700">{r.title}</td>
                  <td className="px-6 py-4 text-sm font-bold text-green-600 uppercase">{r.sheet_status}</td>
                  <td className="px-6 py-4">
                    {r.is_unlocked_by_admin ? (
                      <span className="text-gray-500 font-bold text-sm">Unlocked</span>
                    ) : (
                      <button onClick={() => handleUnlock(r.id)} className="px-4 py-2 bg-red-100 text-red-700 font-bold text-xs rounded hover:bg-red-200">Unlock Goal</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </AdminLayout>
  );
}

export function AdminAudit() {
  const [logs, setLogs] = useState([]);
  
  useEffect(() => {
    fetch('https://goal-portal-backend.onrender.com/api/admin/audit', {
      headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
    }).then(res => res.json()).then(setLogs);
  }, []);

  return (
    <AdminLayout title="Audit Logs">
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 uppercase">Timestamp</th>
              <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 uppercase">Employee</th>
              <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 uppercase">Goal</th>
              <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 uppercase">Action</th>
              <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 uppercase">By</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {logs.map(l => (
              <tr key={l.id}>
                <td className="px-6 py-4 text-xs text-gray-500">{new Date(l.created_at).toLocaleString()}</td>
                <td className="px-6 py-4 font-medium text-gray-900 text-sm">{l.employee_name}</td>
                <td className="px-6 py-4 text-sm text-gray-700">{l.goal_title}</td>
                <td className="px-6 py-4 text-sm font-bold text-indigo-600">{l.change_type}</td>
                <td className="px-6 py-4 text-sm text-gray-500">{l.changed_by_name}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AdminLayout>
  );
}

export function AdminExport() {
  const downloadCsv = async (endpoint, filename) => {
    try {
      const res = await fetch(`https://goal-portal-backend.onrender.com/api/admin/exports/${endpoint}`, {
        headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
      });
      if (!res.ok) throw new Error('Export failed');
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.setAttribute('href', url);
      a.setAttribute('download', filename);
      a.click();
    } catch (err) { alert('Failed to download CSV'); }
  };

  return (
    <AdminLayout title="Data Export">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white p-8 rounded-xl shadow-sm border border-gray-200 text-center flex flex-col">
          <div className="flex-1">
            <svg className="w-16 h-16 text-green-500 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"></path></svg>
            <h3 className="text-xl font-bold text-gray-900 mb-2">Achievement Report</h3>
            <p className="text-gray-500 mb-6 text-sm">Download a complete dataset of all approved goals and their quarterly achievements.</p>
          </div>
          <button onClick={() => downloadCsv('achievements', 'achievement_report.csv')} className="w-full py-3 bg-green-600 text-white font-bold rounded-lg hover:bg-green-700 shadow-sm transition-all">
            Download CSV
          </button>
        </div>

        <div className="bg-white p-8 rounded-xl shadow-sm border border-gray-200 text-center flex flex-col">
          <div className="flex-1">
            <svg className="w-16 h-16 text-indigo-500 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"></path></svg>
            <h3 className="text-xl font-bold text-gray-900 mb-2">Check-in Summaries</h3>
            <p className="text-gray-500 mb-6 text-sm">Download all manager discussion notes structured into Wins, Blockers, and Next Steps.</p>
          </div>
          <button onClick={() => downloadCsv('checkin-summaries', 'checkin_summaries.csv')} className="w-full py-3 bg-indigo-600 text-white font-bold rounded-lg hover:bg-indigo-700 shadow-sm transition-all">
            Download CSV
          </button>
        </div>

        <div className="bg-white p-8 rounded-xl shadow-sm border border-gray-200 text-center flex flex-col">
          <div className="flex-1">
            <svg className="w-16 h-16 text-orange-500 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"></path></svg>
            <h3 className="text-xl font-bold text-gray-900 mb-2">Audit Trail</h3>
            <p className="text-gray-500 mb-6 text-sm">Download the raw system audit log containing all unlock, edit, and state changes.</p>
          </div>
          <button onClick={() => downloadCsv('audit', 'audit_trail.csv')} className="w-full py-3 bg-orange-500 text-white font-bold rounded-lg hover:bg-orange-600 shadow-sm transition-all">
            Download CSV
          </button>
        </div>
      </div>
    </AdminLayout>
  );
}

export function AdminEscalations() {
  const [escalations, setEscalations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);

  const fetchEscalations = async () => {
    try {
      const res = await fetch('https://goal-portal-backend.onrender.com/api/admin/escalations', {
        headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
      });
      if (res.ok) setEscalations(await res.json());
    } catch (err) { console.error(err); } finally { setLoading(false); }
  };

  useEffect(() => { fetchEscalations(); }, []);

  const handleRunEscalations = async () => {
    setRunning(true);
    try {
      const res = await fetch('https://goal-portal-backend.onrender.com/api/admin/run-escalations', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
      });
      if (res.ok) {
        alert('Escalation rules executed successfully!');
        fetchEscalations();
      }
    } catch (err) { alert('Failed to run escalations'); }
    finally { setRunning(false); }
  };

  const handleResolve = async (id) => {
    try {
      await fetch(`https://goal-portal-backend.onrender.com/api/admin/escalations/${id}/resolve`, {
        method: 'PUT',
        headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
      });
      fetchEscalations();
    } catch (err) { alert('Failed to resolve'); }
  };

  return (
    <AdminLayout title="Escalation Monitor">
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <div className="p-6 border-b border-gray-100 bg-red-50 flex justify-between items-center">
          <div>
            <h3 className="text-lg font-bold text-red-900">Active Escalations</h3>
            <p className="text-sm text-red-700 mt-1">Monitor missed deadlines and system-triggered notifications.</p>
          </div>
          <button onClick={handleRunEscalations} disabled={running} className="px-5 py-2.5 bg-red-600 text-white font-bold rounded-lg hover:bg-red-700 transition-colors shadow-sm disabled:opacity-50 flex items-center">
             {running ? 'Running Checks...' : 'Run Escalation Check Now'}
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 uppercase">Employee</th>
                <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 uppercase">Manager</th>
                <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 uppercase">Rule Triggered</th>
                <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 uppercase">Triggered At</th>
                <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 uppercase">Notified Chain</th>
                <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 uppercase">Status</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-100">
              {escalations.length === 0 ? (
                <tr><td colSpan="6" className="px-6 py-8 text-center text-gray-500">No escalations found. System is healthy.</td></tr>
              ) : (
                escalations.map(esc => (
                  <tr key={esc.id} className={esc.is_resolved ? 'opacity-50' : ''}>
                    <td className="px-6 py-4 text-sm font-medium text-gray-900">{esc.employee_name}</td>
                    <td className="px-6 py-4 text-sm text-gray-700">{esc.manager_name || '-'}</td>
                    <td className="px-6 py-4 text-sm font-bold text-red-600">{esc.rule_triggered}</td>
                    <td className="px-6 py-4 text-sm text-gray-500">{new Date(esc.triggered_at).toLocaleString()}</td>
                    <td className="px-6 py-4 text-sm text-gray-700 font-medium">{(esc.notified_chain || []).join(' → ')}</td>
                    <td className="px-6 py-4">
                      {esc.is_resolved ? (
                        <span className="px-2.5 py-0.5 rounded text-xs font-bold bg-green-100 text-green-800">Resolved</span>
                      ) : (
                        <button onClick={() => handleResolve(esc.id)} className="px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-800 text-xs font-bold rounded">
                          Mark as Resolved
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </AdminLayout>
  );
}

export function AdminCompletionDashboard() {
  const [data, setData] = useState([]);
  const [quarter, setQuarter] = useState('q1');
  const [filterDept, setFilterDept] = useState('');
  const [filterManager, setFilterManager] = useState('');

  useEffect(() => {
    fetch(`https://goal-portal-backend.onrender.com/api/admin/completion-status?quarter=${quarter}`, {
      headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
    })
    .then(res => res.json())
    .then(setData);
  }, [quarter]);

  const filteredData = data.filter(r => {
    if (filterDept && r.department !== filterDept) return false;
    if (filterManager && r.manager_name !== filterManager) return false;
    return true;
  });

  const completedCount = filteredData.filter(r => r.status === 'Completed').length;
  const totalCount = filteredData.length;
  const pct = totalCount === 0 ? 0 : Math.round((completedCount / totalCount) * 100);

  const departments = [...new Set(data.map(d => d.department))].filter(Boolean);
  const managers = [...new Set(data.map(d => d.manager_name))].filter(Boolean);

  const getStatusBadge = (status) => {
    if (status === 'Completed') return <span className="px-2.5 py-1 rounded text-xs font-bold bg-green-100 text-green-800">Completed</span>;
    if (status === 'Pending') return <span className="px-2.5 py-1 rounded text-xs font-bold bg-orange-100 text-orange-800">Pending</span>;
    if (status === 'Not Started') return <span className="px-2.5 py-1 rounded text-xs font-bold bg-red-100 text-red-800">Not Started</span>;
    return <span className="px-2.5 py-1 rounded text-xs font-bold bg-gray-100 text-gray-600">{status}</span>;
  };

  return (
    <AdminLayout title="Check-in Completion Dashboard">
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden mb-6">
        <div className="p-6 border-b border-gray-100 bg-gray-50 flex flex-wrap gap-4 items-end">
          <div>
            <label className="block text-xs font-bold text-gray-500 uppercase mb-2">Quarter</label>
            <select value={quarter} onChange={e => setQuarter(e.target.value)} className="border border-gray-300 rounded-lg p-2.5 outline-none focus:ring-2 focus:ring-indigo-500 min-w-[150px]">
              <option value="q1">Q1</option>
              <option value="q2">Q2</option>
              <option value="q3">Q3</option>
              <option value="q4">Q4</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-500 uppercase mb-2">Department</label>
            <select value={filterDept} onChange={e => setFilterDept(e.target.value)} className="border border-gray-300 rounded-lg p-2.5 outline-none focus:ring-2 focus:ring-indigo-500 min-w-[150px]">
              <option value="">All Departments</option>
              {departments.map(d => <option key={d} value={d}>{d}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-500 uppercase mb-2">Manager</label>
            <select value={filterManager} onChange={e => setFilterManager(e.target.value)} className="border border-gray-300 rounded-lg p-2.5 outline-none focus:ring-2 focus:ring-indigo-500 min-w-[150px]">
              <option value="">All Managers</option>
              {managers.map(m => <option key={m} value={m}>{m}</option>)}
            </select>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 uppercase">Employee Name</th>
                <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 uppercase">Department</th>
                <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 uppercase">Manager</th>
                <th className="px-6 py-3 text-center text-xs font-bold text-gray-500 uppercase">Goals</th>
                <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 uppercase">Status</th>
                <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 uppercase">Last Activity</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-100">
              {filteredData.map(r => (
                <tr key={r.employee_id} className="hover:bg-gray-50">
                  <td className="px-6 py-4 font-bold text-gray-900">{r.employee_name}</td>
                  <td className="px-6 py-4 text-sm text-gray-700">{r.department || '-'}</td>
                  <td className="px-6 py-4 text-sm text-gray-700">{r.manager_name || '-'}</td>
                  <td className="px-6 py-4 text-sm text-center font-medium text-gray-900">{r.goals_submitted}</td>
                  <td className="px-6 py-4">{getStatusBadge(r.status)}</td>
                  <td className="px-6 py-4 text-sm text-gray-500">{r.last_activity ? new Date(r.last_activity).toLocaleDateString() : '-'}</td>
                </tr>
              ))}
              {filteredData.length === 0 && <tr><td colSpan="6" className="text-center py-8 text-gray-500">No employees found matching criteria.</td></tr>}
            </tbody>
          </table>
        </div>
        <div className="bg-indigo-50 p-4 border-t border-indigo-100 flex items-center justify-between">
          <p className="text-indigo-800 font-bold text-sm">
            {completedCount} of {totalCount} employees have completed {quarter.toUpperCase()} check-ins ({pct}%)
          </p>
          <div className="flex-1 max-w-sm mx-4 bg-white rounded-full h-2.5 overflow-hidden border border-indigo-200">
            <div className="bg-indigo-600 h-2.5 transition-all duration-500" style={{ width: `${pct}%` }}></div>
          </div>
        </div>
      </div>
    </AdminLayout>
  );
}
