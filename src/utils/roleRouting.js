/**
 * Unified role normalization and dashboard routing helpers.
 * Ensures every authenticated role automatically lands on its matching dashboard.
 */

export function normalizeRole(role = '') {
  return String(role || '')
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, '_');
}

export function getRoleCategory(role = '') {
  const r = normalizeRole(role);

  // HR roles (HR, HR_ADMIN, HR_EXECUTIVE, HR_MANAGER, HR_SPECIALIST, etc.)
  if (
    r === 'HR' ||
    r.startsWith('HR_') ||
    r.endsWith('_HR') ||
    r.includes('HUMAN_RESOURCE')
  ) {
    return 'HR';
  }

  // Admin roles (ADMIN, SUPER_ADMIN, etc.)
  if (r === 'ADMIN' || r === 'SUPER_ADMIN' || r.includes('ADMIN')) {
    return 'ADMIN';
  }

  // Team Lead roles (TEAM_LEAD, TEAM_LEADER, SQUAD_LEAD, TECH_LEAD, etc.)
  if (
    r === 'TEAM_LEAD' ||
    r === 'TEAM_LEADER' ||
    r === 'LEAD' ||
    r.includes('TEAM_LEAD') ||
    r.endsWith('_LEAD') ||
    r.endsWith('_LEADER')
  ) {
    return 'TEAM_LEAD';
  }

  // Manager roles (MANAGER, DEPARTMENT_MANAGER, etc.)
  if (r === 'MANAGER' || r.includes('MANAGER')) {
    return 'MANAGER';
  }

  // Default to Employee
  return 'EMPLOYEE';
}

export function getRoleDashboardPath(role = '') {
  const category = getRoleCategory(role);
  switch (category) {
    case 'HR':
      return '/hr';
    case 'ADMIN':
      return '/admin';
    case 'MANAGER':
      return '/manager';
    case 'TEAM_LEAD':
      return '/team-lead';
    case 'EMPLOYEE':
    default:
      return '/employee';
  }
}

export function getRoleDisplayLabel(role = '') {
  const category = getRoleCategory(role);
  switch (category) {
    case 'HR':
      return 'HR';
    case 'ADMIN':
      return 'ADMIN';
    case 'MANAGER':
      return 'MANAGER';
    case 'TEAM_LEAD':
      return 'TEAM LEAD';
    case 'EMPLOYEE':
    default:
      return 'EMPLOYEE';
  }
}
