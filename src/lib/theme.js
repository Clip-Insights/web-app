const THEME_KEY = 'ci-theme';
const THEMES = ['system', 'light', 'dark'];

const DARK_QUERY = '(prefers-color-scheme: dark)';
const CHANGE_EVENT = 'ci-theme-change';

function parseTheme(value) {
  return THEMES.find((theme) => theme === value) ?? null;
}

export function themeFromCookie(cookies) {
  const match = cookies.match(/(?:^|;\s*)ci-theme=([^;]*)/);
  return parseTheme(match?.[1]);
}

export function isDark(theme, systemDark) {
  return theme === 'dark' || (theme === 'system' && systemDark);
}

export function themeCookie(theme, hostname) {
  const shared = hostname === 'clipinsights.org' || hostname.endsWith('.clipinsights.org');
  return `${THEME_KEY}=${theme}; path=/; max-age=31536000; SameSite=Lax${shared ? '; domain=.clipinsights.org' : ''}`;
}

let sessionTheme = null;

function readThemeCookie() {
  try {
    return themeFromCookie(document.cookie);
  } catch {
    return null;
  }
}

export function readTheme() {
  const preferred = sessionTheme ?? readThemeCookie();
  if (preferred) return preferred;
  try {
    return parseTheme(localStorage.getItem(THEME_KEY)) ?? 'system';
  } catch {
    return 'system';
  }
}

export function resolvedTheme() {
  return isDark(readTheme(), matchMedia(DARK_QUERY).matches) ? 'dark' : 'light';
}

function applyTheme() {
  document.documentElement.classList.toggle('dark', resolvedTheme() === 'dark');
}

function saveThemeCookie(theme) {
  try {
    document.cookie = themeCookie(theme, location.hostname);
    return readThemeCookie() === theme;
  } catch {
    return false;
  }
}

function saveLocalTheme(theme) {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    return;
  }
}

export function setTheme(theme) {
  const saved = saveThemeCookie(theme);
  saveLocalTheme(theme);
  sessionTheme = saved ? null : theme;
  applyTheme();
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function subscribeToTheme(onChange) {
  const media = matchMedia(DARK_QUERY);
  const update = () => {
    applyTheme();
    onChange();
  };
  media.addEventListener('change', update);
  window.addEventListener(CHANGE_EVENT, update);
  window.addEventListener('focus', update);
  return () => {
    media.removeEventListener('change', update);
    window.removeEventListener(CHANGE_EVENT, update);
    window.removeEventListener('focus', update);
  };
}
