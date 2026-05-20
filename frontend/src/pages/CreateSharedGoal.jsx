import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from '../components/Layout';

const UOM_OPTIONS = [
  { value: 'min', label: 'Numeric (Min) - Higher is better' },
  { value: 'max', label: 'Numeric (Max) - Lower is better' },
  { value: 'timeline', label: 'Timeline - Date-based' },
  { value: 'zero', label: 'Zero-based - Zero is success' }
];

export default function CreateSharedGoal() {
  const navigate = useNavigate();
  const [thrustAreas, setThrustAreas] = useState([]);
  const [teamMembers, setTeamMembers] = useState([]);
  
  const [goal, setGoal] = useState({
    thrust_area_id: '',
    title: '',
    description: '',
    uom_type: '',
    target_value: '',
    weightage: '20'
  });
  
  const [selectedEmployees, setSelectedEmployees] = useState([]);
  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const fetchData = async () => {
      const token = localStorage.getItem('token');
      try {
        const [areasRes, teamRes] = await Promise.all([
          fetch('https://goal-portal-backend.onrender.com/api/thrust-areas', { headers: { Authorization: `Bearer ${token}` } }),
          fetch('https://goal-portal-backend.onrender.com/api/manager/team', { headers: { Authorization: `Bearer ${token}` } })
        ]);
        
        if (areasRes.ok) setThrustAreas(await areasRes.json());
        if (teamRes.ok) setTeamMembers(await teamRes.json());
      } catch (err) {
        console.error('Failed to fetch data', err);
      }
    };
    fetchData();
  }, []);

  const toggleEmployee = (empId) => {
    if (selectedEmployees.includes(empId)) {
      setSelectedEmployees(selectedEmployees.filter(id => id !== empId));
    } else {
      setSelectedEmployees([...selectedEmployees, empId]);
    }
  };

  const validate = () => {
    const newErrors = {};
    if (!goal.thrust_area_id) newErrors.thrust_area_id = 'Thrust area is required';
    if (!goal.title.trim()) newErrors.title = 'Title is required';
    if (!goal.description.trim()) newErrors.description = 'Description is required';
    if (!goal.uom_type) newErrors.uom_type = 'UoM type is required';
    if (!goal.target_value) newErrors.target_value = 'Target value is required';
    if (!goal.weightage) newErrors.weightage = 'Weightage is required';
    if (selectedEmployees.length === 0) newErrors.employees = 'Select at least one employee';

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    
    setIsSubmitting(true);
    const token = localStorage.getItem('token');
    
    try {
      const response = await fetch('https://goal-portal-backend.onrender.com/api/manager/shared-goals', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          ...goal,
          employee_ids: selectedEmployees
        })
      });

      if (!response.ok) throw new Error('Submission failed');
      
      alert('Shared goal successfully pushed to selected employees.');
      navigate('/manager/dashboard');
    } catch (err) {
      alert(err.message);
      setIsSubmitting(false);
    }
  };

  return (
    <Layout title="Create Shared Goal">
      <div className="max-w-4xl mx-auto space-y-6">

        <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
          <div className="p-8 border-b border-gray-100 bg-gradient-to-r from-blue-50/50 to-white">
            <h3 className="text-lg font-bold text-gray-900">Master Goal Configuration</h3>
          </div>
          
          <form onSubmit={handleSubmit} className="p-8">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-6 mb-10">
              <div className="col-span-1">
                <label className="block text-sm font-medium text-gray-700 mb-1">Thrust Area <span className="text-red-500">*</span></label>
                <select
                  value={goal.thrust_area_id}
                  onChange={(e) => setGoal({...goal, thrust_area_id: e.target.value})}
                  className={`w-full border p-2.5 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none ${errors.thrust_area_id ? 'border-red-300 bg-red-50' : 'border-gray-300 bg-gray-50'}`}
                >
                  <option value="">Select a Thrust Area...</option>
                  {thrustAreas.map(ta => (
                    <option key={ta.id} value={ta.id}>{ta.name}</option>
                  ))}
                </select>
                {errors.thrust_area_id && <p className="mt-1 text-xs text-red-500">{errors.thrust_area_id}</p>}
              </div>

              <div className="col-span-1">
                <label className="block text-sm font-medium text-gray-700 mb-1">Goal Title <span className="text-red-500">*</span></label>
                <input
                  type="text"
                  value={goal.title}
                  onChange={(e) => setGoal({...goal, title: e.target.value})}
                  className={`w-full border p-2.5 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none ${errors.title ? 'border-red-300 bg-red-50' : 'border-gray-300'}`}
                  placeholder="E.g., Department Revenue Target"
                />
                {errors.title && <p className="mt-1 text-xs text-red-500">{errors.title}</p>}
              </div>

              <div className="col-span-1 md:col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-1">Description <span className="text-red-500">*</span></label>
                <textarea
                  value={goal.description}
                  onChange={(e) => setGoal({...goal, description: e.target.value})}
                  rows={3}
                  className={`w-full border p-2.5 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none resize-none ${errors.description ? 'border-red-300 bg-red-50' : 'border-gray-300'}`}
                  placeholder="Detailed explanation of this shared objective..."
                />
                {errors.description && <p className="mt-1 text-xs text-red-500">{errors.description}</p>}
              </div>

              <div className="col-span-1">
                <label className="block text-sm font-medium text-gray-700 mb-1">Unit of Measurement <span className="text-red-500">*</span></label>
                <select
                  value={goal.uom_type}
                  onChange={(e) => setGoal({...goal, uom_type: e.target.value, target_value: ''})}
                  className={`w-full border p-2.5 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none ${errors.uom_type ? 'border-red-300 bg-red-50' : 'border-gray-300 bg-gray-50'}`}
                >
                  <option value="">Select Metric Type...</option>
                  {UOM_OPTIONS.map(opt => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                  ))}
                </select>
                {errors.uom_type && <p className="mt-1 text-xs text-red-500">{errors.uom_type}</p>}
              </div>

              <div className="col-span-1 grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Target Value <span className="text-red-500">*</span></label>
                  <input
                    type={goal.uom_type === 'timeline' ? 'date' : 'number'}
                    value={goal.target_value}
                    onChange={(e) => setGoal({...goal, target_value: e.target.value})}
                    className={`w-full border p-2.5 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none ${errors.target_value ? 'border-red-300 bg-red-50' : 'border-gray-300'}`}
                  />
                  {errors.target_value && <p className="mt-1 text-xs text-red-500">{errors.target_value}</p>}
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Default Weightage <span className="text-red-500">*</span></label>
                  <div className="relative">
                    <input
                      type="number"
                      min="10"
                      max="100"
                      value={goal.weightage}
                      onChange={(e) => setGoal({...goal, weightage: e.target.value})}
                      className={`w-full border p-2.5 pr-8 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none ${errors.weightage ? 'border-red-300 bg-red-50' : 'border-gray-300'}`}
                    />
                    <span className="absolute right-3 top-2.5 text-gray-400 font-medium">%</span>
                  </div>
                  {errors.weightage && <p className="mt-1 text-xs text-red-500">{errors.weightage}</p>}
                </div>
              </div>
            </div>

            <div className="mb-8">
              <h3 className="text-lg font-bold text-gray-900 mb-4 border-b border-gray-100 pb-2">Select Recipients</h3>
              {errors.employees && <p className="mb-3 text-sm text-red-500 font-medium">{errors.employees}</p>}
              
              <div className="bg-gray-50 rounded-xl p-4 border border-gray-200 grid grid-cols-1 md:grid-cols-2 gap-3">
                {teamMembers.map(emp => (
                  <label key={emp.id} className="flex items-center p-3 bg-white rounded-lg border border-gray-200 cursor-pointer hover:bg-blue-50 hover:border-blue-200 transition-colors">
                    <input
                      type="checkbox"
                      checked={selectedEmployees.includes(emp.id)}
                      onChange={() => toggleEmployee(emp.id)}
                      className="w-5 h-5 text-blue-600 rounded focus:ring-blue-500"
                    />
                    <div className="ml-3">
                      <p className="text-sm font-bold text-gray-900">{emp.name}</p>
                      <p className="text-xs text-gray-500">{emp.email}</p>
                    </div>
                  </label>
                ))}
                {teamMembers.length === 0 && <p className="text-gray-500 p-4">No team members found.</p>}
              </div>
            </div>

            <div className="flex justify-end pt-4 border-t border-gray-100">
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-8 py-3 bg-blue-600 text-white font-bold rounded-lg shadow-md hover:bg-blue-700 hover:shadow-lg disabled:opacity-50 transition-all flex items-center"
              >
                {isSubmitting ? 'Pushing Goals...' : 'Push to Selected Employees'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </Layout>
  );
}
