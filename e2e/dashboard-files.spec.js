import { test as base, expect } from '@playwright/test';
import {
  K1_STORAGE_LIMIT_429,
  MB,
  RESEARCH_FOLDER_ID,
  createSyntheticPdfBuffer,
  installDashboardHarness,
} from './mockApi.js';

const test = base.extend({
  harness: [
    async ({ context, page, baseURL }, use) => {
      const harness = await installDashboardHarness(context, page, { baseURL });
      await use(harness);
      harness.assertNoUnexpectedActivity();
    },
    { auto: true },
  ],
});

async function assertNoHorizontalOverflow(page) {
  const metrics = await page.evaluate(() => {
    const viewport = document.documentElement.clientWidth;
    const contains = (el) => ['auto', 'scroll', 'hidden'].includes(getComputedStyle(el).overflowX);
    const clipped = [];
    for (const el of document.body.querySelectorAll('*')) {
      const rect = el.getBoundingClientRect();
      if (!rect.width || !rect.height || rect.right <= viewport + 1) continue;
      if (getComputedStyle(el).visibility === 'hidden') continue;
      let parent = el.parentElement;
      while (parent && parent !== document.body && !contains(parent)) parent = parent.parentElement;
      if (parent && parent !== document.body) continue;
      const label = (el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 40);
      clipped.push(`<${el.tagName.toLowerCase()}> right=${Math.round(rect.right)} "${label}"`);
    }
    return {
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: viewport,
      clipped: clipped.slice(0, 5),
    };
  });
  expect(
    metrics.scrollWidth,
    `Horizontal overflow detected (${metrics.scrollWidth}px > ${metrics.clientWidth}px)`
  ).toBeLessThanOrEqual(metrics.clientWidth);
  expect(metrics.clipped, `Content extends past the ${metrics.clientWidth}px viewport`).toEqual([]);
}

async function assertFocusInsideDialog(page, dialog) {
  const focusedInside = await dialog.evaluate((el) => el.contains(document.activeElement));
  expect(focusedInside, 'Expected keyboard focus to stay inside the open dialog').toBe(true);
}

async function uploadPdfThroughButton(page, buttonName, filename, sizeBytes) {
  const [chooser] = await Promise.all([
    page.waitForEvent('filechooser'),
    page.getByRole('button', { name: buttonName }).click(),
  ]);
  await chooser.setFiles({
    name: filename,
    mimeType: 'application/pdf',
    buffer: createSyntheticPdfBuffer(sizeBytes),
  });
}

test.describe('E2 dashboard file and error journeys', () => {
  test('loads authenticated library, uploads, renames, moves, rejects quota 429, and recovers cleanly', async ({
    page,
    harness,
  }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Ada');

    const nav = page.getByRole('navigation', { name: 'Workspace navigation' });
    await expect(nav.getByRole('link', { name: /All files/ })).toHaveText('All files2');
    await expect(nav.getByRole('link', { name: /Lectures/ })).toHaveText('Lectures1');
    await expect(nav.getByRole('link', { name: /Research/ })).toHaveText('Research0');
    await expect(nav.getByRole('link', { name: /Not in a folder/ })).toHaveText('Not in a folder1');

    const usageSection = page.getByRole('region', { name: /Free plan/ });
    await expect(usageSection).toContainText('15 of 100 MB');
    await expect(usageSection).toContainText('3 of 5 left');
    await expect(usageSection).toContainText('14 of 15 left');
    await expect(page.getByRole('region', { name: 'Where your storage goes' })).toContainText('15.0 MB saved');
    await expect(page.getByRole('region', { name: 'Allowances' })).toContainText('Free · All allowances OK');
    await assertNoHorizontalOverflow(page);

    await nav.getByRole('link', { name: /All files/ }).click();
    await expect(page).toHaveURL(/\/files$/);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('All files· 2');

    const table = page.getByRole('table', { name: 'All files' });
    await expect(table.getByRole('link', { name: 'lecture-notes', exact: true })).toBeVisible();
    await expect(table.getByRole('link', { name: 'unfiled-summary', exact: true })).toBeVisible();

    const storageBeforeUpload = harness.countRequests('GET', /storage-info\/$/);
    await uploadPdfThroughButton(page, 'Upload PDF', 'quantum-mechanics.pdf', 2 * MB);

    await expect(table.getByRole('link', { name: 'quantum-mechanics', exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { level: 1 })).toContainText('All files· 3');
    await expect(nav.getByRole('link', { name: /All files/ })).toHaveText('All files3');
    await expect(nav.getByRole('link', { name: /Not in a folder/ })).toHaveText('Not in a folder2');
    await expect.poll(() => harness.countRequests('GET', /storage-info\/$/)).toBeGreaterThan(storageBeforeUpload);

    await nav.getByRole('link', { name: 'Dashboard' }).click();
    await expect(page.getByRole('region', { name: /Free plan/ })).toContainText('17 of 100 MB');
    await expect(page.getByRole('region', { name: 'Where your storage goes' })).toContainText('17.0 MB saved');

    await nav.getByRole('link', { name: /All files/ }).click();
    await expect(page.getByRole('heading', { level: 1 })).toContainText('All files· 3');

    await page.getByRole('button', { name: 'Actions for quantum-mechanics.pdf' }).click();
    await page.getByRole('menuitem', { name: 'Rename' }).click();
    const renameInput = page.getByLabel('New name for quantum-mechanics.pdf');
    await expect(renameInput).toBeVisible();
    await expect(renameInput).toBeFocused();
    await renameInput.fill('Quantum Mechanics Notes');
    await renameInput.press('Enter');

    await expect(table.getByRole('link', { name: 'Quantum Mechanics Notes', exact: true })).toBeVisible();
    await expect(table.getByRole('link', { name: 'quantum-mechanics', exact: true })).toHaveCount(0);

    const movedFileActionsBtn = page.getByRole('button', { name: 'Actions for Quantum Mechanics Notes.pdf' });
    await movedFileActionsBtn.click();
    await page.getByRole('menuitem', { name: 'Move to folder' }).click();
    let moveDialog = page.getByRole('dialog', { name: 'Move to folder' });
    await expect(moveDialog).toBeVisible();
    await assertFocusInsideDialog(page, moveDialog);

    await page.keyboard.press('Escape');
    await expect(moveDialog).toHaveCount(0);
    await expect(movedFileActionsBtn).toBeFocused();

    await movedFileActionsBtn.click();
    await page.getByRole('menuitem', { name: 'Move to folder' }).click();
    moveDialog = page.getByRole('dialog', { name: 'Move to folder' });
    await expect(moveDialog).toBeVisible();
    await assertFocusInsideDialog(page, moveDialog);
    await moveDialog.getByRole('button', { name: 'Research' }).click();
    await expect(moveDialog).toHaveCount(0);

    await expect(nav.getByRole('link', { name: /All files/ })).toHaveText('All files3');
    await expect(nav.getByRole('link', { name: /Lectures/ })).toHaveText('Lectures1');
    await expect(nav.getByRole('link', { name: /Research/ })).toHaveText('Research1');
    await expect(nav.getByRole('link', { name: /Not in a folder/ })).toHaveText('Not in a folder1');

    await nav.getByRole('link', { name: /Research/ }).click();
    await expect(page).toHaveURL(new RegExp(`/files/${RESEARCH_FOLDER_ID}$`));
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Research· 1');
    await expect(page.getByRole('link', { name: 'Quantum Mechanics Notes', exact: true })).toBeVisible();

    await nav.getByRole('link', { name: /All files/ }).click();
    await expect(page.getByRole('heading', { level: 1 })).toContainText('All files· 3');

    harness.rejectNextUploadWithQuota(K1_STORAGE_LIMIT_429);
    await uploadPdfThroughButton(page, 'Upload PDF', 'overflow-slides.pdf', 1 * MB);

    const quotaAlert = page.getByRole('alert');
    await expect(quotaAlert).toBeVisible();
    await expect(quotaAlert).toContainText(K1_STORAGE_LIMIT_429.message);

    await expect(table.getByRole('link', { name: 'overflow-slides', exact: true })).toHaveCount(0);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('All files· 3');
    await expect(nav.getByRole('link', { name: /All files/ })).toHaveText('All files3');

    const newFolderBtn = page.getByRole('main').getByRole('button', { name: 'New folder' });
    await newFolderBtn.click();
    const newFolderDialog = page.getByRole('dialog', { name: 'New folder' });
    await expect(newFolderDialog).toBeVisible();
    await expect(newFolderDialog.getByLabel('Folder name')).toBeFocused();
    await page.keyboard.press('Tab');
    await assertFocusInsideDialog(page, newFolderDialog);
    await page.keyboard.press('Tab');
    await assertFocusInsideDialog(page, newFolderDialog);
    await page.keyboard.press('Escape');
    await expect(newFolderDialog).toHaveCount(0);
    await expect(newFolderBtn).toBeFocused();

    await table.getByRole('link', { name: 'Quantum Mechanics Notes', exact: true }).click();
    const previewPane = page.getByRole('complementary', { name: 'Quantum Mechanics Notes' });
    await expect(previewPane).toBeVisible();
    const paneRenameBtn = previewPane.getByRole('button', { name: 'Rename' });
    await paneRenameBtn.click();
    const renameDialog = page.getByRole('dialog', { name: 'Rename file' });
    await expect(renameDialog).toBeVisible();
    await expect(renameDialog.getByLabel('File name')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(renameDialog).toHaveCount(0);
    await expect(paneRenameBtn).toBeFocused();
    await previewPane.getByRole('button', { name: 'Close preview' }).click();
    await expect(previewPane).toHaveCount(0);

    await page.getByRole('button', { name: 'Actions for unfiled-summary.pdf' }).click();
    await page.getByRole('menuitem', { name: 'Delete' }).click();
    let deleteDialog = page.getByRole('dialog', { name: 'Delete file?' });
    await expect(deleteDialog).toBeVisible();
    await expect(deleteDialog.getByRole('button', { name: 'Cancel' })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(deleteDialog).toHaveCount(0);
    await expect(table.getByRole('link', { name: 'unfiled-summary', exact: true })).toBeVisible();

    const storageBeforeDelete = harness.countRequests('GET', /storage-info\/$/);
    await page.getByRole('button', { name: 'Actions for unfiled-summary.pdf' }).click();
    await page.getByRole('menuitem', { name: 'Delete' }).click();
    deleteDialog = page.getByRole('dialog', { name: 'Delete file?' });
    await expect(deleteDialog).toBeVisible();
    await deleteDialog.getByRole('button', { name: 'Delete file' }).click();
    await expect(deleteDialog).toHaveCount(0);

    await expect(table.getByRole('link', { name: 'unfiled-summary', exact: true })).toHaveCount(0);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('All files· 2');
    await expect(nav.getByRole('link', { name: /All files/ })).toHaveText('All files2');
    await expect(nav.getByRole('link', { name: /Not in a folder/ })).toHaveCount(0);
    await expect.poll(() => harness.countRequests('GET', /storage-info\/$/)).toBeGreaterThan(storageBeforeDelete);

    await nav.getByRole('link', { name: 'Dashboard' }).click();
    await expect(page.getByRole('region', { name: /Free plan/ })).toContainText('12 of 100 MB');
    await expect(page.getByRole('region', { name: 'Where your storage goes' })).toContainText('12.0 MB saved');
  });

  test('shows accessible error on failed folder fetch, keeps files usable, and recovers on retry and quiet refresh', async ({
    page,
    harness,
  }) => {
    harness.setFoldersStatus(500);

    await page.goto('/files');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('All files· 2');

    const folderAlert = page.getByRole('alert');
    await expect(folderAlert).toBeVisible();
    await expect(folderAlert).toContainText('Your folders couldn’t load. Files are shown without them.');

    const nav = page.getByRole('navigation', { name: 'Workspace navigation' });
    await expect(nav).toContainText('Folders couldn’t load.');

    const table = page.getByRole('table', { name: 'All files' });
    await expect(table.getByRole('link', { name: 'lecture-notes', exact: true })).toBeVisible();
    await expect(table.getByRole('link', { name: 'unfiled-summary', exact: true })).toBeVisible();

    const foldersCallsBeforeAlertRetry = harness.countRequests('GET', /folders\/$/);
    await folderAlert.getByRole('button', { name: 'Try again' }).click();
    await expect.poll(() => harness.countRequests('GET', /folders\/$/)).toBeGreaterThan(foldersCallsBeforeAlertRetry);
    await expect(folderAlert).toBeVisible();
    await expect(table.getByRole('link', { name: 'unfiled-summary', exact: true })).toBeVisible();

    const unfiledActionsBtn = page.getByRole('button', { name: 'Actions for unfiled-summary.pdf' });
    await unfiledActionsBtn.click();
    await page.getByRole('menuitem', { name: 'Move to folder' }).click();
    const moveDialog = page.getByRole('dialog', { name: 'Move to folder' });
    await expect(moveDialog).toBeVisible();
    await expect(moveDialog.getByRole('alert')).toContainText('Folder destinations couldn’t be loaded.');
    await assertFocusInsideDialog(page, moveDialog);
    await page.keyboard.press('Escape');
    await expect(moveDialog).toHaveCount(0);
    await expect(unfiledActionsBtn).toBeFocused();

    await unfiledActionsBtn.click();
    await page.getByRole('menuitem', { name: 'Move to folder' }).click();
    await expect(moveDialog).toBeVisible();
    const releaseFolders = harness.pauseNextFoldersGet();
    harness.setFoldersStatus(200);
    await moveDialog.getByRole('button', { name: 'Retry folders' }).click();
    await expect(moveDialog.getByRole('status', { name: 'Loading folder destinations' })).toBeVisible();
    await expect(moveDialog.getByText('No other folders yet')).toHaveCount(0);
    releaseFolders();

    await expect(moveDialog.getByRole('button', { name: 'Lectures' })).toBeVisible();
    await expect(moveDialog.getByRole('button', { name: 'Research' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(moveDialog).toHaveCount(0);
    await expect(page.locator('tbody tr[tabindex="0"]')).toBeFocused();

    await expect(page.getByRole('alert')).toHaveCount(0);
    await expect(nav.getByRole('link', { name: /Lectures/ })).toHaveText('Lectures1');
    await expect(nav.getByRole('link', { name: /Research/ })).toHaveText('Research0');
    await expect(nav.getByRole('link', { name: /Not in a folder/ })).toHaveText('Not in a folder1');

    const foldersCallsBeforeFailure = harness.countRequests('GET', /folders\/$/);
    harness.setFoldersStatus(500);
    await page.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await expect.poll(() => harness.countRequests('GET', /folders\/$/)).toBeGreaterThan(foldersCallsBeforeFailure);

    await expect(nav.getByRole('link', { name: /Lectures/ })).toHaveText('Lectures1');
    await expect(nav.getByRole('link', { name: /Research/ })).toHaveText('Research0');
    await expect(table.getByRole('link', { name: 'lecture-notes', exact: true })).toBeVisible();

    harness.addServerFolder('Seminars');
    harness.setFoldersStatus(200);
    await page.evaluate(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await expect(nav.getByRole('link', { name: /Seminars/ })).toHaveText('Seminars0');
    await assertNoHorizontalOverflow(page);
  });

  test('maintains clean layout, dark mode toggle, and keyboard-accessible controls across desktop and narrow viewports', async ({
    page,
  }) => {
    await page.goto('/files');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('All files· 2');
    await expect(page.locator('html')).not.toHaveClass(/\bdark\b/);
    await assertNoHorizontalOverflow(page);

    await page.getByRole('button', { name: 'Your account' }).click();
    await page.getByRole('menuitemradio', { name: 'Dark' }).click();
    await expect(page.locator('html')).toHaveClass(/\bdark\b/);
    await assertNoHorizontalOverflow(page);

    const firstRow = page.locator('tbody tr').first();
    await firstRow.focus();
    await page.keyboard.press('?');
    const shortcutsDialog = page.getByRole('dialog', { name: 'Keyboard shortcuts' });
    await expect(shortcutsDialog).toBeVisible();
    await assertFocusInsideDialog(page, shortcutsDialog);
    await page.keyboard.press('Escape');
    await expect(shortcutsDialog).toHaveCount(0);

    await page.setViewportSize({ width: 375, height: 812 });
    await expect(page.getByRole('button', { name: 'Folder: All files' })).toBeVisible();
    await assertNoHorizontalOverflow(page);

    await page.getByRole('button', { name: 'Folder: All files' }).click();
    const folderSheet = page.getByRole('dialog', { name: 'Choose a folder' });
    await expect(folderSheet).toBeVisible();
    await expect(folderSheet.getByRole('link', { name: /All files/ })).toHaveText('All files2');
    await expect(folderSheet.getByRole('link', { name: /Lectures/ })).toHaveText('Lectures1');
    await expect(folderSheet.getByRole('link', { name: /Research/ })).toHaveText('Research0');
    await page.keyboard.press('Escape');
    await expect(folderSheet).toHaveCount(0);

    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Ada');
    await assertNoHorizontalOverflow(page);
  });

  test('condenses the account card on phones and keeps the separate meters from 640px', async ({ page, harness }) => {
    const { state } = harness;
    const pro = state.plans.find((plan) => plan.slug === 'pro');
    state.allowedSpaceBytes = 1024 * MB;
    state.myPlan = {
      plan: pro,
      usage: {
        summary: { used: 0, limit: 25, remaining: 25, resets_at: null },
        chat: { used: 4, limit: 100, remaining: 96, resets_at: null },
      },
    };
    const sizes = [12, 9, 6, 3, 1.5, 1, 0.5];
    const id = (group, index) => `00000000-0000-4000-8000-0000000${group}000${index}`;
    state.folders = sizes.map((_, index) => ({
      id: id('a', index),
      name: index === 1 ? 'A folder name far too long to fit on one line of a phone' : `Folder ${index + 1}`,
      created_date: `2026-01-1${index}T07:00:00Z`,
    }));
    state.files = sizes.map((size, index) => ({
      id: id('b', index),
      name: `Lesson ${index + 1}.pdf`,
      path: `https://api.e2e.invalid/storage/${index}.pdf`,
      created_date: '2026-01-14T09:30:00Z',
      size: size * MB,
      folder_id: id('a', index),
    }));

    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/');
    const usage = page.getByRole('region', { name: 'Pro plan' });
    const space = page.getByRole('region', { name: 'Where your storage goes' });
    // One read for all boxes: PDF covers above the card can load between two reads and move it.
    const boxes = async (...locators) => {
      const handles = await Promise.all(locators.map((locator) => locator.elementHandle()));
      return page.evaluate((elements) => elements.map((element) => element.getBoundingClientRect().toJSON()), handles);
    };
    const middle = ({ y, height }) => y + height / 2;
    const meters = usage.locator('[data-slot="allowance-meter"]');
    const segments = space.locator('[data-slot="storage-segments"] > span');
    await expect(space.getByRole('link')).toHaveCount(6);

    for (const width of [320, 375, 639]) {
      await page.setViewportSize({ width, height: 812 });
      await assertNoHorizontalOverflow(page);
      await expect(meters.filter({ visible: true })).toHaveCount(1);
      const [card, plan, storageLabel, storage, bar, summaries, chat, title, total] = await boxes(
        usage,
        usage.getByRole('heading', { name: 'Pro plan' }),
        usage.getByText('Storage', { exact: true }),
        usage.getByText('33 MB of 1 GB'),
        meters.filter({ visible: true }),
        usage.getByText('25 of 25 left'),
        usage.getByText('96 of 100 left'),
        space.getByRole('heading'),
        space.getByText('33.0 MB saved')
      );
      expect(plan.x - card.x).toBeCloseTo(16, 0);
      expect(card.x + card.width - storage.x - storage.width).toBeCloseTo(16, 0);
      expect(storageLabel.x).toBeGreaterThanOrEqual(plan.x + plan.width);
      expect(storage.x).toBeGreaterThanOrEqual(storageLabel.x + storageLabel.width);
      expect(Math.abs(middle(plan) - middle(storage))).toBeLessThan(3);

      expect(bar.y).toBeGreaterThan(storage.y + storage.height);
      expect(bar.width).toBeCloseTo(card.width - 32, 0);
      await expect(usage.getByText('25 of 25 left')).toHaveCSS('font-size', '15px');
      expect(summaries.y).toBe(chat.y);
      expect(chat.x).toBeGreaterThan(card.x + card.width / 2);
      expect(Math.abs(title.y - total.y)).toBeLessThan(5);
      expect(total.x).toBeGreaterThanOrEqual(title.x + title.width);
    }

    await expect(segments).toHaveCount(6);
    const painted = await segments.evaluateAll((elements) =>
      elements.map((element) => {
        const { left, right, width, height } = element.getBoundingClientRect();
        return { left, right, width, height, color: getComputedStyle(element).backgroundColor };
      })
    );
    painted.forEach((segment, index) => {
      expect(segment.height).toBe(8);
      expect(segment.width / painted[0].width).toBeCloseTo([12, 9, 6, 3, 1.5, 1.5][index] / 12, 1);
      if (index > 0) expect(segment.left - painted[index - 1].right).toBeCloseTo(2, 1);
    });
    const dots = await space
      .getByRole('link')
      .evaluateAll((links) => links.map((link) => getComputedStyle(link.firstElementChild).backgroundColor));
    expect(dots).toEqual(painted.map(({ color }) => color));
    expect(new Set(dots).size).toBe(6);
    await expect(space.getByRole('link').last()).toHaveText('2 more folders');

    for (const width of [640, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      await expect(meters.filter({ visible: true })).toHaveCount(3);
      await expect(segments.filter({ visible: true })).toHaveCount(0);
      const [title, total] = await boxes(space.getByRole('heading'), space.getByText('33.0 MB saved'));
      expect(total.y).toBeGreaterThanOrEqual(title.y + title.height);
      await assertNoHorizontalOverflow(page);
    }

    await page.setViewportSize({ width: 375, height: 812 });
    const rows = space.getByRole('listitem');
    const [second] = await boxes(rows.nth(1));
    expect(second.height).toBeGreaterThanOrEqual(24);
    await rows.nth(1).click({ position: { x: second.width - 4, y: second.height / 2 } });
    await expect(page).toHaveURL(new RegExp(`/files/${state.folders[1].id}$`));
  });

  test('strict host isolation aborts and records unexpected external host requests', async ({ page, harness }) => {
    await page.goto('/files');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('All files· 2');

    const failed = await page.evaluate(async () => {
      try {
        await fetch('https://unexpected.invalid/probe');
        return false;
      } catch {
        return true;
      }
    });

    expect(failed).toBe(true);
    expect(harness.unexpectedRequests).toEqual(['GET https://unexpected.invalid/probe']);

    const closed = await page.evaluate(
      () =>
        new Promise((resolve) => {
          const socket = new WebSocket('wss://unexpected.invalid/socket');
          socket.onclose = () => resolve(true);
          socket.onerror = () => {};
          setTimeout(() => resolve(false), 5000);
        })
    );
    expect(closed).toBe(true);
    await expect
      .poll(() => harness.unexpectedRequests)
      .toEqual(['GET https://unexpected.invalid/probe', 'WEBSOCKET wss://unexpected.invalid/socket']);

    harness.acknowledgeBlockedRequests();
  });
});
