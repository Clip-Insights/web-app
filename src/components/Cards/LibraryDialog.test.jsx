import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import LibraryDialog from './LibraryDialog';
import CardActions from './CardActions';

describe('LibraryDialog focus management', () => {
  it('returns focus to the button that opened the dialog when dismissed with Escape', async () => {
    function Harness() {
      const [open, setOpen] = useState(false);
      return (
        <>
          <button type="button" onClick={() => setOpen(true)}>
            Open dialog
          </button>
          {open && (
            <LibraryDialog title="Example" onClose={() => setOpen(false)}>
              <button type="button">Inside</button>
            </LibraryDialog>
          )}
        </>
      );
    }

    const user = userEvent.setup();
    render(<Harness />);
    const trigger = screen.getByRole('button', { name: 'Open dialog' });
    await user.click(trigger);
    await screen.findByRole('dialog', { name: 'Example' });
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(trigger));
  });

  it('returns focus to the dropdown menu trigger when opened from a menu item', async () => {
    function Harness() {
      const [open, setOpen] = useState(false);
      return (
        <>
          <CardActions name="notes.pdf" actions={[{ label: 'Move to folder', onClick: () => setOpen(true) }]} />
          {open && (
            <LibraryDialog title="Move to folder" onClose={() => setOpen(false)}>
              <button type="button">Cancel</button>
            </LibraryDialog>
          )}
        </>
      );
    }

    const user = userEvent.setup();
    render(<Harness />);
    const menuTrigger = screen.getByRole('button', { name: 'Actions for notes.pdf' });
    await user.click(menuTrigger);
    await user.click(screen.getByRole('menuitem', { name: 'Move to folder' }));
    await screen.findByRole('dialog', { name: 'Move to folder' });
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(menuTrigger));
  });

  it('keeps caller-assigned focus when closing moves focus elsewhere', async () => {
    function Harness() {
      const [open, setOpen] = useState(false);
      return (
        <>
          <button type="button" onClick={() => setOpen(true)}>
            Open dialog
          </button>
          <a href="#fallback">Fallback destination</a>
          {open && (
            <LibraryDialog title="Confirm" onClose={() => setOpen(false)}>
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  setTimeout(() => document.querySelector('a[href="#fallback"]')?.focus(), 0);
                }}
              >
                Confirm action
              </button>
            </LibraryDialog>
          )}
        </>
      );
    }

    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole('button', { name: 'Open dialog' }));
    await user.click(await screen.findByRole('button', { name: 'Confirm action' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getByRole('link', { name: 'Fallback destination' }))
    );
  });
});
