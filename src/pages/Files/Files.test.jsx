import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import Files from './Files';
import TitledRoutes from '../../layouts/TitledRoutes';
import { LibraryProvider } from '../../context/LibraryContext';
import Sidebar from '../../components/Sidebar/Sidebar';
import { SidebarProvider } from '@/components/ui/sidebar';
import { fetchMyPlan } from '../../services/planService';
const request = vi.fn();
vi.mock('../../context/useAuth',()=>({useAuth:()=>({authRequest:request,isAuthenticated:true})}));
vi.mock('../../services/planService',()=>({fetchMyPlan:vi.fn()}));
const show = path => render(<MemoryRouter initialEntries={[path]}><LibraryProvider><Routes><Route element={<TitledRoutes/>}><Route path="/files/:folder_id?" element={<Files/>}/><Route path="/folders" element={<h1>Folders destination</h1>}/></Route></Routes></LibraryProvider></MemoryRouter>);
beforeEach(()=>{
 vi.resetAllMocks();
 fetchMyPlan.mockResolvedValue({plan:{max_file_size_mb:5}});
 request.mockImplementation(async config => ({data:config.url.includes('folders/') ? [] : {files:[]}}));
});
describe('library recovery and upload feedback',()=>{
 it('distinguishes a missing folder and offers a route back',async()=>{
  request.mockImplementation(async config=>{ if(config.url.includes('folder-files')) throw {response:{status:404}}; return {data:[]}; });
  show('/files/missing');
  await screen.findByRole('heading',{name:'This folder isn’t available'});
  fireEvent.click(screen.getByRole('link',{name:'All folders'}));
  await screen.findByRole('heading',{name:'Folders destination'});
 });
 it('names the upload destination during an external drag and clears it on leave',async()=>{
  request.mockImplementation(async config=>({data:config.url.includes('folders/')?[{id:3,name:'Physics'}]:{files:[]}}));
  show('/files/3');
  const heading=await screen.findByRole('heading',{name:'Physics'});
  fireEvent.dragOver(heading,{dataTransfer:{types:['application/x-clip-files']}});
  expect(screen.queryByText(/Drop PDFs into/)).toBeNull();
  fireEvent.dragOver(heading,{dataTransfer:{types:['Files']}});
  expect(screen.getByRole('status').textContent).toBe('Drop PDFs into Physics');
  fireEvent.dragLeave(heading);
  expect(screen.queryByText(/Drop PDFs into/)).toBeNull();
 });

 it('reports the remaining batch and clears the busy state after the last upload',async()=>{
  const pending=[];
  request.mockImplementation(async config=>{
   if(config.method!=='post') return {data:config.url.includes('folders/')?[]:{files:[]}};
   return new Promise(resolve=>pending.push(()=>resolve({data:{file:{id:pending.length,name:config.data.get('file').name,path:'#'}}})));
  });
  const {container}=show('/files');
  await screen.findByRole('heading',{name:'Your study PDFs will live here'});
  const files=['one.pdf','two.pdf'].map(name=>new File(['pdf'],name,{type:'application/pdf'}));
  fireEvent.change(container.querySelector('input[type=file]'),{target:{files}});
  await waitFor(()=>expect(pending).toHaveLength(1));
  expect(screen.getByRole('button',{name:'Uploading · 2 left',busy:true}).disabled).toBe(true);
  pending[0]();
  await waitFor(()=>expect(pending).toHaveLength(2));
  expect(screen.getByRole('button',{name:'Uploading…',busy:true}).disabled).toBe(true);
  pending[1]();
  expect((await screen.findByRole('button',{name:'Upload PDF',busy:false})).disabled).toBe(false);
  expect(screen.getByRole('link',{name:/^two/})).toBeTruthy();
 });

 it('rejects an oversized file before uploading using the server plan limit',async()=>{
  const {container}=show('/files');
  const file = new File(['pdf'],'notes.pdf',{type:'application/pdf'});
  Object.defineProperty(file,'size',{value:5*1024*1024+1});
  fireEvent.change(container.querySelector('input[type=file]'),{target:{files:[file]}});
  expect((await screen.findByRole('alert')).textContent).toMatch(/5 MB per-file limit/);
  expect(request.mock.calls.some(([config])=>config.method==='post')).toBe(false);
 });
 it('keeps upload failure visible and permits choosing the same file again',async()=>{
  request.mockImplementation(async config=>{if(config.method==='post') throw {response:{data:{message:'Storage is full. Free some space first.'}}}; return {data:config.url.includes('folders/')?[]:{files:[]}};});
  const {container}=show('/files');
  const input=container.querySelector('input[type=file]');
  fireEvent.change(input,{target:{files:[new File(['pdf'],'notes.pdf',{type:'application/pdf'})]}});
  expect((await screen.findByRole('alert')).textContent).toMatch(/Storage is full/);
  expect(input.value).toBe('');
 });
});
describe('empty library',()=>{
 it('shows one focused empty state without the filter, folder navigation or table',async()=>{
  request.mockImplementation(async config=>({data:config.url.includes('folders/')?[{id:3,name:'Physics'}]:{files:[]}}));
  const {container}=show('/files');
  await screen.findByRole('heading',{name:'Your study PDFs will live here'});
  expect(screen.queryByLabelText('Filter files by name')).toBeNull();
  expect(screen.queryByRole('navigation',{name:'Folders'})).toBeNull();
  expect(screen.queryByRole('table')).toBeNull();
  expect(screen.queryByRole('button',{name:'New folder'})).toBeNull();
  expect(container.textContent).toMatch(/stay in your browser for only five days/);
  expect(screen.getByRole('link',{name:/How to export a PDF/}).getAttribute('href')).toBe('https://clipinsights.org/guides/notes-and-pdf-export');
 });
 it('opens the file picker from the primary action',async()=>{
  const {container}=show('/files');
  const click=vi.spyOn(container.querySelector('input[type=file]'),'click');
  fireEvent.click(await screen.findByRole('button',{name:'Upload a PDF'}));
  expect(click).toHaveBeenCalledTimes(1);
 });
 it('offers the store on desktop and a link to send to a computer on touch',async()=>{
  show('/files');
  const link=await screen.findByRole('link',{name:/Get the extension/});
  expect(link.getAttribute('href')).toContain('utm_campaign=empty-library');
  expect(link.className).toContain('[@media(hover:none)_and_(pointer:coarse)]:hidden');
  expect(screen.getByRole('button',{name:/Copy link|Share link/})).toBeTruthy();
  expect(screen.getByText('You can also drop a PDF anywhere on this page.').className).toContain('[@media(hover:none)_and_(pointer:coarse)]:hidden');
 });
 it('accepts a dropped PDF',async()=>{
  request.mockImplementation(async config=>config.method==='post'?{data:{file:{id:1,name:'dropped.pdf',path:'#'}}}:{data:config.url.includes('folders/')?[]:{files:[]}});
  show('/files');
  const heading=await screen.findByRole('heading',{name:'Your study PDFs will live here'});
  fireEvent.drop(heading,{dataTransfer:{types:['Files'],files:[new File(['pdf'],'dropped.pdf',{type:'application/pdf'})]}});
  expect(await screen.findByRole('link',{name:/^dropped/})).toBeTruthy();
  expect(screen.queryByRole('heading',{name:'Your study PDFs will live here'})).toBeNull();
 });
});
describe('files that share a name',()=>{
 const name='Linear algebra lecture 4.pdf';
 // Newest first under the default sort, so the second row is id 2.
 const twins=[{id:1,name,path:'#',size:1000,created_date:'2026-02-02T00:00:00Z'},{id:2,name,path:'#',size:1000,created_date:'2026-01-01T00:00:00Z'}];
 const mutations=method=>request.mock.calls.map(([config])=>config).filter(config=>config.method===method);
 beforeEach(()=>{request.mockImplementation(async config=>({data:config.url.includes('folders/')?[]:{files:twins}}));});
 it('renames only the clicked file',async()=>{
  const user=userEvent.setup();
  show('/files');
  const menus=await screen.findAllByRole('button',{name:`Actions for ${name}`});
  await user.click(menus[1]);
  await user.click(screen.getByRole('menuitem',{name:'Rename'}));
  const input=screen.getByLabelText(`New name for ${name}`);
  expect(input.value).toBe('Linear algebra lecture 4');
  await user.clear(input);
  await user.type(input,'Lecture 4 notes{Enter}');
  await screen.findByRole('button',{name:'Actions for Lecture 4 notes.pdf'});
  expect(mutations('patch')).toEqual([expect.objectContaining({data:{file_id:2,new_name:'Lecture 4 notes.pdf'}})]);
  expect(screen.getAllByRole('button',{name:`Actions for ${name}`})).toHaveLength(1);
 });
 it('deletes only the clicked file',async()=>{
  const user=userEvent.setup();
  show('/files');
  const menus=await screen.findAllByRole('button',{name:`Actions for ${name}`});
  await user.click(menus[1]);
  await user.click(screen.getByRole('menuitem',{name:'Delete'}));
  expect(screen.getByRole('dialog',{name:'Delete file?'})).toBeTruthy();
  expect(mutations('delete')).toEqual([]);
  await user.click(screen.getByRole('button',{name:'Delete file'}));
  await waitFor(()=>expect(screen.getAllByRole('button',{name:`Actions for ${name}`})).toHaveLength(1));
  expect(mutations('delete')).toEqual([expect.objectContaining({data:{file_id:2}})]);
  expect(screen.getByLabelText(`Select ${name}`)).toBeTruthy();
  expect(screen.queryByRole('dialog')).toBeNull();
 });
 it('keeps the file when the delete confirmation is dismissed',async()=>{
  const user=userEvent.setup();
  show('/files');
  const menus=await screen.findAllByRole('button',{name:`Actions for ${name}`});
  await user.click(menus[0]);
  await user.click(screen.getByRole('menuitem',{name:'Delete'}));
  await user.click(screen.getByRole('button',{name:'Cancel'}));
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(mutations('delete')).toEqual([]);
  expect(screen.getAllByRole('button',{name:`Actions for ${name}`})).toHaveLength(2);
 });
 it('keeps the confirmation open with a retry when the delete fails',async()=>{
  const user=userEvent.setup();
  let fail=true;
  request.mockImplementation(async config=>{
   if(config.method==='delete'&&fail) throw new Error('offline');
   return {data:config.url.includes('folders/')?[]:{files:twins}};
  });
  show('/files');
  const menus=await screen.findAllByRole('button',{name:`Actions for ${name}`});
  await user.click(menus[1]);
  await user.click(screen.getByRole('menuitem',{name:'Delete'}));
  await user.click(screen.getByRole('button',{name:'Delete file'}));
  const dialog=screen.getByRole('dialog',{name:'Delete file?'});
  expect((await within(dialog).findByRole('alert')).textContent).toMatch(/couldn’t be deleted/);
  expect(screen.getAllByRole('button',{name:`Actions for ${name}`,hidden:true})).toHaveLength(2);
  fail=false;
  await user.click(within(dialog).getByRole('button',{name:'Delete file'}));
  await waitFor(()=>expect(screen.queryByRole('dialog')).toBeNull());
  expect(screen.getAllByRole('button',{name:`Actions for ${name}`})).toHaveLength(1);
 });
});

describe('one library for files and folders',()=>{
 const folders=[{id:7,name:'Physics',items:99,size:0},{id:8,name:'Chemistry',items:0,size:0}];
 const files=[
  {id:1,name:'Waves.pdf',path:'#a',size:3*1024*1024,created_date:'2026-03-03T00:00:00Z',folder_id:7},
  {id:2,name:'Atoms.pdf',path:'#b',size:1*1024*1024,created_date:'2026-03-02T00:00:00Z',folder_id:null},
  {id:3,name:'Bonds.pdf',path:'#c',size:2*1024*1024,created_date:'2026-03-01T00:00:00Z',folder_id:8},
 ];
 const mutations=method=>request.mock.calls.map(([config])=>config).filter(config=>config.method===method);
 const names=()=>screen.getAllByRole('row').slice(1).map(row=>row.querySelector('a').textContent);
 beforeEach(()=>{request.mockImplementation(async config=>({data:config.url.includes('folders/')?folders:{files}}));});

 const openPicker=async(user,current)=>{
  await user.click(screen.getByRole('button',{name:`Folder: ${current}`}));
  return screen.findByRole('dialog',{name:'Choose a folder'});
 };
 it('filters to a folder or to files not in a folder, counting from the files themselves',async()=>{
  const user=userEvent.setup();
  const {unmount}=show('/files/7');
  await screen.findByRole('heading',{level:1,name:'Physics'});
  expect(names()).toEqual(['Waves']);
  let picker=await openPicker(user,'Physics');
  expect(within(picker).getByRole('link',{name:/Physics/}).getAttribute('aria-current')).toBe('page');
  expect(within(picker).getByRole('link',{name:/Physics/}).textContent).toMatch(/Physics1$/);
  expect(document.title).toBe('Physics | Clip Insights');
  await user.click(within(picker).getByRole('link',{name:/Chemistry/}));
  await screen.findByRole('heading',{level:1,name:'Chemistry'});
  await waitFor(()=>expect(screen.queryByRole('dialog')).toBeNull());
  expect(document.title).toBe('Chemistry | Clip Insights');
  picker=await openPicker(user,'Chemistry');
  await user.click(within(picker).getByRole('link',{name:/All files/}));
  await screen.findByRole('heading',{level:1,name:'All files'});
  expect(document.title).toBe('Files | Clip Insights');
  unmount();
  show('/files/unfiled');
  await screen.findByRole('heading',{level:1,name:'Not in a folder'});
  expect(names()).toEqual(['Atoms']);
  expect(document.title).toBe('Not in a folder | Clip Insights');
 });

 it('lists All files, the folders A to Z with counts, unfiled files and folder management in the picker',async()=>{
  const user=userEvent.setup();
  show('/files');
  await screen.findByRole('heading',{level:1,name:'All files'});
  const picker=await openPicker(user,'All files');
  const links=within(picker).getAllByRole('link');
  expect(links.map(link=>link.textContent)).toEqual(['All files3','Chemistry1','Physics1','Not in a folder1','Manage folders']);
  expect(links.map(link=>link.getAttribute('href'))).toEqual(['/files','/files/8','/files/7','/files/unfiled','/folders']);
  expect(links.filter(link=>link.hasAttribute('aria-current'))).toEqual([links[0]]);
 });

 it('returns focus to the picker button when the picker is dismissed',async()=>{
  const user=userEvent.setup();
  show('/files');
  await screen.findByRole('heading',{level:1,name:'All files'});
  const button=screen.getByRole('button',{name:'Folder: All files'});
  await user.click(button);
  await screen.findByRole('dialog',{name:'Choose a folder'});
  await user.keyboard('{Escape}');
  await waitFor(()=>expect(screen.queryByRole('dialog')).toBeNull());
  await waitFor(()=>expect(document.activeElement).toBe(button));
 });

 it('keeps the folder switcher to phones and points dragging at the sidebar',async()=>{
  show('/files');
  await screen.findByRole('heading',{level:1,name:'All files'});
  expect(screen.getByRole('navigation',{name:'Folders'}).className).toContain('md:hidden');
  expect(screen.queryByRole('link',{name:/^Chemistry/})).toBeNull();
  expect(screen.getByText(/drag files onto a folder in the sidebar/)).toBeTruthy();
 });

 it('moves selected files dropped on a sidebar folder and deselects them',async()=>{
  const user=userEvent.setup();
  render(<MemoryRouter initialEntries={['/files']}><LibraryProvider><SidebarProvider open onOpenChange={()=>{}}><Sidebar/><Routes><Route path="/files" element={<Files/>}/></Routes></SidebarProvider></LibraryProvider></MemoryRouter>);
  await screen.findByRole('heading',{level:1,name:'All files'});
  await user.click(screen.getByLabelText('Select Atoms.pdf'));
  expect(screen.getByText('1 selected')).toBeTruthy();
  const data={};
  const dataTransfer={types:['application/x-clip-files'],setData:(type,value)=>{data[type]=value;},getData:type=>data[type]};
  fireEvent.dragStart(screen.getByLabelText('Select Atoms.pdf').closest('tr'),{dataTransfer});
  fireEvent.drop(within(screen.getByRole('complementary')).getByRole('link',{name:/Chemistry/}),{dataTransfer});
  await waitFor(()=>expect(mutations('patch')).toEqual([expect.objectContaining({data:{file_id:2,folder_id:8}})]));
  await waitFor(()=>expect(screen.queryByText('1 selected')).toBeNull());
 });

 it('hides the Folder column inside a folder',async()=>{
  const {unmount}=show('/files');
  await screen.findByRole('heading',{level:1,name:'All files'});
  expect(screen.getByRole('columnheader',{name:'Folder'})).toBeTruthy();
  unmount();
  show('/files/7');
  await screen.findByRole('heading',{level:1,name:'Physics'});
  expect(screen.queryByRole('columnheader',{name:'Folder'})).toBeNull();
  expect(within(screen.getByRole('table')).queryByText(/Physics/)).toBeNull();
 });

 it('shows the row cursor rail only during keyboard navigation, not on initial load or pointer clicks',async()=>{
  const user=userEvent.setup();
  show('/files');
  await screen.findByRole('heading',{level:1,name:'All files'});
  const rows=()=>screen.getAllByRole('row').slice(1);
  expect(rows()[0].getAttribute('data-cursor')).toBeNull();
  await user.click(rows()[1]);
  expect(rows()[1].getAttribute('data-cursor')).toBeNull();
  rows()[0].focus();
  await user.keyboard('{ArrowDown}');
  expect(document.activeElement).toBe(rows()[1]);
  expect(rows()[1].getAttribute('data-cursor')).toBe('true');
  fireEvent.pointerDown(rows()[0]);
  expect(rows()[1].getAttribute('data-cursor')).toBeNull();
 });

 it('sorts by a column header and reports the order',async()=>{
  const user=userEvent.setup();
  show('/files');
  await screen.findByRole('heading',{level:1,name:'All files'});
  expect(names()).toEqual(['Waves','Atoms','Bonds']);
  await user.click(screen.getByRole('button',{name:'Name'}));
  expect(names()).toEqual(['Atoms','Bonds','Waves']);
  expect(screen.getByRole('columnheader',{name:'Name'}).getAttribute('aria-sort')).toBe('ascending');
  await user.click(screen.getByRole('button',{name:'Size'}));
  expect(names()).toEqual(['Waves','Bonds','Atoms']);
 });

 it('works from the keyboard while focus is in the list',async()=>{
  const user=userEvent.setup();
  show('/files');
  await screen.findByRole('heading',{level:1,name:'All files'});
  const rows=screen.getAllByRole('row').slice(1);
  rows[0].focus();
  await user.keyboard('j');
  expect(document.activeElement).toBe(screen.getAllByRole('row')[2]);
  await user.keyboard('x');
  expect(screen.getByText('1 selected')).toBeTruthy();
  await user.keyboard('m');
  const dialog=screen.getByRole('dialog',{name:'Move to folder'});
  await user.click(within(dialog).getByRole('button',{name:'Chemistry'}));
  await waitFor(()=>expect(mutations('patch')).toEqual([expect.objectContaining({data:{file_id:2,folder_id:8}})]));
  expect(screen.queryByText('1 selected')).toBeNull();
 });

 it('returns focus to the current row when a dialog opened by a shortcut closes',async()=>{
  const user=userEvent.setup();
  show('/files');
  await screen.findByRole('heading',{level:1,name:'All files'});
  screen.getAllByRole('row')[1].focus();
  await user.keyboard('j?');
  await screen.findByRole('dialog',{name:'Keyboard shortcuts'});
  await user.keyboard('{Escape}');
  await waitFor(()=>expect(screen.queryByRole('dialog')).toBeNull());
  await waitFor(()=>expect(document.activeElement).toBe(screen.getAllByRole('row')[2]));
  await user.keyboard('x');
  expect(screen.getByText('1 selected')).toBeTruthy();
 });

 it('ignores shortcuts while typing in the filter',async()=>{
  const user=userEvent.setup();
  show('/files');
  await screen.findByRole('heading',{level:1,name:'All files'});
  await user.type(screen.getByLabelText('Filter files by name'),'xmn');
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(screen.getByText(/No file names contain/)).toBeTruthy();
 });

 it('deletes the selected files after confirmation and keeps any that fail selected',async()=>{
  request.mockImplementation(async config=>{
   if(config.method==='delete'&&config.data.file_id===3) throw new Error('offline');
   return {data:config.url.includes('folders/')?folders:{files}};
  });
  const user=userEvent.setup();
  show('/files');
  await screen.findByRole('heading',{level:1,name:'All files'});
  await user.click(screen.getByLabelText('Select all files shown'));
  await user.click(screen.getByRole('button',{name:'Delete'}));
  await user.click(within(screen.getByRole('dialog',{name:'Delete 3 files?'})).getByRole('button',{name:'Delete files'}));
  await waitFor(()=>expect(names()).toEqual(['Bonds']));
  expect(screen.getByText('1 selected')).toBeTruthy();
 });

 it('names the first two files in a bulk delete, counts the rest, and focuses Cancel',async()=>{
  const user=userEvent.setup();
  show('/files');
  await screen.findByRole('heading',{level:1,name:'All files'});
  await user.click(screen.getByLabelText('Select all files shown'));
  await user.click(screen.getByRole('button',{name:'Delete'}));
  const dialog=screen.getByRole('dialog',{name:'Delete 3 files?'});
  expect(dialog.textContent).toMatch(/permanently deletes “Waves”, “Atoms” and 1 more from your account/);
  expect(document.activeElement).toBe(within(dialog).getByRole('button',{name:'Cancel'}));
 });
});
