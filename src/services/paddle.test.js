import { beforeEach, describe, expect, it, vi } from 'vitest';
let callback;
beforeEach(() => {
  vi.resetModules();
  document.head.innerHTML = '';
  window.Paddle = {
    Environment: { set: vi.fn() },
    Initialize: vi.fn((config) => {
      callback = config.eventCallback;
    }),
    Checkout: { open: vi.fn() },
  };
});
describe('checkout event lifecycle', () => {
  it('does not activate a plan from a previously closed checkout listener', async () => {
    const { openCheckout } = await import('./paddle');
    const previous = vi.fn(),
      current = vi.fn();
    const first = openCheckout({ environment: 'sandbox', client_token: 'test' }, { onSuccess: previous });
    document.head.querySelector('script').onload();
    await first;
    callback({ name: 'checkout.closed' });
    await openCheckout({ environment: 'sandbox', client_token: 'test' }, { onSuccess: current });
    callback({ name: 'checkout.completed' });
    expect(previous).not.toHaveBeenCalled();
    expect(current).toHaveBeenCalledTimes(1);
  });
  it.each([
    [[], false],
    [['checkout.payment.initiated'], true],
    [['checkout.payment.initiated', 'checkout.payment.failed'], false],
    [['checkout.payment.initiated', 'checkout.payment.dismissed'], false],
  ])('reports whether closing an unpaid checkout leaves the payment unknown after %j', async (events, unknown) => {
    const { openCheckout } = await import('./paddle');
    const onClose = vi.fn();
    const opening = openCheckout({ environment: 'sandbox', client_token: 'test' }, { onClose });
    document.head.querySelector('script').onload();
    await opening;
    for (const name of events) callback({ name });
    callback({ name: 'checkout.closed', data: { status: 'ready' } });
    expect(onClose).toHaveBeenCalledExactlyOnceWith(unknown);
  });
  it('allows another SDK load after a temporary network failure', async () => {
    const { loadPaddle } = await import('./paddle');
    const first = loadPaddle('sandbox', 'test');
    const rejected = expect(first).rejects.toThrow('Failed to load Paddle.js');
    document.head.querySelector('script').onerror();
    await rejected;
    const second = loadPaddle('sandbox', 'test');
    expect(document.head.querySelectorAll('script')).toHaveLength(1);
    document.head.querySelector('script').onload();
    await expect(second).resolves.toBe(window.Paddle);
  });
  it('passes checkout_id in customData only when provided by checkout config', async () => {
    const { openCheckout } = await import('./paddle');
    const first = openCheckout({
      environment: 'sandbox',
      client_token: 'test',
      price_id: 'pri_1',
      email: 'a@b.test',
      user_id: 'u1',
      checkout_id: 'chk_1',
    });
    document.head.querySelector('script').onload();
    await first;
    expect(window.Paddle.Checkout.open).toHaveBeenLastCalledWith(
      expect.objectContaining({
        customData: { user_id: 'u1', checkout_id: 'chk_1' },
      })
    );
    await openCheckout({
      environment: 'sandbox',
      client_token: 'test',
      price_id: 'pri_2',
      email: 'a@b.test',
      user_id: 'u1',
    });
    expect(window.Paddle.Checkout.open).toHaveBeenLastCalledWith(
      expect.objectContaining({
        customData: { user_id: 'u1' },
      })
    );
  });
  describe('for a leased checkout', () => {
    const mine = (extra = {}) => ({
      id: 'che_mine',
      custom_data: { user_id: 'u1', checkout_id: 'chk_mine' },
      ...extra,
    });
    const other = (extra = {}) => ({
      id: 'che_other',
      custom_data: { user_id: 'u1', checkout_id: 'chk_other' },
      ...extra,
    });
    const open = async (checkoutId = 'chk_mine') => {
      const { openCheckout } = await import('./paddle');
      const handlers = { onSuccess: vi.fn(), onError: vi.fn(), onClose: vi.fn() };
      const opening = openCheckout(
        { environment: 'sandbox', client_token: 'test', price_id: 'pri_1', user_id: 'u1', checkout_id: checkoutId },
        handlers
      );
      document.head.querySelector('script').onload?.();
      await opening;
      return handlers;
    };

    it.each(['draft', 'ready'])('reports nonpayment when its own checkout closes as %s', async (status) => {
      const { onClose } = await open();
      callback({ name: 'checkout.closed', data: mine({ status }) });
      expect(onClose).toHaveBeenCalledExactlyOnceWith(false);
    });

    it.each([
      ['no data', undefined],
      ['no status', mine()],
      ['a null status', mine({ status: null })],
      ['an unfamiliar status', mine({ status: 'something_new' })],
      ['status billed', mine({ status: 'billed' })],
      ['status paid', mine({ status: 'paid' })],
      ['status completed', mine({ status: 'completed' })],
      ['status past_due', mine({ status: 'past_due' })],
      ['an unpaid status that names no checkout', { status: 'ready' }],
    ])('keeps the payment unknown when closing with %s', async (_label, data) => {
      const { onClose } = await open();
      callback({ name: 'checkout.closed', data });
      expect(onClose).toHaveBeenCalledExactlyOnceWith(true);
    });

    it('keeps the payment unknown when a failed attempt is followed by a close without status', async () => {
      const { onClose } = await open();
      callback({ name: 'checkout.payment.initiated', data: mine() });
      callback({ name: 'checkout.payment.failed', data: mine() });
      callback({ name: 'checkout.closed', data: mine() });
      expect(onClose).toHaveBeenCalledExactlyOnceWith(true);
    });

    it('recognises its own close by Paddle checkout id once an earlier event tied the two together', async () => {
      const { onClose } = await open();
      callback({ name: 'checkout.loaded', data: mine({ status: 'draft' }) });
      callback({ name: 'checkout.closed', data: { id: 'che_mine', status: 'ready' } });
      expect(onClose).toHaveBeenCalledExactlyOnceWith(false);
    });

    it('ignores every event of an unrelated checkout', async () => {
      const { onSuccess, onError, onClose } = await open();
      callback({ name: 'checkout.loaded', data: mine({ status: 'draft' }) });
      callback({ name: 'checkout.payment.initiated', data: mine({ status: 'ready' }) });
      callback({ name: 'checkout.payment.failed', data: other() });
      callback({ name: 'checkout.closed', data: other({ status: 'ready' }) });
      callback({ name: 'checkout.closed', data: { id: 'che_other', status: 'ready' } });
      callback({ name: 'checkout.error', data: other() });
      callback({ name: 'checkout.completed', data: other({ status: 'completed' }) });
      expect(onSuccess).not.toHaveBeenCalled();
      expect(onError).not.toHaveBeenCalled();
      expect(onClose).not.toHaveBeenCalled();
      callback({ name: 'checkout.closed', data: mine({ status: 'ready' }) });
      expect(onClose).toHaveBeenCalledExactlyOnceWith(true);
    });

    it('still reports a completion that arrives after an uncertain close, once', async () => {
      const { onSuccess, onClose } = await open();
      callback({ name: 'checkout.closed', data: mine() });
      callback({ name: 'checkout.closed', data: mine({ status: 'ready' }) });
      callback({ name: 'checkout.completed' });
      callback({ name: 'checkout.completed', data: other() });
      expect(onSuccess).not.toHaveBeenCalled();
      callback({ name: 'checkout.completed', data: mine({ status: 'completed' }) });
      callback({ name: 'checkout.completed', data: mine({ status: 'completed' }) });
      expect(onClose).toHaveBeenCalledExactlyOnceWith(true);
      expect(onSuccess).toHaveBeenCalledTimes(1);
    });

    describe.each(['checkout.payment.failed', 'checkout.payment.dismissed'])(
      'when %s follows its own payment',
      (name) => {
        it.each([
          ['no data', undefined],
          ['data naming no checkout', { status: 'ready' }],
          ['a Paddle id that contradicts its checkout_id', mine({ id: 'che_second' })],
        ])('stays locked after %s and still reports the late completion', async (_label, data) => {
          const { onSuccess, onClose } = await open();
          callback({ name: 'checkout.payment.initiated', data: mine() });
          callback({ name, data });
          callback({ name: 'checkout.closed', data: mine({ status: 'ready' }) });
          expect(onClose).toHaveBeenCalledExactlyOnceWith(true);
          callback({ name: 'checkout.completed', data: mine({ status: 'completed' }) });
          expect(onSuccess).toHaveBeenCalledTimes(1);
        });

        it('unlocks when it carries only the bound Paddle id', async () => {
          const { onClose } = await open();
          callback({ name: 'checkout.payment.initiated', data: mine() });
          callback({ name, data: { id: 'che_mine' } });
          callback({ name: 'checkout.closed', data: { id: 'che_mine', status: 'ready' } });
          expect(onClose).toHaveBeenCalledExactlyOnceWith(false);
        });
      }
    );

    it('does not report success for a completion that names no checkout', async () => {
      const { onSuccess } = await open();
      callback({ name: 'checkout.completed' });
      callback({ name: 'checkout.completed', data: { status: 'completed' } });
      callback({ name: 'checkout.completed', data: { id: 'che_unbound', status: 'completed' } });
      expect(onSuccess).not.toHaveBeenCalled();
      callback({ name: 'checkout.completed', data: mine({ status: 'completed' }) });
      expect(onSuccess).toHaveBeenCalledTimes(1);
    });

    it('keeps the payment unknown when an unpaid close contradicts the bound Paddle id', async () => {
      const { onClose } = await open();
      callback({ name: 'checkout.loaded', data: mine({ status: 'draft' }) });
      callback({ name: 'checkout.closed', data: mine({ id: 'che_second', status: 'ready' }) });
      expect(onClose).toHaveBeenCalledExactlyOnceWith(true);
    });

    it('waits for a consistent late completion when Paddle ids conflict', async () => {
      const { onSuccess } = await open();
      callback({ name: 'checkout.loaded', data: mine({ status: 'draft' }) });
      callback({ name: 'checkout.closed', data: mine() });
      callback({ name: 'checkout.completed', data: mine({ id: 'che_second', status: 'completed' }) });
      expect(onSuccess).not.toHaveBeenCalled();
      callback({ name: 'checkout.completed', data: { id: 'che_mine', status: 'completed' } });
      expect(onSuccess).toHaveBeenCalledTimes(1);
    });

    it('keeps the reservation if an unidentified completion precedes an unpaid close', async () => {
      const { onSuccess, onClose } = await open();
      callback({ name: 'checkout.loaded', data: mine() });
      callback({ name: 'checkout.completed', data: { status: 'completed' } });
      callback({ name: 'checkout.closed', data: mine({ status: 'ready' }) });
      expect(onClose).toHaveBeenCalledExactlyOnceWith(true);
      expect(onSuccess).not.toHaveBeenCalled();
      callback({ name: 'checkout.completed', data: mine({ status: 'completed' }) });
      expect(onSuccess).toHaveBeenCalledTimes(1);
    });

    it('ignores another checkout_id even under its own Paddle id', async () => {
      const { onSuccess, onClose } = await open();
      callback({ name: 'checkout.loaded', data: mine({ status: 'draft' }) });
      callback({ name: 'checkout.closed', data: other({ id: 'che_mine', status: 'ready' }) });
      callback({ name: 'checkout.completed', data: other({ id: 'che_mine', status: 'completed' }) });
      expect(onClose).not.toHaveBeenCalled();
      expect(onSuccess).not.toHaveBeenCalled();
    });
  });
});
