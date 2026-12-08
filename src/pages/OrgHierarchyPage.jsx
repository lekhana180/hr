import React, { useState, useEffect, useMemo, useCallback } from 'react';
import Navbar from '../components/Navbar';
import Sidebar from '../components/Sidebar';
import Avatar from '../components/Avatar';
import EmployeeDetailModal from '../components/EmployeeDetailModal';
import AddEmployeeModal from '../components/AddEmployeeModal';
import { employeeAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';

const getRoleBadgeStyle = (role = '') => {
  const upper = role.toUpperCase();
  if (upper.includes('SUPER') || upper === 'ADMIN') {
    return 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/40 dark:text-purple-300 dark:border-purple-800';
  }
  if (upper.includes('HR')) {
    return 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800';
  }
  if (upper.includes('MANAGER') || upper.includes('HEAD')) {
    return 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800';
  }
  if (upper.includes('LEAD')) {
    return 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800';
  }
  return 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700';
};

const getStatusBadgeStyle = (status = 'ACTIVE') => {
  const upper = String(status).toUpperCase();
  if (upper === 'ACTIVE') return 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300';
  if (upper === 'INACTIVE') return 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300';
  return 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300';
};

const formatRoleLabel = (role = 'EMPLOYEE') =>
  role
    .replace(/_/g, ' ')
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());

const SCOPE_LABELS = {
  FULL: { label: 'Full Organization', style: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800' },
  DEPARTMENT_TEAM: { label: 'Department & Team Scope', style: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800' },
  TEAM: { label: 'Team Scope', style: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800' },
  SELF_TEAM: { label: 'My Team (Read-Only)', style: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700' }
};

const nodeMatchesFilters = (node, filters) => {
  const { query, dept, location, status, managerId } = filters;
  const trimmedQuery = (query || '').trim().toLowerCase();
  const matchesDept = dept === 'ALL' || (node.department || 'General') === dept;
  const matchesLoc = location === 'ALL' || (node.workLocation || 'Unspecified') === location;
  const matchesStatus = status === 'ALL' || String(node.status || 'ACTIVE').toUpperCase() === status;
  const matchesManager = managerId === 'ALL' || String(node.managerId || '') === managerId || String(node._id) === managerId;

  if (!matchesDept || !matchesLoc || !matchesStatus || !matchesManager) return false;
  if (!trimmedQuery) return true;

  return (
    (node.name || '').toLowerCase().includes(trimmedQuery) ||
    (node.designation || '').toLowerCase().includes(trimmedQuery) ||
    (node.department || '').toLowerCase().includes(trimmedQuery) ||
    (node.employeeCode || '').toLowerCase().includes(trimmedQuery) ||
    (node.email || '').toLowerCase().includes(trimmedQuery) ||
    (node.managerName || '').toLowerCase().includes(trimmedQuery) ||
    (node.workLocation || '').toLowerCase().includes(trimmedQuery)
  );
};

const hasActiveFilters = (filters) =>
  Boolean((filters.query || '').trim()) ||
  filters.dept !== 'ALL' ||
  filters.location !== 'ALL' ||
  filters.status !== 'ALL' ||
  filters.managerId !== 'ALL';

const subtreeHasMatch = (node, filters) => {
  if (nodeMatchesFilters(node, filters)) return true;
  return (node.children || []).some((child) => subtreeHasMatch(child, filters));
};

const OrgChartNode = ({
  node,
  collapsedIds,
  onToggleCollapse,
  onSelectNode,
  selectedId,
  filters
}) => {
  const filtering = hasActiveFilters(filters);
  if (filtering && !subtreeHasMatch(node, filters)) {
    return null;
  }

  const allChildren = node.children || [];
  const visibleChildren = filtering
    ? allChildren.filter((child) => subtreeHasMatch(child, filters))
    : allChildren;
  const hasChildren = allChildren.length > 0;
  const isCollapsed = collapsedIds.has(node._id);
  const isSelected = selectedId === node._id;
  const isExactMatch = filtering && nodeMatchesFilters(node, filters);
  const isDimmed = filtering && !isExactMatch;

  return (
    <li className="relative flex flex-col items-center px-2.5">
      {/* Node Card */}
      <div
        role="button"
        tabIndex={0}
        onClick={() => onSelectNode(node)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onSelectNode(node);
          }
        }}
        className={`relative w-60 rounded-2xl border p-3.5 bg-white dark:bg-slate-900 shadow-sm transition-all cursor-pointer select-none ${
          isSelected
            ? 'border-blue-600 ring-2 ring-blue-600/25 shadow-md'
            : isExactMatch
              ? 'border-emerald-500 ring-2 ring-emerald-500/20'
              : 'border-slate-200 dark:border-slate-800 hover:border-blue-400 dark:hover:border-blue-600 hover:shadow-md'
        } ${isDimmed ? 'opacity-40' : 'opacity-100'}`}
      >
        <div className="flex items-start gap-2.5">
          <Avatar src={node.avatar} name={node.name} size="sm" />
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-1">
              <p className="text-xs font-bold text-slate-900 dark:text-white truncate" title={node.name}>
                {node.name}
              </p>
              {String(node.status || 'ACTIVE').toUpperCase() !== 'ACTIVE' && (
                <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${getStatusBadgeStyle(node.status)}`}>
                  {node.status}
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate" title={node.designation}>
              {node.designation || 'Staff'}
            </p>
            <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
              <span className={`px-1.5 py-0.5 rounded-md text-[10px] font-semibold border ${getRoleBadgeStyle(node.role)}`}>
                {formatRoleLabel(node.role)}
              </span>
              <span className="text-[10px] text-slate-400 truncate max-w-[100px]" title={node.department}>
                {node.department || 'General'}
              </span>
            </div>
          </div>
        </div>

        {/* Footer stats + collapse toggle */}
        <div className="mt-3 pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400">
          <span className="font-mono">{node.employeeCode || '—'}</span>
          {hasChildren ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleCollapse(node._id);
              }}
              aria-label={isCollapsed ? `Expand reports of ${node.name}` : `Collapse reports of ${node.name}`}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 font-semibold hover:bg-blue-100 dark:hover:bg-blue-900/50 transition-colors"
            >
              <span>
                {node.directReportsCount} direct
                {node.totalTeamCount > node.directReportsCount ? ` · ${node.totalTeamCount} team` : ''}
              </span>
              <span className="material-symbols-outlined text-[13px]">
                {isCollapsed ? 'expand_more' : 'expand_less'}
              </span>
            </button>
          ) : (
            <span className="text-slate-400">Individual</span>
          )}
        </div>
      </div>

      {/* Children Branch */}
      {visibleChildren.length > 0 && !isCollapsed && (
        <div className="flex flex-col items-center">
          <div className="w-px h-6 bg-slate-300 dark:bg-slate-700" />
          <ul className="relative flex items-start justify-center pt-0">
            {visibleChildren.map((child, idx) => {
              const isFirst = idx === 0;
              const isLast = idx === visibleChildren.length - 1;
              const isSingle = visibleChildren.length === 1;
              return (
                <div key={child._id} className="relative flex flex-col items-center">
                  {!isSingle && (
                    <div
                      className={`absolute top-0 h-px bg-slate-300 dark:bg-slate-700 ${
                        isFirst ? 'left-1/2 right-0' : isLast ? 'left-0 right-1/2' : 'left-0 right-0'
                      }`}
                    />
                  )}
                  <div className="w-px h-6 bg-slate-300 dark:bg-slate-700" />
                  <OrgChartNode
                    node={child}
                    collapsedIds={collapsedIds}
                    onToggleCollapse={onToggleCollapse}
                    onSelectNode={onSelectNode}
                    selectedId={selectedId}
                    filters={filters}
                  />
                </div>
              );
            })}
          </ul>
        </div>
      )}
    </li>
  );
};

const TreeListNode = ({
  node,
  depth = 0,
  collapsedIds,
  onToggleCollapse,
  onSelectNode,
  selectedId,
  filters
}) => {
  const hasChildren = node.children && node.children.length > 0;
  const isCollapsed = collapsedIds.has(node._id);
  const isSelected = selectedId === node._id;
  const filtering = hasActiveFilters(filters);
  const isMatch = nodeMatchesFilters(node, filters);

  if (filtering && !subtreeHasMatch(node, filters)) {
    return null;
  }

  return (
    <div className="flex flex-col">
      <div
        role="button"
        tabIndex={0}
        onClick={() => onSelectNode(node)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onSelectNode(node);
          }
        }}
        style={{ marginLeft: `${depth * 24}px` }}
        className={`flex items-center justify-between gap-3 p-3 rounded-xl border mb-2 transition-all cursor-pointer ${
          isSelected
            ? 'bg-blue-50/70 dark:bg-blue-950/30 border-blue-500'
            : isMatch && filtering
              ? 'bg-emerald-50/40 dark:bg-emerald-950/20 border-emerald-400 dark:border-emerald-700'
              : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-blue-300 dark:hover:border-blue-700'
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          {hasChildren ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleCollapse(node._id);
              }}
              aria-label={isCollapsed ? `Expand ${node.name}` : `Collapse ${node.name}`}
              className="w-6 h-6 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
            >
              <span className="material-symbols-outlined text-[18px]">
                {isCollapsed ? 'chevron_right' : 'expand_more'}
              </span>
            </button>
          ) : (
            <span className="w-6 shrink-0" />
          )}

          <Avatar src={node.avatar} name={node.name} size="sm" />
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                {node.name}
              </span>
              <span className={`px-1.5 py-0.5 rounded-md text-[10px] font-semibold border ${getRoleBadgeStyle(node.role)}`}>
                {formatRoleLabel(node.role)}
              </span>
              {String(node.status || 'ACTIVE').toUpperCase() !== 'ACTIVE' && (
                <span className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${getStatusBadgeStyle(node.status)}`}>
                  {node.status}
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
              {node.designation || 'Staff'} · {node.department || 'General'}
              {node.workLocation ? ` · ${node.workLocation}` : ''}
              {node.managerName ? ` · Reports to ${node.managerName}` : ' · Top Level'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {hasChildren && (
            <span className="px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 text-[10px] font-semibold">
              {node.directReportsCount} direct
              {node.totalTeamCount > node.directReportsCount ? ` / ${node.totalTeamCount} total` : ''}
            </span>
          )}
          <span className="text-[11px] font-mono text-slate-400 hidden sm:inline">
            {node.employeeCode || '—'}
          </span>
        </div>
      </div>

      {hasChildren && !isCollapsed && (
        <div>
          {node.children.map((child) => (
            <TreeListNode
              key={child._id}
              node={child}
              depth={depth + 1}
              collapsedIds={collapsedIds}
              onToggleCollapse={onToggleCollapse}
              onSelectNode={onSelectNode}
              selectedId={selectedId}
              filters={filters}
            />
          ))}
        </div>
      )}
    </div>
  );
};

const OrgHierarchyPage = () => {
  const { user, showToast } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  const [roots, setRoots] = useState([]);
  const [departmentTree, setDepartmentTree] = useState([]);
  const [allEmployees, setAllEmployees] = useState([]);
  const [accessScope, setAccessScope] = useState('FULL');
  const [serverCanEdit, setServerCanEdit] = useState(false);
  const [stats, setStats] = useState({
    totalEmployees: 0,
    managersCount: 0,
    rootCount: 0,
    unassignedCount: 0,
    maxDepth: 0
  });

  const [viewMode, setViewMode] = useState('chart'); // 'chart' | 'list' | 'department'
  const [zoom, setZoom] = useState(1);
  const [searchQuery, setSearchQuery] = useState('');
  const [deptFilter, setDeptFilter] = useState('ALL');
  const [locationFilter, setLocationFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [managerFilter, setManagerFilter] = useState('ALL');
  const [focusedRootId, setFocusedRootId] = useState(null);
  const [collapsedIds, setCollapsedIds] = useState(() => new Set());
  const [collapsedDepts, setCollapsedDepts] = useState(() => new Set());

  const [selectedNode, setSelectedNode] = useState(null);
  const [newManagerId, setNewManagerId] = useState('');
  const [savingManager, setSavingManager] = useState(false);

  // Transfer Department / Location state
  const [transferDept, setTransferDept] = useState('');
  const [transferLocation, setTransferLocation] = useState('');
  const [savingTransfer, setSavingTransfer] = useState(false);

  // Deactivate / Status state
  const [showDeactivateBox, setShowDeactivateBox] = useState(false);
  const [reassignTargetId, setReassignTargetId] = useState('');
  const [updatingStatus, setUpdatingStatus] = useState(false);

  // Modals
  const [profileEmployee, setProfileEmployee] = useState(null);
  const [addReporteeOpen, setAddReporteeOpen] = useState(false);
  const [assignExistingOpen, setAssignExistingOpen] = useState(false);
  const [assignSearch, setAssignSearch] = useState('');
  const [assigningEmpId, setAssigningEmpId] = useState(null);

  const isHRorAdmin = useMemo(() => {
    const role = (user?.role || '').toUpperCase();
    return role === 'SUPER_ADMIN' || role === 'ADMIN' || role.includes('ADMIN') || role.includes('HR');
  }, [user]);

  const canEditHierarchy = useMemo(() => {
    if (serverCanEdit) return true;
    const role = (user?.role || '').toUpperCase();
    return (
      role === 'SUPER_ADMIN' ||
      role === 'ADMIN' ||
      role.includes('HR') ||
      role.includes('MANAGER')
    );
  }, [user, serverCanEdit]);

  const filters = useMemo(
    () => ({
      query: searchQuery,
      dept: deptFilter,
      location: locationFilter,
      status: statusFilter,
      managerId: managerFilter
    }),
    [searchQuery, deptFilter, locationFilter, statusFilter, managerFilter]
  );

  const findInTree = useCallback((nodes, id) => {
    for (const n of nodes) {
      if (n._id === id) return n;
      const found = findInTree(n.children || [], id);
      if (found) return found;
    }
    return null;
  }, []);

  const fetchHierarchy = useCallback(async () => {
    setLoading(true);
    try {
      const res = await employeeAPI.getHierarchy();
      if (res.data?.success) {
        const nextRoots = res.data.roots || [];
        setRoots(nextRoots);
        setDepartmentTree(res.data.departmentTree || []);
        setAllEmployees(res.data.employees || []);
        setAccessScope(res.data.accessScope || 'FULL');
        setServerCanEdit(Boolean(res.data.canEdit));
        setStats(
          res.data.stats || {
            totalEmployees: 0,
            managersCount: 0,
            rootCount: 0,
            unassignedCount: 0,
            maxDepth: 0
          }
        );

        setSelectedNode((prev) => {
          if (!prev) return null;
          const updated = findInTree(nextRoots, prev._id);
          if (updated) {
            setNewManagerId(updated.managerId || '');
            setTransferDept(updated.department || '');
            setTransferLocation(updated.workLocation || '');
          }
          return updated;
        });
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to load organization hierarchy.', 'error');
    } finally {
      setLoading(false);
    }
  }, [findInTree, showToast]);

  useEffect(() => {
    fetchHierarchy();
  }, [fetchHierarchy]);

  const departments = useMemo(() => {
    const set = new Set(allEmployees.map((e) => e.department || 'General'));
    return ['ALL', ...Array.from(set).sort()];
  }, [allEmployees]);

  const locations = useMemo(() => {
    const set = new Set(allEmployees.map((e) => e.workLocation || 'Unspecified'));
    return ['ALL', ...Array.from(set).sort()];
  }, [allEmployees]);

  const managersList = useMemo(() => {
    const mgrs = [];
    const walk = (nodes) => {
      for (const n of nodes) {
        if (n.directReportsCount > 0) mgrs.push(n);
        if (n.children) walk(n.children);
      }
    };
    walk(roots);
    return mgrs.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
  }, [roots]);

  const displayedRoots = useMemo(() => {
    if (!focusedRootId) return roots;
    const focused = findInTree(roots, focusedRootId);
    return focused ? [focused] : roots;
  }, [roots, focusedRootId, findInTree]);

  const filteringActive = hasActiveFilters(filters);

  const visibleRoots = useMemo(() => {
    if (!filteringActive) return displayedRoots;
    return displayedRoots.filter((root) => subtreeHasMatch(root, filters));
  }, [displayedRoots, filteringActive, filters]);

  const matchCount = useMemo(() => {
    if (!filteringActive) return 0;
    let count = 0;
    const walk = (nodes) => {
      for (const n of nodes) {
        if (nodeMatchesFilters(n, filters)) count += 1;
        if (n.children && n.children.length > 0) walk(n.children);
      }
    };
    walk(displayedRoots);
    return count;
  }, [displayedRoots, filteringActive, filters]);

  const handleToggleCollapse = (id) => {
    setCollapsedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleToggleDeptCollapse = (deptName) => {
    setCollapsedDepts((prev) => {
      const next = new Set(prev);
      if (next.has(deptName)) next.delete(deptName);
      else next.add(deptName);
      return next;
    });
  };

  const collectAllParentIds = (nodes, acc = new Set()) => {
    for (const n of nodes) {
      if (n.children && n.children.length > 0) {
        acc.add(n._id);
        collectAllParentIds(n.children, acc);
      }
    }
    return acc;
  };

  const handleExpandAll = () => {
    setCollapsedIds(new Set());
    setCollapsedDepts(new Set());
  };

  const handleCollapseAll = () => {
    setCollapsedIds(collectAllParentIds(displayedRoots));
  };

  const handleClearFilters = () => {
    setSearchQuery('');
    setDeptFilter('ALL');
    setLocationFilter('ALL');
    setStatusFilter('ALL');
    setManagerFilter('ALL');
    setFocusedRootId(null);
  };

  const handleSelectNode = (node) => {
    setSelectedNode(node);
    setNewManagerId(node?.managerId || '');
    setTransferDept(node?.department || '');
    setTransferLocation(node?.workLocation || '');
    setShowDeactivateBox(false);
    setReassignTargetId(node?.managerId || '');
  };

  const handleSaveManager = async (e) => {
    e.preventDefault();
    if (!selectedNode) return;
    setSavingManager(true);
    try {
      const res = await employeeAPI.update(selectedNode._id, {
        manager: newManagerId
      });
      if (res.data?.success) {
        showToast(`Reporting manager updated for ${selectedNode.name}.`, 'success');
        await fetchHierarchy();
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to update reporting manager.', 'error');
    } finally {
      setSavingManager(false);
    }
  };

  const handleSaveTransfer = async (e) => {
    e.preventDefault();
    if (!selectedNode) return;
    setSavingTransfer(true);
    try {
      const res = await employeeAPI.update(selectedNode._id, {
        department: transferDept.trim() || 'General',
        workLocation: transferLocation.trim()
      });
      if (res.data?.success) {
        showToast(`Department / location updated for ${selectedNode.name}.`, 'success');
        await fetchHierarchy();
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to transfer employee.', 'error');
    } finally {
      setSavingTransfer(false);
    }
  };

  const handleStatusChange = async (nextStatus) => {
    if (!selectedNode) return;
    setUpdatingStatus(true);
    try {
      const extra =
        nextStatus !== 'ACTIVE' && selectedNode.directReportsCount > 0
          ? { reassignReportsTo: reassignTargetId }
          : {};
      const res = await employeeAPI.updateStatus(selectedNode._id, nextStatus, extra);
      if (res.data?.success) {
        showToast(res.data.message || `Status updated to ${nextStatus}.`, 'success');
        setShowDeactivateBox(false);
        await fetchHierarchy();
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to update employee status.', 'error');
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleExportCSV = () => {
    const rows = [];
    const escapeCell = (val) => {
      const s = String(val ?? '');
      return `"${s.replace(/"/g, '""')}"`;
    };
    const walk = (nodes, level = 1) => {
      for (const n of nodes) {
        if (!hasActiveFilters(filters) || nodeMatchesFilters(n, filters)) {
          rows.push([
            n.employeeCode || '',
            n.name || '',
            n.designation || '',
            formatRoleLabel(n.role),
            n.department || 'General',
            n.workLocation || '',
            n.status || 'ACTIVE',
            n.email || '',
            n.managerName || 'Top Level',
            level,
            n.directReportsCount || 0,
            n.totalTeamCount || 0
          ]);
        }
        if (n.children && n.children.length > 0) walk(n.children, level + 1);
      }
    };
    walk(displayedRoots);

    const header = [
      'Employee ID',
      'Name',
      'Designation',
      'Role',
      'Department',
      'Location',
      'Status',
      'Email',
      'Reports To',
      'Level',
      'Direct Reports',
      'Total Team'
    ];
    const csv = '\uFEFF' + [header, ...rows].map((r) => r.map(escapeCell).join(',')).join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `organization_hierarchy_${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast(`Exported ${rows.length} employee record(s) to Excel/CSV.`, 'success');
  };

  const handlePrintPDF = () => {
    window.print();
  };

  const managerOptions = useMemo(() => {
    if (!selectedNode) return [];
    return allEmployees
      .filter((emp) => String(emp._id) !== String(selectedNode._id))
      .sort((a, b) => (a.name || '').localeCompare(b.name || ''));
  }, [allEmployees, selectedNode]);

  // Existing employees eligible to be assigned as direct reports under selectedNode
  const assignableExistingEmployees = useMemo(() => {
    if (!selectedNode) return [];

    // Build parent lookup from tree to exclude ancestors (prevents circular chains)
    const parentMap = new Map();
    const walk = (nodes, parentId = null) => {
      for (const n of nodes) {
        parentMap.set(String(n._id), parentId);
        if (n.children && n.children.length > 0) walk(n.children, String(n._id));
      }
    };
    walk(roots);

    const ancestorIds = new Set([String(selectedNode._id)]);
    let cursor = parentMap.get(String(selectedNode._id));
    while (cursor && !ancestorIds.has(cursor)) {
      ancestorIds.add(cursor);
      cursor = parentMap.get(cursor);
    }

    const existingDirectIds = new Set((selectedNode.children || []).map((c) => String(c._id)));
    const q = assignSearch.trim().toLowerCase();

    return allEmployees
      .filter((emp) => {
        const id = String(emp._id);
        if (ancestorIds.has(id) || existingDirectIds.has(id)) return false;
        if (!q) return true;
        return (
          (emp.name || '').toLowerCase().includes(q) ||
          (emp.employeeCode || '').toLowerCase().includes(q) ||
          (emp.designation || '').toLowerCase().includes(q) ||
          (emp.department || '').toLowerCase().includes(q) ||
          (emp.email || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const aUnassigned = !a.manager ? 0 : 1;
        const bUnassigned = !b.manager ? 0 : 1;
        if (aUnassigned !== bUnassigned) return aUnassigned - bUnassigned;
        return (a.name || '').localeCompare(b.name || '');
      });
  }, [allEmployees, roots, selectedNode, assignSearch]);

  const handleAssignExistingReport = async (emp) => {
    if (!selectedNode || !emp) return;
    setAssigningEmpId(emp._id);
    try {
      const res = await employeeAPI.update(emp._id, { manager: selectedNode._id });
      if (res.data?.success) {
        showToast(`${emp.name} is now reporting to ${selectedNode.name}.`, 'success');
        await fetchHierarchy();
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to assign employee.', 'error');
    } finally {
      setAssigningEmpId(null);
    }
  };

  const scopeMeta = SCOPE_LABELS[accessScope] || SCOPE_LABELS.FULL;

  return (
    <div className="flex min-h-screen bg-slate-50 dark:bg-slate-950 font-sans">
      <div className="print:hidden shrink-0">
        <Sidebar mobileOpen={mobileOpen} setMobileOpen={setMobileOpen} />
      </div>
      <div className="flex-1 flex flex-col min-w-0">
        <Navbar
          breadcrumb="Organization / Hierarchy Chart"
          onToggleMobileMenu={() => setMobileOpen((prev) => !prev)}
          className="print:hidden"
        />

        <main className="p-6 lg:p-8 flex flex-col gap-6 max-w-[1600px] w-full">
          {/* Header */}
          <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 border-b border-slate-200/80 dark:border-slate-800 pb-4">
            <div className="min-w-0">
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                  Organization Hierarchy
                </h1>
                <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${scopeMeta.style}`}>
                  {scopeMeta.label}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Visualize reporting lines and department structure. Click any employee card to inspect details or manage reporting lines.
              </p>
            </div>

            <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap shrink-0 print:hidden">
              {/* View Toggle */}
              <div className="inline-flex shrink-0 rounded-xl bg-slate-100 dark:bg-slate-900 p-1 border border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setViewMode('chart')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                    viewMode === 'chart'
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <span className="material-symbols-outlined text-[15px]">account_tree</span>
                  <span>Chart</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('list')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                    viewMode === 'list'
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <span className="material-symbols-outlined text-[15px]">format_list_bulleted</span>
                  <span>List</span>
                </button>
              </div>

              {/* Export & Add Buttons */}
              <button
                type="button"
                onClick={handleExportCSV}
                className="inline-flex items-center gap-1.5 px-3 h-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold whitespace-nowrap shrink-0 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <span className="material-symbols-outlined text-[16px]">download</span>
                <span>Excel</span>
              </button>
              <button
                type="button"
                onClick={handlePrintPDF}
                className="inline-flex items-center gap-1.5 px-3 h-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold whitespace-nowrap shrink-0 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <span className="material-symbols-outlined text-[16px]">picture_as_pdf</span>
                <span>PDF</span>
              </button>

              {isHRorAdmin && (
                <button
                  type="button"
                  onClick={() => setAddReporteeOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 h-9 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold whitespace-nowrap shrink-0 shadow-sm"
                >
                  <span className="material-symbols-outlined text-[16px]">person_add</span>
                  <span>Add Employee</span>
                </button>
              )}
            </div>
          </div>

          {/* KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4 shadow-sm">
              <span className="text-xs text-slate-500 font-medium">Visible Workforce</span>
              <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1">{stats.totalEmployees}</p>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4 shadow-sm">
              <span className="text-xs text-slate-500 font-medium">People Managers</span>
              <p className="text-2xl font-bold text-blue-600 mt-1">{stats.managersCount}</p>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4 shadow-sm">
              <span className="text-xs text-slate-500 font-medium">Reporting Levels</span>
              <p className="text-2xl font-bold text-emerald-600 mt-1">{stats.maxDepth}</p>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4 shadow-sm">
              <span className="text-xs text-slate-500 font-medium">Departments</span>
              <p className="text-2xl font-bold text-purple-600 mt-1">{departmentTree.length}</p>
            </div>
          </div>

          {/* Controls Toolbar */}
          <div className="flex flex-col gap-3 bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-3.5 shadow-sm print:hidden">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[240px]">
                <div className="relative flex-1 min-w-[200px] max-w-xs">
                  <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-[18px] pointer-events-none">
                    search
                  </span>
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      if (e.target.value.trim()) setCollapsedIds(new Set());
                    }}
                    placeholder="Search name, ID, title, manager..."
                    className="w-full h-9 pl-9 pr-8 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label="Clear search"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                    >
                      <span className="material-symbols-outlined text-[16px]">close</span>
                    </button>
                  )}
                </div>

                <select
                  value={deptFilter}
                  onChange={(e) => {
                    setDeptFilter(e.target.value);
                    if (e.target.value !== 'ALL') setCollapsedIds(new Set());
                  }}
                  aria-label="Filter by department"
                  className="h-9 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                >
                  {departments.map((d) => (
                    <option key={d} value={d}>
                      {d === 'ALL' ? 'All Departments' : d}
                    </option>
                  ))}
                </select>

                <select
                  value={locationFilter}
                  onChange={(e) => {
                    setLocationFilter(e.target.value);
                    if (e.target.value !== 'ALL') setCollapsedIds(new Set());
                  }}
                  aria-label="Filter by location"
                  className="h-9 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                >
                  {locations.map((loc) => (
                    <option key={loc} value={loc}>
                      {loc === 'ALL' ? 'All Locations' : loc}
                    </option>
                  ))}
                </select>

                <select
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value);
                    if (e.target.value !== 'ALL') setCollapsedIds(new Set());
                  }}
                  aria-label="Filter by status"
                  className="h-9 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                >
                  <option value="ALL">All Statuses</option>
                  <option value="ACTIVE">Active</option>
                  <option value="INACTIVE">Inactive</option>
                  <option value="SUSPENDED">Suspended</option>
                </select>

                <select
                  value={managerFilter}
                  onChange={(e) => {
                    setManagerFilter(e.target.value);
                    if (e.target.value !== 'ALL') setCollapsedIds(new Set());
                  }}
                  aria-label="Filter by reporting manager"
                  className="h-9 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-600 max-w-[180px]"
                >
                  <option value="ALL">All Managers</option>
                  {managersList.map((m) => (
                    <option key={m._id} value={m._id}>
                      {m.name} ({m.directReportsCount})
                    </option>
                  ))}
                </select>

                {(filteringActive || focusedRootId) && (
                  <>
                    {filteringActive && (
                      <span className="px-2.5 h-9 inline-flex items-center rounded-xl bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 text-xs font-semibold">
                        {matchCount} {matchCount === 1 ? 'match' : 'matches'}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={handleClearFilters}
                      className="px-2.5 h-9 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-300 text-xs font-semibold hover:bg-rose-100"
                    >
                      Reset
                    </button>
                  </>
                )}
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={handleExpandAll}
                  className="px-3 h-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700"
                >
                  Expand All
                </button>
                <button
                  type="button"
                  onClick={handleCollapseAll}
                  className="px-3 h-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700"
                >
                  Collapse All
                </button>

                {viewMode === 'chart' && (
                  <div className="inline-flex items-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 overflow-hidden h-9">
                    <button
                      type="button"
                      onClick={() => setZoom((z) => Math.max(0.55, Number((z - 0.1).toFixed(2))))}
                      aria-label="Zoom out"
                      className="px-2.5 h-full hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300"
                    >
                      <span className="material-symbols-outlined text-[16px]">remove</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setZoom(1)}
                      className="px-2 h-full text-[11px] font-mono font-semibold text-slate-700 dark:text-slate-200 border-x border-slate-200 dark:border-slate-700"
                      title="Reset zoom"
                    >
                      {Math.round(zoom * 100)}%
                    </button>
                    <button
                      type="button"
                      onClick={() => setZoom((z) => Math.min(1.3, Number((z + 0.1).toFixed(2))))}
                      aria-label="Zoom in"
                      className="px-2.5 h-full hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300"
                    >
                      <span className="material-symbols-outlined text-[16px]">add</span>
                    </button>
                  </div>
                )}
              </div>
            </div>

            {focusedRootId && displayedRoots[0] && (
              <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 text-xs">
                <span className="text-blue-700 dark:text-blue-300 font-medium">
                  Focused Branch: <strong>{displayedRoots[0].name}</strong> ({displayedRoots[0].designation})
                </span>
                <button
                  type="button"
                  onClick={() => setFocusedRootId(null)}
                  className="font-semibold text-blue-700 dark:text-blue-300 hover:underline"
                >
                  Show Full Tree
                </button>
              </div>
            )}
          </div>

          {/* Main Workspace: Chart/List/Department + Optional Inspector Drawer */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            <div
              className={`${
                selectedNode ? 'xl:col-span-8' : 'xl:col-span-12'
              } bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-6 shadow-sm min-h-[480px]`}
            >
              {loading ? (
                <div className="h-[400px] flex flex-col items-center justify-center gap-2 text-slate-400">
                  <span className="w-6 h-6 border-2 border-blue-600/30 border-t-blue-600 rounded-full animate-spin" />
                  <span className="text-xs">Building organization hierarchy...</span>
                </div>
              ) : visibleRoots.length === 0 ? (
                <div className="h-[360px] flex flex-col items-center justify-center text-center gap-2 text-slate-400">
                  <span className="material-symbols-outlined text-[42px]">
                    {filteringActive ? 'search_off' : 'account_tree'}
                  </span>
                  <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                    {filteringActive ? 'No matching employees found' : 'No employees found'}
                  </p>
                  <p className="text-xs max-w-xs">
                    {filteringActive
                      ? 'Try a different search term or clear your active filters.'
                      : 'Add employees to your organization to visualize reporting relationships here.'}
                  </p>
                  {filteringActive && (
                    <button
                      type="button"
                      onClick={handleClearFilters}
                      className="mt-2 px-3.5 h-8 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
                    >
                      Clear Search & Filters
                    </button>
                  )}
                </div>
              ) : viewMode === 'chart' ? (
                <div className="overflow-x-auto pb-6">
                  <div
                    className="inline-flex min-w-full justify-center pt-2 transition-transform origin-top"
                    style={{ transform: `scale(${zoom})` }}
                  >
                    <ul className="flex items-start justify-center gap-6">
                      {visibleRoots.map((root) => (
                        <OrgChartNode
                          key={root._id}
                          node={root}
                          collapsedIds={collapsedIds}
                          onToggleCollapse={handleToggleCollapse}
                          onSelectNode={handleSelectNode}
                          selectedId={selectedNode?._id}
                          filters={filters}
                        />
                      ))}
                    </ul>
                  </div>
                </div>
              ) : viewMode === 'list' ? (
                <div className="flex flex-col">
                  {visibleRoots.map((root) => (
                    <TreeListNode
                      key={root._id}
                      node={root}
                      depth={0}
                      collapsedIds={collapsedIds}
                      onToggleCollapse={handleToggleCollapse}
                      onSelectNode={handleSelectNode}
                      selectedId={selectedNode?._id}
                      filters={filters}
                    />
                  ))}
                </div>
              ) : (
                /* Department Tree View */
                <div className="flex flex-col gap-4">
                  {departmentTree
                    .filter((d) => deptFilter === 'ALL' || d.department === deptFilter)
                    .map((dept) => {
                      const isDeptCollapsed = collapsedDepts.has(dept.department);
                      return (
                        <div
                          key={dept.department}
                          className="rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden"
                        >
                          <button
                            type="button"
                            onClick={() => handleToggleDeptCollapse(dept.department)}
                            className="w-full flex items-center justify-between gap-3 px-4 py-3.5 bg-slate-50 dark:bg-slate-800/60 hover:bg-slate-100/80 dark:hover:bg-slate-800 transition-colors text-left"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <span className="material-symbols-outlined text-blue-600 text-[20px]">
                                corporate_fare
                              </span>
                              <div className="min-w-0">
                                <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                                  {dept.department}
                                </h3>
                                {dept.head && (
                                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                    Lead: {dept.head.name} ({dept.head.designation})
                                  </p>
                                )}
                              </div>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300">
                                {dept.memberCount} {dept.memberCount === 1 ? 'member' : 'members'}
                              </span>
                              <span className="material-symbols-outlined text-slate-400 text-[18px]">
                                {isDeptCollapsed ? 'expand_more' : 'expand_less'}
                              </span>
                            </div>
                          </button>

                          {!isDeptCollapsed && (
                            <div className="p-4 bg-white dark:bg-slate-900">
                              {(dept.roots || []).map((root) => (
                                <TreeListNode
                                  key={root._id}
                                  node={root}
                                  depth={0}
                                  collapsedIds={collapsedIds}
                                  onToggleCollapse={handleToggleCollapse}
                                  onSelectNode={handleSelectNode}
                                  selectedId={selectedNode?._id}
                                  filters={filters}
                                />
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                </div>
              )}
            </div>

            {/* Right Inspector Panel */}
            {selectedNode && (
              <aside className="xl:col-span-4 bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-6 shadow-sm flex flex-col gap-5 sticky top-20 print:hidden">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar src={selectedNode.avatar} name={selectedNode.name} size="md" />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h2 className="text-base font-bold text-slate-900 dark:text-white truncate">
                          {selectedNode.name}
                        </h2>
                        <span className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${getStatusBadgeStyle(selectedNode.status)}`}>
                          {selectedNode.status || 'ACTIVE'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {selectedNode.designation || 'Staff'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedNode(null)}
                    aria-label="Close inspector"
                    className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg"
                  >
                    <span className="material-symbols-outlined text-[18px]">close</span>
                  </button>
                </div>

                {/* Quick Action Buttons */}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setProfileEmployee(selectedNode)}
                    className="inline-flex items-center justify-center gap-1.5 h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
                  >
                    <span className="material-symbols-outlined text-[15px]">badge</span>
                    <span>View Profile</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setFocusedRootId((prev) => (prev === selectedNode._id ? null : selectedNode._id))
                    }
                    className={`inline-flex items-center justify-center gap-1.5 h-9 px-3 rounded-xl border text-xs font-semibold transition-colors ${
                      focusedRootId === selectedNode._id
                        ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                        : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[15px]">center_focus_strong</span>
                    <span>{focusedRootId === selectedNode._id ? 'Unfocus' : 'Focus Branch'}</span>
                  </button>
                  {isHRorAdmin && (
                    <button
                      type="button"
                      onClick={() => {
                        setAssignSearch('');
                        setAssignExistingOpen(true);
                      }}
                      className="col-span-2 inline-flex items-center justify-center gap-1.5 h-9 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-sm"
                    >
                      <span className="material-symbols-outlined text-[15px]">person_add</span>
                      <span>Add Direct Report under {selectedNode.name.split(' ')[0]}</span>
                    </button>
                  )}
                </div>

                {/* Details */}
                <div className="grid grid-cols-2 gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800 text-xs">
                  <div>
                    <span className="text-[10px] text-slate-400 block">Department</span>
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {selectedNode.department || 'General'}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 block">Employee Code</span>
                    <span className="font-mono font-semibold text-slate-900 dark:text-white">
                      {selectedNode.employeeCode || '—'}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 block">Location</span>
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {selectedNode.workLocation || 'Not set'}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 block">Role</span>
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {formatRoleLabel(selectedNode.role)}
                    </span>
                  </div>
                  <div className="col-span-2">
                    <span className="text-[10px] text-slate-400 block">Email</span>
                    <span className="font-mono text-[11px] text-slate-700 dark:text-slate-300 break-all">
                      {selectedNode.email || '—'}
                    </span>
                  </div>
                  {selectedNode.phone && (
                    <div className="col-span-2">
                      <span className="text-[10px] text-slate-400 block">Phone</span>
                      <span className="font-mono text-[11px] text-slate-700 dark:text-slate-300">
                        {selectedNode.phone}
                      </span>
                    </div>
                  )}
                  <div className="col-span-2">
                    <span className="text-[10px] text-slate-400 block">Reports To</span>
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {selectedNode.managerName || 'Top Level (No Manager Assigned)'}
                    </span>
                  </div>
                </div>

                {/* Assign / Change Manager (Admin/HR/Manager) */}
                {canEditHierarchy && (
                  <form onSubmit={handleSaveManager} className="flex flex-col gap-2.5 pt-1 border-t border-slate-200 dark:border-slate-800">
                    <label
                      htmlFor="assign-manager-select"
                      className="text-xs font-semibold text-slate-700 dark:text-slate-300"
                    >
                      Change Reporting Manager
                    </label>
                    <select
                      id="assign-manager-select"
                      value={newManagerId}
                      onChange={(e) => setNewManagerId(e.target.value)}
                      className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                    >
                      <option value="">None (Top-Level Leader)</option>
                      {managerOptions.map((emp) => (
                        <option key={emp._id} value={emp._id}>
                          {emp.name} — {emp.designation || emp.role} ({emp.department || 'General'})
                        </option>
                      ))}
                    </select>
                    <button
                      type="submit"
                      disabled={savingManager}
                      className="w-full h-9 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-sm transition-colors disabled:opacity-50"
                    >
                      {savingManager ? 'Saving...' : 'Update Reporting Line'}
                    </button>
                  </form>
                )}

                {/* Transfer Department / Location (HR/Admin) */}
                {isHRorAdmin && (
                  <form onSubmit={handleSaveTransfer} className="flex flex-col gap-2.5 pt-2 border-t border-slate-200 dark:border-slate-800">
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Transfer Department / Location
                    </span>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={transferDept}
                        onChange={(e) => setTransferDept(e.target.value)}
                        placeholder="Department"
                        className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                      />
                      <input
                        type="text"
                        value={transferLocation}
                        onChange={(e) => setTransferLocation(e.target.value)}
                        placeholder="Work Location"
                        className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={savingTransfer}
                      className="w-full h-9 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-semibold transition-colors disabled:opacity-50"
                    >
                      {savingTransfer ? 'Updating...' : 'Save Transfer'}
                    </button>
                  </form>
                )}

                {/* Deactivate / Reactivate Employee (HR/Admin) */}
                {isHRorAdmin && String(selectedNode._id) !== String(user?._id) && (
                  <div className="flex flex-col gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                    {String(selectedNode.status || 'ACTIVE').toUpperCase() === 'ACTIVE' ? (
                      !showDeactivateBox ? (
                        <button
                          type="button"
                          onClick={() => setShowDeactivateBox(true)}
                          className="w-full h-9 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300 text-xs font-semibold hover:bg-rose-100 dark:hover:bg-rose-950/50 transition-colors"
                        >
                          Deactivate / Mark Exited
                        </button>
                      ) : (
                        <div className="p-3 rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50/50 dark:bg-rose-950/20 flex flex-col gap-2.5">
                          <p className="text-[11px] font-semibold text-rose-700 dark:text-rose-300">
                            Deactivate {selectedNode.name}? Historical records will be preserved.
                          </p>
                          {selectedNode.directReportsCount > 0 && (
                            <div className="flex flex-col gap-1">
                              <label className="text-[10px] font-semibold text-slate-600 dark:text-slate-300">
                                Reassign {selectedNode.directReportsCount} direct report(s) to:
                              </label>
                              <select
                                value={reassignTargetId}
                                onChange={(e) => setReassignTargetId(e.target.value)}
                                className="w-full h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
                              >
                                <option value="">Top Level (No Manager)</option>
                                {managerOptions.map((emp) => (
                                  <option key={emp._id} value={emp._id}>
                                    {emp.name} ({emp.designation || emp.role})
                                  </option>
                                ))}
                              </select>
                            </div>
                          )}
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={updatingStatus}
                              onClick={() => handleStatusChange('INACTIVE')}
                              className="flex-1 h-8 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold disabled:opacity-50"
                            >
                              {updatingStatus ? 'Processing...' : 'Confirm Deactivate'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setShowDeactivateBox(false)}
                              className="px-3 h-8 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      )
                    ) : (
                      <button
                        type="button"
                        disabled={updatingStatus}
                        onClick={() => handleStatusChange('ACTIVE')}
                        className="w-full h-9 rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 text-xs font-semibold hover:bg-emerald-100 transition-colors"
                      >
                        {updatingStatus ? 'Reactivating...' : 'Reactivate Employee'}
                      </button>
                    )}
                  </div>
                )}

                {/* Direct Reports List */}
                <div className="flex flex-col gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold text-slate-900 dark:text-white">
                      Working Under {selectedNode.name.split(' ')[0]}
                    </h3>
                    <span className="text-[11px] font-semibold text-blue-600">
                      {selectedNode.directReportsCount} direct · {selectedNode.totalTeamCount} total
                    </span>
                  </div>

                  {!selectedNode.children || selectedNode.children.length === 0 ? (
                    <p className="text-xs text-slate-400 py-2">
                      No direct reports assigned under this employee.
                    </p>
                  ) : (
                    <div className="flex flex-col gap-1.5 max-h-56 overflow-y-auto pr-1">
                      {selectedNode.children.map((report) => (
                        <button
                          key={report._id}
                          type="button"
                          onClick={() => handleSelectNode(report)}
                          className="flex items-center justify-between gap-2 p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-blue-400 dark:hover:border-blue-600 bg-slate-50/60 dark:bg-slate-800/40 text-left transition-colors"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <Avatar src={report.avatar} name={report.name} size="xs" />
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                                {report.name}
                              </p>
                              <p className="text-[10px] text-slate-500 truncate">
                                {report.designation || 'Staff'} · {report.department || 'General'}
                              </p>
                            </div>
                          </div>
                          {report.directReportsCount > 0 && (
                            <span className="text-[10px] font-semibold text-blue-600 shrink-0">
                              +{report.directReportsCount}
                            </span>
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </aside>
            )}
          </div>
        </main>
      </div>

      {/* Full Employee Profile Modal */}
      {profileEmployee && (
        <EmployeeDetailModal
          employee={profileEmployee}
          onClose={() => setProfileEmployee(null)}
          onUpdated={() => {
            fetchHierarchy();
          }}
        />
      )}

      {/* Step 1: Pick Existing Employee to Add Under Selected Manager */}
      {assignExistingOpen && selectedNode && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
            <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <div className="min-w-0">
                <h3 className="text-base font-bold text-slate-900 dark:text-white truncate">
                  Add Report under {selectedNode.name}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Select an existing employee to add to this hierarchy, or create a new employee if not listed.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAssignExistingOpen(false)}
                aria-label="Close modal"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>

            <div className="p-4 border-b border-slate-100 dark:border-slate-800">
              <div className="relative">
                <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-[18px]">
                  search
                </span>
                <input
                  type="text"
                  value={assignSearch}
                  onChange={(e) => setAssignSearch(e.target.value)}
                  placeholder="Search existing employee by name, ID, title, department..."
                  autoFocus
                  className="w-full h-9 pl-9 pr-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-2">
              {assignableExistingEmployees.length === 0 ? (
                <div className="py-8 text-center flex flex-col items-center gap-2">
                  <span className="material-symbols-outlined text-[36px] text-slate-300 dark:text-slate-600">
                    person_search
                  </span>
                  <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                    No matching existing employees found
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs">
                    If this person is not yet in the system, you can add them as a new employee under {selectedNode.name}.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setAssignExistingOpen(false);
                      setAddReporteeOpen(true);
                    }}
                    className="mt-2 inline-flex items-center gap-1.5 px-4 h-9 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-sm"
                  >
                    <span className="material-symbols-outlined text-[16px]">person_add</span>
                    <span>Add New Employee</span>
                  </button>
                </div>
              ) : (
                assignableExistingEmployees.map((emp) => (
                  <div
                    key={emp._id}
                    className="flex items-center justify-between gap-3 p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-blue-300 dark:hover:border-blue-700 bg-slate-50/50 dark:bg-slate-800/40"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Avatar src={emp.avatar} name={emp.name} size="sm" />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                            {emp.name}
                          </span>
                          {emp.employeeCode && (
                            <span className="text-[10px] font-mono text-slate-400">
                              {emp.employeeCode}
                            </span>
                          )}
                          {!emp.manager && (
                            <span className="px-1.5 py-0.5 rounded text-[9px] font-semibold bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300">
                              Unassigned
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {emp.designation || 'Staff'} · {emp.department || 'General'}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={assigningEmpId === emp._id}
                      onClick={() => handleAssignExistingReport(emp)}
                      className="px-3 h-8 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shrink-0 disabled:opacity-50 transition-colors"
                    >
                      {assigningEmpId === emp._id ? 'Adding...' : 'Add'}
                    </button>
                  </div>
                ))
              )}
            </div>

            <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40">
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Person not an existing employee?
              </span>
              <button
                type="button"
                onClick={() => {
                  setAssignExistingOpen(false);
                  setAddReporteeOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 h-8 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-sm"
              >
                <span className="material-symbols-outlined text-[15px]">person_add</span>
                <span>Add New Employee</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Employee / Direct Report Modal */}
      <AddEmployeeModal
        isOpen={addReporteeOpen}
        onClose={() => setAddReporteeOpen(false)}
        onSuccess={() => {
          setAddReporteeOpen(false);
          fetchHierarchy();
        }}
        defaultManager={selectedNode ? selectedNode._id : ''}
        defaultDepartment={selectedNode ? selectedNode.department : ''}
      />
    </div>
  );
};

export default OrgHierarchyPage;
