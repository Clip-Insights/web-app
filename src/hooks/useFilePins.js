import { useMemo, useSyncExternalStore } from 'react';
import { toast } from 'sonner';
import { useAuth } from '@/context/useAuth';
import { useAccountProfile } from '@/context/useAccountProfile';

const MAX_PINS = 6;
const EMPTY = '[]';
const CHANGE_EVENT = 'ci-file-pins-change';

function read(key) {
  if (!key) return EMPTY;
  try {
    return localStorage.getItem(key) ?? EMPTY;
  } catch {
    return EMPTY;
  }
}

function parse(raw) {
  try {
    const ids = JSON.parse(raw);
    if (Array.isArray(ids)) return [...new Set(ids.filter(id => typeof id === 'string'))].slice(0, MAX_PINS);
  } catch {
    // An invalid saved value can be replaced the next time a file is pinned.
  }
  return [];
}

function subscribe(onChange) {
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener('storage', onChange);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener('storage', onChange);
  };
}

export default function useFilePins(files) {
  const { userId } = useAuth();
  const profile = useAccountProfile();
  const accountId = userId ?? profile?.data?.id ?? profile?.data?.user_id;
  const key = accountId == null ? null : `ci-file-pins-v1:${accountId}`;
  const raw = useSyncExternalStore(subscribe, () => read(key));
  const available = useMemo(() => new Set(files.map(file => String(file.id))), [files]);
  const ids = useMemo(() => parse(raw).filter(id => available.has(id)), [raw, available]);

  const toggle = (fileId) => {
    if (!key) return;
    const id = String(fileId);
    const saved = parse(read(key)).filter(entry => available.has(entry));
    const pinned = saved.includes(id);
    if (!pinned && saved.length >= MAX_PINS) {
      toast.error('You can pin up to six files. Unpin one to add another.');
      return;
    }
    const next = pinned ? saved.filter(entry => entry !== id) : [...saved, id];
    try {
      localStorage.setItem(key, JSON.stringify(next));
      window.dispatchEvent(new Event(CHANGE_EVENT));
    } catch {
      toast.error('Your pins couldn’t be saved in this browser.');
    }
  };

  return { accountId, ids, canPin: key != null, isPinned: (id) => ids.includes(String(id)), toggle };
}
