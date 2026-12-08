import * as A from './a';
import * as B from './b';
import * as C from './c';

export const DIRECTIONS = [
  { id: 'a', letter: 'A', name: 'Quiet desk', kind: 'Minimal · calm · spacious' },
  { id: 'b', letter: 'B', name: 'Workbench', kind: 'Dense · keyboard-first · productive' },
  { id: 'c', letter: 'C', name: 'Study shelf', kind: 'Premium · editorial · tactile' },
];

const s = (id, label) => ({ id, label });

// One entry per existing route (or route group that shares one layout).
export const PAGES = [
  { id: 'dashboard', label: 'Dashboard', route: '/', group: 'Workspace', states: [s('populated', 'Returning learner'), s('new', 'New account (empty)'), s('limit', 'Limits reached'), s('loading', 'Loading'), s('error', 'API failure')], component: 'Dashboard' },
  { id: 'files', label: 'Files', route: '/files/:folder_id?', group: 'Workspace', states: [s('populated', 'Populated'), s('large', 'Large library (73 files)'), s('selection', 'Bulk selection'), s('noresults', 'No search results'), s('uploadError', 'Upload rejected'), s('empty', 'Empty'), s('loading', 'Loading'), s('error', 'API failure')], component: 'Files' },
  { id: 'folders', label: 'Folders', route: '/folders', group: 'Workspace', states: [s('populated', 'Populated'), s('many', 'Many folders'), s('empty', 'Empty'), s('loading', 'Loading'), s('error', 'API failure')], component: 'Folders' },
  { id: 'get-started', label: 'Get started', route: '/get-started', group: 'Workspace', states: [s('new', 'Nothing done yet'), s('partial', 'Extension used, no uploads'), s('done', 'All steps done')], component: 'GetStarted' },
  { id: 'pricing', label: 'Pricing', route: '/pricing', group: 'Account', states: [s('free', 'Signed in · Free'), s('guest', 'Signed out visitor'), s('pro', 'Signed in · Pro'), s('cancelling', 'Pro, cancelling'), s('selected', 'Plan chosen on website'), s('activating', 'Payment confirming'), s('loading', 'Loading'), s('error', 'Catalogue failed')], component: 'Pricing' },
  { id: 'settings', label: 'Account settings', route: '/settings', group: 'Account', states: [s('ready', 'Loaded'), s('loading', 'Loading'), s('error', 'Partial failure')], component: 'Settings' },
  { id: 'login', label: 'Sign in', route: '/login', group: 'Sign-in & recovery', states: [s('default', 'Default'), s('error', 'Wrong password'), s('expired', 'Session expired'), s('plan', 'Arrived with a plan'), s('busy', 'Submitting')], component: 'Login' },
  { id: 'signup', label: 'Create account', route: '/signup', group: 'Sign-in & recovery', states: [s('default', 'Default'), s('error', 'Validation errors'), s('plan', 'Arrived with a plan')], component: 'Signup' },
  { id: 'recovery', label: 'Recovery & verification', route: '/reset-password, /verify-email, /signup-success', group: 'Sign-in & recovery', states: [s('forgot', 'Forgot password'), s('sent', 'Reset link sent'), s('newPassword', 'Choose new password'), s('checkInbox', 'Check inbox (after sign-up)'), s('verifying', 'Verifying email'), s('expiredLink', 'Expired link')], component: 'Recovery' },
  { id: 'not-found', label: 'Not found & errors', route: '*', group: 'Sign-in & recovery', states: [s('notFound', 'Page not found'), s('crash', 'Something broke')], component: 'NotFound' },
];

// Decided: Workbench (B) for the workspace and account, with the refined
// ledger dashboard; Study shelf (C) for sign-in and recovery. Each page now
// offers only its chosen design. The other directions' code is still on disk.
const WORKBENCH = { id: 'b', letter: 'B', name: 'Workbench', kind: 'Chosen for the workspace and account' };
const STUDY_SHELF = { id: 'c', letter: 'C', name: 'Study shelf', kind: 'Chosen for sign-in and recovery' };
const CHOSEN_BY_GROUP = { Workspace: WORKBENCH, Account: WORKBENCH, 'Sign-in & recovery': STUDY_SHELF };
const PAGE_OPTIONS = {
  dashboard: [{ id: 'b6', letter: 'B', name: 'Workbench · refined ledger', kind: 'Chosen for the dashboard' }],
};
export const optionsFor = (page) => PAGE_OPTIONS[page] ?? [CHOSEN_BY_GROUP[PAGES.find(entry => entry.id === page)?.group] ?? WORKBENCH];

const modules = { a: A, b: B, c: C };
export const variantFor = (page, option) => {
  const component = PAGES.find(entry => entry.id === page)?.component;
  const [, direction, number = ''] = /^([abc])(\d*)$/.exec(option) ?? [];
  return modules[direction]?.[`${component}${number}`];
};
