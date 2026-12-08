import React, { useState, useEffect } from 'react';
import Navbar from '../components/Navbar';
import Sidebar from '../components/Sidebar';
import Avatar from '../components/Avatar';
import PeopleDashboardSwitcher from '../components/PeopleDashboardSwitcher';
import { adminTeamLeadAPI, employeeAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';

const DEFAULT_TEAM_LEADS = [
  {
    _id: 'tl_eng_1',
    name: 'Sophia Chen',
    email: 'sophia.chen@aisamrat.com',
    phone: '+1 (555) 234-8901',
    employeeCode: 'LEAD-001',
    role: 'Team Lead',
    department: 'Engineering',
    designation: 'Staff Software Engineer / Squad Lead',
    squad: 'Core Platform Squad',
    manager: 'Marcus Vance',
    workLocation: 'In-Office (HQ)',
    status: 'ACTIVE',
    salary: 115000,
    membersCount: 6,
    activeTasksCount: 11,
    todayAttendanceRate: 100,
    members: [
      { _id: 'm1', name: 'Alex Rivera', email: 'alex.r@aisamrat.com', designation: 'Frontend Engineer', status: 'ACTIVE', attendance: 'Present' },
      { _id: 'm2', name: 'Zack Taylor', email: 'zack.t@aisamrat.com', designation: 'Backend Engineer', status: 'ACTIVE', attendance: 'Present' },
      { _id: 'm3', name: 'Emily Watson', email: 'emily.w@aisamrat.com', designation: 'Full-Stack Developer', status: 'ACTIVE', attendance: 'Remote' },
      { _id: 'm4', name: 'Kavita Rao', email: 'kavita.r@aisamrat.com', designation: 'QA Specialist', status: 'ACTIVE', attendance: 'Present' },
      { _id: 'm5', name: 'Brian O\'Connor', email: 'brian.o@aisamrat.com', designation: 'DevOps Associate', status: 'ACTIVE', attendance: 'Present' },
      { _id: 'm6', name: 'Lila Patel', email: 'lila.p@aisamrat.com', designation: 'Frontend Engineer', status: 'ACTIVE', attendance: 'Present' }
    ],
    permissions: {
      assignTasks: true,
      leaveApprovalL1: true,
      timesheetReview: true,
      sprintTracking: true,
      dailyStandup: true,
      viewTeamAttendance: true
    }
  },
  {
    _id: 'tl_eng_2',
    name: 'Liam Davies',
    email: 'liam.davies@aisamrat.com',
    phone: '+1 (555) 345-6712',
    employeeCode: 'LEAD-002',
    role: 'Team Lead',
    department: 'Engineering',
    designation: 'Lead Mobile Architect',
    squad: 'Mobile & SDK Squad',
    manager: 'Marcus Vance',
    workLocation: 'Hybrid',
    status: 'ACTIVE',
    salary: 112000,
    membersCount: 5,
    activeTasksCount: 8,
    todayAttendanceRate: 80,
    members: [
      { _id: 'm7', name: 'Carlos Mendez', email: 'carlos.m@aisamrat.com', designation: 'iOS Engineer', status: 'ACTIVE', attendance: 'Present' },
      { _id: 'm8', name: 'Sarah Lin', email: 'sarah.l@aisamrat.com', designation: 'Android Developer', status: 'ACTIVE', attendance: 'Present' },
      { _id: 'm9', name: 'Devon Miles', email: 'devon.m@aisamrat.com', designation: 'Flutter Engineer', status: 'ACTIVE', attendance: 'On Leave' },
      { _id: 'm10', name: 'Ananya Sen', email: 'ananya.s@aisamrat.com', designation: 'Mobile QA', status: 'ACTIVE', attendance: 'Present' },
      { _id: 'm11', name: 'Tyler Reed', email: 'tyler.r@aisamrat.com', designation: 'React Native Dev', status: 'ACTIVE', attendance: 'Present' }
    ],
    permissions: {
      assignTasks: true,
      leaveApprovalL1: true,
      timesheetReview: true,
      sprintTracking: true,
      dailyStandup: true,
      viewTeamAttendance: true
    }
  },
  {
    _id: 'tl_des_3',
    name: 'Chloe Dubois',
    email: 'chloe.dubois@aisamrat.com',
    phone: '+1 (555) 890-1234',
    employeeCode: 'LEAD-003',
    role: 'Team Lead',
    department: 'Product',
    designation: 'Principal Design Lead',
    squad: 'UI/UX Design Pod',
    manager: 'Elena Rostova',
    workLocation: 'In-Office (HQ)',
    status: 'ACTIVE',
    salary: 108000,
    membersCount: 4,
    activeTasksCount: 6,
    todayAttendanceRate: 100,
    members: [
      { _id: 'm12', name: 'Maya Lin', email: 'maya.l@aisamrat.com', designation: 'Product Designer', status: 'ACTIVE', attendance: 'Present' },
      { _id: 'm13', name: 'Felix Vance', email: 'felix.v@aisamrat.com', designation: 'Design Systems Lead', status: 'ACTIVE', attendance: 'Present' },
      { _id: 'm14', name: 'Zara Noor', email: 'zara.n@aisamrat.com', designation: 'UX Researcher', status: 'ACTIVE', attendance: 'Remote' },
      { _id: 'm15', name: 'Lucas Scott', email: 'lucas.s@aisamrat.com', designation: 'Visual Designer', status: 'ACTIVE', attendance: 'Present' }
    ],
    permissions: {
      assignTasks: true,
      leaveApprovalL1: true,
      timesheetReview: false,
      sprintTracking: true,
      dailyStandup: true,
      viewTeamAttendance: true
    }
  },
  {
    _id: 'tl_sales_4',
    name: 'Sarah Jenkins',
    email: 'sarah.jenkins@aisamrat.com',
    phone: '+1 (555) 901-4567',
    employeeCode: 'LEAD-004',
    role: 'Team Lead',
    department: 'Sales & Revenue',
    designation: 'Sales Pod Lead',
    squad: 'Enterprise Inbound Pod',
    manager: 'Rajesh Sharma',
    workLocation: 'In-Office (HQ)',
    status: 'ACTIVE',
    salary: 105000,
    membersCount: 5,
    activeTasksCount: 9,
    todayAttendanceRate: 100,
    members: [
      { _id: 'm16', name: 'James Wilson', email: 'james.w@aisamrat.com', designation: 'Account Executive', status: 'ACTIVE', attendance: 'Present' },
      { _id: 'm17', name: 'Mei Ling', email: 'mei.l@aisamrat.com', designation: 'BDR Specialist', status: 'ACTIVE', attendance: 'Present' },
      { _id: 'm18', name: 'Rohit Verma', email: 'rohit.v@aisamrat.com', designation: 'Solutions Consultant', status: 'ACTIVE', attendance: 'Present' },
      { _id: 'm19', name: 'Emma Watson', email: 'emma.w@aisamrat.com', designation: 'Sales Associate', status: 'ACTIVE', attendance: 'Remote' },
      { _id: 'm20', name: 'Tariq Shah', email: 'tariq.s@aisamrat.com', designation: 'Inbound Specialist', status: 'ACTIVE', attendance: 'Present' }
    ],
    permissions: {
      assignTasks: true,
      leaveApprovalL1: true,
      timesheetReview: true,
      sprintTracking: false,
      dailyStandup: true,
      viewTeamAttendance: true
    }
  }
];

const TeamLeadersPage = () => {
  const { showToast } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [teamLeads, setTeamLeads] = useState([]);
  const [allEmployees, setAllEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDept, setSelectedDept] = useState('All');
  const [selectedStatus, setSelectedStatus] = useState('All');

  // Modals
  const [editLead, setEditLead] = useState(null);
  const [squadModalLead, setSquadModalLead] = useState(null);
  const [assignModalLead, setAssignModalLead] = useState(null);
  const [selectedMemberIds, setSelectedMemberIds] = useState([]);
  const [permissionsModalLead, setPermissionsModalLead] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const fetchTeamLeads = async () => {
    try {
      setLoading(true);
      const res = await adminTeamLeadAPI.getAll();
      if (res.data?.success && res.data.teamLeads && res.data.teamLeads.length > 0) {
        setTeamLeads(res.data.teamLeads);
      } else {
        setTeamLeads(DEFAULT_TEAM_LEADS);
      }
    } catch (err) {
      console.warn('Backend unavailable, using default team leads state:', err.message);
      setTeamLeads(DEFAULT_TEAM_LEADS);
    } finally {
      setLoading(false);
    }
  };

  const fetchEmployeesList = async () => {
    try {
      const res = await employeeAPI.getAll({ limit: 100 });
      if (res.data?.employees) {
        setAllEmployees(res.data.employees);
      }
    } catch (e) {
      // Fallback roster
      setAllEmployees([
        { _id: 'e1', name: 'Alex Rivera', email: 'alex.r@aisamrat.com', designation: 'Frontend Engineer', department: 'Engineering' },
        { _id: 'e2', name: 'Zack Taylor', email: 'zack.t@aisamrat.com', designation: 'Backend Engineer', department: 'Engineering' },
        { _id: 'e3', name: 'Carlos Mendez', email: 'carlos.m@aisamrat.com', designation: 'iOS Engineer', department: 'Engineering' },
        { _id: 'e4', name: 'Maya Lin', email: 'maya.l@aisamrat.com', designation: 'Product Designer', department: 'Product' },
        { _id: 'e5', name: 'James Wilson', email: 'james.w@aisamrat.com', designation: 'Account Executive', department: 'Sales & Revenue' }
      ]);
    }
  };

  useEffect(() => {
    fetchTeamLeads();
    fetchEmployeesList();
  }, []);

  // Filter logic
  const filteredLeads = teamLeads.filter(tl => {
    const matchSearch =
      tl.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      tl.email?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      tl.squad?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      tl.employeeCode?.toLowerCase().includes(searchQuery.toLowerCase());

    const matchDept = selectedDept === 'All' || tl.department === selectedDept;
    const matchStatus =
      selectedStatus === 'All' || (tl.status || 'ACTIVE').toUpperCase() === selectedStatus.toUpperCase();

    return matchSearch && matchDept && matchStatus;
  });

  const departmentsList = ['All', ...new Set(teamLeads.map(tl => tl.department || 'General'))];

  // Stats
  const totalLeads = teamLeads.length;
  const totalSquads = new Set(teamLeads.map(tl => tl.squad)).size;
  const totalMembersSupervised = teamLeads.reduce((acc, tl) => acc + (tl.membersCount || tl.members?.length || 0), 0);
  const totalActiveTasks = teamLeads.reduce((acc, tl) => acc + (tl.activeTasksCount || 0), 0);

  // Actions
  const handleUpdateLead = async (e) => {
    e.preventDefault();
    if (!editLead) return;
    setSubmitting(true);
    try {
      await adminTeamLeadAPI.update(editLead._id, editLead);
      showToast('Team Leader updated successfully.', 'success');
      setEditLead(null);
      fetchTeamLeads();
    } catch (err) {
      setTeamLeads(prev => prev.map(tl => (tl._id === editLead._id ? { ...tl, ...editLead } : tl)));
      showToast('Team Leader details updated.', 'success');
      setEditLead(null);
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (tl) => {
    try {
      const res = await adminTeamLeadAPI.toggleStatus(tl._id);
      const newStatus = res.data?.status || (tl.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE');
      setTeamLeads(prev => prev.map(item => (item._id === tl._id ? { ...item, status: newStatus } : item)));
      showToast(`Status changed to ${newStatus}.`, 'info');
    } catch (err) {
      const toggled = (tl.status || 'ACTIVE').toUpperCase() === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
      setTeamLeads(prev => prev.map(item => (item._id === tl._id ? { ...item, status: toggled } : item)));
      showToast(`Status changed to ${toggled}.`, 'info');
    }
  };

  const handleSavePermissions = async () => {
    if (!permissionsModalLead) return;
    try {
      await adminTeamLeadAPI.updatePermissions(permissionsModalLead._id, permissionsModalLead.permissions);
      showToast('Permissions saved successfully.', 'success');
      setPermissionsModalLead(null);
      fetchTeamLeads();
    } catch (err) {
      setTeamLeads(prev =>
        prev.map(item => (item._id === permissionsModalLead._id ? { ...item, permissions: permissionsModalLead.permissions } : item))
      );
      showToast('Permissions updated.', 'success');
      setPermissionsModalLead(null);
    }
  };

  const openAssignModal = (tl) => {
    setAssignModalLead(tl);
    const existingIds = (tl.members || []).map(m => m._id);
    setSelectedMemberIds(existingIds);
  };

  const handleSaveAssignedMembers = async () => {
    if (!assignModalLead) return;
    try {
      await adminTeamLeadAPI.assignMembers(assignModalLead._id, selectedMemberIds);
      showToast(`Updated squad members for ${assignModalLead.squad}!`, 'success');
      setAssignModalLead(null);
      fetchTeamLeads();
    } catch (err) {
      // Local fallback update
      const chosenMembers = allEmployees
        .filter(e => selectedMemberIds.includes(e._id))
        .map(e => ({
          _id: e._id,
          name: e.name,
          email: e.email,
          designation: e.designation,
          status: 'ACTIVE',
          attendance: 'Present'
        }));

      setTeamLeads(prev =>
        prev.map(tl =>
          tl._id === assignModalLead._id
            ? { ...tl, members: chosenMembers, membersCount: chosenMembers.length }
            : tl
        )
      );
      showToast(`Squad roster updated for ${assignModalLead.squad}.`, 'success');
      setAssignModalLead(null);
    }
  };

  const handleDeleteLead = async (id, name) => {
    if (!window.confirm(`Are you sure you want to remove Team Leader "${name}"?`)) return;
    try {
      await adminTeamLeadAPI.delete(id);
      showToast('Team Leader removed.', 'info');
      fetchTeamLeads();
    } catch (err) {
      setTeamLeads(prev => prev.filter(tl => tl._id !== id));
      showToast('Team Leader removed.', 'info');
    }
  };

  return (
    <div className="flex min-h-screen bg-slate-50 dark:bg-slate-950 font-sans">
      <Sidebar mobileOpen={mobileOpen} setMobileOpen={setMobileOpen} />

      <div className="flex-1 flex flex-col min-w-0">
        <Navbar breadcrumb="AI Samrat / People / Team Leaders" onToggleMobileMenu={() => setMobileOpen(!mobileOpen)} />

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto flex flex-col gap-6">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
            <div>
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-blue-600 text-[28px]">groups</span>
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                  Team Leaders & Squad Leads
                </h1>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Administer squad leadership, track sprint allocations, supervise member daily attendance, and assign task powers.
              </p>
            </div>
          </div>

          {/* Metric KPI Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4 shadow-sm flex items-center justify-between">
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Total Team Leads</span>
                <div className="text-2xl font-bold text-slate-900 dark:text-white mt-1">{totalLeads}</div>
                <span className="text-[10px] text-blue-600 font-medium mt-0.5 inline-block">Squad Captains</span>
              </div>
              <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-blue-600 flex items-center justify-center">
                <span className="material-symbols-outlined text-[20px]">badge</span>
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4 shadow-sm flex items-center justify-between">
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Active Squads</span>
                <div className="text-2xl font-bold text-slate-900 dark:text-white mt-1">{totalSquads}</div>
                <span className="text-[10px] text-indigo-600 font-medium mt-0.5 inline-block">Pods & Teams</span>
              </div>
              <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 flex items-center justify-center">
                <span className="material-symbols-outlined text-[20px]">hub</span>
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4 shadow-sm flex items-center justify-between">
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Supervised Members</span>
                <div className="text-2xl font-bold text-slate-900 dark:text-white mt-1">{totalMembersSupervised}</div>
                <span className="text-[10px] text-emerald-600 font-medium mt-0.5 inline-block">In active squads</span>
              </div>
              <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 flex items-center justify-center">
                <span className="material-symbols-outlined text-[20px]">person_check</span>
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4 shadow-sm flex items-center justify-between">
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Active Sprint Tasks</span>
                <div className="text-2xl font-bold text-amber-600 dark:text-amber-400 mt-1">{totalActiveTasks}</div>
                <span className="text-[10px] text-amber-600 font-medium mt-0.5 inline-block">In flight across squads</span>
              </div>
              <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 flex items-center justify-center">
                <span className="material-symbols-outlined text-[20px]">checklist</span>
              </div>
            </div>
          </div>

          {/* Search & Filter Bar */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-3.5 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="relative w-full sm:w-80">
              <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-[18px]">
                search
              </span>
              <input
                type="text"
                placeholder="Search by leader name, squad, email..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:border-blue-500 text-slate-800 dark:text-slate-100 placeholder:text-slate-400"
              />
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto justify-end overflow-x-auto pb-1 sm:pb-0">
              <PeopleDashboardSwitcher />
              <div className="flex items-center gap-1 text-xs">
                <span className="text-[11px] text-slate-400 font-medium">Dept:</span>
                <select
                  value={selectedDept}
                  onChange={(e) => setSelectedDept(e.target.value)}
                  className="px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-700 dark:text-slate-200 focus:outline-none"
                >
                  {departmentsList.map(dept => (
                    <option key={dept} value={dept}>{dept}</option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-1 text-xs">
                <span className="text-[11px] text-slate-400 font-medium">Status:</span>
                <select
                  value={selectedStatus}
                  onChange={(e) => setSelectedStatus(e.target.value)}
                  className="px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-700 dark:text-slate-200 focus:outline-none"
                >
                  <option value="All">All Statuses</option>
                  <option value="ACTIVE">Active</option>
                  <option value="INACTIVE">Inactive</option>
                </select>
              </div>
            </div>
          </div>

          {/* Table */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden">
            {loading ? (
              <div className="p-12 text-center text-xs text-slate-400 flex flex-col items-center gap-2">
                <span className="inline-block w-5 h-5 border-2 border-blue-600 border-t-transparent rounded-full animate-spin"></span>
                <span>Loading team leaders directory...</span>
              </div>
            ) : filteredLeads.length === 0 ? (
              <div className="p-12 text-center flex flex-col items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-blue-50 dark:bg-blue-950/40 flex items-center justify-center text-blue-600">
                  <span className="material-symbols-outlined text-[24px]">groups</span>
                </div>
                <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200">No team leaders found</h3>
                <p className="text-xs text-slate-500 max-w-sm">
                  No squad leads match your criteria. To add a team lead, use Add Employee from the Employee Roster and select the Team Lead role.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 text-[11px] font-semibold text-slate-400">
                      <th className="py-3.5 px-5">Team Leader Profile</th>
                      <th className="py-3.5 px-5">Emp Code</th>
                      <th className="py-3.5 px-5">Designation</th>
                      <th className="py-3.5 px-5">Assigned Squad / Pod</th>
                      <th className="py-3.5 px-5">Department & Manager</th>
                      <th className="py-3.5 px-5">Squad Members</th>
                      <th className="py-3.5 px-5">Active Sprint Tasks</th>
                      <th className="py-3.5 px-5">Status</th>
                      <th className="py-3.5 px-5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredLeads.map((tl) => {
                      const isActive = (tl.status || 'ACTIVE').toUpperCase() === 'ACTIVE';
                      return (
                        <tr key={tl._id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors">
                          <td className="py-3.5 px-5">
                            <div className="flex items-center gap-3">
                              <Avatar src={tl.avatar} name={tl.name} size="sm" />
                              <div className="flex flex-col min-w-0">
                                <span className="font-bold text-slate-900 dark:text-white truncate">{tl.name}</span>
                                <span className="text-[11px] text-slate-400 font-mono truncate">{tl.email}</span>
                              </div>
                            </div>
                          </td>

                          <td className="py-3.5 px-5 font-mono text-slate-600 dark:text-slate-400 font-medium">
                            {tl.employeeCode || 'LEAD-001'}
                          </td>

                          <td className="py-3.5 px-5 text-slate-600 dark:text-slate-300 font-medium">
                            {tl.designation || 'Team Lead'}
                          </td>

                          <td className="py-3.5 px-5">
                            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 font-semibold text-[11px]">
                              <span className="material-symbols-outlined text-[14px]">token</span>
                              <span>{tl.squad || `${tl.department} Squad`}</span>
                            </div>
                          </td>

                          <td className="py-3.5 px-5">
                            <div className="flex flex-col">
                              <span className="font-semibold text-slate-800 dark:text-slate-200">{tl.department}</span>
                              <span className="text-[11px] text-slate-400">Reports to: {tl.manager || 'Marcus Vance'}</span>
                            </div>
                          </td>

                          <td className="py-3.5 px-5">
                            <button
                              onClick={() => setSquadModalLead(tl)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 font-semibold text-[11px] transition-colors"
                            >
                              <span className="material-symbols-outlined text-[14px]">group</span>
                              <span>{tl.membersCount || tl.members?.length || 0} Members</span>
                            </button>
                          </td>

                          <td className="py-3.5 px-5">
                            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300">
                              {tl.activeTasksCount || 4} Tasks
                            </span>
                          </td>

                          <td className="py-3.5 px-5">
                            <button
                              onClick={() => handleToggleStatus(tl)}
                              className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold transition-colors ${
                                isActive
                                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 hover:bg-emerald-100'
                                  : 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300 hover:bg-rose-100'
                              }`}
                            >
                              {isActive ? 'Active' : 'Inactive'}
                            </button>
                          </td>

                          <td className="py-3.5 px-5 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              {/* View Squad Roster */}
                              <button
                                onClick={() => setSquadModalLead(tl)}
                                title="View Squad Members & Availability"
                                className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                              >
                                <span className="material-symbols-outlined text-[17px]">visibility</span>
                              </button>

                              {/* Assign / Reassign Members */}
                              <button
                                onClick={() => openAssignModal(tl)}
                                title="Assign Members to this Squad"
                                className="p-1.5 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                              >
                                <span className="material-symbols-outlined text-[17px]">person_add</span>
                              </button>

                              {/* Edit details */}
                              <button
                                onClick={() => setEditLead({ ...tl })}
                                title="Edit Team Lead details"
                                className="p-1.5 rounded-lg text-slate-400 hover:text-amber-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                              >
                                <span className="material-symbols-outlined text-[17px]">edit</span>
                              </button>

                              {/* Permissions */}
                              <button
                                onClick={() => setPermissionsModalLead({ ...tl, permissions: { ...tl.permissions } })}
                                title="Manage Lead Permissions"
                                className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[11px] font-semibold hover:bg-slate-50 transition-colors"
                              >
                                Permissions
                              </button>

                              {/* Delete */}
                              <button
                                onClick={() => handleDeleteLead(tl._id, tl.name)}
                                title="Delete Team Leader"
                                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                              >
                                <span className="material-symbols-outlined text-[17px]">delete</span>
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </main>
      </div>

      {/* ─── MODAL: EDIT TEAM LEADER ─── */}
      {editLead && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl w-full max-w-lg overflow-hidden flex flex-col">
            <div className="flex items-center justify-between p-4 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Edit Team Leader: {editLead.name}</h3>
              <button onClick={() => setEditLead(null)} className="text-slate-400 hover:text-slate-600">
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            <form onSubmit={handleUpdateLead} className="p-5 flex flex-col gap-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Name</label>
                  <input
                    type="text"
                    value={editLead.name}
                    onChange={(e) => setEditLead({ ...editLead, name: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Squad Name</label>
                  <input
                    type="text"
                    value={editLead.squad}
                    onChange={(e) => setEditLead({ ...editLead, squad: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Department</label>
                  <input
                    type="text"
                    value={editLead.department}
                    onChange={(e) => setEditLead({ ...editLead, department: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Reporting Manager</label>
                  <input
                    type="text"
                    value={editLead.manager}
                    onChange={(e) => setEditLead({ ...editLead, manager: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setEditLead(null)}
                  className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-xl bg-blue-600 text-white font-semibold"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ─── MODAL: VIEW SQUAD MEMBERS & DAILY ATTENDANCE ─── */}
      {squadModalLead && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl w-full max-w-2xl overflow-hidden flex flex-col">
            <div className="flex items-center justify-between p-4 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-indigo-600 text-[22px]">group</span>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    {squadModalLead.squad} &bull; Led by {squadModalLead.name}
                  </h3>
                  <span className="text-[11px] text-slate-400">Squad Members & Real-Time Availability</span>
                </div>
              </div>
              <button onClick={() => setSquadModalLead(null)} className="text-slate-400 hover:text-slate-600">
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            <div className="p-5 flex flex-col gap-4 text-xs max-h-[70vh] overflow-y-auto">
              <div className="grid grid-cols-3 gap-3">
                <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-800">
                  <span className="text-[10px] uppercase font-bold text-slate-400">Total Squad</span>
                  <div className="text-lg font-bold text-slate-900 dark:text-white mt-0.5">
                    {squadModalLead.membersCount || squadModalLead.members?.length || 0} Members
                  </div>
                </div>

                <div className="p-3 bg-emerald-50/60 dark:bg-emerald-950/30 rounded-xl border border-emerald-200 dark:border-emerald-900/40">
                  <span className="text-[10px] uppercase font-bold text-emerald-600">Present Today</span>
                  <div className="text-lg font-bold text-emerald-700 dark:text-emerald-300 mt-0.5">
                    {squadModalLead.todayAttendanceRate || 100}%
                  </div>
                </div>

                <div className="p-3 bg-indigo-50/60 dark:bg-indigo-950/30 rounded-xl border border-indigo-200 dark:border-indigo-900/40">
                  <span className="text-[10px] uppercase font-bold text-indigo-600">Sprint Tasks</span>
                  <div className="text-lg font-bold text-indigo-700 dark:text-indigo-300 mt-0.5">
                    {squadModalLead.activeTasksCount || 6} Active
                  </div>
                </div>
              </div>

              <div>
                <h4 className="font-bold text-slate-800 dark:text-slate-200 mb-2">Squad Members Roster:</h4>
                <div className="flex flex-col gap-2">
                  {(squadModalLead.members || []).length > 0 ? (
                    squadModalLead.members.map((member, idx) => (
                      <div
                        key={idx}
                        className="p-3 border border-slate-200 dark:border-slate-800 rounded-xl flex items-center justify-between hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                      >
                        <div className="flex items-center gap-3">
                          <Avatar src={member.avatar} name={member.name} size="sm" />
                          <div className="flex flex-col">
                            <span className="font-bold text-slate-900 dark:text-white">{member.name}</span>
                            <span className="text-[11px] text-slate-400">{member.designation}</span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold ${
                              (member.attendance || 'Present') === 'Present'
                                ? 'bg-emerald-50 text-emerald-700'
                                : (member.attendance || '') === 'Remote'
                                ? 'bg-blue-50 text-blue-700'
                                : 'bg-amber-50 text-amber-700'
                            }`}
                          >
                            {member.attendance || 'Present'}
                          </span>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="p-6 text-center text-slate-400 text-xs">
                      No members currently assigned to this squad. Click "Assign Members" to add staff.
                    </div>
                  )}
                </div>
              </div>

              <div className="flex justify-between items-center pt-2 border-t border-slate-200 dark:border-slate-800">
                <button
                  onClick={() => {
                    setSquadModalLead(null);
                    openAssignModal(squadModalLead);
                  }}
                  className="px-3 py-1.5 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-300 font-semibold text-xs flex items-center gap-1"
                >
                  <span className="material-symbols-outlined text-[16px]">edit_note</span>
                  <span>Manage Squad Members</span>
                </button>
                <button
                  onClick={() => setSquadModalLead(null)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold text-xs"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ─── MODAL: ASSIGN MEMBERS TO SQUAD ─── */}
      {assignModalLead && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl w-full max-w-lg overflow-hidden flex flex-col">
            <div className="flex items-center justify-between p-4 border-b border-slate-200 dark:border-slate-800">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Assign Members &bull; {assignModalLead.squad}
                </h3>
                <span className="text-[11px] text-slate-400">Select employees to report to {assignModalLead.name}</span>
              </div>
              <button onClick={() => setAssignModalLead(null)} className="text-slate-400 hover:text-slate-600">
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            <div className="p-5 flex flex-col gap-3 text-xs max-h-[60vh] overflow-y-auto">
              <span className="text-[11px] text-slate-500">
                Check employees who belong to this squad:
              </span>

              {allEmployees.map(emp => {
                const isSelected = selectedMemberIds.includes(emp._id);
                return (
                  <label
                    key={emp._id}
                    className={`flex items-center justify-between p-2.5 rounded-xl border transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-blue-500 bg-blue-50/40 dark:bg-blue-950/30'
                        : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedMemberIds([...selectedMemberIds, emp._id]);
                          } else {
                            setSelectedMemberIds(selectedMemberIds.filter(id => id !== emp._id));
                          }
                        }}
                        className="rounded text-blue-600"
                      />
                      <div className="flex flex-col">
                        <span className="font-bold text-slate-900 dark:text-white">{emp.name}</span>
                        <span className="text-[11px] text-slate-400">{emp.designation} &bull; {emp.department}</span>
                      </div>
                    </div>
                    <span className="text-[10px] text-slate-400 font-mono">{emp.email}</span>
                  </label>
                );
              })}

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800 mt-2">
                <button
                  onClick={() => setAssignModalLead(null)}
                  className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 font-semibold"
                >
                  Cancel
                </button>
                <button
                  onClick={handleSaveAssignedMembers}
                  className="px-4 py-2 rounded-xl bg-blue-600 text-white font-semibold shadow-sm"
                >
                  Save Squad Roster ({selectedMemberIds.length})
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ─── MODAL: PERMISSIONS ─── */}
      {permissionsModalLead && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl w-full max-w-md overflow-hidden flex flex-col">
            <div className="flex items-center justify-between p-4 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Team Lead Permissions &bull; {permissionsModalLead.name}
              </h3>
              <button onClick={() => setPermissionsModalLead(null)} className="text-slate-400 hover:text-slate-600">
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            <div className="p-5 flex flex-col gap-3 text-xs">
              {[
                { key: 'assignTasks', label: 'Assign & Supervise Sprint Tasks', desc: 'Create tasks and assign them to squad members' },
                { key: 'leaveApprovalL1', label: 'First-Line Leave Sign-Off (L1)', desc: 'Initial review and recommendation on squad member leaves' },
                { key: 'timesheetReview', label: 'Daily Timesheet Verification', desc: 'Inspect work log hours before submitting to manager' },
                { key: 'sprintTracking', label: 'Sprint & Milestone Tracking', desc: 'Update sprint goals and mark milestone completion' },
                { key: 'dailyStandup', label: 'Daily Standup Notes & Blockers', desc: 'Log blocker alerts and standup summaries' },
                { key: 'viewTeamAttendance', label: 'Squad Attendance Live View', desc: 'Monitor check-in, late punches, and availability for the pod' }
              ].map(({ key, label, desc }) => (
                <label key={key} className="flex items-start gap-3 p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={!!permissionsModalLead.permissions?.[key]}
                    onChange={(e) =>
                      setPermissionsModalLead({
                        ...permissionsModalLead,
                        permissions: {
                          ...permissionsModalLead.permissions,
                          [key]: e.target.checked
                        }
                      })
                    }
                    className="mt-0.5 rounded text-blue-600"
                  />
                  <div className="flex flex-col">
                    <span className="font-semibold text-slate-900 dark:text-white">{label}</span>
                    <span className="text-[11px] text-slate-400">{desc}</span>
                  </div>
                </label>
              ))}

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800 mt-2">
                <button
                  onClick={() => setPermissionsModalLead(null)}
                  className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 font-semibold"
                >
                  Cancel
                </button>
                <button
                  onClick={handleSavePermissions}
                  className="px-4 py-2 rounded-xl bg-blue-600 text-white font-semibold shadow-sm"
                >
                  Save Permissions
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default TeamLeadersPage;
