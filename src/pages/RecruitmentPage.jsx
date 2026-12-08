import React, { useState, useEffect, useMemo } from 'react';
import Navbar from '../components/Navbar';
import Sidebar from '../components/Sidebar';
import DatePicker from '../components/DatePicker';
import { recruitmentAPI, departmentAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';

const RecruitmentPage = () => {
  const { showToast, user } = useAuth();
  const [jobs, setJobs] = useState([]);
  const [applicants, setApplicants] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);

  // Modal States
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [viewModalOpen, setViewModalOpen] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [importJsonText, setImportJsonText] = useState('');
  const [importing, setImporting] = useState(false);
  const [activeJob, setActiveJob] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [actionId, setActionId] = useState(null);

  const [formJob, setFormJob] = useState({
    title: '',
    department: 'Engineering',
    location: 'HQ · In-Office',
    type: 'Full-Time',
    experience: '3+ Years',
    openPositions: 1,
    status: 'Active',
    description: '',
    requirements: '',
    skills: '',
    salaryRange: '$90k - $140k',
    deadline: ''
  });

  const canManage = ['ADMIN', 'HR', 'HR ADMIN', 'HR_ADMIN'].includes((user?.role || '').toUpperCase());
  const isAdmin = ['ADMIN', 'Admin'].includes(user?.role || '');

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const [jobsRes, appsRes, deptRes] = await Promise.all([
        recruitmentAPI.getJobs(),
        recruitmentAPI.getApplicants(),
        departmentAPI.getAll().catch(() => ({ data: { departments: [] } }))
      ]);

      if (jobsRes.data?.success) setJobs(jobsRes.data.jobs || []);
      if (appsRes.data?.success) setApplicants(appsRes.data.applicants || []);
      if (deptRes.data?.success) setDepartments(deptRes.data.departments || []);
    } catch (err) {
      console.error(err);
      showToast(err.response?.data?.message || err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      setImportJsonText(event.target.result || '');
      showToast(`Loaded ${file.name}. Review and click "Import Job Postings".`, 'info');
    };
    reader.readAsText(file);
  };

  const handleBulkImportJobs = async (e) => {
    e.preventDefault();
    if (!importJsonText.trim()) {
      showToast('Please provide job posting records to import.', 'error');
      return;
    }

    let records = [];
    try {
      if (importJsonText.trim().startsWith('[')) {
        records = JSON.parse(importJsonText);
      } else {
        const lines = importJsonText.trim().split('\n').map(l => l.trim()).filter(Boolean);
        if (lines.length > 1) {
          const headers = lines[0].split(',').map(h => h.trim().replace(/^["']|["']$/g, ''));
          for (let i = 1; i < lines.length; i++) {
            const values = lines[i].split(',').map(v => v.trim().replace(/^["']|["']$/g, ''));
            const obj = {};
            headers.forEach((h, idx) => {
              obj[h] = values[idx] || '';
            });
            records.push(obj);
          }
        } else {
          showToast('Invalid CSV format. Please include header row and data rows.', 'error');
          return;
        }
      }
    } catch {
      showToast('Could not parse input. Please ensure it is a valid JSON array or CSV.', 'error');
      return;
    }

    if (!Array.isArray(records) || records.length === 0) {
      showToast('No job records found to import.', 'error');
      return;
    }

    setImporting(true);
    try {
      const res = await recruitmentAPI.bulkImportJobs({ jobs: records });
      if (res.data?.success) {
        showToast(res.data.message || `Successfully imported ${res.data.count || records.length} job postings!`, 'success');
        setShowImportModal(false);
        setImportJsonText('');
        await loadData();
      }
    } catch (err) {
      showToast(err.response?.data?.message || err.message, 'error');
    } finally {
      setImporting(false);
    }
  };

  const handleOpenCreate = () => {
    setFormJob({
      title: '',
      department: departments[0]?.name || 'Engineering',
      location: 'HQ · In-Office',
      type: 'Full-Time',
      experience: '3+ Years',
      openPositions: 1,
      status: 'Active',
      description: '',
      requirements: '',
      skills: '',
      salaryRange: '$90k - $140k',
      deadline: ''
    });
    setCreateModalOpen(true);
  };

  const handleOpenEdit = (job) => {
    setActiveJob(job);
    setFormJob({
      _id: job._id,
      title: job.title || '',
      department: job.department || 'Engineering',
      location: job.location || 'HQ · In-Office',
      type: job.type || 'Full-Time',
      experience: job.experience || '3+ Years',
      openPositions: job.openPositions || 1,
      status: job.status || 'Active',
      description: job.description || '',
      requirements: Array.isArray(job.requirements) ? job.requirements.join(', ') : (job.requirements || ''),
      skills: Array.isArray(job.skills) ? job.skills.join(', ') : (job.skills || ''),
      salaryRange: job.salaryRange || '$90k - $140k',
      deadline: job.deadline || ''
    });
    setEditModalOpen(true);
  };

  const handleOpenView = (job) => {
    setActiveJob(job);
    setViewModalOpen(true);
  };

  const handleCreateJob = async (e) => {
    e.preventDefault();
    if (!formJob.title.trim()) return;
    setSubmitting(true);
    try {
      const payload = {
        ...formJob,
        requirements: formJob.requirements ? formJob.requirements.split(',').map(s => s.trim()).filter(Boolean) : [],
        skills: formJob.skills ? formJob.skills.split(',').map(s => s.trim()).filter(Boolean) : []
      };
      const res = await recruitmentAPI.createJob(payload);
      if (res.data?.success) {
        showToast(`Job posting "${formJob.title}" created.`, 'success');
        setCreateModalOpen(false);
        loadData();
      }
    } catch (err) {
      showToast(err.response?.data?.message || err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateJob = async (e) => {
    e.preventDefault();
    if (!formJob.title.trim() || !formJob._id) return;
    setSubmitting(true);
    try {
      const payload = {
        ...formJob,
        requirements: formJob.requirements ? formJob.requirements.split(',').map(s => s.trim()).filter(Boolean) : [],
        skills: formJob.skills ? formJob.skills.split(',').map(s => s.trim()).filter(Boolean) : []
      };
      const res = await recruitmentAPI.updateJob(formJob._id, payload);
      if (res.data?.success) {
        showToast(`Job posting "${formJob.title}" updated successfully.`, 'success');
        setEditModalOpen(false);
        setActiveJob(null);
        loadData();
      }
    } catch (err) {
      showToast(err.response?.data?.message || err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleJobStatus = async (job) => {
    setActionId(job._id);
    try {
      const res = await recruitmentAPI.toggleJobStatus(job._id);
      if (res.data?.success) {
        showToast(`Job "${job.title}" is now ${res.data.job.status}.`, 'success');
        loadData();
      }
    } catch (err) {
      showToast(err.response?.data?.message || err.message, 'error');
    } finally {
      setActionId(null);
    }
  };

  const handleDeleteJob = async (job) => {
    if (!window.confirm(`Permanently delete job posting "${job.title}"?`)) return;
    setActionId(job._id);
    try {
      const res = await recruitmentAPI.deleteJob(job._id);
      if (res.data?.success) {
        showToast(`Job "${job.title}" deleted.`, 'success');
        loadData();
      }
    } catch (err) {
      showToast(err.response?.data?.message || err.message, 'error');
    } finally {
      setActionId(null);
    }
  };

  const activeJobs = jobs.filter(j => j.status === 'Active');
  const closedJobs = jobs.filter(j => j.status === 'Closed');

  // KPI Calculations from live database state
  const totalOpenings = jobs.length;
  const totalApplicants = useMemo(() => {
    if (applicants && applicants.length > 0) return applicants.length;
    return jobs.reduce((sum, j) => sum + (j.applicationsCount || 0), 0);
  }, [applicants, jobs]);
  const activeOpenings = activeJobs.length;

  // Recruitment Date & Position Filtering
  const [recruitmentFilterDate, setRecruitmentFilterDate] = useState('');
  const [recruitmentFilterMeta, setRecruitmentFilterMeta] = useState(null);
  const [selectedPosition, setSelectedPosition] = useState('All');

  const positionOptions = useMemo(() => {
    const set = new Set();
    jobs.forEach(j => {
      if (j.title) set.add(j.title.trim());
    });
    return ['All', ...Array.from(set)];
  }, [jobs]);

  const handleRecruitmentDateChange = (dateStr, meta) => {
    setRecruitmentFilterDate(dateStr);
    setRecruitmentFilterMeta(meta);
  };

  const displayedJobs = useMemo(() => {
    return jobs.filter(j => {
      // 1. Position Filter
      if (selectedPosition !== 'All' && j.title !== selectedPosition) {
        return false;
      }

      // 2. Date Filter
      if (recruitmentFilterDate && recruitmentFilterMeta?.isoDate) {
        const targetIso = recruitmentFilterMeta.isoDate;
        const targetMonth = String(recruitmentFilterMeta.month).padStart(2, '0');
        const targetYear = String(recruitmentFilterMeta.year);
        const matchesDate = (j.deadline && (j.deadline.startsWith(targetIso) || j.deadline.startsWith(`${targetYear}-${targetMonth}`))) ||
                            (j.createdAt && j.createdAt.startsWith(targetIso)) ||
                            (j.publishedDate && j.publishedDate.includes(String(recruitmentFilterMeta.year)));
        if (!matchesDate) return false;
      }
      return true;
    });
  }, [jobs, selectedPosition, recruitmentFilterDate, recruitmentFilterMeta]);

  const displayedApplicants = useMemo(() => {
    if (selectedPosition === 'All') return applicants;
    return applicants.filter(a => {
      if (a.jobTitle && a.jobTitle.toLowerCase() === selectedPosition.toLowerCase()) return true;
      const matchedJob = jobs.find(j => String(j._id) === String(a.jobId));
      return matchedJob && matchedJob.title.toLowerCase() === selectedPosition.toLowerCase();
    });
  }, [applicants, selectedPosition, jobs]);

  return (
    <div className="flex min-h-screen lg:h-screen bg-slate-50 dark:bg-slate-950 font-sans lg:overflow-hidden">
      <Sidebar mobileOpen={mobileOpen} setMobileOpen={setMobileOpen} />
      <div className="flex-1 flex flex-col min-w-0 lg:h-full lg:overflow-hidden">
        <Navbar
          breadcrumb="AI Samrat / Recruitment & Onboarding"
          onToggleMobileMenu={() => setMobileOpen(prev => !prev)}
        />

        <main className="p-6 lg:p-10 flex flex-col gap-6 max-w-7xl w-full mx-auto flex-1 min-h-0 lg:overflow-y-auto">
          {/* Header */}
          <div className="border-b border-slate-200/80 dark:border-slate-800 pb-4">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              Recruitment & Open Requisitions
            </h1>
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-1 block">
              {activeJobs.length} Active Postings · {closedJobs.length} Closed · {totalApplicants} Total Applicants
            </span>
          </div>

          {/* KPI Cards: Total Job Openings, Total Applicants, Active Openings */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
            <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-6 shadow-sm flex flex-col gap-1.5">
              <span className="text-xs text-slate-500 font-medium">Total Job Openings</span>
              <p className="text-3xl font-bold text-slate-900 dark:text-white tracking-tight">{totalOpenings}</p>
              <span className="text-xs font-semibold text-blue-600 dark:text-blue-400 mt-1">Positions configured</span>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-6 shadow-sm flex flex-col gap-1.5">
              <span className="text-xs text-slate-500 font-medium">Total Applicants</span>
              <p className="text-3xl font-bold text-slate-900 dark:text-white tracking-tight">{totalApplicants}</p>
              <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 mt-1">Candidate funnel</span>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-6 shadow-sm flex flex-col gap-1.5">
              <span className="text-xs text-slate-500 font-medium">Active Openings</span>
              <p className="text-3xl font-bold text-slate-900 dark:text-white tracking-tight">{activeOpenings}</p>
              <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 mt-1">Open for applications</span>
            </div>
          </div>

          {/* Action & Filter Bar: Position & Calendar on Left, Import/Post on Right */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 flex-wrap">
            <div className="flex items-center gap-3 flex-wrap">
              {/* Position Filter Dropdown */}
              <div className="flex items-center gap-1.5 text-xs">
                <span className="text-slate-500 dark:text-slate-400 font-medium">Position:</span>
                <select
                  value={selectedPosition}
                  onChange={(e) => setSelectedPosition(e.target.value)}
                  className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-200 focus:outline-none cursor-pointer"
                >
                  <option value="All">All Positions</option>
                  {positionOptions.filter(p => p !== 'All').map(pos => (
                    <option key={pos} value={pos}>{pos}</option>
                  ))}
                </select>
              </div>

              {/* Date Filter */}
              <div className="flex items-center gap-1.5 text-xs">
                <span className="text-slate-500 dark:text-slate-400 font-medium">Date:</span>
                <DatePicker
                  selectedDate={recruitmentFilterDate}
                  onDateChange={handleRecruitmentDateChange}
                  placeholder="DD-MM-YYYY"
                  align="left"
                />
                {recruitmentFilterDate && (
                  <button
                    type="button"
                    onClick={() => handleRecruitmentDateChange('', null)}
                    className="text-xs text-blue-600 dark:text-blue-400 hover:underline font-semibold cursor-pointer px-1"
                    title="Clear date filter"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>

            {canManage && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowImportModal(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold shadow-sm transition-all cursor-pointer"
                  title="Import job postings via CSV or JSON"
                >
                  <span className="material-symbols-outlined text-[16px] text-emerald-600">upload_file</span>
                  <span>Import</span>
                </button>
                <button
                  onClick={handleOpenCreate}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-md shadow-blue-600/20 transition-all cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[16px]">add</span>
                  <span>Post New Job</span>
                </button>
              </div>
            )}
          </div>

          {loading ? (
            <div className="flex items-center justify-center p-12 text-slate-400 text-xs">
              <span className="inline-block w-5 h-5 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mr-2"></span>
              Loading recruitment postings...
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Left 2 Cols: Job Postings List */}
              <div className="lg:col-span-2 flex flex-col gap-4">
                <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-6 shadow-sm flex flex-col gap-4">
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold text-base text-slate-900 dark:text-white">
                      Job Postings
                    </h3>
                    <span className="text-xs text-slate-400">
                      {displayedJobs.length} Positions Configured {recruitmentFilterDate ? `(Filtered)` : ''}
                    </span>
                  </div>

                  {displayedJobs.length === 0 ? (
                    <div className="py-8 text-center flex flex-col items-center gap-2">
                      <p className="text-xs text-slate-400">
                        {recruitmentFilterDate
                          ? `No job postings found matching date ${recruitmentFilterDate}.`
                          : 'No job postings created yet.'}
                      </p>
                      {recruitmentFilterDate && (
                        <button
                          type="button"
                          onClick={() => handleRecruitmentDateChange('', null)}
                          className="text-xs text-blue-600 dark:text-blue-400 font-semibold underline cursor-pointer"
                        >
                          Clear Filter
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="flex flex-col divide-y divide-slate-100 dark:divide-slate-800/80">
                      {displayedJobs.map((job) => {
                        const isClosed = job.status === 'Closed';
                        const isWorking = actionId === job._id;
                        const count = job.applicationsCount !== undefined ? job.applicationsCount : applicants.filter(a => String(a.jobId) === String(job._id)).length;
                        const pubDate = job.publishedDate || (job.createdAt ? new Date(job.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : 'Recent');

                        return (
                          <div key={job._id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                            <div className="flex flex-col">
                              <div className="flex items-center gap-2">
                                <span className="font-bold text-sm text-slate-900 dark:text-white">
                                  {job.title}
                                </span>
                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase ${
                                  isClosed
                                    ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300'
                                    : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                                }`}>
                                  {job.status}
                                </span>
                              </div>
                              <span className="text-[11px] text-slate-400 mt-1">
                                {job.department} · {job.type} · {job.location} · {count} Applicants · {job.openPositions} Open · Published: {pubDate}
                              </span>
                              {job.salaryRange && (
                                <span className="text-[11px] text-slate-500 font-medium mt-0.5">
                                  Budget: {job.salaryRange} {job.deadline ? `· Deadline: ${job.deadline}` : ''}
                                </span>
                              )}
                            </div>

                            {/* Action Buttons */}
                            <div className="flex items-center gap-1.5 self-start sm:self-center">
                              <button
                                onClick={() => handleOpenView(job)}
                                className="px-2.5 py-1 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 font-medium"
                              >
                                View
                              </button>
                              {canManage && (
                                <>
                                  <button
                                    onClick={() => handleOpenEdit(job)}
                                    className="px-2.5 py-1 rounded-lg text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 font-medium"
                                  >
                                    Edit
                                  </button>
                                  <button
                                    onClick={() => handleToggleJobStatus(job)}
                                    disabled={isWorking}
                                    className={`px-2.5 py-1 rounded-lg font-medium ${
                                      isClosed
                                        ? 'text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40'
                                        : 'text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/40'
                                    }`}
                                  >
                                    {isClosed ? 'Reactivate' : 'Close'}
                                  </button>
                                  {isAdmin && (
                                    <button
                                      onClick={() => handleDeleteJob(job)}
                                      disabled={isWorking}
                                      className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                                      title="Delete job"
                                    >
                                      <span className="material-symbols-outlined text-[16px]">delete</span>
                                    </button>
                                  )}
                                </>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {/* Right Col: Candidate Pipeline Snapshot */}
              <div className="flex flex-col gap-6">
                <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-6 shadow-sm flex flex-col gap-4">
                  <h3 className="font-bold text-base text-slate-900 dark:text-white">
                    Applicant Pipeline {selectedPosition !== 'All' ? `(${selectedPosition})` : ''}
                  </h3>

                  {displayedApplicants.length === 0 ? (
                    <p className="text-xs text-slate-400 py-4 text-center">
                      {selectedPosition !== 'All'
                        ? `No applicants found for position "${selectedPosition}".`
                        : 'No applicants in candidate funnel.'}
                    </p>
                  ) : (
                    <div className="flex flex-col divide-y divide-slate-100 dark:divide-slate-800/80">
                      {displayedApplicants.slice(0, 6).map((app, i) => (
                        <div key={i} className="py-3 flex items-center justify-between text-xs">
                          <div className="flex flex-col">
                            <span className="font-bold text-slate-900 dark:text-white">{app.name}</span>
                            <span className="text-[11px] text-slate-400">{app.jobTitle || 'Applicant'}</span>
                          </div>
                          <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                            app.stage === 'Offer' || app.stage === 'Hired'
                              ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                              : app.stage === 'Interview'
                              ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300'
                              : 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300'
                          }`}>
                            {app.stage}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Create Job Modal */}
      {createModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl p-6 flex flex-col gap-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
              <h3 className="font-bold text-sm text-slate-900 dark:text-white">Create New Job Posting</h3>
              <button onClick={() => setCreateModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>

            <form onSubmit={handleCreateJob} className="flex flex-col gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Job Title *
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={formJob.title}
                  onChange={(e) => setFormJob({ ...formJob, title: e.target.value })}
                  placeholder="e.g. Senior Full Stack Engineer"
                  className="w-full h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Department
                  </label>
                  <select
                    value={formJob.department}
                    onChange={(e) => setFormJob({ ...formJob, department: e.target.value })}
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                  >
                    {departments.length > 0 ? (
                      departments.map(d => (
                        <option key={d._id || d.name} value={d.name}>{d.name}</option>
                      ))
                    ) : (
                      <>
                        <option value="Engineering">Engineering</option>
                        <option value="Design">Design</option>
                        <option value="QA & Cloud">QA & Cloud</option>
                        <option value="Marketing">Marketing</option>
                        <option value="Sales">Sales</option>
                      </>
                    )}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Employment Type
                  </label>
                  <select
                    value={formJob.type}
                    onChange={(e) => setFormJob({ ...formJob, type: e.target.value })}
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                  >
                    <option value="Full-Time">Full-Time</option>
                    <option value="Part-Time">Part-Time</option>
                    <option value="Contract">Contract</option>
                    <option value="Internship">Internship</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Location
                  </label>
                  <input
                    type="text"
                    value={formJob.location}
                    onChange={(e) => setFormJob({ ...formJob, location: e.target.value })}
                    placeholder="e.g. HQ · In-Office or Remote"
                    className="w-full h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Experience Requirement
                  </label>
                  <input
                    type="text"
                    value={formJob.experience}
                    onChange={(e) => setFormJob({ ...formJob, experience: e.target.value })}
                    placeholder="e.g. 3+ Years"
                    className="w-full h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Open Positions
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={formJob.openPositions}
                    onChange={(e) => setFormJob({ ...formJob, openPositions: e.target.value })}
                    className="w-full h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Salary Range
                  </label>
                  <input
                    type="text"
                    value={formJob.salaryRange}
                    onChange={(e) => setFormJob({ ...formJob, salaryRange: e.target.value })}
                    placeholder="e.g. $90k - $130k"
                    className="w-full h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Deadline
                  </label>
                  <input
                    type="date"
                    value={formJob.deadline}
                    onChange={(e) => setFormJob({ ...formJob, deadline: e.target.value })}
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Required Skills (comma separated)
                </label>
                <input
                  type="text"
                  value={formJob.skills}
                  onChange={(e) => setFormJob({ ...formJob, skills: e.target.value })}
                  placeholder="e.g. React, Node.js, TypeScript, SQL"
                  className="w-full h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Job Description
                </label>
                <textarea
                  rows={3}
                  value={formJob.description}
                  onChange={(e) => setFormJob({ ...formJob, description: e.target.value })}
                  placeholder="Outline core responsibilities and deliverables..."
                  className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-600 resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setCreateModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-xl shadow-sm transition-colors disabled:opacity-50"
                >
                  {submitting ? 'Creating...' : 'Create Job Posting'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Job Modal */}
      {editModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl p-6 flex flex-col gap-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
              <h3 className="font-bold text-sm text-slate-900 dark:text-white">Edit Job Posting</h3>
              <button onClick={() => setEditModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>

            <form onSubmit={handleUpdateJob} className="flex flex-col gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Job Title *
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={formJob.title}
                  onChange={(e) => setFormJob({ ...formJob, title: e.target.value })}
                  className="w-full h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Department
                  </label>
                  <select
                    value={formJob.department}
                    onChange={(e) => setFormJob({ ...formJob, department: e.target.value })}
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                  >
                    {departments.length > 0 ? (
                      departments.map(d => (
                        <option key={d._id || d.name} value={d.name}>{d.name}</option>
                      ))
                    ) : (
                      <>
                        <option value="Engineering">Engineering</option>
                        <option value="Design">Design</option>
                        <option value="QA & Cloud">QA & Cloud</option>
                        <option value="Marketing">Marketing</option>
                        <option value="Sales">Sales</option>
                      </>
                    )}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Employment Type
                  </label>
                  <select
                    value={formJob.type}
                    onChange={(e) => setFormJob({ ...formJob, type: e.target.value })}
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                  >
                    <option value="Full-Time">Full-Time</option>
                    <option value="Part-Time">Part-Time</option>
                    <option value="Contract">Contract</option>
                    <option value="Internship">Internship</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Status
                  </label>
                  <select
                    value={formJob.status}
                    onChange={(e) => setFormJob({ ...formJob, status: e.target.value })}
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                  >
                    <option value="Active">Active</option>
                    <option value="Closed">Closed</option>
                    <option value="Draft">Draft</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Location
                  </label>
                  <input
                    type="text"
                    value={formJob.location}
                    onChange={(e) => setFormJob({ ...formJob, location: e.target.value })}
                    className="w-full h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Experience
                  </label>
                  <input
                    type="text"
                    value={formJob.experience}
                    onChange={(e) => setFormJob({ ...formJob, experience: e.target.value })}
                    className="w-full h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Open Positions
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={formJob.openPositions}
                    onChange={(e) => setFormJob({ ...formJob, openPositions: e.target.value })}
                    className="w-full h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Salary Range
                  </label>
                  <input
                    type="text"
                    value={formJob.salaryRange}
                    onChange={(e) => setFormJob({ ...formJob, salaryRange: e.target.value })}
                    className="w-full h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Deadline
                  </label>
                  <input
                    type="date"
                    value={formJob.deadline}
                    onChange={(e) => setFormJob({ ...formJob, deadline: e.target.value })}
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Required Skills (comma separated)
                </label>
                <input
                  type="text"
                  value={formJob.skills}
                  onChange={(e) => setFormJob({ ...formJob, skills: e.target.value })}
                  className="w-full h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Job Description
                </label>
                <textarea
                  rows={3}
                  value={formJob.description}
                  onChange={(e) => setFormJob({ ...formJob, description: e.target.value })}
                  className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-600 resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setEditModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-xl shadow-sm transition-colors disabled:opacity-50"
                >
                  {submitting ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* View Job Modal */}
      {viewModalOpen && activeJob && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl p-6 flex flex-col gap-4">
            <div className="flex items-start justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h3 className="font-bold text-base text-slate-900 dark:text-white">{activeJob.title}</h3>
                <span className="text-xs text-slate-400 mt-0.5 block">
                  {activeJob.department} · {activeJob.type} · {activeJob.location}
                </span>
              </div>
              <button onClick={() => setViewModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>

            <div className="flex flex-col gap-3 text-xs">
              <div className="flex items-center justify-between py-1 border-b border-slate-100 dark:border-slate-800/80">
                <span className="text-slate-500">Status</span>
                <span className={`px-2 py-0.5 rounded font-semibold uppercase ${
                  activeJob.status === 'Closed' ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-700'
                }`}>
                  {activeJob.status}
                </span>
              </div>

              <div className="flex items-center justify-between py-1 border-b border-slate-100 dark:border-slate-800/80">
                <span className="text-slate-500">Compensation</span>
                <span className="font-semibold text-slate-900 dark:text-white">{activeJob.salaryRange || 'Competitive'}</span>
              </div>

              <div className="flex items-center justify-between py-1 border-b border-slate-100 dark:border-slate-800/80">
                <span className="text-slate-500">Experience Required</span>
                <span className="font-semibold text-slate-900 dark:text-white">{activeJob.experience || '3+ Years'}</span>
              </div>

              {activeJob.deadline && (
                <div className="flex items-center justify-between py-1 border-b border-slate-100 dark:border-slate-800/80">
                  <span className="text-slate-500">Application Deadline</span>
                  <span className="font-semibold text-slate-900 dark:text-white">{activeJob.deadline}</span>
                </div>
              )}

              {activeJob.description && (
                <div className="py-2">
                  <span className="text-slate-500 block mb-1 font-semibold">Description</span>
                  <p className="text-slate-700 dark:text-slate-300 leading-relaxed">{activeJob.description}</p>
                </div>
              )}

              {activeJob.skills && activeJob.skills.length > 0 && (
                <div className="py-2">
                  <span className="text-slate-500 block mb-1.5 font-semibold">Required Skills</span>
                  <div className="flex flex-wrap gap-1.5">
                    {activeJob.skills.map((skill, idx) => (
                      <span key={idx} className="px-2 py-0.5 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 rounded text-[11px] font-medium">
                        {skill}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                onClick={() => setViewModalOpen(false)}
                className="px-4 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 rounded-xl"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* IMPORT JOB POSTINGS MODAL */}
      {showImportModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col gap-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-[20px] text-emerald-600">upload_file</span>
                <h3 className="font-bold text-base text-slate-900 dark:text-white">Import Job Postings</h3>
              </div>
              <button
                onClick={() => setShowImportModal(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            <p className="text-xs text-slate-500 leading-relaxed">
              Upload a <strong>.csv</strong> or <strong>.json</strong> file, or paste formatted rows directly below.
              Headers supported: <code className="font-mono text-[11px] bg-slate-100 dark:bg-slate-800 px-1 py-0.5 rounded">title, department, location, type, openPositions, salaryRange, deadline</code>.
            </p>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Upload File (.csv / .json)
              </label>
              <input
                type="file"
                accept=".csv,text/csv,application/json"
                onChange={handleFileUpload}
                className="block w-full text-xs text-slate-500 file:mr-3 file:py-2 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-blue-50 file:text-blue-700 dark:file:bg-blue-950/40 dark:file:text-blue-300 hover:file:bg-blue-100 cursor-pointer"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Paste JSON or CSV Data
              </label>
              <textarea
                rows={6}
                value={importJsonText}
                onChange={(e) => setImportJsonText(e.target.value)}
                placeholder={`title,department,location,type,openPositions,salaryRange,deadline\nDevOps Engineer,Engineering,Remote,Full-Time,2,$100k - $140k,2026-12-31`}
                className="w-full font-mono text-xs p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setShowImportModal(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleBulkImportJobs}
                disabled={importing}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white flex items-center gap-1.5 disabled:opacity-50"
              >
                {importing ? (
                  <>
                    <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Importing...</span>
                  </>
                ) : (
                  <>
                    <span className="material-symbols-outlined text-[16px]">check</span>
                    <span>Import Job Postings</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default RecruitmentPage;
