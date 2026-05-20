import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import EmployeeGoalForm from './pages/EmployeeGoalForm';
import ManagerReview from './pages/ManagerReview';
import CreateSharedGoal from './pages/CreateSharedGoal';
import EmployeeCheckin from './pages/EmployeeCheckin';
import ManagerCheckin from './pages/ManagerCheckin';
import { AdminDashboard, AdminCycles, AdminUsers, AdminUnlock, AdminAudit, AdminExport, AdminEscalations, AdminCompletionDashboard } from './pages/AdminPages';
import Analytics from './pages/Analytics';
import DemoSwitcher from './components/DemoSwitcher';

const ProtectedRoute = ({ children, allowedRoles }) => {
  const token = localStorage.getItem('token');
  const user = JSON.parse(localStorage.getItem('user') || 'null');

  if (!token || !user) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to={`/${user.role}/dashboard`} replace />;
  }

  return children;
};

function App() {
  return (
    <Router>
      <div className="min-h-screen bg-gray-50">
        <Routes>
          <Route path="/" element={<Navigate to="/login" replace />} />
          <Route path="/login" element={<Login />} />
          
          <Route 
            path="/employee/dashboard" 
            element={
              <ProtectedRoute allowedRoles={['employee']}>
                <Dashboard />
              </ProtectedRoute>
            } 
          />
          
          <Route 
            path="/employee/goals/new" 
            element={
              <ProtectedRoute allowedRoles={['employee']}>
                <EmployeeGoalForm />
              </ProtectedRoute>
            } 
          />
          
          <Route 
            path="/employee/goals/:sheet_id/checkin" 
            element={
              <ProtectedRoute allowedRoles={['employee']}>
                <EmployeeCheckin />
              </ProtectedRoute>
            } 
          />
          
          <Route 
            path="/manager/dashboard" 
            element={
              <ProtectedRoute allowedRoles={['manager', 'admin']}>
                <Dashboard />
              </ProtectedRoute>
            } 
          />

          <Route 
            path="/manager/review/:employee_id" 
            element={
              <ProtectedRoute allowedRoles={['manager', 'admin']}>
                <ManagerReview />
              </ProtectedRoute>
            } 
          />

          <Route 
            path="/manager/shared-goals/create" 
            element={
              <ProtectedRoute allowedRoles={['manager', 'admin']}>
                <CreateSharedGoal />
              </ProtectedRoute>
            } 
          />

          <Route 
            path="/manager/checkin/:employee_id" 
            element={
              <ProtectedRoute allowedRoles={['manager', 'admin']}>
                <ManagerCheckin />
              </ProtectedRoute>
            } 
          />
          
          <Route 
            path="/admin/dashboard" 
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminDashboard />
              </ProtectedRoute>
            } 
          />

          <Route 
            path="/admin/cycles" 
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminCycles />
              </ProtectedRoute>
            } 
          />

          <Route 
            path="/admin/users" 
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminUsers />
              </ProtectedRoute>
            } 
          />

          <Route 
            path="/admin/unlock" 
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminUnlock />
              </ProtectedRoute>
            } 
          />

          <Route 
            path="/admin/audit" 
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminAudit />
              </ProtectedRoute>
            } 
          />

          <Route 
            path="/admin/export" 
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminExport />
              </ProtectedRoute>
            } 
          />

          <Route 
            path="/admin/escalations" 
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminEscalations />
              </ProtectedRoute>
            } 
          />

          <Route 
            path="/admin/completion-dashboard" 
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminCompletionDashboard />
              </ProtectedRoute>
            } 
          />

          <Route 
            path="/admin/analytics" 
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <Analytics />
              </ProtectedRoute>
            } 
          />

          <Route 
            path="/manager/analytics" 
            element={
              <ProtectedRoute allowedRoles={['manager', 'admin']}>
                <Analytics />
              </ProtectedRoute>
            } 
          />

          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
        <DemoSwitcher />
      </div>
    </Router>
  );
}

export default App;
