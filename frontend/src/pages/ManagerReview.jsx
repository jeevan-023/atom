import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import Layout from '../components/Layout';

export default function ManagerReview() {
  const { employee_id } = useParams();
  const navigate = useNavigate();
  
  const [employee, setEmployee] = useState(null);
  const [sheet, setSheet] = useState(null);
  const [goals, setGoals] = useState([]);
  
  const [isReturning, setIsReturning] = useState(false);
  const [returnComment, setReturnComment] = useState('');
  
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchGoalSheet = async () => {
      const token = localStorage.getItem('token');
      try {
        const response = await fetch(`https://goal-portal-backend.onrender.com/api/manager/goalsheet/${employee_id}`, {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        
        if (!response.ok) throw new Error('Failed to fetch employee goals');
        
        const data = await response.json();
        setEmployee(data.employee);
        setSheet(data.sheet);
        setGoals(data.goals);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };
    fetchGoalSheet();
  }, [employee_id]);

  const handleInlineEdit = (goalId, field, value) => {
    setGoals(goals.map(g => g.id === goalId ? { ...g, [field]: value } : g));
  };

  const totalWeightage = goals.reduce((sum, g) => sum + (Number(g.weightage) || 0), 0);

  const handleApprove = async () => {
    if (totalWeightage !== 100) {
      alert("Total weightage must exactly equal 100% before approving.");
      return;
    }
    
    if (!window.confirm("Approve this goal sheet? All goals will be locked.")) return;
    
    const token = localStorage.getItem('token');
    try {
      const response = await fetch(`https://goal-portal-backend.onrender.com/api/manager/approve/${sheet.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ goals })
      });
      
      if (!response.ok) throw new Error('Approval failed');
      
      alert('Goal sheet approved successfully. Goals are now locked.');
      navigate('/manager/dashboard');
    } catch (err) {
      alert(err.message);
    }
  };

  const handleReturn = async () => {
    if (!returnComment.trim()) {
      alert("Please enter a comment explaining why this is being returned.");
      return;
    }
    
    const token = localStorage.getItem('token');
    try {
      const response = await fetch(`https://goal-portal-backend.onrender.com/api/manager/return/${sheet.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ comment: returnComment })
      });
      
      if (!response.ok) throw new Error('Return failed');
      
      alert('Goal sheet returned to employee for rework.');
      navigate('/manager/dashboard');
    } catch (err) {
      alert(err.message);
    }
  };

  if (loading) return <div className="min-h-screen flex items-center justify-center bg-gray-50"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div></div>;
  
  if (error) return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="text-center bg-white p-8 rounded-xl shadow"><p className="text-red-500 mb-4">{error}</p><button onClick={() => navigate('/manager/dashboard')} className="text-indigo-600 font-medium">Go Back</button></div>
    </div>
  );

  const isReadOnly = sheet?.status === 'approved';

  return (
    <Layout title={`Review: ${employee?.name}`}>
      <div className="space-y-6">
        <div className="mb-8 flex flex-col md:flex-row justify-between items-center bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
          <div>
            <p className="text-gray-500 text-sm ml-8">{employee?.email} | Status: <span className="font-semibold uppercase text-xs ml-1">{sheet?.status}</span></p>
          </div>
          <div className="mt-4 md:mt-0 text-right bg-gray-50 px-4 py-2 rounded-lg border border-gray-100">
            <div className={`text-xl font-bold ${totalWeightage === 100 ? 'text-green-600' : 'text-red-600'}`}>
              Weightage: {totalWeightage}% / 100%
            </div>
            {!isReadOnly && <div className="text-xs text-gray-500">Edit inline below before approving</div>}
          </div>
        </div>

        {/* Goals List */}
        <div className="space-y-6">
          {goals.map((goal, index) => (
            <div key={goal.id} className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
              <div className="bg-gray-50/80 px-6 py-4 border-b border-gray-100 flex justify-between items-center">
                <div className="flex items-center">
                  <span className="bg-indigo-100 text-indigo-700 rounded-full h-7 w-7 flex items-center justify-center font-bold text-sm mr-3">{index + 1}</span>
                  <h3 className="text-lg font-semibold text-gray-900">{goal.title} {isReadOnly && <span className="ml-2 text-sm">🔒</span>}</h3>
                </div>
                <span className="px-3 py-1 bg-indigo-50 text-indigo-700 rounded-md text-xs font-bold">{goal.thrust_area_name}</span>
              </div>
              <div className="p-6">
                <p className="text-gray-700 mb-6 bg-gray-50 p-4 rounded-lg border border-gray-100">{goal.description}</p>
                
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div className="col-span-1">
                    <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1">Unit of Measurement</label>
                    <div className="text-gray-900 font-medium py-2">{goal.uom_type}</div>
                  </div>
                  
                  <div className="col-span-1">
                    <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1">Target Value</label>
                    {isReadOnly ? (
                      <div className="text-gray-900 font-bold py-2">{goal.target_value}</div>
                    ) : (
                      <input
                        type={goal.uom_type === 'timeline' ? 'date' : 'number'}
                        value={goal.target_value}
                        onChange={(e) => handleInlineEdit(goal.id, 'target_value', e.target.value)}
                        className="w-full border border-gray-300 p-2 rounded-md focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
                      />
                    )}
                  </div>

                  <div className="col-span-1">
                    <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1">Weightage (%)</label>
                    {isReadOnly ? (
                      <div className="text-gray-900 font-bold py-2">{goal.weightage}%</div>
                    ) : (
                      <div className="relative">
                        <input
                          type="number"
                          min="10"
                          max="100"
                          value={goal.weightage}
                          onChange={(e) => handleInlineEdit(goal.id, 'weightage', e.target.value)}
                          className="w-full border border-gray-300 p-2 pr-8 rounded-md focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
                        />
                        <span className="absolute right-3 top-2 text-gray-400 font-medium">%</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Action Buttons */}
        {!isReadOnly && sheet?.status === 'submitted' && (
          <div className="mt-8 bg-white p-6 rounded-2xl shadow-sm border border-gray-200">
            {isReturning ? (
              <div className="space-y-4">
                <label className="block text-sm font-bold text-gray-700">Reason for Return <span className="text-red-500">*</span></label>
                <textarea
                  value={returnComment}
                  onChange={(e) => setReturnComment(e.target.value)}
                  rows={3}
                  className="w-full border border-gray-300 rounded-lg p-3 focus:ring-2 focus:ring-red-500 outline-none resize-none"
                  placeholder="Explain what needs to be changed..."
                  autoFocus
                />
                <div className="flex space-x-3">
                  <button onClick={handleReturn} className="px-6 py-2 bg-red-600 text-white font-bold rounded-lg hover:bg-red-700">Confirm Return</button>
                  <button onClick={() => setIsReturning(false)} className="px-6 py-2 bg-gray-100 text-gray-700 font-bold rounded-lg hover:bg-gray-200">Cancel</button>
                </div>
              </div>
            ) : (
              <div className="flex justify-between items-center">
                <button
                  onClick={() => setIsReturning(true)}
                  className="px-6 py-3 border border-red-200 text-red-700 bg-red-50 font-bold rounded-lg hover:bg-red-100 transition-colors"
                >
                  Return for Rework
                </button>
                <button
                  onClick={handleApprove}
                  className="px-8 py-3 bg-green-600 text-white font-bold rounded-lg shadow hover:bg-green-700 transition-colors flex items-center"
                >
                  <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7"></path></svg>
                  Approve & Lock Goals
                </button>
              </div>
            )}
          </div>
        )}

      </div>
    </Layout>
  );
}
