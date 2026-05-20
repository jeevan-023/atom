import { useState, useEffect } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import Layout from '../components/Layout';

export default function ManagerCheckin() {
  const { employee_id } = useParams();
  const [searchParams] = useSearchParams();
  const quarter = searchParams.get('quarter');
  const navigate = useNavigate();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [comment, setComment] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [aiSummary, setAiSummary] = useState(null);
  const [isSummarizing, setIsSummarizing] = useState(false);
  const [isEditingSummary, setIsEditingSummary] = useState(false);
  const [editSummaryText, setEditSummaryText] = useState({ wins: '', blockers: '', next_steps: '' });

  useEffect(() => {
    const fetchData = async () => {
      const token = localStorage.getItem('token');
      try {
        const response = await fetch(`https://goal-portal-backend.onrender.com/api/manager/checkin/${employee_id}?quarter=${quarter}`, {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        if (!response.ok) throw new Error('Failed to fetch check-in data');
        
        const resData = await response.json();
        setData(resData);
        setComment(resData.comment || '');
        if (resData.ai_summary) {
          setAiSummary(resData.ai_summary);
          setEditSummaryText({
            wins: resData.ai_summary.wins?.join('\n') || '',
            blockers: resData.ai_summary.blockers?.join('\n') || '',
            next_steps: resData.ai_summary.next_steps?.join('\n') || ''
          });
        }
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };
    if (quarter) fetchData();
  }, [employee_id, quarter]);

  const handleSaveComment = async () => {
    setIsSaving(true);
    const token = localStorage.getItem('token');
    
    try {
      let finalSummary = aiSummary;
      let justGenerated = false;

      // If in edit mode, save the manual changes
      if (isEditingSummary) {
        finalSummary = {
          wins: editSummaryText.wins.split('\n').filter(s => s.trim()),
          blockers: editSummaryText.blockers.split('\n').filter(s => s.trim()),
          next_steps: editSummaryText.next_steps.split('\n').filter(s => s.trim())
        };
        setAiSummary(finalSummary);
        setIsEditingSummary(false);
      } 
      // If no summary exists, generate it first
      else if (!finalSummary && comment.trim() !== '') {
        setIsSummarizing(true);
        const aiRes = await fetch('https://goal-portal-backend.onrender.com/api/ai/summarize-checkin', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
          body: JSON.stringify({ comment })
        });
        if (aiRes.ok) {
          finalSummary = await aiRes.json();
          setAiSummary(finalSummary);
          setEditSummaryText({
            wins: finalSummary.wins?.join('\n') || '',
            blockers: finalSummary.blockers?.join('\n') || '',
            next_steps: finalSummary.next_steps?.join('\n') || ''
          });
          justGenerated = true;
        }
        setIsSummarizing(false);
      }

      const response = await fetch('https://goal-portal-backend.onrender.com/api/manager/checkin/comment', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ employee_id, quarter, comment, ai_summary: finalSummary })
      });
      if (!response.ok) throw new Error('Failed to save comment');
      
      if (!justGenerated && !isEditingSummary) {
         alert('Check-in notes saved successfully.');
         navigate('/manager/dashboard');
      }
    } catch (err) {
      alert(err.message);
    } finally {
      setIsSaving(false);
      setIsSummarizing(false);
    }
  };

  if (loading) return <div className="min-h-screen flex items-center justify-center bg-gray-50"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div></div>;
  if (error) return <div className="p-8 text-center text-red-500">{error}</div>;

  return (
    <Layout title={`${data.employee.name} — ${quarter?.toUpperCase()} Check-In`}>
      <div className="space-y-6">

        <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden mb-8">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-4 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">Goal</th>
                  <th className="px-6 py-4 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">Planned</th>
                  <th className="px-6 py-4 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">Actual</th>
                  <th className="px-6 py-4 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">Status</th>
                  <th className="px-6 py-4 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">Score</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-100">
                {data.goals.map(g => {
                  const score = Number(g.progress_score) || 0;
                  return (
                  <tr key={g.id}>
                    <td className="px-6 py-4 text-sm font-medium text-gray-900">{g.title}</td>
                    <td className="px-6 py-4 text-sm text-gray-500">{g.target_value} {g.uom_type}</td>
                    <td className="px-6 py-4 text-sm font-bold text-indigo-600">{g.actual_value !== null ? g.actual_value : '-'}</td>
                    <td className="px-6 py-4 text-sm text-gray-500 capitalize">{g.achievement_status ? g.achievement_status.replace('_', ' ') : '-'}</td>
                    <td className="px-6 py-4">
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-sm font-bold ${score >= 1 ? 'bg-green-100 text-green-800' : score >= 0.5 ? 'bg-orange-100 text-orange-800' : 'bg-red-100 text-red-800'}`}>
                        {score.toFixed(2)}
                      </span>
                    </td>
                  </tr>
                )})}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
          <div className="p-6 border-b border-gray-100 bg-gray-50/80">
            <h3 className="text-lg font-bold text-gray-900">Manager Discussion Notes</h3>
          </div>
          <div className="p-6">
            <textarea
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              rows={4}
              className="w-full border border-gray-300 rounded-lg p-3 focus:ring-2 focus:ring-indigo-500 outline-none resize-none"
              placeholder="Record your 1-on-1 discussion notes here..."
            />
            
            {/* AI Summary Display */}
            {isSummarizing && (
              <div className="mt-4 flex items-center justify-center p-6 bg-indigo-50 rounded-xl border border-indigo-100">
                <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-indigo-600" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
                <span className="text-indigo-700 font-bold">Summarizing with AI...</span>
              </div>
            )}

            {aiSummary && !isSummarizing && !isEditingSummary && (
              <div className="mt-6 bg-white border border-gray-200 rounded-xl overflow-hidden shadow-sm">
                <div className="bg-gradient-to-r from-indigo-50 to-white px-5 py-3 border-b border-gray-100 flex justify-between items-center">
                  <h4 className="font-bold text-indigo-900 flex items-center">
                    <svg className="w-4 h-4 mr-2 text-indigo-600" fill="currentColor" viewBox="0 0 20 20"><path d="M10 2a6 6 0 00-6 6v3.586l-.707.707A1 1 0 004 14h12a1 1 0 00.707-1.707L16 11.586V8a6 6 0 00-6-6zM10 18a3 3 0 01-3-3h6a3 3 0 01-3 3z"></path></svg>
                    AI Structured Summary
                  </h4>
                  <button onClick={() => setIsEditingSummary(true)} className="text-xs font-bold text-indigo-600 hover:text-indigo-800 bg-indigo-50 px-3 py-1.5 rounded-lg transition-colors">
                    Edit Summary
                  </button>
                </div>
                <div className="p-5 grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div>
                    <h5 className="font-bold text-green-700 mb-2 flex items-center">✅ Wins this quarter</h5>
                    <ul className="list-disc pl-4 text-sm text-gray-700 space-y-1">
                      {aiSummary.wins?.length > 0 ? aiSummary.wins.map((w, i) => <li key={i}>{w}</li>) : <li className="text-gray-400 italic list-none -ml-4">None noted</li>}
                    </ul>
                  </div>
                  <div>
                    <h5 className="font-bold text-red-700 mb-2 flex items-center">⚠ Blockers identified</h5>
                    <ul className="list-disc pl-4 text-sm text-gray-700 space-y-1">
                      {aiSummary.blockers?.length > 0 ? aiSummary.blockers.map((b, i) => <li key={i}>{b}</li>) : <li className="text-gray-400 italic list-none -ml-4">None noted</li>}
                    </ul>
                  </div>
                  <div>
                    <h5 className="font-bold text-blue-700 mb-2 flex items-center">➡ Agreed next steps</h5>
                    <ul className="list-disc pl-4 text-sm text-gray-700 space-y-1">
                      {aiSummary.next_steps?.length > 0 ? aiSummary.next_steps.map((n, i) => <li key={i}>{n}</li>) : <li className="text-gray-400 italic list-none -ml-4">None noted</li>}
                    </ul>
                  </div>
                </div>
              </div>
            )}

            {isEditingSummary && (
              <div className="mt-6 bg-white border border-indigo-200 rounded-xl overflow-hidden shadow-sm">
                <div className="bg-indigo-50 px-5 py-3 border-b border-indigo-100">
                  <h4 className="font-bold text-indigo-900">Edit AI Summary</h4>
                  <p className="text-xs text-indigo-600 mt-1">Place each point on a new line.</p>
                </div>
                <div className="p-5 grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-sm font-bold text-green-700 mb-1">✅ Wins</label>
                    <textarea value={editSummaryText.wins} onChange={e => setEditSummaryText({...editSummaryText, wins: e.target.value})} className="w-full border p-2 text-sm rounded h-32 focus:ring-1 outline-none"/>
                  </div>
                  <div>
                    <label className="block text-sm font-bold text-red-700 mb-1">⚠ Blockers</label>
                    <textarea value={editSummaryText.blockers} onChange={e => setEditSummaryText({...editSummaryText, blockers: e.target.value})} className="w-full border p-2 text-sm rounded h-32 focus:ring-1 outline-none"/>
                  </div>
                  <div>
                    <label className="block text-sm font-bold text-blue-700 mb-1">➡ Next Steps</label>
                    <textarea value={editSummaryText.next_steps} onChange={e => setEditSummaryText({...editSummaryText, next_steps: e.target.value})} className="w-full border p-2 text-sm rounded h-32 focus:ring-1 outline-none"/>
                  </div>
                </div>
              </div>
            )}

            <div className="mt-6 flex justify-end space-x-4">
              <button
                onClick={handleSaveComment}
                disabled={isSaving || isSummarizing}
                className="px-8 py-2.5 bg-indigo-600 text-white font-bold rounded-lg shadow-md hover:bg-indigo-700 transition-colors flex items-center"
              >
                {isSaving ? 'Saving...' : (!aiSummary ? 'Generate AI Summary & Save' : isEditingSummary ? 'Confirm Summary & Save' : 'Save Check-in')}
              </button>
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
}
