import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import Files from './Files';
import { fetchMyPlan } from '../../services/planService';
const request = vi.fn();
vi.mock('../../context/useAuth',()=>({useAuth:()=>({authRequest:request})}));
vi.mock('../../services/planService',()=>({fetchMyPlan:vi.fn()}));
const show = path => render(<MemoryRouter initialEntries={[path]}><Routes><Route path="/files/:folder_id?" element={<Files/>}/><Route path="/folders" element={<h1>Folders destination</h1>}/></Routes></MemoryRouter>);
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
  const input=screen.getByLabelText('File name');
  await user.clear(input);
  await user.type(input,'Lecture 4 notes');
  await user.click(screen.getByRole('button',{name:'Save name'}));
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
