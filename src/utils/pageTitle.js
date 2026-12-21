import routeMeta from './routeMeta';

const SITE = 'Clip Insights';

// Routes outside the workspace header have no routeMeta entry, so they are named here.
const AUTH_TITLES = {
  '/signup': 'Sign up free',
  '/login': 'Log in',
  '/signup-success': 'Check your inbox',
  '/verify-email': 'Verify your email',
  '/reset-password': 'Reset your password',
  '/files/unfiled': 'Not in a folder',
};

// `/` names only the dashboard; every other key also covers its sub-paths
// (`/files/123`), and longer keys win.
const matches = (pathname, key) => (key === '/' ? pathname === '/' : pathname === key || pathname.startsWith(`${key}/`));

export function pageTitle(pathname, customTitle) {
  const custom = typeof customTitle === 'string' ? customTitle.trim() : '';
  if (custom) return `${custom} | ${SITE}`;
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  const lookup = (table) => {
    const key = Object.keys(table).sort((a, b) => b.length - a.length).find(candidate => matches(path, candidate));
    return key && (typeof table[key] === 'string' ? table[key] : table[key].title);
  };
  const name = lookup(AUTH_TITLES) || lookup(routeMeta) || 'Page not found';
  return `${name} | ${SITE}`;
}
