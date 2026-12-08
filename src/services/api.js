import axios from 'axios';
import { findCodeInjectionInPayload } from '../utils/inputSanitizer';

const rawEnvUrl = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');
export const API_SERVER_URL = rawEnvUrl.replace(/\/api$/i, '');
export const API_BASE_URL = API_SERVER_URL ? `${API_SERVER_URL}/api` : '/api';

export const resolveAssetUrl = (url) => {
  if (!url || typeof url !== 'string') return url;
  if (/^(https?:|data:|blob:)/i.test(url)) return url;
  if (!API_SERVER_URL) return url;
  if (url.startsWith('/uploads/') || url.startsWith('/api/')) {
    return `${API_SERVER_URL}${url}`;
  }
  return url;
};

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json'
  }
});

// Use aisamrat_token with backwards fallback + block code injection in outgoing payloads
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('aisamrat_token') || localStorage.getItem('peopleos_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  const method = (config.method || 'get').toLowerCase();
  if (['post', 'put', 'patch'].includes(method) && config.data && !(config.data instanceof FormData)) {
    const offendingField = findCodeInjectionInPayload(config.data);
    if (offendingField) {
      return Promise.reject(
        new Error('Invalid input: code, scripts, or injection payloads are not allowed.')
      );
    }
  }

  if (config.params && typeof config.params === 'object') {
    const offendingParam = findCodeInjectionInPayload(config.params);
    if (offendingParam) {
      return Promise.reject(
        new Error('Invalid search or filter input: code and scripts are not allowed.')
      );
    }
  }

  return config;
}, (error) => Promise.reject(error));

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      if (
        !window.location.pathname.includes('/login') &&
        !window.location.pathname.includes('/register') &&
        !window.location.pathname.includes('/forgot-password')
      ) {
        localStorage.removeItem('aisamrat_token');
        localStorage.removeItem('peopleos_token');
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

export const authAPI = {
  login: (data) => api.post('/auth/login', data),
  register: (data) => api.post('/auth/register', data),
  forgotPassword: (email) => api.post('/auth/forgot-password', { email }),
  resetPassword: (data) => api.post('/auth/reset-password', data),
  changePassword: (data) => api.post('/auth/change-password', data),
  getMe: () => api.get('/auth/me'),
  getCompany: () => api.get('/auth/company'),
  updateCompany: (data) => api.put('/auth/company', data),
  deleteCompanyLogo: () => api.delete('/auth/company/logo'),
  uploadAvatar: (data) => api.post('/auth/avatar', data)
};

export const dashboardAPI = {
  getAdmin: (params) => api.get('/dashboard/admin', { params }),
  getHR: () => api.get('/dashboard/hr'),
  getManager: () => api.get('/dashboard/manager'),
  getTeamLead: () => api.get('/dashboard/team-lead'),
  getEmployee: () => api.get('/dashboard/employee')
};

export const adminHRAPI = {
  getAll: (params) => api.get('/admin/hr', { params }),
  create: (data) => api.post('/admin/hr', data),
  update: (id, data) => api.put(`/admin/hr/${id}`, data),
  toggleStatus: (id) => api.put(`/admin/hr/${id}/status`),
  updatePermissions: (id, permissions) => api.put(`/admin/hr/${id}/permissions`, { permissions }),
  resendInvitation: (id) => api.post(`/admin/hr/${id}/resend-invitation`),
  delete: (id) => api.delete(`/admin/hr/${id}`)
};

export const adminManagerAPI = {
  getAll: (params) => api.get('/admin/managers', { params }),
  create: (data) => api.post('/admin/managers', data),
  update: (id, data) => api.put(`/admin/managers/${id}`, data),
  toggleStatus: (id) => api.put(`/admin/managers/${id}/status`),
  updatePermissions: (id, permissions) => api.put(`/admin/managers/${id}/permissions`, { permissions }),
  delete: (id) => api.delete(`/admin/managers/${id}`)
};

export const adminTeamLeadAPI = {
  getAll: (params) => api.get('/admin/team-leads', { params }),
  create: (data) => api.post('/admin/team-leads', data),
  update: (id, data) => api.put(`/admin/team-leads/${id}`, data),
  toggleStatus: (id) => api.put(`/admin/team-leads/${id}/status`),
  updatePermissions: (id, permissions) => api.put(`/admin/team-leads/${id}/permissions`, { permissions }),
  assignMembers: (id, memberIds) => api.post(`/admin/team-leads/${id}/assign-members`, { memberIds }),
  delete: (id) => api.delete(`/admin/team-leads/${id}`)
};

export const employeeAPI = {
  getAll: (params) => api.get('/employees', { params }),
  getManagers: (params) => api.get('/employees/managers', { params }),
  getNextCode: () => api.get('/employees/next-code'),
  getHierarchy: () => api.get('/employees/hierarchy'),
  getById: (id) => api.get(`/employees/${id}`),
  create: (data) => api.post('/employees', data),
  bulkImport: (data) => api.post('/employees/bulk-import', data),
  update: (id, data) => api.put(`/employees/${id}`, data),
  updateStatus: (id, status, extra = {}) =>
    api.patch(`/employees/${id}/status`, {
      status: String(status || '').trim().toUpperCase(),
      ...extra
    }),
  uploadAvatar: (id, data) => api.post(`/employees/${id}/avatar`, data),
  resendInvitation: (id) => api.post(`/employees/${id}/resend-invitation`),
  delete: (id) => api.delete(`/employees/${id}`)
};

export const attendanceAPI = {
  clockIn: () => api.post('/attendance/clock-in'),
  clockOut: () => api.post('/attendance/clock-out'),
  getMyToday: () => api.get('/attendance/my-today'),
  getMyTodayStatus: () => api.get('/attendance/my-today'),
  getSummary: (params) => api.get('/attendance/summary', { params }),
  getToday: (params) => api.get('/attendance/today', { params }),
  getMy: () => api.get('/attendance/my'),
  webPunchIn: (remark = '') => api.post('/attendance/web-punch-in', { remark }),
  webPunchOut: (remark = '') => api.post('/attendance/web-punch-out', { remark }),
  syncBiometricMachine: (machineId) => api.post('/attendance/sync-machine', { machineId }),
  updateRemark: (id, remark) => api.patch(`/attendance/${id}/remark`, { remark }),
  regularize: (id, data) => api.post(`/attendance/${id}/regularize`, data),
  requestAdjustment: (data) => api.post('/attendance/adjustment', data),
  getAdjustments: () => api.get('/attendance/adjustments'),
  approveAdjustment: (id, action, remark = '') => api.put(`/attendance/adjustments/${id}`, { action, remark }),
  // Biometric Devices (eSSL AiFace + Eris + WiFi)
  getDevices: () => api.get('/attendance/devices'),
  createDevice: (data) => api.post('/attendance/devices', data),
  updateDevice: (id, data) => api.put(`/attendance/devices/${id}`, data),
  deleteDevice: (id) => api.delete(`/attendance/devices/${id}`),
  testDevice: (id) => api.post(`/attendance/devices/${id}/test`)
};

export const shiftAPI = {
  getAll: () => api.get('/shifts'),
  create: (data) => api.post('/shifts', data),
  update: (id, data) => api.put(`/shifts/${id}`, data),
  toggleStatus: (id) => api.patch(`/shifts/${id}/status`),
  delete: (id) => api.delete(`/shifts/${id}`)
};

export const calendarAPI = {
  getAll: (params) => api.get('/calendar', { params }),
  create: (data) => api.post('/calendar', data),
  update: (id, data) => api.put(`/calendar/${id}`, data),
  delete: (id) => api.delete(`/calendar/${id}`)
};

export const leaveAPI = {
  getAll: (params) => api.get('/leaves', { params }),
  getToday: () => api.get('/leaves/today'),
  getMyBalance: () => api.get('/leaves/my-balance'),
  getHolidays: (params) => api.get('/leaves/holidays', { params }),
  createHoliday: (data) => api.post('/leaves/holidays', data),
  createHolidaysBulk: (data) => api.post('/leaves/holidays/bulk', data),
  deleteHoliday: (id) => api.delete(`/leaves/holidays/${id}`),
  apply: (data) => api.post('/leaves/apply', data),
  approve: (id) => api.put(`/leaves/${id}/approve`),
  reject: (id, reason) => api.put(`/leaves/${id}/reject`, { reason })
};

export const departmentAPI = {
  getAll: () => api.get('/departments'),
  create: (data) => api.post('/departments', data),
  update: (id, data) => api.put(`/departments/${id}`, data),
  toggleStatus: (id) => api.patch(`/departments/${id}/status`),
  delete: (id) => api.delete(`/departments/${id}`)
};

export const recruitmentAPI = {
  getJobs: () => api.get('/recruitment/jobs'),
  createJob: (data) => api.post('/recruitment/jobs', data),
  bulkImportJobs: (data) => api.post('/recruitment/jobs/bulk', data),
  updateJob: (id, data) => api.put(`/recruitment/jobs/${id}`, data),
  toggleJobStatus: (id) => api.patch(`/recruitment/jobs/${id}/status`),
  deleteJob: (id) => api.delete(`/recruitment/jobs/${id}`),
  getApplicants: () => api.get('/recruitment/applicants'),
  updateApplicantStage: (id, stage) => api.put(`/recruitment/applicants/${id}/stage`, { stage })
};

export const payrollAPI = {
  getSummary: (params) => api.get('/payroll/summary', { params }),
  getAll: (params) => api.get('/payroll', { params }),
  process: (data) => api.post('/payroll/process', data),
  updateStatus: (data) => api.post('/payroll/status', data),
  resetBatch: (data) => api.post('/payroll/reset', data),
  bulkImport: (data) => api.post('/payroll/bulk-import', data),
  update: (id, data) => api.put(`/payroll/${id}`, data),
  getMySlips: (params) => api.get('/payroll/my-slips', { params }),
  calculateStatutory: (data) => api.post('/payroll/calculate-statutory', data),
  getForm16: (params) => api.get('/payroll/form16', { params }),
  // Controlled Monthly Payroll Workflow
  getStructures: () => api.get('/payroll/structures'),
  upsertStructure: (data) => api.post('/payroll/structures', data),
  getMonthlyInputs: (params) => api.get('/payroll/monthly-inputs', { params }),
  runCalculate: (data) => api.post('/payroll/run-calculate', data),
  submitRun: (data) => api.post('/payroll/workflow/submit', data),
  approveRun: (data) => api.post('/payroll/workflow/approve', data),
  returnRun: (data) => api.post('/payroll/workflow/return', data),
  recordPayments: (data) => api.post('/payroll/payments/record', data),
  publishPayslips: (data) => api.post('/payroll/publish', data),
  addAdjustment: (id, data) => api.post(`/payroll/${id}/adjustment`, data),
  generateBatch: (data) => api.post('/payroll/generate-batch', data),
  create: (data) => api.post('/payroll', data)
};

export const expenseAPI = {
  getAll: (params) => api.get('/expenses', { params }),
  create: (data) => api.post('/expenses', data),
  review: (id, data) => api.put(`/expenses/${id}/review`, data)
};

export const helpDeskAPI = {
  getAll: (params) => api.get('/helpdesk', { params }),
  create: (data) => api.post('/helpdesk', data),
  update: (id, data) => api.put(`/helpdesk/${id}`, data)
};

export const performanceAPI = {
  getAll: (params) => api.get('/performance', { params }),
  create: (data) => api.post('/performance', data),
  update: (id, data) => api.put(`/performance/${id}`, data)
};

export const offboardingAPI = {
  getExits: () => api.get('/offboarding/exits'),
  initiateExit: (data) => api.post('/offboarding/exits', data),
  updateClearance: (id, data) => api.put(`/offboarding/exits/${id}/clearance`, data),
  getAssets: () => api.get('/offboarding/assets'),
  createAsset: (data) => api.post('/offboarding/assets', data),
  returnAsset: (id, data) => api.put(`/offboarding/assets/${id}/return`, data)
};

export const policyAPI = {
  getAll: () => api.get('/policies'),
  create: (data) => api.post('/policies', data),
  acknowledge: (id) => api.post(`/policies/${id}/acknowledge`),
  delete: (id) => api.delete(`/policies/${id}`)
};

export const announcementAPI = {
  getAll: () => api.get('/announcements'),
  create: (data) => api.post('/announcements', data)
};

export const taskAPI = {
  getAll: (params) => api.get('/tasks', { params }),
  create: (data) => api.post('/tasks', data),
  update: (id, data) => api.put(`/tasks/${id}`, data),
  updateStatus: (id, status) => api.put(`/tasks/${id}/status`, { status }),
  delete: (id) => api.delete(`/tasks/${id}`)
};

export const projectAPI = {
  getAll: () => api.get('/projects', { timeout: 10000 }),
  create: (data) => api.post('/projects', data),
  propose: (data) => api.post('/projects/proposals', data),
  review: (id, data) => api.put(`/projects/${id}/review`, data),
  update: (id, data) => api.patch(`/projects/${id}`, data)
};

export const workRequestAPI = {
  create: (data) => api.post('/work-requests', data),
  getMine: () => api.get('/work-requests/mine'),
  getDepartment: (params) => api.get('/work-requests/department', { params }),
  review: (id, data) => api.patch(`/work-requests/${id}/review`, data)
};

export const managerWorkspaceAPI = {
  getDirectory: (search) => api.get('/manager/directory', { params: { search } }),
  getReviews: () => api.get('/manager/reviews'),
  createReview: (data) => api.post('/manager/reviews', data)
};

export const messageAPI = {
  getAll: (params) => api.get('/messages', { params, timeout: 10000 }),
  getContacts: () => api.get('/messages/contacts', { timeout: 10000 }),
  send: (data) => api.post('/messages', data)
};

export const auditLogAPI = {
  getAll: () => api.get('/audit-logs')
};

export const notificationAPI = {
  getAll: () => api.get('/notifications'),
  markRead: (id) => api.patch(`/notifications/${id}/read`),
  markAllRead: () => api.patch('/notifications/read-all')
};

export default api;
