import { describe, expect, it } from 'vitest';
import {
  UNFILED,
  fileTitle,
  filesInView,
  formatBytes,
  isUnfiled,
  namedFiles,
  visibleFiles,
  withExtension,
  withTones,
  sharePercent,
  storageBreakdown,
} from './library';

const files = [
  { id: 1, name: 'Notes 10.pdf', folder_id: 2, size: 300, created_date: '2026-12-01' },
  { id: 2, name: 'notes 9.pdf', folder_id: '2', size: 100, created_date: '2026-12-03' },
  { id: 3, name: 'Loose.pdf', folder_id: null, size: 200, created_date: '2026-12-02' },
  {
    id: 4,
    name: 'Old loose.pdf',
    folder_id: '00000000-0000-0000-0000-000000000000',
    size: 50,
    created_date: '2026-11-01',
  },
];
const names = (list) => list.map((file) => file.name);

describe('library views', () => {
  it('treats every legacy "no folder" value as unfiled', () => {
    expect(files.filter(isUnfiled).map((file) => file.id)).toEqual([3, 4]);
    expect(names(filesInView(files, UNFILED))).toEqual(['Loose.pdf', 'Old loose.pdf']);
  });

  it('matches a folder whether its id arrives as a number or a string', () => {
    expect(filesInView(files, '2')).toHaveLength(2);
    expect(filesInView(files, null)).toBe(files);
  });

  it('filters by name and sorts naturally, newest or largest first', () => {
    expect(names(visibleFiles(files, { view: 2, sort: 'name' }))).toEqual(['notes 9.pdf', 'Notes 10.pdf']);
    expect(names(visibleFiles(files, { query: ' LOOSE ' }))).toEqual(['Loose.pdf', 'Old loose.pdf']);
    expect(visibleFiles(files).map((file) => file.id)).toEqual([2, 3, 1, 4]);
    expect(visibleFiles(files, { sort: 'size' }).map((file) => file.id)).toEqual([1, 3, 2, 4]);
  });
});

describe('labels', () => {
  it('drops .pdf for display and keeps the extension on rename', () => {
    expect(fileTitle('Week 3.PDF')).toBe('Week 3');
    expect(withExtension('Week 4', 'Week 3.pdf')).toBe('Week 4.pdf');
    expect(withExtension('Week 4.PDF', 'Week 3.pdf')).toBe('Week 4.PDF');
  });

  it('formats sizes', () => {
    expect(formatBytes(10)).toBe('1 KB');
    expect(formatBytes(1.5 * 1024 * 1024)).toBe('1.5 MB');
    expect(formatBytes('x')).toBe('—');
  });

  it('gives the first five folders different tones, in the order they were made', () => {
    const folders = [7, 2, 9, 4, 5, 1].map((id, index) => ({ id, created_date: `2026-12-0${index + 1}` }));
    const tones = withTones(folders).map((folder) => folder.tone);
    expect(new Set(tones.slice(0, 5)).size).toBe(5);
    expect(tones[5]).toBe(tones[0]);
    expect(withTones(folders.slice(1)).find((folder) => folder.id === 2).tone).toBe(tones[0]);
  });

  it('names the first two files and counts the rest', () => {
    const named = (...names) => namedFiles(names.map((name) => ({ name })));
    expect(named('A.pdf')).toBe('“A”');
    expect(named('A.pdf', 'B.pdf')).toBe('“A” and “B”');
    expect(named('A.pdf', 'B.pdf', 'C.pdf')).toBe('“A”, “B” and 1 more');
    expect(named('A.pdf', 'B.pdf', 'C.pdf', 'D.pdf', 'E.pdf')).toBe('“A”, “B” and 3 more');
    expect(named()).toBe('');
  });
});

describe('storage shares', () => {
  const files = [
    { id: 1, folder_id: 7, size: 300 },
    { id: 2, folder_id: null, size: 500 },
    { id: 3, folder_id: '', size: 100 },
    { id: 4, folder_id: 8, size: 100 },
  ];
  const folders = [
    { id: 7, size: 300 },
    { id: 8, size: 100 },
  ];

  it('counts unfiled files in the total, so folder shares are of all files', () => {
    const { unfiled, total } = storageBreakdown(folders, files);
    expect(unfiled).toEqual({ items: 2, size: 600 });
    expect(total).toBe(1000);
    expect(sharePercent(300, total)).toBe(30);
    expect(sharePercent(unfiled.size, total)).toBe(60);
  });

  it('shows nothing as 0% and a sliver as 1%', () => {
    expect(sharePercent(0, 1000)).toBe(0);
    expect(sharePercent(100, 0)).toBe(0);
    expect(sharePercent(1, 1000)).toBe(1);
  });

  it('treats unknown folder sizes as taking no space', () => {
    expect(storageBreakdown([{ id: 7, size: null }], []).total).toBe(0);
  });
});
