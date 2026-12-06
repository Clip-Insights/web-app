import { render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { toast } from 'sonner';
import Alert from './Alert';
vi.mock('sonner',()=>({toast:Object.assign(vi.fn(()=>1),{dismiss:vi.fn(),success:vi.fn(()=>1),error:vi.fn(()=>1),info:vi.fn(()=>1),warning:vi.fn(()=>1)})}));
describe('notification replacement',()=>{
 it('does not dismiss a newer notification when an older one finishes closing',()=>{
  const close=vi.fn();
  const {rerender}=render(<Alert message="First update" type="info" onClose={close}/>);
  const oldClose=toast.info.mock.calls[0][1].onDismiss;
  rerender(<Alert message="Second update" type="info" onClose={close}/>);
  oldClose();
  expect(close).not.toHaveBeenCalled();
  toast.info.mock.calls[1][1].onAutoClose();
  expect(close).toHaveBeenCalledTimes(1);
  expect(toast.dismiss).toHaveBeenCalledWith(1);
 });
});
