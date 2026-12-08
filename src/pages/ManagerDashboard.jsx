import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  announcementAPI,
  dashboardAPI,
  leaveAPI,
  managerWorkspaceAPI,
  projectAPI,
  workRequestAPI,
  resolveAssetUrl
} from '../services/api';
import { useAuth } from '../context/AuthContext';
import Navbar from '../components/Navbar';
import Sidebar from '../components/Sidebar';
import Avatar from '../components/Avatar';
import ApplyLeaveModal from '../components/ApplyLeaveModal';
import ManagerProjectModal from '../components/ManagerProjectModal';
import PerformanceReviewModal from '../components/PerformanceReviewModal';
import DepartmentAnnouncementModal from '../components/DepartmentAnnouncementModal';

const ManagerDashboard = () => {
  const { showToast } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [actionLoading, setActionLoading] = useState(null);
  const [showApplyModal, setShowApplyModal] = useState(false);
  const [showProjectModal, setShowProjectModal] = useState(false);
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [showAnnouncementModal, setShowAnnouncementModal] = useState(false);
  const [reviewsData, setReviewsData] = useState({ team: [], reviews: [], averageRating: null });
  const [directory, setDirectory] = useState([]);
  const [directorySearch, setDirectorySearch] = useState('');
  const [announcements, setAnnouncements] = useState([]);
  const [projectAssignments, setProjectAssignments] = useState({});
  const [projectProgress, setProjectProgress] = useState({});
  const [requestFilter, setRequestFilter] = useState('PENDING');

  const fetchData = async () => {
    setLoadError('');
    try {
      const responses = await Promise.all([
        dashboardAPI.getManager(),
        managerWorkspaceAPI.getReviews(),
        managerWorkspaceAPI.getDirectory(''),
        announcementAPI.getAll()
      ]);
      const [dashboardResponse, reviewsResponse, directoryResponse, announcementsResponse] = responses;
      if (!dashboardResponse.data?.success || !reviewsResponse.data?.success || !directoryResponse.data?.success || !announcementsResponse.data?.success) {
        throw new Error('Some manager dashboard data could not be loaded.');
      }
      setData(dashboardResponse.data);
      setReviewsData(reviewsResponse.data);
      setDirectory(directoryResponse.data.employees || []);
      setAnnouncements(announcementsResponse.data.announcements || []);
    } catch (err) {
      console.error('Failed to load manager dashboard:', err);
      setLoadError(err.response?.data?.message || 'Unable to load your department dashboard. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const searchDirectory = async (event) => {
    event.preventDefault();
    try {
      const response = await managerWorkspaceAPI.getDirectory(directorySearch);
      if (!response.data?.success) throw new Error(response.data?.message || 'Directory search failed.');
      setDirectory(response.data.employees || []);
    } catch (error) {
      showToast(error.response?.data?.message || error.message, 'error');
    }
  };

  const reviewWorkRequest = async (request, decision) => {
    const comment = window.prompt(`${decision === 'approve' ? 'Approval' : 'Rejection'} remarks for ${request.userName}:`, '');
    if (comment === null) return;
    if (decision === 'reject' && !comment.trim()) {
      showToast('Add a reason before rejecting a request.', 'error');
      return;
    }
    setActionLoading(request._id);
    try {
      const response = await workRequestAPI.review(request._id, { decision, comment });
      if (!response.data?.success) throw new Error(response.data?.message || 'Request review failed.');
      showToast(`Request ${decision === 'approve' ? 'approved' : 'rejected'}.`, 'success');
      await fetchData();
    } catch (error) {
      showToast(error.response?.data?.message || error.message, 'error');
    } finally {
      setActionLoading(null);
    }
  };

  const reviewProject = async (project, decision) => {
    const comment = window.prompt(`${decision === 'approve' ? 'Approval' : 'Rejection'} remarks:`, '');
    if (comment === null) return;
    if (decision === 'reject' && !comment.trim()) {
      showToast('Add a reason before rejecting a proposal.', 'error');
      return;
    }
    setActionLoading(project._id);
    try {
      const response = await projectAPI.review(project._id, {
        decision,
        comment,
        assignedTeamLeadId: projectAssignments[project._id] || project.assignedTeamLeadId
      });
      if (!response.data?.success) throw new Error(response.data?.message || 'Project proposal review failed.');
      showToast(`Project proposal ${decision === 'approve' ? 'approved' : 'rejected'}.`, 'success');
      await fetchData();
    } catch (error) {
      showToast(error.response?.data?.message || error.message, 'error');
    } finally {
      setActionLoading(null);
    }
  };

  const updateProjectStatus = async (project, status) => {
    setActionLoading(project._id);
    try {
      const response = await projectAPI.update(project._id, { status });
      if (!response.data?.success) throw new Error(response.data?.message || 'Project status could not be updated.');
      await fetchData();
    } catch (error) {
      showToast(error.response?.data?.message || error.message, 'error');
    } finally {
      setActionLoading(null);
    }
  };

  const assignProject = async (project) => {
    const assignedTeamLeadId = projectAssignments[project._id] || '';
    if (!assignedTeamLeadId) {
      showToast('Choose a Team Lead before assigning this project.', 'error');
      return;
    }
    setActionLoading(project._id);
    try {
      const response = await projectAPI.update(project._id, { assignedTeamLeadId });
      if (!response.data?.success) throw new Error(response.data?.message || 'Project assignment failed.');
      showToast('Project assigned to Team Lead.', 'success');
      await fetchData();
    } catch (error) {
      showToast(error.response?.data?.message || error.message, 'error');
    } finally {
      setActionLoading(null);
    }
  };

  const saveProjectProgress = async (project) => {
    const progress = Number(projectProgress[project._id] ?? project.progress ?? 0);
    if (!Number.isInteger(progress) || progress < 0 || progress > 100) {
      showToast('Project completion must be a whole number from 0 to 100.', 'error');
      return;
    }
    setActionLoading(project._id);
    try {
      const response = await projectAPI.update(project._id, { progress });
      if (!response.data?.success) throw new Error(response.data?.message || 'Project progress could not be updated.');
      await fetchData();
    } catch (error) {
      showToast(error.response?.data?.message || error.message, 'error');
    } finally {
      setActionLoading(null);
    }
  };

  const exportPerformanceReport = () => {
    const rows = [
      ['Employee', 'Email', 'Employee ID', 'Designation', 'Assigned tasks', 'Completed tasks', 'Task completion %', 'Latest performance rating', 'Skills and gaps', 'Team Lead feedback'],
      ...reviewsData.team.map(member => [
        member.employeeName,
        member.email || member.latestReview?.employeeEmail || '',
        member.employeeCode || member.latestReview?.employeeCode || '',
        member.designation,
        member.assignedTasks,
        member.completedTasks,
        member.completionPercent,
        member.overallRating ?? 'Not reviewed',
        (member.latestReview?.skillRatings || []).map(skill => `${skill.skill}: ${skill.rating}/5 ${skill.notes || ''}`).join('; '),
        member.latestReview?.teamLeadFeedback || ''
      ])
    ];
    const csv = rows.map(row => row.map(value => `"${String(value).replace(/"/g, '""')}"`).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'department-performance-report.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  const exportOvertimeReport = () => {
    const overtimeRequests = workRequests.filter(request => request.type === 'OVERTIME');
    const rows = [
      ['Employee', 'Date', 'Hours', 'Reason', 'Status', 'Reviewed by', 'Remarks'],
      ...overtimeRequests.map(request => [
        request.userName,
        request.startDate,
        request.hours,
        request.reason,
        request.status,
        request.reviewedByName || '',
        request.reviewComment || ''
      ])
    ];
    const csv = rows.map(row => row.map(value => `"${String(value).replace(/"/g, '""')}"`).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'department-overtime-report.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleApproveLeave = async (leaveId, memberName) => {
    setActionLoading(leaveId);
    try {
      const res = await leaveAPI.approve(leaveId);
      if (res.data.success) {
        showToast(`Approved leave request for ${memberName}!`, 'success');
        fetchData();
      }
    } catch (err) {
      showToast(err.response?.data?.message || err.message, 'error');
    } finally {
      setActionLoading(null);
    }
  };

  const handleRejectLeave = async (leaveId, memberName) => {
    const reason = prompt(`Enter rejection reason for ${memberName}:`, 'Schedule conflict during sprint delivery');
    if (reason === null) return;

    setActionLoading(leaveId);
    try {
      const res = await leaveAPI.reject(leaveId, reason);
      if (res.data.success) {
        showToast(`Rejected leave request for ${memberName}.`, 'info');
        fetchData();
      }
    } catch (err) {
      showToast(err.response?.data?.message || err.message, 'error');
    } finally {
      setActionLoading(null);
    }
  };

  if (loading) {
    return (
      <div className="flex h-screen bg-light-surface-container-low dark:bg-dark-surface items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-4 border-light-primary border-t-transparent rounded-full animate-spin"></div>
          <span className="text-xs font-medium text-light-on-surface-variant">Loading Department Manager dashboard...</span>
        </div>
      </div>
    );
  }

  const dept = data?.department || {};
  const pendingLeaves = data?.pendingLeaves || [];
  const tasks = data?.tasks || [];
  const workload = data?.workload || {};
  const teamMembers = data?.teamMembers || [];
  const metrics = data?.metrics || {};
  const projects = data?.projects || [];
  const workRequests = data?.workRequests || [];
  const upcomingDeadlines = data?.upcomingDeadlines || [];
  const teamLeads = teamMembers.filter(member => (member.role || '').toUpperCase().includes('LEAD'));
  const pendingProjects = projects.filter(project => project.status === 'PROPOSED');
  const activeProjects = projects.filter(project => ['ACTIVE', 'ON_HOLD'].includes(project.status));
  const filteredWorkRequests = requestFilter === 'PENDING'
    ? workRequests.filter(request => request.status === 'PENDING')
    : workRequests.filter(request => request.status !== 'PENDING');
  const completionPercent = workload.completionPercent || 0;
  const budgetLabel = dept.budget == null
    ? 'Not set'
    : `${data?.currencySymbol || '$'}${Number(dept.budget).toLocaleString()}`;

  return (
    <div className="flex min-h-screen lg:h-screen bg-light-surface-container-low dark:bg-dark-surface lg:overflow-hidden">
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0 lg:h-full lg:overflow-hidden">
        <Navbar onOpenApplyLeave={() => setShowApplyModal(true)} />

        <main className="p-4 lg:p-8 flex flex-col gap-6 max-w-[1440px] w-full mx-auto flex-1 min-h-0 lg:overflow-y-auto">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-headline text-xl lg:text-2xl font-bold text-light-on-surface dark:text-dark-on-surface">
                  {dept.name || 'Engineering'} Department
                </h1>
                <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-success-container text-on-success-container">
                  Manager Portal
                </span>
              </div>
              <p className="text-xs lg:text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Department-wide people, project, approvals, and performance overview.
              </p>
            </div>

            <div className="flex items-center gap-3 text-xs">
              <div className="p-2.5 rounded-md border border-light-outline dark:border-dark-outline bg-light-surface dark:bg-dark-surface-container-low flex items-center gap-2">
                <span className="material-symbols-outlined text-[18px] text-light-primary">groups</span>
                <span className="font-semibold">{dept.headcount || 0} Members</span>
              </div>
              <div className="p-2.5 rounded-md border border-light-outline dark:border-dark-outline bg-light-surface dark:bg-dark-surface-container-low flex items-center gap-2">
                <span className="material-symbols-outlined text-[18px] text-gold">pie_chart</span>
                <span className="font-semibold">Budget: {budgetLabel}</span>
              </div>
            </div>
          </div>

          {loadError && (
            <div role="alert" className="flex items-center justify-between gap-4 rounded-lg border border-error/30 bg-error/10 px-4 py-3 text-sm text-error">
              <span>{loadError}</span>
              <button type="button" onClick={fetchData} className="font-semibold underline">Retry</button>
            </div>
          )}

          <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-6 gap-3">
            {[
              ['Employees', metrics.employeeCount ?? dept.headcount ?? 0, 'groups'],
              ['Pending approvals', metrics.pendingApprovals ?? pendingLeaves.length, 'approval'],
              ['Active projects', metrics.activeProjects ?? activeProjects.length, 'work'],
              ['Upcoming deadlines', upcomingDeadlines.length, 'event_upcoming'],
              ['Team completion', `${metrics.teamCompletionPercent ?? completionPercent}%`, 'task_alt'],
              ['Performance rating', metrics.averagePerformanceRating ?? '—', 'star']
            ].map(([label, value, icon]) => (
              <div key={label} className="bg-light-surface dark:bg-dark-surface-container-low rounded-lg border border-light-outline-variant dark:border-dark-outline shadow-sm p-3">
                <div className="flex items-center justify-between gap-2 text-light-on-surface-variant">
                  <span className="text-[11px]">{label}</span>
                  <span className="material-symbols-outlined text-[18px] text-light-primary">{icon}</span>
                </div>
                <p className="mt-2 font-headline text-xl font-bold">{value}</p>
              </div>
            ))}
          </div>

          {/* Pending Leave Approvals Table matching Stitch 5_manager_dashboard.html Table 1 */}
          <div className="bg-light-surface dark:bg-dark-surface-container-low rounded-lg border border-light-outline-variant dark:border-dark-outline shadow-sm p-5 flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-[20px] text-gold">approval</span>
                <h2 className="font-headline font-semibold text-sm">Leave Requests Awaiting Your Decision</h2>
              </div>
              <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-gold-container text-on-gold-container">
                {pendingLeaves.length} Pending
              </span>
            </div>

            {pendingLeaves.length === 0 ? (
              <div className="py-8 text-center text-xs text-light-on-surface-variant flex flex-col items-center gap-2">
                <span className="material-symbols-outlined text-[32px] text-success">task_alt</span>
                <span>All caught up! No pending leave requests in your department.</span>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-light-outline-variant dark:border-dark-outline text-light-on-surface-variant">
                    <tr>
                      <th className="py-2.5 px-3 font-semibold">Team Member</th>
                      <th className="py-2.5 px-3 font-semibold">Leave Type</th>
                      <th className="py-2.5 px-3 font-semibold">Dates & Duration</th>
                      <th className="py-2.5 px-3 font-semibold">Reason</th>
                      <th className="py-2.5 px-3 font-semibold">Status</th>
                      <th className="py-2.5 px-3 font-semibold text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-outline-variant dark:divide-dark-outline">
                    {pendingLeaves.map((leave) => (
                      <tr key={leave._id} className="hover:bg-light-surface-container-low dark:hover:bg-dark-surface transition-colors">
                        <td className="py-3 px-3">
                          <div className="flex items-center gap-2.5">
                            <Avatar src={leave.userAvatar} name={leave.userName} size="sm" />
                            <div>
                              <p className="font-semibold text-light-on-surface dark:text-dark-on-surface">{leave.userName}</p>
                              <p className="text-[10px] text-light-on-surface-variant">{leave.designation}</p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          <span className="font-medium">{leave.leaveType}</span>
                        </td>
                        <td className="py-3 px-3">
                          <span>{leave.startDate} to {leave.endDate}</span>
                          <span className="text-[10px] text-light-on-surface-variant block">({leave.daysCount} day{leave.daysCount > 1 ? 's' : ''})</span>
                        </td>
                        <td className="py-3 px-3 max-w-xs truncate text-light-on-surface-variant">
                          {leave.reason || 'Personal'}
                        </td>
                        <td className="py-3 px-3">
                          <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold bg-gold-container text-on-gold-container">
                            Pending Review
                          </span>
                        </td>
                        <td className="py-3 px-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              disabled={actionLoading === leave._id}
                              onClick={() => handleApproveLeave(leave._id, leave.userName)}
                              className="px-2.5 py-1 rounded bg-success text-white text-xs font-semibold hover:opacity-90 disabled:opacity-50 transition-opacity flex items-center gap-1"
                            >
                              <span className="material-symbols-outlined text-[14px]">check</span>
                              <span>Approve</span>
                            </button>
                            <button
                              disabled={actionLoading === leave._id}
                              onClick={() => handleRejectLeave(leave._id, leave.userName)}
                              className="px-2.5 py-1 rounded border border-error text-error text-xs font-semibold hover:bg-error/10 disabled:opacity-50 transition-colors flex items-center gap-1"
                            >
                              <span className="material-symbols-outlined text-[14px]">close</span>
                              <span>Reject</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Row 2: Team Goals & Delivery & Department Workload */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Team Goals & Delivery */}
            <div className="bg-light-surface dark:bg-dark-surface-container-low rounded-lg border border-light-outline-variant dark:border-dark-outline shadow-sm p-5 flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-[20px] text-light-primary">track_changes</span>
                  <h2 className="font-headline font-semibold text-sm">Department Task Progress</h2>
                </div>
                <span className="text-xs text-light-on-surface-variant">{workload.totalTasks || 0} Tasks</span>
              </div>

              <div className="flex flex-col gap-3">
                {tasks.length === 0 ? (
                  <p className="py-6 text-center text-xs text-light-on-surface-variant">No tasks are currently assigned to your department.</p>
                ) : tasks.map((task) => (
                  <div key={task._id} className="flex items-center justify-between gap-3 p-3 rounded-md border border-light-outline-variant dark:border-dark-outline bg-light-surface-container-low dark:bg-dark-surface text-xs">
                    <div className="min-w-0">
                      <p className="font-semibold truncate">{task.title}</p>
                      <p className="mt-1 text-[11px] text-light-on-surface-variant">{task.assigneeName}{task.dueDate ? ` · Due ${task.dueDate}` : ''}</p>
                    </div>
                    <span className="shrink-0 rounded-full bg-info-container px-2 py-1 text-[10px] font-semibold text-on-info-container">{task.status}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Department Workload / Capacity */}
            <div className="bg-light-surface dark:bg-dark-surface-container-low rounded-lg border border-light-outline-variant dark:border-dark-outline shadow-sm p-5 flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <span className="material-symbols-outlined text-[20px] text-light-primary">bar_chart</span>
                    <h2 className="font-headline font-semibold text-sm">Department Workload</h2>
                  </div>
                  <span className="text-xs text-light-on-surface-variant">{workload.activeTasks || 0} Active</span>
                </div>

                <div className="p-4 rounded-md bg-navy text-on-navy flex flex-col gap-2 mb-3">
                  <div className="flex justify-between items-baseline">
                    <span className="text-xs text-navy-muted">Tasks Completed</span>
                    <span className="font-headline text-xl font-bold text-white">{completionPercent}%</span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-navy-light overflow-hidden">
                    <div style={{ width: `${completionPercent}%` }} className="bg-light-primary h-full"></div>
                  </div>
                  <div className="flex justify-between text-[11px] text-navy-muted">
                    <span>{workload.completedTasks || 0} completed</span>
                    <span>{workload.totalTasks || 0} total</span>
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  <span className="text-xs font-semibold text-light-on-surface-variant">Key Team Members</span>
                  <div className="flex flex-wrap gap-2">
                    {teamMembers.slice(0, 6).map((m) => (
                      <span key={m._id} className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-light-outline-variant dark:border-dark-outline text-xs">
                        <img src={resolveAssetUrl(m.avatar)} alt="" className="w-4 h-4 rounded-full object-cover" />
                        <span>{m.name}</span>
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>

          <section className="bg-light-surface dark:bg-dark-surface-container-low rounded-lg border border-light-outline-variant dark:border-dark-outline shadow-sm p-5 flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-headline font-semibold text-sm">Project Management</h2>
                <p className="text-[11px] text-light-on-surface-variant mt-1">Review Team Lead proposals, assign projects, and monitor sprint delivery and deadlines.</p>
              </div>
              <button onClick={() => setShowProjectModal(true)} className="px-3 py-2 rounded-md bg-light-primary text-white text-xs font-semibold">+ Create project</button>
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
              <div className="rounded-md border border-light-outline-variant dark:border-dark-outline p-4">
                <h3 className="text-xs font-semibold mb-3">Team Lead Proposals <span className="text-light-on-surface-variant">({pendingProjects.length})</span></h3>
                {pendingProjects.length === 0 ? (
                  <p className="text-xs text-light-on-surface-variant py-4 text-center">No proposals awaiting review.</p>
                ) : (
                  <div className="flex flex-col gap-3">
                    {pendingProjects.map(project => (
                      <div key={project._id} className="p-3 rounded-md bg-light-surface-container-low dark:bg-dark-surface text-xs">
                        <div className="flex justify-between gap-3">
                          <div>
                            <p className="font-semibold">{project.title}</p>
                            <p className="mt-1 text-[11px] text-light-on-surface-variant">{project.description || 'No proposal details.'}</p>
                            <p className="mt-1 text-[10px] text-light-on-surface-variant">Proposed by {project.createdByName}{project.dueDate ? ` · Due ${project.dueDate}` : ''}</p>
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2 mt-3">
                          <select
                            value={projectAssignments[project._id] || project.assignedTeamLeadId || ''}
                            onChange={(event) => setProjectAssignments(current => ({ ...current, [project._id]: event.target.value }))}
                            className="h-8 px-2 rounded border border-light-outline dark:border-dark-outline bg-light-surface dark:bg-dark-surface text-[11px]"
                          >
                            <option value="">Choose Team Lead</option>
                            {teamLeads.map(lead => <option key={lead._id} value={lead._id}>{lead.name}</option>)}
                          </select>
                          <div className="flex gap-2">
                            <button disabled={actionLoading === project._id} onClick={() => reviewProject(project, 'approve')} className="px-2.5 py-1.5 rounded bg-success text-white text-[11px] font-semibold disabled:opacity-50">Approve & assign</button>
                            <button disabled={actionLoading === project._id} onClick={() => reviewProject(project, 'reject')} className="px-2.5 py-1.5 rounded border border-error text-error text-[11px] font-semibold disabled:opacity-50">Reject</button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-md border border-light-outline-variant dark:border-dark-outline p-4">
                <h3 className="text-xs font-semibold mb-3">Projects and Sprint Reports <span className="text-light-on-surface-variant">({activeProjects.length})</span></h3>
                {activeProjects.length === 0 ? (
                  <p className="text-xs text-light-on-surface-variant py-4 text-center">Create a project or approve a proposal to begin tracking delivery.</p>
                ) : (
                  <div className="flex flex-col gap-3">
                    {activeProjects.map(project => (
                      <div key={project._id} className="p-3 rounded-md bg-light-surface-container-low dark:bg-dark-surface text-xs">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="font-semibold truncate">{project.title}</p>
                            <p className="mt-1 text-[10px] text-light-on-surface-variant">
                              Lead: {project.assignedTeamLeadName || 'Unassigned'} · {project.sprintName || 'No sprint'} · {project.dueDate ? `Deadline ${project.dueDate}` : 'No deadline'}
                            </p>
                          </div>
                          <span className="shrink-0 rounded-full bg-info-container px-2 py-1 text-[10px] font-semibold text-on-info-container">{project.status}</span>
                        </div>
                        <div className="mt-2">
                          <div className="flex justify-between text-[10px] text-light-on-surface-variant">
                            <span>{project.completedTaskCount || 0}/{project.taskCount || 0} sprint tasks complete</span>
                            <span>{project.progress || 0}%</span>
                          </div>
                          <div className="h-1.5 mt-1 rounded-full bg-light-outline-variant overflow-hidden"><div className="h-full bg-light-primary" style={{ width: `${project.progress || 0}%` }} /></div>
                        </div>
                        {(project.tasks || []).length > 0 && (
                          <div className="mt-2 flex flex-col gap-1">
                            {project.tasks.slice(0, 3).map(task => (
                              <div key={task._id} className="flex items-center justify-between gap-2 text-[10px]">
                                <span className="truncate">{task.title} · {task.assigneeName}</span>
                                <span className="shrink-0 text-light-on-surface-variant">{task.status}{task.dueDate ? ` · ${task.dueDate}` : ''}</span>
                              </div>
                            ))}
                            {project.tasks.length > 3 && <span className="text-[10px] text-light-on-surface-variant">+ {project.tasks.length - 3} more sprint tasks</span>}
                          </div>
                        )}
                        {!project.taskCount && (
                          <div className="flex items-center gap-2 mt-2">
                            <label htmlFor={`progress-${project._id}`} className="text-[10px] text-light-on-surface-variant">Manual completion %</label>
                            <input id={`progress-${project._id}`} type="number" min="0" max="100" value={projectProgress[project._id] ?? project.progress ?? 0} onChange={(event) => setProjectProgress(current => ({ ...current, [project._id]: event.target.value }))} className="w-16 h-7 px-2 rounded border border-light-outline dark:border-dark-outline bg-light-surface dark:bg-dark-surface text-[11px]" />
                            <button disabled={actionLoading === project._id} onClick={() => saveProjectProgress(project)} className="px-2 py-1 rounded border border-light-outline text-[10px] font-semibold disabled:opacity-50">Save</button>
                          </div>
                        )}
                        <div className="flex flex-wrap items-center gap-2 mt-3">
                          <select
                            value={projectAssignments[project._id] || project.assignedTeamLeadId || ''}
                            onChange={(event) => setProjectAssignments(current => ({ ...current, [project._id]: event.target.value }))}
                            className="h-8 px-2 rounded border border-light-outline dark:border-dark-outline bg-light-surface dark:bg-dark-surface text-[11px]"
                          >
                            <option value="">Choose Team Lead</option>
                            {teamLeads.map(lead => <option key={lead._id} value={lead._id}>{lead.name}</option>)}
                          </select>
                          <button disabled={actionLoading === project._id} onClick={() => assignProject(project)} className="px-2.5 py-1.5 rounded border border-light-outline text-[11px] font-semibold disabled:opacity-50">Assign</button>
                          {project.status === 'ACTIVE' ? (
                            <button disabled={actionLoading === project._id} onClick={() => updateProjectStatus(project, 'ON_HOLD')} className="px-2.5 py-1.5 rounded border border-light-outline text-[11px]">Pause</button>
                          ) : (
                            <button disabled={actionLoading === project._id} onClick={() => updateProjectStatus(project, 'ACTIVE')} className="px-2.5 py-1.5 rounded border border-light-outline text-[11px]">Resume</button>
                          )}
                          <button disabled={actionLoading === project._id} onClick={() => updateProjectStatus(project, 'COMPLETED')} className="px-2.5 py-1.5 rounded bg-success text-white text-[11px] disabled:opacity-50">Complete</button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </section>

          <section className="bg-light-surface dark:bg-dark-surface-container-low rounded-lg border border-light-outline-variant dark:border-dark-outline shadow-sm p-5 flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-headline font-semibold text-sm">WFH and Overtime Management</h2>
                <p className="text-[11px] text-light-on-surface-variant mt-1">Review requests with remarks, check request history, and view approved remote schedules.</p>
              </div>
              <div className="flex gap-2">
                {['PENDING', 'HISTORY'].map(filter => (
                  <button key={filter} onClick={() => setRequestFilter(filter)} className={`px-3 py-1.5 rounded-md text-[11px] font-semibold ${requestFilter === filter ? 'bg-light-primary text-white' : 'border border-light-outline dark:border-dark-outline'}`}>
                    {filter === 'PENDING' ? 'Pending requests' : 'History'}
                  </button>
                ))}
                <button onClick={exportOvertimeReport} className="px-3 py-1.5 rounded-md border border-light-outline dark:border-dark-outline text-[11px] font-semibold">Export overtime report</button>
              </div>
            </div>
            {filteredWorkRequests.length === 0 ? (
              <p className="py-5 text-center text-xs text-light-on-surface-variant">No {requestFilter.toLowerCase()} WFH or overtime requests.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-light-outline-variant dark:border-dark-outline text-light-on-surface-variant">
                    <tr>
                      <th className="py-2 px-2">Employee</th>
                      <th className="py-2 px-2">Request</th>
                      <th className="py-2 px-2">Dates / Hours</th>
                      <th className="py-2 px-2">Reason</th>
                      <th className="py-2 px-2">Status / Remarks</th>
                      {requestFilter === 'PENDING' && <th className="py-2 px-2 text-right">Decision</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-outline-variant dark:divide-dark-outline">
                    {filteredWorkRequests.map(request => (
                      <tr key={request._id}>
                        <td className="py-3 px-2 font-semibold">{request.userName}</td>
                        <td className="py-3 px-2">{request.type === 'WFH' ? 'Work from home' : 'Overtime'}</td>
                        <td className="py-3 px-2">{request.startDate}{request.endDate !== request.startDate ? ` to ${request.endDate}` : ''}{request.type === 'OVERTIME' ? ` · ${request.hours}h` : ''}</td>
                        <td className="py-3 px-2 max-w-[220px] truncate">{request.reason}</td>
                        <td className="py-3 px-2">{request.status}{request.reviewComment ? <span className="block text-[10px] text-light-on-surface-variant">{request.reviewComment}</span> : null}</td>
                        {requestFilter === 'PENDING' && (
                          <td className="py-3 px-2 text-right whitespace-nowrap">
                            <button disabled={actionLoading === request._id} onClick={() => reviewWorkRequest(request, 'approve')} className="px-2 py-1 rounded bg-success text-white text-[10px] font-semibold disabled:opacity-50">Approve</button>
                            <button disabled={actionLoading === request._id} onClick={() => reviewWorkRequest(request, 'reject')} className="ml-1 px-2 py-1 rounded border border-error text-error text-[10px] font-semibold disabled:opacity-50">Reject</button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <div className="border-t border-light-outline-variant dark:border-dark-outline pt-3">
              <h3 className="text-xs font-semibold mb-2">Approved WFH schedules</h3>
              <div className="flex flex-wrap gap-2">
                {workRequests.filter(request => request.type === 'WFH' && request.status === 'APPROVED' && request.endDate >= new Date().toISOString().slice(0, 10)).map(request => (
                  <span key={request._id} className="px-2.5 py-1.5 rounded-md bg-info-container text-on-info-container text-[10px]">
                    {request.userName} · {request.startDate}{request.endDate !== request.startDate ? ` to ${request.endDate}` : ''}
                  </span>
                ))}
                {workRequests.filter(request => request.type === 'WFH' && request.status === 'APPROVED' && request.endDate >= new Date().toISOString().slice(0, 10)).length === 0 && (
                  <span className="text-[11px] text-light-on-surface-variant">No upcoming approved WFH schedules.</span>
                )}
              </div>
            </div>
          </section>

          <section className="bg-light-surface dark:bg-dark-surface-container-low rounded-lg border border-light-outline-variant dark:border-dark-outline shadow-sm p-5 flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-headline font-semibold text-sm">Employee Performance</h2>
                <p className="text-[11px] text-light-on-surface-variant mt-1">
                  Average rating: {reviewsData.averageRating ?? 'Not rated'} / 5 · Task completion, ratings, Team Lead feedback, and skill gaps.
                </p>
              </div>
              <div className="flex gap-2">
                <button onClick={exportPerformanceReport} className="px-3 py-2 rounded-md border border-light-outline dark:border-dark-outline text-xs font-semibold">Export report</button>
                <button onClick={() => setShowReviewModal(true)} className="px-3 py-2 rounded-md bg-light-primary text-white text-xs font-semibold">+ Add review</button>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-light-outline-variant dark:border-dark-outline text-light-on-surface-variant">
                  <tr>
                    <th className="py-2 px-2">Employee</th>
                    <th className="py-2 px-2">Tasks complete</th>
                    <th className="py-2 px-2">Rating</th>
                    <th className="py-2 px-2">Skills / gaps</th>
                    <th className="py-2 px-2">Team Lead feedback</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant dark:divide-dark-outline">
                  {reviewsData.team.map(member => (
                    <tr key={member.employeeId}>
                      <td className="py-3 px-2"><span className="font-semibold">{member.employeeName}</span><span className="block text-[10px] text-light-on-surface-variant">{member.designation}</span></td>
                      <td className="py-3 px-2">{member.completedTasks}/{member.assignedTasks} · {member.completionPercent}%</td>
                      <td className="py-3 px-2">{member.overallRating ?? 'Not reviewed'}{member.latestReview ? <span className="block text-[10px] text-light-on-surface-variant">{member.latestReview.reviewPeriod}</span> : null}</td>
                      <td className="py-3 px-2 max-w-[220px]">
                        {(member.latestReview?.skillRatings || []).map(skill => `${skill.skill}: ${skill.rating}/5${skill.notes ? ` (${skill.notes})` : ''}`).join(' · ') || 'No skill review'}
                      </td>
                      <td className="py-3 px-2 max-w-[240px]">{member.latestReview?.teamLeadFeedback || 'No feedback recorded'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="bg-light-surface dark:bg-dark-surface-container-low rounded-lg border border-light-outline-variant dark:border-dark-outline shadow-sm p-5 flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-headline font-semibold text-sm">Department Employee Directory</h2>
                <p className="text-[11px] text-light-on-surface-variant mt-1">Search department employees, roles, reporting manager, and contact details.</p>
              </div>
              <form onSubmit={searchDirectory} className="flex gap-2">
                <input value={directorySearch} onChange={(event) => setDirectorySearch(event.target.value)} placeholder="Search name, role, email..." className="h-9 w-56 px-3 rounded-md border border-light-outline dark:border-dark-outline bg-light-surface dark:bg-dark-surface text-xs" />
                <button type="submit" className="px-3 py-2 rounded-md bg-light-primary text-white text-xs font-semibold">Search</button>
              </form>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
              {directory.map(employee => (
                <div key={employee._id} className="p-3 rounded-md border border-light-outline-variant dark:border-dark-outline flex items-start gap-3 text-xs">
                  <Avatar src={employee.avatar} name={employee.name} size="sm" />
                  <div className="min-w-0">
                    <p className="font-semibold truncate">{employee.name}</p>
                    <p className="text-[10px] text-light-on-surface-variant">{employee.designation} · {employee.role}</p>
                    <p className="mt-1 truncate">{employee.email}</p>
                    <p className="text-[10px] text-light-on-surface-variant">{employee.phone || 'No phone'} · {employee.workLocation || 'Location not set'}</p>
                    {employee.manager && <p className="text-[10px] text-light-on-surface-variant">Reports to {employee.manager}</p>}
                    <Link to={`/messages?recipient=${encodeURIComponent(employee._id)}`} className="inline-flex mt-2 px-2.5 py-1 rounded bg-light-primary text-white text-[10px] font-semibold">
                      Message
                    </Link>
                  </div>
                </div>
              ))}
              {directory.length === 0 && <p className="col-span-full py-4 text-center text-xs text-light-on-surface-variant">No department employees found.</p>}
            </div>
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="bg-light-surface dark:bg-dark-surface-container-low rounded-lg border border-light-outline-variant dark:border-dark-outline shadow-sm p-5 flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-headline font-semibold text-sm">Upcoming Deadlines</h2>
                  <p className="text-[11px] text-light-on-surface-variant mt-1">Project and sprint task due dates across your department.</p>
                </div>
              </div>
              {upcomingDeadlines.length === 0 ? <p className="py-4 text-center text-xs text-light-on-surface-variant">No upcoming deadlines.</p> : upcomingDeadlines.map(deadline => (
                <div key={`${deadline.type}-${deadline.id}`} className="flex items-center justify-between gap-3 p-3 rounded-md border border-light-outline-variant dark:border-dark-outline text-xs">
                  <div><p className="font-semibold">{deadline.title}</p><p className="text-[10px] text-light-on-surface-variant">{deadline.type}</p></div>
                  <span className="font-mono text-light-primary">{deadline.dueDate}</span>
                </div>
              ))}
            </section>

            <section className="bg-light-surface dark:bg-dark-surface-container-low rounded-lg border border-light-outline-variant dark:border-dark-outline shadow-sm p-5 flex flex-col gap-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="font-headline font-semibold text-sm">Communication & Announcements</h2>
                  <p className="text-[11px] text-light-on-surface-variant mt-1">Direct and project conversations, group messages, team notices, and notifications.</p>
                </div>
                <div className="flex gap-2">
                  <Link to="/messages" className="px-3 py-2 rounded-md border border-light-outline dark:border-dark-outline text-xs font-semibold">Open messages</Link>
                  <button onClick={() => setShowAnnouncementModal(true)} className="px-3 py-2 rounded-md bg-light-primary text-white text-xs font-semibold">Announce</button>
                </div>
              </div>
              {announcements.slice(0, 3).map(announcement => (
                <div key={announcement._id} className="p-3 rounded-md bg-light-surface-container-low dark:bg-dark-surface text-xs">
                  <div className="flex justify-between gap-2"><p className="font-semibold">{announcement.title}</p><span className="text-[10px] text-light-on-surface-variant">{announcement.date}</span></div>
                  <p className="mt-1 text-[11px] text-light-on-surface-variant">{announcement.content}</p>
                </div>
              ))}
              {announcements.length === 0 && <p className="py-3 text-center text-xs text-light-on-surface-variant">No department announcements posted yet.</p>}
            </section>
          </div>
        </main>
      </div>

      <ApplyLeaveModal
        isOpen={showApplyModal}
        onClose={() => setShowApplyModal(false)}
        onSuccess={fetchData}
      />
      <ManagerProjectModal
        isOpen={showProjectModal}
        onClose={() => setShowProjectModal(false)}
        onSuccess={fetchData}
        teamLeads={teamLeads}
      />
      <PerformanceReviewModal
        isOpen={showReviewModal}
        onClose={() => setShowReviewModal(false)}
        onSuccess={fetchData}
        employees={reviewsData.team}
      />
      <DepartmentAnnouncementModal
        isOpen={showAnnouncementModal}
        onClose={() => setShowAnnouncementModal(false)}
        onSuccess={fetchData}
      />
    </div>
  );
};

export default ManagerDashboard;
