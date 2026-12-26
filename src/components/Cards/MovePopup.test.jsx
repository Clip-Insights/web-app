import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import MovePopup from './MovePopup';
import { FolderNameTakenError } from '@/lib/library';

describe('MovePopup', () => {
  it('lets someone with no folders name one and moves the file into it', async () => {
    const user = userEvent.setup();
    const onCreateFolder = vi.fn().mockResolvedValue({ id: 42, name: 'Physics' });
    const onSelect = vi.fn();
    render(<MovePopup folders={[]} onSelect={onSelect} onCancel={vi.fn()} onCreateFolder={onCreateFolder} />);
    await user.type(screen.getByLabelText('New folder name'), '  Physics  ');
    await user.click(screen.getByRole('button', { name: 'Create and move' }));
    expect(onCreateFolder).toHaveBeenCalledWith('Physics');
    expect(onSelect).toHaveBeenCalledWith(42);
  });

  it('asks for a name instead of creating a blank folder', async () => {
    const user = userEvent.setup();
    const onCreateFolder = vi.fn();
    render(<MovePopup folders={[]} onSelect={vi.fn()} onCancel={vi.fn()} onCreateFolder={onCreateFolder} />);
    await user.click(screen.getByRole('button', { name: 'Create and move' }));
    expect(screen.getByRole('alert').textContent).toBe('Enter a folder name.');
    expect(onCreateFolder).not.toHaveBeenCalled();
  });

  it('keeps the form open with a reason when the folder can’t be created', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    render(
      <MovePopup
        folders={[]}
        onSelect={onSelect}
        onCancel={vi.fn()}
        onCreateFolder={vi.fn().mockRejectedValue(new Error('offline'))}
      />
    );
    await user.type(screen.getByLabelText('New folder name'), 'Physics{Enter}');
    expect((await screen.findByRole('alert')).textContent).toMatch(/couldn’t be created/);
    expect(onSelect).not.toHaveBeenCalled();
    expect(screen.getByLabelText('New folder name').value).toBe('Physics');
  });

  it('says when the new folder’s name is already taken', async () => {
    const user = userEvent.setup();
    render(
      <MovePopup
        folders={[]}
        onSelect={vi.fn()}
        onCancel={vi.fn()}
        onCreateFolder={vi.fn().mockRejectedValue(new FolderNameTakenError('Physics'))}
      />
    );
    await user.type(screen.getByLabelText('New folder name'), 'physics{Enter}');
    expect((await screen.findByRole('alert')).textContent).toBe(
      'You already have a folder called “Physics”. Choose another name.'
    );
  });

  it('offers a new folder below the existing ones', async () => {
    const user = userEvent.setup();
    render(
      <MovePopup
        folders={[{ id: 1, name: 'Chemistry' }]}
        onSelect={vi.fn()}
        onCancel={vi.fn()}
        onCreateFolder={vi.fn()}
      />
    );
    expect(screen.queryByLabelText('New folder name')).toBeNull();
    await user.click(screen.getByRole('button', { name: 'New folder' }));
    expect(screen.getByLabelText('New folder name')).toBeTruthy();
  });
});
