import { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import Layout from '../components/Layout';

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [employeeData, setEmployeeData] = useState(null);
  const [managerTeam, setManagerTeam] = useState([]);
  const [managerRisks, setManagerRisks] = useState(null);
  const [activeCycle, setActiveCycle] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    const fetchDashboard = async () => {
      const token = localStorage.getItem('token');
      const user = JSON.parse(localStorage.getItem('user') || 'null');
      
      if (!token || !user) {
        navigate('/login');
        return;
      }

      try {
        const response = await fetch('https://goal-portal-backend.onrender.com/api/dashboard', {
          headers: { 'Authorization': `Bearer ${token}` }
        });

        if (!response.ok) {
          if (response.status === 401) {
            localStorage.removeItem('token');
            localStorage.removeItem('user');
            navigate('/login');
          }
          throw new Error('Failed to fetch dashboard data');
        }

        const dashboardData = await response.json();
        setData(dashboardData);

        if (user.role === 'employee') {
          const empRes = await fetch('https://goal-portal-backend.onrender.com/api/employee/goal-sheet', {
            headers: { 'Authorization': `Bearer ${token}` }
          });
          if (empRes.ok) {
            const data = await empRes.json();
            setEmployeeData(data);
            setActiveCycle(data.cycle);
          }
        } else if (user.role === 'manager') {
          const teamRes = await fetch('https://goal-portal-backend.onrender.com/api/manager/team', {
            headers: { 'Authorization': `Bearer ${token}` }
          });
          const cycleRes = await fetch('https://goal-portal-backend.onrender.com/api/goal-cycles/active', {
            headers: { 'Authorization': `Bearer ${token}` }
          });
          const risksRes = await fetch('https://goal-portal-backend.onrender.com/api/manager/risks', {
            headers: { 'Authorization': `Bearer ${token}` }
          });
          if (teamRes.ok) {
            setManagerTeam(await teamRes.json());
          }
          if (cycleRes.ok) {
            setActiveCycle(await cycleRes.json());
          }
          if (risksRes.ok) {
            setManagerRisks(await risksRes.json());
          }
        } else if (user.role === 'admin') {
          const cycleRes = await fetch('https://goal-portal-backend.onrender.com/api/goal-cycles/active', {
            headers: { 'Authorization': `Bearer ${token}` }
          });
          if (cycleRes.ok) {
            setActiveCycle(await cycleRes.json());
          }
        }

      } catch (err) {
        setError(err.message);
      }
    };

    fetchDashboard();
  }, [navigate]);

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    navigate('/login');
  };

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center p-8 bg-white rounded-xl shadow-lg">
          <p className="text-red-500 text-lg font-medium mb-6">{error}</p>
          <button onClick={handleLogout} className="px-6 py-2 bg-indigo-600 text-white font-medium rounded-lg hover:bg-indigo-700">
            Go back to Login
          </button>
        </div>
      </div>
    );
  }

  if (!data) return <div className="min-h-screen flex items-center justify-center bg-gray-50"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div></div>;

  const user = data.user;
  
  const getStatusBadge = (status) => {
    const s = status.toLowerCase();
    if (s === 'draft' || s === 'not started') return <span className="px-3 py-1 bg-gray-100 text-gray-800 rounded-full text-xs font-bold uppercase tracking-wide border border-gray-200">{status}</span>;
    if (s === 'submitted') return <span className="px-3 py-1 bg-orange-100 text-orange-800 rounded-full text-xs font-bold uppercase tracking-wide border border-orange-200">Submitted</span>;
    if (s === 'approved') return <span className="px-3 py-1 bg-green-100 text-green-800 rounded-full text-xs font-bold uppercase tracking-wide border border-green-200">Approved</span>;
    if (s === 'returned') return <span className="px-3 py-1 bg-red-100 text-red-800 rounded-full text-xs font-bold uppercase tracking-wide border border-red-200">Returned</span>;
    return null;
  };

  const renderEmployeeDashboard = () => {
    if (!employeeData) return <div className="flex justify-center py-10"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div></div>;
    const { sheet, goals, cycle } = employeeData;

    return (
      <div className="space-y-6">
        <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
          <div className="p-6 md:p-8 border-b border-gray-100 flex flex-col md:flex-row justify-between items-start md:items-center bg-gradient-to-r from-indigo-50/50 to-white">
            <div className="mb-4 md:mb-0">
              <h3 className="text-xl font-extrabold text-gray-900 tracking-tight">Active Cycle: {cycle?.name || 'N/A'}</h3>
              <div className="mt-2 flex items-center space-x-3">
                <span className="text-sm font-medium text-gray-500">Sheet Status:</span>
                {sheet ? getStatusBadge(sheet.status) : <span className="text-gray-400 font-medium text-sm">Not Started</span>}
              </div>
            </div>
            
            {!sheet || sheet.status === 'draft' ? (
              <Link to="/employee/goals/new" className="inline-flex items-center px-6 py-2.5 bg-indigo-600 text-white font-bold rounded-lg hover:bg-indigo-700 shadow-md">
                Create Goal Sheet
              </Link>
            ) : sheet.status === 'returned' ? (
              <Link to="/employee/goals/new" className="inline-flex items-center px-6 py-2.5 bg-orange-500 text-white font-bold rounded-lg hover:bg-orange-600 shadow-md">
                Edit & Resubmit
              </Link>
            ) : null}
          </div>
          
          {sheet && sheet.status === 'returned' && (
            <div className="p-5 bg-red-50 border-b border-red-100 flex items-start">
              <svg className="w-5 h-5 text-red-500 mr-3 mt-0.5 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" /></svg>
              <div>
                <h4 className="text-red-800 font-bold mb-1">Manager's Comment:</h4>
                <p className="text-red-700 text-sm">{sheet.return_comment || "Please revise the weightages and add more quantifiable targets to your operational goals."}</p>
              </div>
            </div>
          )}

          <div className="p-0">
            {goals.length === 0 ? (
              <div className="text-center py-16 px-4">
                <h3 className="text-lg font-medium text-gray-900 mb-1">No goals yet</h3>
                <p className="text-gray-500 max-w-sm mx-auto">Get started by creating your goal sheet for the current evaluation cycle.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-6 py-4 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">Thrust Area</th>
                      <th className="px-6 py-4 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">Title</th>
                      <th className="px-6 py-4 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">Target / UoM</th>
                      <th className="px-6 py-4 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">Weightage</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-100">
                    {goals.map(goal => (
                      <tr key={goal.id} className="hover:bg-gray-50/50 transition-colors">
                        <td className="px-6 py-4 whitespace-nowrap text-sm font-semibold text-gray-900">
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-sm font-medium bg-indigo-50 text-indigo-700">{goal.thrust_area_name}</span>
                        </td>
                        <td className="px-6 py-4 text-sm text-gray-700 font-medium">
                          {goal.risk_level === 'red' ? <span className="mr-2" title="High Risk">🔴</span> : goal.risk_level === 'amber' ? <span className="mr-2" title="Medium Risk">🟡</span> : goal.risk_level === 'green' ? <span className="mr-2" title="On Track">🟢</span> : null}
                          {goal.title}
                          {sheet.status === 'approved' && <span className="ml-2 cursor-help" title="Locked by Manager">🔒</span>}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                          <span className="font-semibold text-gray-900">{goal.target_value}</span> <span className="text-xs uppercase ml-1 tracking-wide">{goal.uom_type}</span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 font-bold">
                          <div className="flex items-center">
                            <div className="w-16 bg-gray-200 rounded-full h-1.5 mr-2"><div className="bg-indigo-600 h-1.5 rounded-full" style={{ width: `${goal.weightage}%` }}></div></div>
                            {goal.weightage}%
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  const renderManagerDashboard = () => {
    return (
      <div className="space-y-6">
        <div className="flex justify-end">
          <Link to="/manager/shared-goals/create" className="inline-flex items-center px-6 py-2.5 bg-blue-600 text-white font-bold rounded-lg hover:bg-blue-700 shadow-sm transition-transform hover:-translate-y-0.5">
            <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z"></path></svg>
            Push Shared Goal
          </Link>
        </div>

        {managerRisks && (
          <div className="bg-white rounded-2xl shadow-sm border border-red-200 overflow-hidden mb-6">
            <div className="p-4 border-b border-red-100 bg-red-50 flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-red-900 tracking-tight flex items-center">
                <span className="mr-2">Radar</span> Goals at Risk
              </h3>
              <div className="flex space-x-4 text-sm font-bold">
                <span className="text-red-700">🔴 {managerRisks.summary.red} high risk</span>
                <span className="text-orange-600">🟡 {managerRisks.summary.amber} medium risk</span>
                <span className="text-green-700">🟢 {managerRisks.summary.green} on track</span>
              </div>
            </div>
            {managerRisks.risks.length > 0 && (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-red-50/50">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 uppercase">Employee</th>
                      <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 uppercase">Goal Title</th>
                      <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 uppercase">Quarter</th>
                      <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 uppercase">Expected vs Actual</th>
                      <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 uppercase">Risk Level</th>
                      <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 uppercase">Reason</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-100">
                    {managerRisks.risks.map(r => (
                      <tr key={`${r.employee_id}-${r.title}`} onClick={() => navigate(`/manager/checkin/${r.employee_id}?quarter=${r.quarter}`)} className="hover:bg-red-50/30 transition-colors cursor-pointer">
                        <td className="px-6 py-4 text-sm font-medium text-gray-900">{r.employee_name}</td>
                        <td className="px-6 py-4 text-sm text-gray-700">{r.title}</td>
                        <td className="px-6 py-4 text-sm text-gray-500 uppercase">{r.quarter}</td>
                        <td className="px-6 py-4 text-sm text-gray-900">
                           <span className="text-gray-500 text-xs">TGT: {r.target_value}</span> <span className="font-bold ml-2">ACT: {r.actual_value}</span>
                        </td>
                        <td className="px-6 py-4">
                          <span className={`px-2.5 py-0.5 rounded text-xs font-bold ${r.risk_level === 'red' ? 'bg-red-100 text-red-800' : 'bg-orange-100 text-orange-800'}`}>
                            {r.risk_level === 'red' ? '🔴 HIGH' : '🟡 MED'}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-sm text-gray-500 italic">{r.risk_reason}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
          <div className="p-6 border-b border-gray-100 bg-gradient-to-r from-blue-50/50 to-white flex justify-between items-center">
            <h3 className="text-xl font-extrabold text-gray-900 tracking-tight">My Team's Goal Sheets</h3>
            <Link to="/manager/analytics" className="px-4 py-2 bg-indigo-100 text-indigo-700 font-bold rounded-lg hover:bg-indigo-200 transition-colors">
              View Team Analytics
            </Link>
          </div>
          <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-4 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">Employee Name</th>
                <th className="px-6 py-4 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">Goals Submitted</th>
                <th className="px-6 py-4 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">Sheet Status</th>
                <th className="px-6 py-4 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">Last Updated</th>
                <th className="px-6 py-4 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">Action</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-100">
              {managerTeam.length === 0 ? (
                <tr><td colSpan="5" className="px-6 py-8 text-center text-gray-500">No team members found.</td></tr>
              ) : (
                managerTeam.map(member => (
                  <tr key={member.id} className="hover:bg-gray-50/50 transition-colors">
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-semibold text-gray-900">
                      <div>{member.name}</div>
                      <div className="text-xs text-gray-500 font-normal">{member.email}</div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700 font-medium">{member.goals_count}</td>
                    <td className="px-6 py-4 whitespace-nowrap">{getStatusBadge(member.sheet_status)}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {member.updated_at ? new Date(member.updated_at).toLocaleDateString() : 'N/A'}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 font-bold">
                      <div className="flex space-x-2">
                        {member.sheet_status === 'submitted' && (
                          <Link to={`/manager/review/${member.id}`} className="text-indigo-600 hover:text-indigo-900 font-semibold bg-indigo-50 px-3 py-1.5 rounded-md transition-colors">
                            Review
                          </Link>
                        )}
                        {member.sheet_status === 'approved' && (
                          <Link to={`/manager/review/${member.id}`} className="text-gray-600 hover:text-gray-900 font-semibold bg-gray-50 px-3 py-1.5 rounded-md transition-colors border border-gray-200">
                            View
                          </Link>
                        )}
                        {member.sheet_status === 'approved' && activeCycle && ['q1', 'q2', 'q3', 'q4'].includes(activeCycle.phase) && (
                          <Link to={`/manager/checkin/${member.id}?quarter=${activeCycle.phase}`} className="text-blue-600 hover:text-blue-900 font-semibold bg-blue-50 px-3 py-1.5 rounded-md transition-colors border border-blue-200">
                            Check-In
                          </Link>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
    );
  };

  return (
    <Layout title={`Welcome back, ${user.name}`}>

        {user.role === 'employee' && renderEmployeeDashboard()}
        {user.role === 'manager' && renderManagerDashboard()}
        {user.role === 'admin' && (
           <div className="bg-white overflow-hidden shadow-sm rounded-2xl border border-gray-200 p-12 text-center">
              <h3 className="text-2xl font-bold text-gray-900 mb-6">Admin Dashboard</h3>
              <p className="text-gray-500 mb-8">Toggle the Hackathon Demo Phase Window below:</p>
              
              <div className="flex justify-center flex-wrap gap-4">
                {['goal_setting', 'q1', 'q2', 'q3', 'q4'].map(p => (
                  <button 
                    key={p}
                    onClick={async () => {
                      const token = localStorage.getItem('token');
                      await fetch('https://goal-portal-backend.onrender.com/api/admin/toggle-phase', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
                        body: JSON.stringify({ phase: p })
                      });
                      setActiveCycle({ ...activeCycle, phase: p });
                    }}
                    className={`px-6 py-3 rounded-lg font-bold shadow-sm transition-all ${activeCycle?.phase === p ? 'bg-indigo-600 text-white shadow-indigo-200' : 'bg-white text-gray-700 border border-gray-300 hover:bg-gray-50'}`}
                  >
                    Set Phase: {p.toUpperCase()}
                  </button>
                ))}
              </div>
           </div>
        )}
    </Layout>
  );
}
