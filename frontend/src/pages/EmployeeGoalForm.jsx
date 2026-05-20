import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from '../components/Layout';

const UOM_OPTIONS = [
  { value: 'min', label: 'Numeric (Min) - Higher is better' },
  { value: 'max', label: 'Numeric (Max) - Lower is better' },
  { value: 'timeline', label: 'Timeline - Date-based' },
  { value: 'zero', label: 'Zero-based - Zero is success' }
];

export default function EmployeeGoalForm() {
  const navigate = useNavigate();
  const [thrustAreas, setThrustAreas] = useState([]);
  const [cycle, setCycle] = useState(null);
  const [sheetStatus, setSheetStatus] = useState('draft');
  
  const [goals, setGoals] = useState([]);
  const [aiFeedback, setAiFeedback] = useState({});
  
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      const token = localStorage.getItem('token');
      try {
        const [areasRes, cycleRes, sheetRes] = await Promise.all([
          fetch('https://goal-portal-backend.onrender.com/api/thrust-areas', { headers: { Authorization: `Bearer ${token}` } }),
          fetch('https://goal-portal-backend.onrender.com/api/goal-cycles/active', { headers: { Authorization: `Bearer ${token}` } }),
          fetch('https://goal-portal-backend.onrender.com/api/employee/goal-sheet', { headers: { Authorization: `Bearer ${token}` } })
        ]);
        
        if (areasRes.ok) setThrustAreas(await areasRes.json());
        if (cycleRes.ok) setCycle(await cycleRes.json());
        
        if (sheetRes.ok) {
          const sheetData = await sheetRes.json();
          if (sheetData.sheet) setSheetStatus(sheetData.sheet.status);
          
          if (sheetData.goals && sheetData.goals.length > 0) {
            setGoals(sheetData.goals);
          } else {
            setGoals([{
              id: Date.now(),
              thrust_area_id: '',
              title: '',
              description: '',
              uom_type: '',
              target_value: '',
              weightage: '',
              is_shared: false
            }]);
          }
        }
      } catch (err) {
        console.error('Failed to fetch data', err);
      } finally {
        setIsLoading(false);
      }
    };
    fetchData();
  }, []);

  const totalWeightage = goals.reduce((sum, g) => sum + (Number(g.weightage) || 0), 0);

  const addGoal = () => {
    if (goals.length < 8) {
      setGoals([...goals, {
        id: Date.now(),
        thrust_area_id: '',
        title: '',
        description: '',
        uom_type: '',
        target_value: '',
        weightage: '',
        is_shared: false
      }]);
    }
  };

  const removeGoal = (id) => {
    if (goals.length > 1) {
      setGoals(goals.filter(g => g.id !== id));
      const newFeedback = { ...aiFeedback };
      delete newFeedback[id];
      setAiFeedback(newFeedback);
    }
  };

  const updateGoal = (id, field, value) => {
    setGoals(goals.map(g => g.id === id ? { ...g, [field]: value } : g));
    if (errors[`${id}_${field}`]) {
      setErrors({ ...errors, [`${id}_${field}`]: null });
    }
  };

  const validate = () => {
    const newErrors = {};
    let isValid = true;

    goals.forEach((goal) => {
      if (!goal.thrust_area_id) { newErrors[`${goal.id}_thrust_area_id`] = 'Thrust area is required'; isValid = false; }
      if (!goal.title.trim()) { newErrors[`${goal.id}_title`] = 'Title is required'; isValid = false; }
      if (!goal.description.trim()) { newErrors[`${goal.id}_description`] = 'Description is required'; isValid = false; }
      if (!goal.uom_type) { newErrors[`${goal.id}_uom_type`] = 'UoM type is required'; isValid = false; }
      if (!goal.target_value && goal.target_value !== 0) { newErrors[`${goal.id}_target_value`] = 'Target value is required'; isValid = false; }
      
      const weight = Number(goal.weightage);
      if (!goal.weightage || isNaN(weight)) {
        newErrors[`${goal.id}_weightage`] = 'Weightage is required'; isValid = false;
      } else if (weight < 10) {
        newErrors[`${goal.id}_weightage`] = 'Minimum 10% weightage required'; isValid = false;
      }
    });

    if (totalWeightage !== 100) {
      setSubmitError('Total weightage MUST equal exactly 100% before submission.');
      isValid = false;
    } else {
      setSubmitError('');
    }

    setErrors(newErrors);
    return isValid;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    
    if (!cycle) {
      setSubmitError('No active goal cycle found.');
      return;
    }

    setIsSubmitting(true);
    const token = localStorage.getItem('token');
    
    try {
      const response = await fetch('https://goal-portal-backend.onrender.com/api/goals/submit', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          cycle_id: cycle.id,
          goals: goals.map(({ id, thrust_area_name, ...rest }) => rest)
        })
      });

      if (!response.ok) throw new Error('Submission failed');
      
      alert('Your goals have been submitted for manager approval');
      navigate('/employee/dashboard');
    } catch (err) {
      setSubmitError(err.message);
      setIsSubmitting(false);
    }
  };

  const fetchAiFeedback = async (goal) => {
    if (!goal.title.trim() || !goal.description.trim()) return;

    setAiFeedback(prev => ({ ...prev, [goal.id]: { loading: true } }));

    try {
      const token = localStorage.getItem('token');
      const response = await fetch('https://goal-portal-backend.onrender.com/api/ai/goal-coach', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          title: goal.title,
          description: goal.description,
          uom_type: goal.uom_type,
          target: goal.target_value
        })
      });

      if (!response.ok) throw new Error('AI Error');
      const data = await response.json();
      setAiFeedback(prev => ({ ...prev, [goal.id]: { loading: false, data } }));
    } catch (err) {
      setAiFeedback(prev => ({ ...prev, [goal.id]: { loading: false, error: true } }));
    }
  };

  const applySuggestion = (goalId, suggestion) => {
    updateGoal(goalId, 'description', suggestion);
  };

  if (isLoading) return <div className="min-h-screen flex items-center justify-center bg-gray-50"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div></div>;

  const isReadOnly = sheetStatus === 'submitted' || sheetStatus === 'approved';

  return (
    <Layout title={`My Goal Sheet — ${cycle ? cycle.name : 'Loading...'}`}>
      <div className="space-y-6">
        
        <div className="mb-8 flex flex-col md:flex-row justify-between items-center bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
          <div>
            <div className="flex items-center space-x-3 mb-1">
              <button onClick={() => navigate('/employee/dashboard')} className="text-gray-400 hover:text-gray-600"><svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 19l-7-7m0 0l7-7m-7 7h18"></path></svg></button>
              <h2 className="text-xl font-bold text-gray-900 tracking-tight">
                Goal Configuration
              </h2>
            </div>
            <p className="text-gray-500 text-sm mt-1 ml-8">Create and configure your objectives for this cycle</p>
          </div>
          <div className="mt-4 md:mt-0 text-right">
            <div className={`text-2xl font-bold ${totalWeightage === 100 ? 'text-green-500' : totalWeightage > 100 ? 'text-red-500' : 'text-orange-500'}`}>
              Total Weightage: {totalWeightage}% / 100%
            </div>
            <div className="text-xs text-gray-400 font-medium uppercase tracking-wide mt-1">Min 10% per goal</div>
          </div>
        </div>

        {submitError && (
          <div className="mb-6 bg-red-50 border border-red-200 rounded-lg p-4 flex items-center">
             <svg className="w-5 h-5 text-red-500 mr-2" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" /></svg>
            <p className="text-red-700 font-medium text-sm">{submitError}</p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          {goals.map((goal, index) => {
            const isShared = goal.is_shared === true;
            return (
            <div key={goal.id} className={`bg-white rounded-2xl shadow-sm border ${isShared ? 'border-blue-200 shadow-blue-50' : 'border-gray-200'} overflow-hidden transition-all duration-200 hover:shadow-md`}>
              <div className={`${isShared ? 'bg-blue-50/50' : 'bg-gray-50/80'} px-6 py-4 border-b ${isShared ? 'border-blue-100' : 'border-gray-100'} flex justify-between items-center`}>
                <div className="flex items-center">
                  <span className={`${isShared ? 'bg-blue-200 text-blue-800' : 'bg-indigo-100 text-indigo-700'} rounded-full h-8 w-8 flex items-center justify-center font-bold text-sm mr-3`}>
                    {index + 1}
                  </span>
                  <h3 className="text-lg font-semibold text-gray-800 flex items-center">
                    Goal Configuration
                    {isShared && <span className="ml-3 px-2.5 py-1 bg-blue-100 text-blue-700 text-xs font-bold rounded-md border border-blue-200">Shared by Manager</span>}
                    {isShared && <span className="ml-2 text-gray-400 cursor-help" title="Locked by manager">🔒</span>}
                  </h3>
                </div>
                {!isShared && goals.length > 1 && !isReadOnly && (
                  <button 
                    type="button" 
                    onClick={() => removeGoal(goal.id)}
                    className="text-red-500 hover:text-red-700 text-sm font-medium px-3 py-1 rounded-md hover:bg-red-50 transition-colors"
                  >
                    Remove Goal
                  </button>
                )}
              </div>
              <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-6">
                
                <div className="col-span-1">
                  <label className="block text-sm font-medium text-gray-700 mb-1">Thrust Area <span className="text-red-500">*</span></label>
                  <select
                    value={goal.thrust_area_id}
                    onChange={(e) => updateGoal(goal.id, 'thrust_area_id', e.target.value)}
                    disabled={isShared || isReadOnly}
                    className={`w-full border p-2.5 rounded-lg outline-none transition-shadow ${errors[`${goal.id}_thrust_area_id`] ? 'border-red-300 bg-red-50' : 'border-gray-300'} ${(isShared || isReadOnly) ? 'bg-gray-100 text-gray-500 cursor-not-allowed' : 'focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 bg-gray-50'}`}
                  >
                    <option value="">Select a Thrust Area...</option>
                    {thrustAreas.map(ta => (
                      <option key={ta.id} value={ta.id}>{ta.name}</option>
                    ))}
                  </select>
                  {errors[`${goal.id}_thrust_area_id`] && <p className="mt-1.5 text-xs font-medium text-red-500">{errors[`${goal.id}_thrust_area_id`]}</p>}
                </div>

                <div className="col-span-1">
                  <label className="block text-sm font-medium text-gray-700 mb-1">Goal Title <span className="text-red-500">*</span></label>
                  <input
                    type="text"
                    value={goal.title}
                    onChange={(e) => updateGoal(goal.id, 'title', e.target.value)}
                    disabled={isShared || isReadOnly}
                    className={`w-full border p-2.5 rounded-lg outline-none transition-shadow ${errors[`${goal.id}_title`] ? 'border-red-300 bg-red-50' : 'border-gray-300'} ${(isShared || isReadOnly) ? 'bg-gray-100 text-gray-500 cursor-not-allowed' : 'focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 bg-white'}`}
                    placeholder="E.g., Increase Q1 Sales"
                  />
                  {errors[`${goal.id}_title`] && <p className="mt-1.5 text-xs font-medium text-red-500">{errors[`${goal.id}_title`]}</p>}
                </div>

                <div className="col-span-1 md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-1">Description <span className="text-red-500">*</span></label>
                  <textarea
                    value={goal.description}
                    onChange={(e) => updateGoal(goal.id, 'description', e.target.value)}
                    onBlur={() => !isShared && !isReadOnly && fetchAiFeedback(goal)}
                    rows={2}
                    disabled={isShared || isReadOnly}
                    className={`w-full border p-2.5 rounded-lg outline-none transition-shadow resize-none ${errors[`${goal.id}_description`] ? 'border-red-300 bg-red-50' : 'border-gray-300'} ${(isShared || isReadOnly) ? 'bg-gray-100 text-gray-500 cursor-not-allowed' : 'focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 bg-white'}`}
                    placeholder="Provide a detailed explanation of what success looks like for this goal..."
                  />
                  {errors[`${goal.id}_description`] && <p className="mt-1.5 text-xs font-medium text-red-500">{errors[`${goal.id}_description`]}</p>}
                  
                  {aiFeedback[goal.id]?.loading && (
                    <div className="mt-3 flex items-center text-sm text-indigo-600 font-medium bg-indigo-50/50 p-2 rounded animate-pulse">
                      <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-indigo-600" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
                      AI Coach is analyzing your goal...
                    </div>
                  )}

                  {aiFeedback[goal.id]?.data && !aiFeedback[goal.id]?.error && (
                    <div className="mt-4 bg-white border border-indigo-100 rounded-xl overflow-hidden shadow-sm">
                      <div className="bg-indigo-50 px-4 py-2 border-b border-indigo-100 flex justify-between items-center">
                        <div className="flex items-center text-indigo-800 font-bold text-sm">
                          <svg className="w-4 h-4 mr-1.5 text-indigo-600" fill="currentColor" viewBox="0 0 20 20"><path d="M10 2a6 6 0 00-6 6v3.586l-.707.707A1 1 0 004 14h12a1 1 0 00.707-1.707L16 11.586V8a6 6 0 00-6-6zM10 18a3 3 0 01-3-3h6a3 3 0 01-3 3z"></path></svg>
                          AI Goal Coach
                        </div>
                        <span className={`px-2.5 py-0.5 rounded text-xs font-bold text-white ${aiFeedback[goal.id].data.overall === 5 ? 'bg-green-500' : aiFeedback[goal.id].data.overall >= 4 ? 'bg-blue-500' : aiFeedback[goal.id].data.overall >= 3 ? 'bg-orange-500' : 'bg-red-500'}`}>
                          {aiFeedback[goal.id].data.overall === 5 ? 'Excellent (5)' : aiFeedback[goal.id].data.overall >= 4 ? 'Good (4)' : aiFeedback[goal.id].data.overall >= 3 ? 'Fair (3)' : 'Needs Work (1-2)'}
                        </span>
                      </div>
                      
                      <div className="p-4 grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                          <p className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-3">SMART Dimensions</p>
                          <div className="space-y-2">
                            {['specific', 'measurable', 'achievable', 'relevant', 'time_bound'].map(dim => {
                              const score = aiFeedback[goal.id].data.scores[dim];
                              return (
                                <div key={dim} className="flex items-center text-xs">
                                  <span className="w-20 font-semibold text-gray-700 capitalize">{dim.replace('_', ' ')}</span>
                                  <div className="flex-1 ml-2 bg-gray-200 h-1.5 rounded-full overflow-hidden">
                                    <div className={`h-1.5 rounded-full ${score >= 4 ? 'bg-green-500' : score === 3 ? 'bg-orange-400' : 'bg-red-500'}`} style={{ width: `${(score/5)*100}%` }}></div>
                                  </div>
                                  <span className="ml-2 w-4 text-right font-bold text-gray-500">{score}</span>
                                </div>
                              )
                            })}
                          </div>
                        </div>
                        
                        <div className="flex flex-col h-full">
                           {aiFeedback[goal.id].data.issues && aiFeedback[goal.id].data.issues.length > 0 && (
                             <div className="mb-3">
                               <p className="text-xs font-bold text-red-800 uppercase tracking-wider mb-1 flex items-center">
                                 <svg className="w-3 h-3 mr-1" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd"></path></svg>
                                 Issues Identified
                               </p>
                               <ul className="list-disc pl-4 text-xs text-red-700 space-y-0.5">
                                 {aiFeedback[goal.id].data.issues.map((issue, idx) => <li key={idx}>{issue}</li>)}
                               </ul>
                             </div>
                           )}
                           
                           {aiFeedback[goal.id].data.suggestion && (
                             <div className="mt-auto bg-amber-50 p-3 rounded border border-amber-200">
                               <p className="text-xs font-bold text-amber-800 mb-1 flex items-center">
                                 <span className="mr-1">💡</span> Try this instead:
                               </p>
                               <p className="text-xs text-amber-900 mb-2 italic">{aiFeedback[goal.id].data.suggestion}</p>
                               {!isReadOnly && !isShared && (
                                 <button 
                                   type="button" 
                                   onClick={() => applySuggestion(goal.id, aiFeedback[goal.id].data.suggestion)}
                                   className="text-xs px-2.5 py-1 bg-amber-200 text-amber-900 font-bold rounded hover:bg-amber-300 transition-colors"
                                 >
                                   Use Suggestion
                                 </button>
                               )}
                             </div>
                           )}
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                <div className="col-span-1">
                  <label className="block text-sm font-medium text-gray-700 mb-1">Unit of Measurement <span className="text-red-500">*</span></label>
                  <select
                    value={goal.uom_type}
                    onChange={(e) => {
                      updateGoal(goal.id, 'uom_type', e.target.value);
                      updateGoal(goal.id, 'target_value', ''); 
                    }}
                    disabled={isShared || isReadOnly}
                    className={`w-full border p-2.5 rounded-lg outline-none transition-shadow ${errors[`${goal.id}_uom_type`] ? 'border-red-300 bg-red-50' : 'border-gray-300'} ${(isShared || isReadOnly) ? 'bg-gray-100 text-gray-500 cursor-not-allowed' : 'focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 bg-gray-50'}`}
                  >
                    <option value="">Select Metric Type...</option>
                    {UOM_OPTIONS.map(opt => (
                      <option key={opt.value} value={opt.value}>{opt.label}</option>
                    ))}
                  </select>
                  {errors[`${goal.id}_uom_type`] && <p className="mt-1.5 text-xs font-medium text-red-500">{errors[`${goal.id}_uom_type`]}</p>}
                </div>

                <div className="col-span-1 grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Target Value <span className="text-red-500">*</span></label>
                    <input
                      type={goal.uom_type === 'timeline' ? 'date' : 'number'}
                      value={goal.target_value}
                      onChange={(e) => updateGoal(goal.id, 'target_value', e.target.value)}
                      disabled={isShared || isReadOnly}
                      className={`w-full border p-2.5 rounded-lg outline-none transition-shadow ${errors[`${goal.id}_target_value`] ? 'border-red-300 bg-red-50' : 'border-gray-300'} ${(isShared || isReadOnly) ? 'bg-gray-100 text-gray-500 cursor-not-allowed' : 'focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 bg-white'}`}
                      placeholder={goal.uom_type === 'timeline' ? '' : '100'}
                    />
                    {errors[`${goal.id}_target_value`] && <p className="mt-1.5 text-xs font-medium text-red-500">{errors[`${goal.id}_target_value`]}</p>}
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Weightage (%) <span className="text-red-500">*</span></label>
                    <div className="relative">
                      <input
                        type="number"
                        min="10"
                        max="100"
                        value={goal.weightage}
                        onChange={(e) => updateGoal(goal.id, 'weightage', e.target.value)}
                        disabled={isReadOnly}
                        className={`w-full border p-2.5 pr-8 rounded-lg outline-none transition-shadow ${errors[`${goal.id}_weightage`] ? 'border-red-300 bg-red-50' : 'border-gray-300'} ${isReadOnly ? 'bg-gray-100 text-gray-500 cursor-not-allowed' : 'focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 bg-white'}`}
                        placeholder="20"
                      />
                      <span className="absolute right-3 top-2.5 text-gray-400 font-medium">%</span>
                    </div>
                    {errors[`${goal.id}_weightage`] && <p className="mt-1.5 text-xs font-medium text-red-500">{errors[`${goal.id}_weightage`]}</p>}
                  </div>
                </div>

              </div>
            </div>
          )})}

          {!isReadOnly && (
            <div className="flex justify-between items-center pt-6 pb-12">
              <button
                type="button"
                onClick={addGoal}
                disabled={goals.length >= 8}
                className="inline-flex items-center px-5 py-2.5 border-2 border-indigo-100 text-indigo-700 bg-indigo-50/50 rounded-lg hover:bg-indigo-100 hover:border-indigo-200 font-semibold disabled:opacity-50 disabled:cursor-not-allowed transition-all"
              >
                <svg className="w-5 h-5 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6v6m0 0v6m0-6h6m-6 0H6"></path></svg>
                Add Goal
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex items-center px-8 py-3 border border-transparent text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 font-bold shadow-lg hover:shadow-xl disabled:opacity-50 transition-all transform hover:-translate-y-0.5"
              >
                {isSubmitting ? (
                  <>
                    <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    Submitting...
                  </>
                ) : 'Submit for Approval'}
              </button>
            </div>
          )}
        </form>
      </div>
    </Layout>
  );
}
