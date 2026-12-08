/* eslint-disable react/prop-types -- throwaway prototype code, removed once a direction is chosen */
import { useState } from 'react';
import { Folder, FolderPlus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export function ProtoDialog({ title, description, onClose, children, className = '' }) {
  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className={`gap-5 p-6 sm:max-w-md ${className}`} {...(description ? {} : { 'aria-describedby': undefined })}>
        <DialogHeader>
          <DialogTitle className="text-lg font-semibold tracking-tight">{title}</DialogTitle>
          {description && <DialogDescription className="leading-6">{description}</DialogDescription>}
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  );
}

export function ConfirmDialog({ title, description, confirmLabel, onConfirm, onClose }) {
  return (
    <ProtoDialog title={title} description={description} onClose={onClose}>
      <div className="flex justify-end gap-3">
        <Button variant="outline" onClick={onClose}>Cancel</Button>
        <Button variant="destructive-solid" onClick={() => { onConfirm(); onClose(); }}>{confirmLabel}</Button>
      </div>
    </ProtoDialog>
  );
}

export function NameDialog({ title, label, initial = '', submitLabel, onSubmit, onClose }) {
  const [value, setValue] = useState(initial);
  return (
    <ProtoDialog title={title} onClose={onClose}>
      <form className="grid gap-5" onSubmit={(event) => { event.preventDefault(); if (value.trim()) { onSubmit(value.trim()); onClose(); } }}>
        <div className="grid gap-2"><Label htmlFor="proto-name">{label}</Label><Input id="proto-name" autoFocus value={value} onChange={(event) => setValue(event.target.value)} onFocus={(event) => event.target.select()} /></div>
        <div className="flex justify-end gap-3"><Button type="button" variant="outline" onClick={onClose}>Cancel</Button><Button type="submit" disabled={!value.trim()}>{submitLabel}</Button></div>
      </form>
    </ProtoDialog>
  );
}

// Move dialog that can also create the destination, so "no folders yet" is no longer a dead end.
export function MoveDialog({ count, folders, current, onMove, onCreate, onClose }) {
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  return (
    <ProtoDialog title={`Move ${count === 1 ? 'file' : `${count} files`}`} description="Choose a folder." onClose={onClose}>
      <div className="-mx-2 max-h-72 space-y-0.5 overflow-y-auto">
        <button type="button" onClick={() => { onMove(null); onClose(); }} className="flex h-11 w-full items-center gap-3 rounded-md px-3 text-left text-sm text-muted-foreground hover:bg-muted">No folder</button>
        {folders.map(folder => (
          <button key={folder.id} type="button" disabled={folder.id === current} onClick={() => { onMove(folder.id); onClose(); }} className="flex h-11 w-full items-center gap-3 rounded-md px-3 text-left text-sm hover:bg-muted disabled:opacity-50">
            <Folder className="size-4 text-primary" aria-hidden="true" /><span className="truncate">{folder.name}</span>{folder.id === current && <span className="ml-auto text-xs text-muted-foreground">Current</span>}
          </button>
        ))}
      </div>
      {creating ? (
        <form className="flex gap-2" onSubmit={(event) => { event.preventDefault(); if (!name.trim()) return; const created = onCreate(name.trim()); onMove(created.id); onClose(); }}>
          <Input autoFocus aria-label="New folder name" placeholder="New folder name" value={name} onChange={(event) => setName(event.target.value)} />
          <Button type="submit" disabled={!name.trim()}>Create & move</Button>
        </form>
      ) : (
        <Button variant="ghost" className="justify-start text-primary" onClick={() => setCreating(true)}><FolderPlus aria-hidden="true" />New folder</Button>
      )}
    </ProtoDialog>
  );
}
