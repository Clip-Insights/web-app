/*
 * The colour theme preference, shared with the marketing site through the `ci-theme`
 * cookie (on .clipinsights.org in production) and mirrored in localStorage. This mirrors
 * main-site/lib/theme.ts: change both together, or a choice on one site stops applying
 * on the other. index.html has an inline copy of the read logic for the first paint.
 */

export const THEME_KEY = 'ci-theme';
export const THEMES = ['system', 'light', 'dark'];

const DARK_QUERY = '(prefers-color-scheme: dark)';
const CHANGE_EVENT = 'ci-theme-change';

export function parseTheme(value) {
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

// Used when neither the cookie nor localStorage can be written (blocked storage),
// so the choice still holds for this visit.
let sessionTheme = null;

export function readTheme() {
  if (sessionTheme) return sessionTheme;
  try {
    const fromCookie = themeFromCookie(document.cookie);
    if (fromCookie) return fromCookie;
  } catch { /* Cookies are blocked; try localStorage. */ }
  try {
    return parseTheme(localStorage.getItem(THEME_KEY)) ?? 'system';
  } catch {
    return 'system';
  }
}

export function resolvedTheme() {
  return isDark(readTheme(), matchMedia(DARK_QUERY).matches) ? 'dark' : 'light';
}

export function applyTheme() {
  document.documentElement.classList.toggle('dark', resolvedTheme() === 'dark');
}

export function setTheme(theme) {
  let saved = false;
  try {
    document.cookie = themeCookie(theme, location.hostname);
    saved = themeFromCookie(document.cookie) === theme;
  } catch { /* Cookies are blocked; the choice is kept below. */ }
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch { /* Storage is blocked; the choice holds for this visit. */ }
  sessionTheme = saved ? null : theme;
  applyTheme();
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

/** Calls `onChange` when the preference or the OS setting may have changed, and keeps <html> in step. */
export function subscribeToTheme(onChange) {
  const media = matchMedia(DARK_QUERY);
  const update = () => {
    applyTheme();
    onChange();
  };
  media.addEventListener('change', update);
  window.addEventListener(CHANGE_EVENT, update);
  // Also on focus: the marketing site may have changed the shared cookie in another tab.
  window.addEventListener('focus', update);
  return () => {
    media.removeEventListener('change', update);
    window.removeEventListener(CHANGE_EVENT, update);
    window.removeEventListener('focus', update);
  };
}
