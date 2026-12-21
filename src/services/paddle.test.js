import { beforeEach, describe, expect, it, vi } from 'vitest';
let callback;
beforeEach(()=>{vi.resetModules();document.head.innerHTML='';window.Paddle={Environment:{set:vi.fn()},Initialize:vi.fn(config=>{callback=config.eventCallback;}),Checkout:{open:vi.fn()}};});
describe('checkout event lifecycle',()=>{
 it('does not activate a plan from a previously closed checkout listener',async()=>{
  const {openCheckout}=await import('./paddle');
  const previous=vi.fn(),current=vi.fn();
  const first=openCheckout({environment:'sandbox',client_token:'test'},{onSuccess:previous});
  document.head.querySelector('script').onload();await first;
  callback({name:'checkout.closed'});
  await openCheckout({environment:'sandbox',client_token:'test'},{onSuccess:current});
  callback({name:'checkout.completed'});
  expect(previous).not.toHaveBeenCalled();expect(current).toHaveBeenCalledTimes(1);
 });
 it.each([
  [[], false],
  [['checkout.payment.initiated'], true],
  [['checkout.payment.initiated', 'checkout.payment.failed'], false],
 ])('reports whether closing leaves the payment unknown after %j', async (events, unknown) => {
  const {openCheckout}=await import('./paddle');
  const onClose=vi.fn();
  const opening=openCheckout({environment:'sandbox',client_token:'test'},{onClose});
  document.head.querySelector('script').onload();
  await opening;
  for(const name of events) callback({name});
  callback({name:'checkout.closed'});
  expect(onClose).toHaveBeenCalledExactlyOnceWith(unknown);
 });
 it('allows another SDK load after a temporary network failure',async()=>{
  const {loadPaddle}=await import('./paddle');
  const first=loadPaddle('sandbox','test');
  const rejected=expect(first).rejects.toThrow('Failed to load Paddle.js');
  document.head.querySelector('script').onerror();await rejected;
  const second=loadPaddle('sandbox','test');
  expect(document.head.querySelectorAll('script')).toHaveLength(1);document.head.querySelector('script').onload();
  await expect(second).resolves.toBe(window.Paddle);
 });
 it('passes checkout_id in customData only when provided by checkout config', async () => {
  const { openCheckout } = await import('./paddle');
  const first = openCheckout({ environment: 'sandbox', client_token: 'test', price_id: 'pri_1', email: 'a@b.test', user_id: 'u1', checkout_id: 'chk_1' });
  document.head.querySelector('script').onload();
  await first;
  expect(window.Paddle.Checkout.open).toHaveBeenLastCalledWith(expect.objectContaining({
    customData: { user_id: 'u1', checkout_id: 'chk_1' },
  }));
  await openCheckout({ environment: 'sandbox', client_token: 'test', price_id: 'pri_2', email: 'a@b.test', user_id: 'u1' });
  expect(window.Paddle.Checkout.open).toHaveBeenLastCalledWith(expect.objectContaining({
    customData: { user_id: 'u1' },
  }));
 });
});
