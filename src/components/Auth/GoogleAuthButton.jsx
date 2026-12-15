import { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { GoogleLogin, GoogleOAuthProvider } from '@react-oauth/google';

// Google's button takes a fixed pixel width between 200 and 400, so measure the
// column and pass its width: full width on phones, capped at 400px elsewhere.
const MIN_WIDTH = 200;
const MAX_WIDTH = 400;
// The provider loads Google's script (about 100 KB), so only pages with this button load it.
const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;

export default function GoogleAuthButton({ text, onSuccess, onError }) {
  const slot = useRef(null);
  const [width, setWidth] = useState(null);
  useEffect(() => {
    const element = slot.current;
    if (!element) return undefined;
    const measure = () => {
      const next = Math.round(Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, element.clientWidth)));
      setWidth(current => (current === next ? current : next));
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return (
    <div ref={slot} className="flex min-h-11 w-full justify-center">
      {width && (
        <GoogleOAuthProvider clientId={clientId}>
          <GoogleLogin size="large" shape="rectangular" text={text} width={String(width)} onSuccess={onSuccess} onError={onError} />
        </GoogleOAuthProvider>
      )}
    </div>
  );
}

GoogleAuthButton.propTypes = {
  text: PropTypes.oneOf(['signin_with', 'signup_with', 'continue_with', 'signin']).isRequired,
  onSuccess: PropTypes.func.isRequired,
  onError: PropTypes.func.isRequired,
};
