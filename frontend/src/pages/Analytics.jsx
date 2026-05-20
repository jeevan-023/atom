import React, { useState, useEffect } from 'react';
import { 
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, Legend, ResponsiveContainer,
  PieChart, Pie, Cell, BarChart, Bar
} from 'recharts';
import Layout from '../components/Layout';

export default function Analytics() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const user = JSON.parse(localStorage.getItem('user'));
  const isAdmin = user.role === 'admin';

  useEffect(() => {
    fetch('https://goal-portal-backend.onrender.com/api/analytics', {
      headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
    })
    .then(res => res.json())
    .then(res => {
      setData(res);
      setLoading(false);
    });
  }, []);

  if (loading) return <div className="p-8 text-center text-gray-500 font-bold">Loading Analytics Engine...</div>;
  if (!data || data.error) return <div className="p-8 text-red-500 font-bold">{data?.error || 'Failed to load analytics data'}</div>;

  const heatmapPivot = {};
  data.heatmap.forEach(h => {
    if (!heatmapPivot[h.dimension]) heatmapPivot[h.dimension] = { dimension: h.dimension, q1: null, q2: null, q3: null, q4: null };
    heatmapPivot[h.dimension][h.quarter] = h.avg_score * 100;
  });
  const heatmapRows = Object.values(heatmapPivot);

  const quarters = ['q1', 'q2', 'q3', 'q4'];
  const trendData = quarters.map(q => {
    const obj = { name: q.toUpperCase() };
    heatmapRows.forEach(row => {
      obj[row.dimension] = row[q] || 0;
    });
    return obj;
  });

  const getHeatmapColor = (score) => {
    if (score === null || score === undefined) return 'bg-gray-100 text-gray-400';
    if (score >= 80) return 'bg-green-500 text-white shadow-sm';
    if (score >= 50) return 'bg-orange-400 text-white shadow-sm';
    return 'bg-red-500 text-white shadow-sm';
  };

  const COLORS = ['#4f46e5', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#06b6d4'];

  return (
    <Layout title={isAdmin ? 'Organization Analytics' : 'Team Analytics'}>
      <div className="space-y-8">

        {/* SECTION 1: Org Overview */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-200 hover:border-indigo-300 transition-colors">
            <p className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Total Goals</p>
            <p className="text-4xl font-black text-indigo-600">{data.overview.totalGoals}</p>
          </div>
          <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-200 hover:border-blue-300 transition-colors">
            <p className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Avg Progress Score</p>
            <p className="text-4xl font-black text-blue-600">{data.overview.avgScore.toFixed(1)}%</p>
          </div>
          <div className="bg-gradient-to-br from-red-50 to-white p-6 rounded-2xl shadow-sm border border-red-200">
            <p className="text-xs font-bold text-red-600 uppercase tracking-wider mb-2 flex items-center"><span className="mr-2">🔴</span> Goals At Risk</p>
            <p className="text-4xl font-black text-red-600">{data.overview.goalsAtRisk}</p>
          </div>
          <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-200 hover:border-green-300 transition-colors">
            <p className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Check-in Completion</p>
            <p className="text-4xl font-black text-green-600">{data.overview.checkinPct.toFixed(1)}%</p>
          </div>
        </div>

        {/* SECTION 2 & 3: Heatmap & Trend */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          
          {/* Heatmap */}
          <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden flex flex-col">
            <div className="p-6 border-b border-gray-100 bg-gradient-to-r from-gray-50 to-white">
              <h3 className="text-xl font-bold text-gray-900">Completion Heatmap</h3>
              <p className="text-sm text-gray-500 mt-1">Goal completion tracking over time.</p>
            </div>
            <div className="p-6 overflow-x-auto flex-1">
              <table className="min-w-full divide-y divide-gray-200 border border-gray-100 rounded-lg">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">{data.dimension}</th>
                    <th className="px-4 py-3 text-center text-xs font-bold text-gray-500 uppercase tracking-wider">Q1</th>
                    <th className="px-4 py-3 text-center text-xs font-bold text-gray-500 uppercase tracking-wider">Q2</th>
                    <th className="px-4 py-3 text-center text-xs font-bold text-gray-500 uppercase tracking-wider">Q3</th>
                    <th className="px-4 py-3 text-center text-xs font-bold text-gray-500 uppercase tracking-wider">Q4</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 bg-white">
                  {heatmapRows.map((row, i) => (
                    <tr key={i} className="hover:bg-gray-50 transition-colors">
                      <td className="px-4 py-3 text-sm font-bold text-gray-900">{row.dimension}</td>
                      {['q1','q2','q3','q4'].map(q => (
                        <td key={q} className="px-4 py-3 text-center">
                          <span className={`inline-flex items-center justify-center w-16 py-1 rounded-md text-xs font-black ${getHeatmapColor(row[q])}`}>
                            {row[q] !== null ? `${row[q].toFixed(0)}%` : '-'}
                          </span>
                        </td>
                      ))}
                    </tr>
                  ))}
                  {heatmapRows.length === 0 && <tr><td colSpan="5" className="text-center py-6 text-gray-400 font-medium">No check-in data available yet.</td></tr>}
                </tbody>
              </table>
            </div>
          </div>

          {/* QoQ Trend */}
          <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden flex flex-col">
            <div className="p-6 border-b border-gray-100 bg-gradient-to-r from-gray-50 to-white">
              <h3 className="text-xl font-bold text-gray-900">Quarter-on-Quarter Trend</h3>
              <p className="text-sm text-gray-500 mt-1">Average progress score per quarter.</p>
            </div>
            <div className="p-6 flex-1 min-h-[300px]">
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={trendData} margin={{ top: 5, right: 30, left: -20, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f3f4f6" />
                  <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fill: '#6b7280', fontSize: 12, fontWeight: 600}} dy={10} />
                  <YAxis axisLine={false} tickLine={false} domain={[0, 120]} tick={{fill: '#6b7280', fontSize: 12, fontWeight: 600}} dx={-10} />
                  <RechartsTooltip contentStyle={{borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)'}} />
                  <Legend iconType="circle" wrapperStyle={{paddingTop: '20px', fontSize: '12px', fontWeight: 600}} />
                  {heatmapRows.map((row, i) => (
                    <Line key={row.dimension} type="monotone" dataKey={row.dimension} stroke={COLORS[i % COLORS.length]} strokeWidth={4} dot={{ r: 5, strokeWidth: 2 }} activeDot={{ r: 8, strokeWidth: 0 }} />
                  ))}
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

        </div>

        {/* SECTION 4: Goal Distribution */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden flex flex-col">
            <div className="p-6 border-b border-gray-100">
              <h3 className="text-xl font-bold text-gray-900">Distribution by Thrust Area</h3>
            </div>
            <div className="p-6 flex-1 min-h-[300px] flex justify-center items-center">
              {data.goalDistribution.thrust.length > 0 ? (
                <ResponsiveContainer width="100%" height={300}>
                  <PieChart>
                    <Pie data={data.goalDistribution.thrust} cx="50%" cy="50%" innerRadius={70} outerRadius={110} paddingAngle={4} dataKey="value" stroke="none">
                      {data.goalDistribution.thrust.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <RechartsTooltip contentStyle={{borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)'}} />
                    <Legend wrapperStyle={{fontSize: '12px', fontWeight: 600}}/>
                  </PieChart>
                </ResponsiveContainer>
              ) : <p className="text-gray-400 font-medium">No goal data available.</p>}
            </div>
          </div>

          <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden flex flex-col">
            <div className="p-6 border-b border-gray-100">
              <h3 className="text-xl font-bold text-gray-900">Distribution by Measurement Type</h3>
            </div>
            <div className="p-6 flex-1 min-h-[300px]">
              {data.goalDistribution.uom.length > 0 ? (
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={data.goalDistribution.uom} layout="vertical" margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f3f4f6" />
                    <XAxis type="number" axisLine={false} tickLine={false} tick={{fill: '#6b7280', fontSize: 12}} />
                    <YAxis dataKey="label" type="category" axisLine={false} tickLine={false} width={80} tick={{fill: '#374151', fontSize: 13, fontWeight: 600}} />
                    <RechartsTooltip cursor={{fill: '#f9fafb'}} contentStyle={{borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)'}} />
                    <Bar dataKey="value" radius={[0, 6, 6, 0]} barSize={36}>
                      {data.goalDistribution.uom.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              ) : <p className="text-gray-400 font-medium flex h-full items-center justify-center">No goal data available.</p>}
            </div>
          </div>
        </div>

        {/* SECTION 5: Details Table */}
        {isAdmin ? (
          <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
            <div className="p-6 border-b border-gray-100">
              <h3 className="text-xl font-bold text-gray-900">Manager Effectiveness Index</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-4 text-left text-xs font-extrabold text-gray-500 uppercase tracking-wider">Manager</th>
                    <th className="px-6 py-4 text-left text-xs font-extrabold text-gray-500 uppercase tracking-wider">Team Size</th>
                    <th className="px-6 py-4 text-left text-xs font-extrabold text-gray-500 uppercase tracking-wider">Avg Approval (Days)</th>
                    <th className="px-6 py-4 text-left text-xs font-extrabold text-gray-500 uppercase tracking-wider">Avg Team Score</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {data.managerEffectiveness.map(m => (
                    <tr key={m.manager_name} className="hover:bg-gray-50 transition-colors">
                      <td className="px-6 py-4 font-bold text-gray-900 flex items-center">
                        <div className="w-8 h-8 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center mr-3 text-xs">{m.manager_name.charAt(0)}</div>
                        {m.manager_name}
                      </td>
                      <td className="px-6 py-4 font-semibold text-gray-700">{m.team_size}</td>
                      <td className="px-6 py-4 text-gray-600">{m.avg_approval_days !== null ? Number(m.avg_approval_days).toFixed(1) : '-'}</td>
                      <td className="px-6 py-4 font-black text-indigo-600">{(m.avg_team_score*100).toFixed(1)}%</td>
                    </tr>
                  ))}
                  {data.managerEffectiveness.length === 0 && <tr><td colSpan="4" className="text-center py-6 text-gray-400">No manager data available.</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
            <div className="p-6 border-b border-gray-100">
              <h3 className="text-xl font-bold text-gray-900">Employee Progress Table</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-4 text-left text-xs font-extrabold text-gray-500 uppercase tracking-wider">Employee</th>
                    <th className="px-6 py-4 text-left text-xs font-extrabold text-gray-500 uppercase tracking-wider">Q1 Score</th>
                    <th className="px-6 py-4 text-left text-xs font-extrabold text-gray-500 uppercase tracking-wider">Q2 Score</th>
                    <th className="px-6 py-4 text-left text-xs font-extrabold text-gray-500 uppercase tracking-wider">Q3 Score</th>
                    <th className="px-6 py-4 text-left text-xs font-extrabold text-gray-500 uppercase tracking-wider">Q4 Score</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {data.employeeProgress.map(e => (
                    <tr key={e.employee_name} className="hover:bg-gray-50 transition-colors">
                      <td className="px-6 py-4 font-bold text-gray-900">{e.employee_name}</td>
                      <td className="px-6 py-4 font-semibold text-gray-700">{e.q1_score !== null ? `${(e.q1_score*100).toFixed(0)}%` : '-'}</td>
                      <td className="px-6 py-4 font-semibold text-gray-700">{e.q2_score !== null ? `${(e.q2_score*100).toFixed(0)}%` : '-'}</td>
                      <td className="px-6 py-4 font-semibold text-gray-700">{e.q3_score !== null ? `${(e.q3_score*100).toFixed(0)}%` : '-'}</td>
                      <td className="px-6 py-4 font-semibold text-gray-700">{e.q4_score !== null ? `${(e.q4_score*100).toFixed(0)}%` : '-'}</td>
                    </tr>
                  ))}
                  {data.employeeProgress.length === 0 && <tr><td colSpan="5" className="text-center py-6 text-gray-400">No team data available.</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        )}

      </div>
    </Layout>
  );
}
