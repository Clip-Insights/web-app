// The first-run steps, shared by the dashboard checklist and the Get started page
// so both tick the same steps and point to the same places.
export const STORE_URL = 'https://chromewebstore.google.com/detail/clip-insights/ccgechmifoecebnimnccgahnoklklilj';
export const FOLDERS_PATH = '/folders';

/**
 * The extension can't be detected from the web app, but every PDF comes from it,
 * so a saved PDF also ticks the extension step.
 */
export function setupSteps({ fileCount, folderCount }) {
  return [
    { key: 'extension', title: 'Add the extension to Chrome', done: fileCount > 0 },
    { key: 'pdf', title: 'Save your first PDF here', done: fileCount > 0 },
    { key: 'folder', title: 'Give each course a folder', done: folderCount > 0 },
  ];
}
