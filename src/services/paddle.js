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

export const openCheckout = async (config, { onSuccess, onError, onClose } = {}) => {
  const paddle = await loadPaddle(config.environment, config.client_token);
  let paymentUnconfirmed = false;
  const unsubscribe = onPaddleEvent(event => {
    switch (event?.name) {
      case 'checkout.payment.initiated':
        paymentUnconfirmed = true;
        break;
      case 'checkout.payment.failed':
      case 'checkout.payment.dismissed':
        paymentUnconfirmed = false;
        break;
      case 'checkout.completed':
        unsubscribe();
        onSuccess?.(event);
        break;
      case 'checkout.closed':
      case 'checkout.error': {
        unsubscribe();
        const status = event.data?.status;
        const paymentUnknown = paymentUnconfirmed || status === 'paid' || status === 'completed';
        if (event.name === 'checkout.closed') onClose?.(paymentUnknown);
        else onError?.(paymentUnknown);
        break;
      }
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
