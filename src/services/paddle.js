let paddlePromise = null;
const eventHandlers = new Set();

const PADDLE_LOAD_FAILED = 'PADDLE_LOAD_FAILED';
export const isPaddleLoadError = (error) => error?.code === PADDLE_LOAD_FAILED;

const onPaddleEvent = (handler) => {
  eventHandlers.add(handler);
  return () => eventHandlers.delete(handler);
};

export const loadPaddle = (environment, clientToken) => {
  if (paddlePromise) return paddlePromise;

  paddlePromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://cdn.paddle.com/paddle/v2/paddle.js';
    script.async = true;
    script.onload = () => {
      try {
        if (environment === 'sandbox') {
          window.Paddle.Environment.set('sandbox');
        }
        window.Paddle.Initialize({
          token: clientToken,
          eventCallback: (event) => eventHandlers.forEach((h) => h(event)),
        });
        resolve(window.Paddle);
      } catch (error) {
        reject(error);
      }
    };
    script.onerror = () => {
      script.remove();
      reject(Object.assign(new Error('Failed to load Paddle.js'), { code: PADDLE_LOAD_FAILED }));
    };
    document.head.appendChild(script);
  });

  paddlePromise = paddlePromise.catch((error) => {
    paddlePromise = null;
    throw error;
  });
  return paddlePromise;
};

const UNPAID_STATUSES = new Set(['draft', 'ready']);

const checkoutMatcher = (checkoutId) => {
  let paddleId = null;
  return (data) => {
    const named = data?.custom_data?.checkout_id;
    if (named) {
      if (named !== checkoutId) return false;
      paddleId ??= data.id ?? null;
      return data.id && data.id !== paddleId ? null : true;
    }
    return paddleId && data?.id ? data.id === paddleId : null;
  };
};

export const openCheckout = async (config, { onSuccess, onError, onClose } = {}) => {
  const paddle = await loadPaddle(config.environment, config.client_token);
  const belongs = checkoutMatcher(config.checkout_id);
  let paymentUnconfirmed = false;
  let ambiguousCompletion = false;
  let ended = false;
  const unsubscribe = onPaddleEvent((event) => {
    const match = belongs(event?.data);
    if (match === false || (ended && (match !== true || event.name !== 'checkout.completed'))) return;
    const certain = !config.checkout_id || match === true;
    const status = event?.data?.status;
    switch (event?.name) {
      case 'checkout.payment.initiated':
        paymentUnconfirmed = true;
        break;
      case 'checkout.payment.failed':
      case 'checkout.payment.dismissed':
        if (certain) paymentUnconfirmed = false;
        break;
      case 'checkout.completed':
        if (!certain) {
          ambiguousCompletion = true;
          break;
        }
        unsubscribe();
        onSuccess?.(event);
        break;
      case 'checkout.closed': {
        const unpaid = !ambiguousCompletion && !paymentUnconfirmed && UNPAID_STATUSES.has(status) && certain;
        ended = true;
        if (unpaid) unsubscribe();
        onClose?.(!unpaid);
        break;
      }
      case 'checkout.error':
        ended = true;
        onError?.(ambiguousCompletion || paymentUnconfirmed || status === 'paid' || status === 'completed');
        break;
    }
  });
  try {
    paddle.Checkout.open({
      items: [{ priceId: config.price_id, quantity: 1 }],
      customer: { email: config.email },
      customData: config.checkout_id
        ? { user_id: config.user_id, checkout_id: config.checkout_id }
        : { user_id: config.user_id },
      settings: {
        displayMode: 'overlay',
        theme: document.documentElement.classList.contains('dark') ? 'dark' : 'light',
        showAddDiscounts: false,
      },
    });
  } catch (error) {
    unsubscribe();
    throw error;
  }
};
