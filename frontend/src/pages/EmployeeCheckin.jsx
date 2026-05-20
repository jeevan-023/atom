import { useState, useEffect } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import Layout from '../components/Layout';

export default function EmployeeCheckin() {
  const { sheet_id } = useParams();
  const [searchParams] = useSearchParams();
  const quarter = searchParams.get('quarter');
  const navigate = useNavigate();

  const [goals, setGoals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const fetchGoals = async () => {
      const token = localStorage.getItem('token');
      try {
        const response = await fetch(`https://goal-portal-backend.onrender.com/api/checkin/${sheet_id}?quarter=${quarter}`, {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        if (!response.ok) throw new Error('Failed to fetch goals for check-in');
        
        const data = await response.json();
        
        // Initialize achievements state
        setGoals(data.map(g => ({
          ...g,
          input_actual: g.uom_type === 'timeline' && g.actual_value 
            ? String(g.actual_value).split('T')[0] 
            : (g.actual_value ?? ''),
          input_status: g.achievement_status || 'not_started'
        })));
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };
    if (quarter) fetchGoals();
  }, [sheet_id, quarter]);

  const computeScore = (uom_type, target, actual) => {
    if (actual === '' || actual === null) return 0.0;
    
    if (uom_type === 'min') {
      const t = Number(target);
      const a = Number(actual);
      return t === 0 ? (a > 0 ? 1.0 : 0.0) : Math.min(a / t, 1.5);
    } 
    else if (uom_type === 'max') {
      const t = Number(target);
      const a = Number(actual);
      return a === 0 ? 1.5 : Math.min(t / a, 1.5);
    }
    else if (uom_type === 'timeline') {
      const targetDate = new Date(target);
      const actualDate = new Date(actual);
      if (actualDate <= targetDate) return 1.0;
      
      const diffTime = Math.abs(actualDate - targetDate);
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)); 
      if (diffDays <= 7) return 0.5;
      return 0.0;
    }
    else if (uom_type === 'zero') {
      return Number(actual) === 0 ? 1.0 : 0.0;
    }
    return 0.0;
  };

  const handleUpdate = (id, field, value) => {
    setGoals(goals.map(g => g.id === id ? { ...g, [field]: value } : g));
  };

  const handleSave = async () => {
    setIsSubmitting(true);
    const token = localStorage.getItem('token');
    
    const achievements = goals.map(g => ({
      goal_id: g.id,
      planned_value: g.target_value,
      actual_value: g.input_actual === '' ? null : g.input_actual,
      status: g.input_status,
      progress_score: computeScore(g.uom_type, g.target_value, g.input_actual)
    }));

    try {
      const response = await fetch('https://goal-portal-backend.onrender.com/api/checkin/save', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ sheet_id, quarter, achievements })
      });
      if (!response.ok) throw new Error('Failed to save check-in');
      alert('Check-in saved successfully');
      navigate('/employee/dashboard');
    } catch (err) {
      alert(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loading) return <div className="min-h-screen flex items-center justify-center bg-gray-50"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div></div>;
  if (error) return <div className="p-8 text-center text-red-500">{error}</div>;

  return (
    <Layout title={`Quarterly Check-In: ${quarter?.toUpperCase()}`}>
      <div className="space-y-6">
          {goals.map((goal, i) => {
            const score = computeScore(goal.uom_type, goal.target_value, goal.input_actual);
            const scorePercent = Math.min(Math.round(score * 100), 100);
            const isShared = goal.is_shared && !goal.shared_from_id; // Check if it's master or just read-only? If employee has it, it's a child. So if goal.is_shared is true, they can't edit it.
            const isChildShared = goal.is_shared === true;

            return (
            <div key={goal.id} className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
              <div className="bg-gray-50/80 px-6 py-4 border-b border-gray-100 flex justify-between items-center">
                <h3 className="text-lg font-bold text-gray-900">{i + 1}. {goal.title}</h3>
                <span className="text-xs font-bold uppercase tracking-wider text-gray-500">Weight: {goal.weightage}%</span>
              </div>
              <div className="p-6">
                <div className="flex flex-col md:flex-row gap-8">
                  
                  {/* Left info */}
                  <div className="md:w-1/2">
                    <p className="text-sm text-gray-600 mb-4">{goal.description}</p>
                    <div className="bg-indigo-50 p-4 rounded-lg border border-indigo-100">
                      <p className="text-xs text-indigo-800 font-bold uppercase tracking-wider mb-1">Target</p>
                      <p className="text-xl font-extrabold text-indigo-900">
                        {goal.uom_type === 'timeline' && goal.target_value ? String(goal.target_value).split('T')[0] : goal.target_value} 
                        <span className="text-sm font-semibold uppercase ml-1">{goal.uom_type}</span>
                      </p>
                    </div>
                  </div>

                  {/* Right form */}
                  <div className="md:w-1/2 space-y-4">
                    {isChildShared ? (
                      <div className="bg-blue-50 p-4 rounded-lg border border-blue-200 h-full flex flex-col justify-center">
                        <div className="flex items-center mb-2">
                           <span className="text-lg mr-2">🔒</span>
                           <h4 className="font-bold text-blue-900">Shared Goal</h4>
                        </div>
                        <p className="text-sm text-blue-800">This goal is managed by your manager. Your achievements will sync automatically when your manager logs them.</p>
                      </div>
                    ) : (
                      <>
                        <div>
                          <label className="block text-sm font-bold text-gray-700 mb-1">Actual Achievement</label>
                          <input
                            type={goal.uom_type === 'timeline' ? 'date' : 'number'}
                            value={goal.input_actual}
                            onChange={(e) => handleUpdate(goal.id, 'input_actual', e.target.value)}
                            className="w-full border border-gray-300 p-2.5 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                            placeholder="Enter actual value"
                          />
                        </div>
                        <div>
                          <label className="block text-sm font-bold text-gray-700 mb-1">Status</label>
                          <select
                            value={goal.input_status}
                            onChange={(e) => handleUpdate(goal.id, 'input_status', e.target.value)}
                            className="w-full border border-gray-300 p-2.5 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                          >
                            <option value="not_started">Not Started</option>
                            <option value="on_track">On Track</option>
                            <option value="completed">Completed</option>
                          </select>
                        </div>
                      </>
                    )}
                  </div>
                </div>

                <div className="mt-6 pt-6 border-t border-gray-100">
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-sm font-bold text-gray-700">Auto-computed Score</span>
                    <span className={`text-lg font-extrabold ${score >= 1 ? 'text-green-600' : score >= 0.5 ? 'text-orange-500' : 'text-red-600'}`}>
                      {score.toFixed(2)}
                    </span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2.5">
                    <div 
                      className={`h-2.5 rounded-full ${score >= 1 ? 'bg-green-600' : score >= 0.5 ? 'bg-orange-500' : 'bg-red-600'}`} 
                      style={{ width: `${scorePercent}%` }}
                    ></div>
                  </div>
                </div>
              </div>
            </div>
          )})}
        </div>

        <div className="mt-8 flex justify-end">
          <button
            onClick={handleSave}
            disabled={isSubmitting}
            className="px-8 py-3 bg-green-600 text-white font-bold rounded-lg shadow-md hover:bg-green-700 transition-all flex items-center"
          >
            {isSubmitting ? 'Saving...' : 'Save Check-In'}
          </button>
        </div>
    </Layout>
  );
}
