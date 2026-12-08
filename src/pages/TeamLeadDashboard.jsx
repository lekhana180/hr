import React, { useState, useEffect } from 'react';
import { dashboardAPI, taskAPI, projectAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import Navbar from '../components/Navbar';
import Sidebar from '../components/Sidebar';
import Avatar from '../components/Avatar';
import AssignTaskModal from '../components/AssignTaskModal';
import ProjectProposalModal from '../components/ProjectProposalModal';
import WorkRequestModal from '../components/WorkRequestModal';

const TeamLeadDashboard = () => {
  const { showToast, user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showTaskModal, setShowTaskModal] = useState(false);
  const [showProposalModal, setShowProposalModal] = useState(false);
  const [showWorkRequestModal, setShowWorkRequestModal] = useState(false);
  const [projects, setProjects] = useState([]);

  const fetchData = async () => {
    try {
      const res = await dashboardAPI.getTeamLead();
      if (res.data.success) {
        setData(res.data);
      }
      const projectResponse = await projectAPI.getAll();
      if (projectResponse.data?.success) setProjects(projectResponse.data.projects || []);
    } catch (err) {
      console.error('Failed to load team lead dashboard:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleUpdateStatus = async (taskId, newStatus) => {
    try {
      const res = await taskAPI.updateStatus(taskId, newStatus);
      if (res.data.success) {
        showToast(`Task status changed to ${newStatus}!`, 'success');
        fetchData();
      }
    } catch (err) {
      showToast(err.response?.data?.message || err.message, 'error');
    }
  };

  if (loading) {
    return (
      <div className="flex h-screen bg-light-surface-container-low dark:bg-dark-surface items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-4 border-light-primary border-t-transparent rounded-full animate-spin"></div>
          <span className="text-xs font-medium text-light-on-surface-variant">Loading Team Lead dashboard...</span>
        </div>
      </div>
    );
  }

  const availability = data?.availability || [];
  const tasks = data?.tasks || [];
  const timesheetReviews = data?.timesheetReviews || [];

  return (
    <div className="flex min-h-screen lg:h-screen bg-light-surface-container-low dark:bg-dark-surface lg:overflow-hidden">
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0 lg:h-full lg:overflow-hidden">
        <Navbar onOpenAddEmployee={() => setShowTaskModal(true)} />

        <main className="p-4 lg:p-8 flex flex-col gap-6 max-w-[1440px] w-full mx-auto flex-1 min-h-0 lg:overflow-y-auto">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-headline text-xl lg:text-2xl font-bold text-light-on-surface dark:text-dark-on-surface">
                  {user?.squad || 'Team Lead Dashboard'}
                </h1>
                <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-success-container text-on-success-container">
                  Team Lead Portal
                </span>
                <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-light-primary-container text-light-on-primary-container">
                  {data?.sprint || 'Sprint 24'} ({data?.daysLeftInSprint || 4} days left)
                </span>
              </div>
              <p className="text-xs lg:text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Check who is available today, track sprint tasks, and review timesheets and leave requests.
              </p>
            </div>

            <div className="flex flex-wrap gap-2 self-start sm:self-auto">
              <button
                onClick={() => setShowProposalModal(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-light-outline text-xs font-semibold hover:bg-light-surface-container"
              >
                <span className="material-symbols-outlined text-[16px]">lightbulb</span>
                <span>Propose Project</span>
              </button>
              <button
                onClick={() => setShowWorkRequestModal(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-light-outline text-xs font-semibold hover:bg-light-surface-container"
              >
                WFH / Overtime
              </button>
              <button
                onClick={() => setShowTaskModal(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-light-primary text-white text-xs font-semibold hover:opacity-90 shadow-sm"
              >
                <span className="material-symbols-outlined text-[16px]">add_task</span>
                <span>Assign Task</span>
              </button>
            </div>
          </div>

          <div className="bg-light-surface dark:bg-dark-surface-container-low rounded-lg border border-light-outline-variant dark:border-dark-outline shadow-sm p-5 flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h2 className="font-headline font-semibold text-sm">My Project Proposals</h2>
              <span className="text-xs text-light-on-surface-variant">{projects.length} projects</span>
            </div>
            {projects.length === 0 ? (
              <p className="py-4 text-center text-xs text-light-on-surface-variant">Submit a project proposal for your manager to review.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {projects.map(project => (
                  <div key={project._id} className="p-3 rounded-md border border-light-outline-variant dark:border-dark-outline text-xs">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-semibold">{project.title}</p>
                        <p className="mt-1 text-[11px] text-light-on-surface-variant">{project.description || 'No proposal details provided.'}</p>
                      </div>
                      <span className={`shrink-0 rounded-full px-2 py-1 text-[10px] font-semibold ${project.status === 'ACTIVE' ? 'bg-success-container text-on-success-container' : project.status === 'REJECTED' ? 'bg-error-container text-on-error-container' : 'bg-gold-container text-on-gold-container'}`}>
                        {project.status}
                      </span>
                    </div>
                    <p className="mt-2 text-[10px] text-light-on-surface-variant">
                      {project.sprintName ? `${project.sprintName} · ` : ''}{project.dueDate ? `Due ${project.dueDate}` : 'No deadline'}
                      {project.reviewComment ? ` · Manager: ${project.reviewComment}` : ''}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Daily Availability & Sprint 24 Progress matching Stitch 6_team_lead_dashboard.html */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Daily Team Availability */}
            <div className="bg-light-surface dark:bg-dark-surface-container-low rounded-lg border border-light-outline-variant dark:border-dark-outline shadow-sm p-5 flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-[20px] text-light-primary">group_work</span>
                  <h2 className="font-headline font-semibold text-sm">Daily Team Availability</h2>
                </div>
                <span className="text-xs text-light-on-surface-variant">{new Date().toDateString()}</span>
              </div>

              <div className="flex flex-col divide-y divide-light-outline-variant dark:divide-dark-outline">
                {availability.map((m) => (
                  <div key={m._id} className="py-2.5 flex items-center justify-between text-xs">
                    <div className="flex items-center gap-3">
                      <Avatar src={m.avatar} name={m.name} size="sm" />
                      <div className="flex flex-col">
                        <span className="font-semibold text-light-on-surface dark:text-dark-on-surface">{m.name}</span>
                        <span className="text-[11px] text-light-on-surface-variant">{m.role}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                        m.status === 'On Leave'
                          ? 'bg-warning-container text-on-warning-container'
                          : (m.status === 'Working Remote' ? 'bg-info-container text-on-info-container' : 'bg-success-container text-on-success-container')
                      }`}>
                        {m.status}
                      </span>
                      {m.checkInTime && (
                        <span className="text-[10px] text-light-on-surface-variant font-mono">
                          {m.checkInTime}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Sprint 24 Progress */}
            <div className="bg-light-surface dark:bg-dark-surface-container-low rounded-lg border border-light-outline-variant dark:border-dark-outline shadow-sm p-5 flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-[20px] text-light-primary">task_alt</span>
                  <h2 className="font-headline font-semibold text-sm">Sprint 24 Progress</h2>
                </div>
                <span className="text-xs font-semibold text-light-primary">{tasks.length} Active Tasks</span>
              </div>

              <div className="flex flex-col gap-2.5">
                {tasks.map((t) => (
                  <div key={t._id} className="p-3 rounded-md border border-light-outline-variant dark:border-dark-outline bg-light-surface-container-low dark:bg-dark-surface flex items-center justify-between gap-3 text-xs">
                    <div className="flex flex-col">
                      <span className="font-semibold text-light-on-surface dark:text-dark-on-surface">{t.title}</span>
                      <span className="text-[11px] text-light-on-surface-variant">Due: {t.dueDate} · Priority: {t.priority}</span>
                    </div>

                    <select
                      value={t.status === 'Completed' ? 'Done' : (t.status === 'To Do' ? 'Todo' : t.status)}
                      onChange={(e) => handleUpdateStatus(t._id, e.target.value)}
                      className={`h-7 px-2 rounded text-[11px] font-semibold border-0 cursor-pointer ${
                        t.status === 'Done'
                          ? 'bg-success text-white'
                          : (t.status === 'In Review' ? 'bg-gold text-white' : 'bg-light-primary text-white')
                      }`}
                    >
                      <option value="Todo">To Do</option>
                      <option value="In Progress">In Progress</option>
                      <option value="In Review">In Review</option>
                      <option value="Done">Completed</option>
                    </select>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Row 2: Timesheet & Leave Review */}
          <div className="bg-light-surface dark:bg-dark-surface-container-low rounded-lg border border-light-outline-variant dark:border-dark-outline shadow-sm p-5 flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-[20px] text-light-primary">schedule</span>
                <h2 className="font-headline font-semibold text-sm">Timesheet & Leave Review</h2>
              </div>
              <span className="text-xs text-light-on-surface-variant">Weekly submission</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {timesheetReviews.map((ts) => (
                <div key={ts.id} className="p-3.5 rounded-md border border-light-outline-variant dark:border-dark-outline bg-light-surface-container-low dark:bg-dark-surface flex items-center justify-between text-xs">
                  <div className="flex flex-col">
                    <span className="font-semibold">{ts.name} · Weekly Timesheet</span>
                    <span className="text-[11px] text-light-on-surface-variant">{ts.hours} logged ({ts.period})</span>
                  </div>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-success-container text-on-success-container">
                    {ts.status}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </main>
      </div>

      <AssignTaskModal
        isOpen={showTaskModal}
        onClose={() => setShowTaskModal(false)}
        onSuccess={fetchData}
        members={availability}
        projects={projects}
      />
      <ProjectProposalModal
        isOpen={showProposalModal}
        onClose={() => setShowProposalModal(false)}
        onSuccess={fetchData}
      />
      <WorkRequestModal
        isOpen={showWorkRequestModal}
        onClose={() => setShowWorkRequestModal(false)}
        onSuccess={fetchData}
      />
    </div>
  );
};

export default TeamLeadDashboard;
