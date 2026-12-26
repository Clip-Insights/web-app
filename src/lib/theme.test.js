import html from '../../index.html?raw';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { isDark, readTheme, setTheme, subscribeToTheme, themeCookie, themeFromCookie } from './theme';

function system(dark) {
  const listeners = new Set();
  const media = {
    matches: dark,
    addEventListener: (_, listener) => listeners.add(listener),
    removeEventListener: (_, listener) => listeners.delete(listener),
  };
  vi.stubGlobal('matchMedia', () => media);
  return (value) => {
    media.matches = value;
    listeners.forEach((listener) => listener());
  };
}
const clear = () => {
  document.cookie = 'ci-theme=; path=/; max-age=0';
  localStorage.removeItem('ci-theme');
  document.documentElement.classList.remove('dark');
};
afterEach(() => {
  clear();
  vi.unstubAllGlobals();
});
const dark = () => document.documentElement.classList.contains('dark');

describe('theme preference', () => {
  it('reads only valid values from the cookie', () => {
    expect(themeFromCookie('a=1; ci-theme=dark; b=2')).toBe('dark');
    expect(themeFromCookie('ci-theme=purple')).toBeNull();
    expect(themeFromCookie('not-ci-theme=dark')).toBeNull();
  });

  it('resolves system from the OS', () => {
    expect(isDark('system', true)).toBe(true);
    expect(isDark('system', false)).toBe(false);
    expect(isDark('light', true)).toBe(false);
    expect(isDark('dark', false)).toBe(true);
  });

  it('shares the cookie only across clipinsights.org hosts', () => {
    const base = 'ci-theme=dark; path=/; max-age=31536000; SameSite=Lax';
    expect(themeCookie('dark', 'app.clipinsights.org')).toBe(`${base}; domain=.clipinsights.org`);
    expect(themeCookie('dark', 'clipinsights.org')).toBe(`${base}; domain=.clipinsights.org`);
    expect(themeCookie('dark', 'localhost')).toBe(base);
    expect(themeCookie('dark', 'notclipinsights.org')).toBe(base);
  });

  it('prefers the cookie, then localStorage, then system', () => {
    expect(readTheme()).toBe('system');
    localStorage.setItem('ci-theme', 'light');
    expect(readTheme()).toBe('light');
    document.cookie = 'ci-theme=dark; path=/';
    expect(readTheme()).toBe('dark');
  });

  it('applies the session theme when browser storage is blocked', () => {
    system(false);
    const blocked = () => {
      throw new DOMException('Storage blocked', 'SecurityError');
    };
    const cookie = vi.spyOn(document, 'cookie', 'get').mockImplementation(blocked);
    vi.stubGlobal('localStorage', { getItem: blocked, setItem: blocked });
    try {
      expect(readTheme()).toBe('system');
      setTheme('dark');
      expect(readTheme()).toBe('dark');
      expect(dark()).toBe(true);
    } finally {
      cookie.mockRestore();
      vi.unstubAllGlobals();
      setTheme('system');
    }
  });

  it('saves to both stores and applies the class', () => {
    system(false);
    setTheme('dark');
    expect(document.cookie).toContain('ci-theme=dark');
    expect(localStorage.getItem('ci-theme')).toBe('dark');
    expect(dark()).toBe(true);
    setTheme('light');
    expect(dark()).toBe(false);
  });

  it('follows the OS while set to system, and not otherwise', () => {
    const change = system(false);
    const unsubscribe = subscribeToTheme(() => {});
    change(true);
    expect(dark()).toBe(true);
    setTheme('light');
    change(true);
    expect(dark()).toBe(false);
    unsubscribe();
  });
});

describe('the inline script in index.html', () => {
  const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
  const run = () => new Function(script)();

  it.each([
    [null, null, false, false],
    [null, null, true, true],
    ['dark', null, false, true],
    ['light', 'dark', true, false],
    [null, 'dark', false, true],
    [null, 'light', true, false],
    ['system', 'dark', false, false],
    ['nonsense', null, true, true],
  ])('cookie %s, storage %s, OS dark %s -> dark %s', (cookie, stored, osDark, expected) => {
    system(osDark);
    if (cookie) document.cookie = `ci-theme=${cookie}; path=/`;
    if (stored) localStorage.setItem('ci-theme', stored);
    run();
    expect(dark()).toBe(expected);
  });
});
