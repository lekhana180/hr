import React, { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { installGlobalInputCodeGuard } from './utils/inputSanitizer';
import Toast from './components/Toast';
import ForceChangePasswordModal from './components/ForceChangePasswordModal';
import LoadingScreen from './components/LoadingScreen';
import NetworkStatusBanner from './components/NetworkStatusBanner';

// Pages
import Login from './pages/Login';
import Register from './pages/Register';
import ForgotPassword from './pages/ForgotPassword';
import AdminDashboard from './pages/AdminDashboard';
import HRManagementPage from './pages/HRManagementPage';
import HRDashboard from './pages/HRDashboard';
import ManagerDashboard from './pages/ManagerDashboard';
import TeamLeadDashboard from './pages/TeamLeadDashboard';
import EmployeeDashboard from './pages/EmployeeDashboard';
import EmployeesPage from './pages/EmployeesPage';
import OrgHierarchyPage from './pages/OrgHierarchyPage';
import ManagersPage from './pages/ManagersPage';
import TeamLeadersPage from './pages/TeamLeadersPage';
import CalendarPage from './pages/CalendarPage';
import DepartmentsPage from './pages/DepartmentsPage';
import RolesAuditPage from './pages/RolesAuditPage';
import AuditLogsPage from './pages/AuditLogsPage';
import ReportsPage from './pages/ReportsPage';
import CompanySettingsPage from './pages/CompanySettingsPage';
import EquipmentPage from './pages/EquipmentPage';
import RecruitmentPage from './pages/RecruitmentPage';
import OnboardingPage from './pages/OnboardingPage';
import PayrollPage from './pages/PayrollPage';
import PayslipPage from './pages/PayslipPage';
import AttendancePage from './pages/AttendancePage';
import LeavePage from './pages/LeavePage';
import NotificationsPage from './pages/NotificationsPage';
import MessagesPage from './pages/MessagesPage';
import TasksPage from './pages/TasksPage';
import HelpSupportPage from './pages/HelpSupportPage';
import TermsPage from './pages/TermsPage';
import PrivacyPolicyPage from './pages/PrivacyPolicyPage';
import ExpensesPage from './pages/ExpensesPage';
import HelpDeskPage from './pages/HelpDeskPage';
import PerformancePage from './pages/PerformancePage';
import ExitOffboardingPage from './pages/ExitOffboardingPage';
import PoliciesDocumentsPage from './pages/PoliciesDocumentsPage';
import ShiftRosterPage from './pages/ShiftRosterPage';
import { getRoleCategory, getRoleDashboardPath } from './utils/roleRouting';

const RoleBasedRedirect = () => {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to={getRoleDashboardPath(user.role)} replace />;
};

const ProtectedRoute = ({ allowedCategories, children }) => {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;

  if (allowedCategories && allowedCategories.length > 0) {
    const category = getRoleCategory(user.role);
    if (!allowedCategories.includes(category)) {
      return <Navigate to={getRoleDashboardPath(user.role)} replace />;
    }
  }

  return children;
};

const AppContent = () => {
  const { loading, showToast } = useAuth();

  useEffect(() => {
    return installGlobalInputCodeGuard((message) => {
      showToast(message, 'error');
    });
  }, [showToast]);

  if (loading) {
    return <LoadingScreen message="Connecting to enterprise workforce database..." />;
  }

  return (
    <>
      <NetworkStatusBanner />
      <ForceChangePasswordModal />
      <BrowserRouter>
        <Toast />
        <Routes>
          {/* Auth & Legal Flow */}
          <Route path="/login" element={<Login />} />
          <Route path="/manager-login" element={<Login managerOnly />} />
          <Route path="/team-lead-login" element={<Login teamLeadOnly />} />
          <Route path="/register" element={<Register />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/terms" element={<TermsPage />} />
          <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />

          {/* Core Dashboards */}
          <Route path="/admin" element={<ProtectedRoute allowedCategories={['ADMIN']}><AdminDashboard /></ProtectedRoute>} />
          <Route path="/admin/hr" element={<ProtectedRoute allowedCategories={['ADMIN']}><HRManagementPage /></ProtectedRoute>} />
          <Route path="/admin/managers" element={<ProtectedRoute allowedCategories={['ADMIN']}><ManagersPage /></ProtectedRoute>} />
          <Route path="/admin/team-leads" element={<ProtectedRoute allowedCategories={['ADMIN']}><TeamLeadersPage /></ProtectedRoute>} />
          <Route path="/managers" element={<ProtectedRoute allowedCategories={['ADMIN', 'HR']}><ManagersPage /></ProtectedRoute>} />
          <Route path="/team-leads" element={<ProtectedRoute allowedCategories={['ADMIN', 'HR']}><TeamLeadersPage /></ProtectedRoute>} />
          <Route path="/hr" element={<ProtectedRoute allowedCategories={['HR', 'ADMIN']}><HRDashboard /></ProtectedRoute>} />
          <Route path="/hr/employees" element={<ProtectedRoute allowedCategories={['HR', 'ADMIN']}><EmployeesPage /></ProtectedRoute>} />
          <Route path="/hr/hierarchy" element={<ProtectedRoute allowedCategories={['HR', 'ADMIN']}><OrgHierarchyPage /></ProtectedRoute>} />
          <Route path="/hr/attendance" element={<ProtectedRoute allowedCategories={['HR', 'ADMIN']}><AttendancePage /></ProtectedRoute>} />
          <Route path="/hr/leaves" element={<ProtectedRoute allowedCategories={['HR', 'ADMIN']}><LeavePage /></ProtectedRoute>} />
          <Route path="/hr/payroll" element={<ProtectedRoute allowedCategories={['HR', 'ADMIN']}><PayrollPage /></ProtectedRoute>} />
          <Route path="/hr/payslips" element={<ProtectedRoute allowedCategories={['HR', 'ADMIN']}><PayslipPage /></ProtectedRoute>} />
          <Route path="/hr/expenses" element={<ProtectedRoute allowedCategories={['HR', 'ADMIN']}><ExpensesPage /></ProtectedRoute>} />
          <Route path="/hr/performance" element={<ProtectedRoute allowedCategories={['HR', 'ADMIN']}><PerformancePage /></ProtectedRoute>} />
          <Route path="/hr/helpdesk" element={<ProtectedRoute allowedCategories={['HR', 'ADMIN']}><HelpDeskPage /></ProtectedRoute>} />
          <Route path="/hr/policies" element={<ProtectedRoute allowedCategories={['HR', 'ADMIN']}><PoliciesDocumentsPage /></ProtectedRoute>} />
          <Route path="/hr/offboarding" element={<ProtectedRoute allowedCategories={['HR', 'ADMIN']}><ExitOffboardingPage /></ProtectedRoute>} />
          <Route path="/hr/shifts" element={<ProtectedRoute allowedCategories={['HR', 'ADMIN']}><ShiftRosterPage /></ProtectedRoute>} />
          <Route path="/hr/settings" element={<ProtectedRoute allowedCategories={['HR', 'ADMIN']}><CompanySettingsPage /></ProtectedRoute>} />
          <Route path="/manager" element={<ProtectedRoute allowedCategories={['MANAGER']}><ManagerDashboard /></ProtectedRoute>} />
          <Route path="/team-lead" element={<ProtectedRoute allowedCategories={['TEAM_LEAD']}><TeamLeadDashboard /></ProtectedRoute>} />
          <Route path="/employee" element={<ProtectedRoute><EmployeeDashboard /></ProtectedRoute>} />

          {/* Organization & Workforce Views */}
          <Route path="/employees" element={<EmployeesPage />} />
          <Route path="/hierarchy" element={<OrgHierarchyPage />} />
          <Route path="/calendar" element={<CalendarPage />} />
          <Route path="/departments" element={<DepartmentsPage />} />
          <Route path="/recruitment" element={<RecruitmentPage />} />
          <Route path="/onboarding" element={<OnboardingPage />} />
          <Route path="/reports" element={<ReportsPage />} />

          {/* Compliance & Settings */}
          <Route path="/settings" element={<CompanySettingsPage />} />
          <Route path="/roles" element={<RolesAuditPage />} />
          <Route path="/audit-logs" element={<AuditLogsPage />} />
          <Route path="/assets" element={<EquipmentPage />} />
          <Route path="/equipment" element={<EquipmentPage />} />

          {/* Time & Compensation */}
          <Route path="/payroll" element={<PayrollPage />} />
          <Route path="/payslips" element={<PayslipPage />} />
          <Route path="/expenses" element={<ExpensesPage />} />
          <Route path="/performance" element={<PerformancePage />} />
          <Route path="/helpdesk" element={<HelpDeskPage />} />
          <Route path="/offboarding" element={<ExitOffboardingPage />} />
          <Route path="/shifts" element={<ShiftRosterPage />} />
          <Route path="/attendance" element={<AttendancePage />} />
          <Route path="/leaves" element={<LeavePage />} />
          <Route path="/tasks" element={<TasksPage />} />
          <Route path="/notifications" element={<NotificationsPage />} />
          <Route path="/messages" element={<MessagesPage />} />

          {/* Fallback Aliases */}
          <Route path="/profile" element={<EmployeeDashboard />} />
          <Route path="/timesheets" element={<TeamLeadDashboard />} />
          <Route path="/policies" element={<PoliciesDocumentsPage />} />
          <Route path="/documents" element={<Navigate to="/settings?tab=documents" replace />} />
          <Route path="/help" element={<HelpSupportPage />} />
          <Route path="/support" element={<HelpSupportPage />} />

          {/* Default */}
          <Route path="/" element={<RoleBasedRedirect />} />
          <Route path="*" element={<RoleBasedRedirect />} />
        </Routes>
      </BrowserRouter>
    </>
  );
};

function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}

export default App;
