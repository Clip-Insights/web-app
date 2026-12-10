import { describe, expect, it } from 'vitest';
import { pageTitle } from './pageTitle';

describe('pageTitle', () => {
  it.each([
    ['/signup', 'Sign up free | Clip Insights'],
    ['/login', 'Log in | Clip Insights'],
    ['/', 'Dashboard | Clip Insights'],
    ['/files', 'Files | Clip Insights'],
    ['/files/abc-123', 'Files | Clip Insights'],
    ['/folders/', 'Folders | Clip Insights'],
    ['/settings', 'Account settings | Clip Insights'],
    ['/pricing', 'Plans & billing | Clip Insights'],
    ['/get-started', 'Get started | Clip Insights'],
    ['/signup-success', 'Check your inbox | Clip Insights'],
    ['/verify-email/uid/token', 'Verify your email | Clip Insights'],
    ['/reset-password/uid/token', 'Reset your password | Clip Insights'],
    ['/no-such-page', 'Page not found | Clip Insights'],
  ])('names %s', (path, title) => expect(pageTitle(path)).toBe(title));
});
