// Loads Paddle.js v2 once and initializes it for the given environment.
// The client token is public by design; it can only open checkouts.
let paddlePromise = null;
const eventHandlers = new Set();

// The script is usually blocked by an ad blocker or a school or work network. The
// message stays technical for logs; screens check `code` and word it for learners.
export const PADDLE_LOAD_FAILED = 'PADDLE_LOAD_FAILED';
export const isPaddleLoadError = (error) => error?.code === PADDLE_LOAD_FAILED;

export const onPaddleEvent = (handler) => {
  eventHandlers.add(handler);
  return () => eventHandlers.delete(handler);
};

export const loadPaddle = (environment, clientToken) => {
  if (paddlePromise) return paddlePromise;

  paddlePromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://cdn.paddle.com/paddle/v2/paddle.js";
    script.async = true;
    script.onload = () => {
      try {
        if (environment === "sandbox") {
          window.Paddle.Environment.set("sandbox");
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
      reject(Object.assign(new Error("Failed to load Paddle.js"), { code: PADDLE_LOAD_FAILED }));
    };
    document.head.appendChild(script);
  });

  paddlePromise = paddlePromise.catch(error => { paddlePromise = null; throw error; });
  return paddlePromise;
};

// The only transaction statuses that prove a closed checkout was not paid. A missing or
// unfamiliar status proves nothing, so the payment stays unknown.
const UNPAID_STATUSES = new Set(['draft', 'ready']);

// True for this checkout, false for another, null for missing or conflicting evidence.
// Paddle repeats our customData as `custom_data`, and the first event that matches it also
// tells us Paddle's own checkout id.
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

// onClose and onError receive `paymentUnknown`. It is false on close only when Paddle says
// this checkout was not paid. A completion can still follow an uncertain close, so
// onSuccess may run after either of them.
export const openCheckout = async (config, { onSuccess, onError, onClose } = {}) => {
  const paddle = await loadPaddle(config.environment, config.client_token);
  const belongs = checkoutMatcher(config.checkout_id);
  let paymentUnconfirmed = false;
  let ambiguousCompletion = false;
  let ended = false;
  const unsubscribe = onPaddleEvent(event => {
    const match = belongs(event?.data);
    // Once this checkout has ended, an event has to name it to count.
    if (match === false || (ended && (match !== true || event.name !== 'checkout.completed'))) return;
    // Anything that unlocks a leased checkout has to be certainly about this one.
    // Without a checkout_id there is no reservation to match or release.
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
          // A later failure can describe another attempt. Keep the lease until confirmed.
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
        displayMode: "overlay",
        theme: document.documentElement.classList.contains("dark") ? "dark" : "light",
        showAddDiscounts: false,
      },
    });
  } catch (error) { unsubscribe(); throw error; }
};
