import { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { GoogleLogin, GoogleOAuthProvider } from '@react-oauth/google';
import { AuthDivider } from './AuthActions';
import { useResolvedTheme } from '@/hooks/useTheme';

// Google's button takes a fixed pixel width between 200 and 400, so measure the
// column and pass its width: full width on phones, capped at 400px elsewhere.
const MIN_WIDTH = 200;
const MAX_WIDTH = 400;
// The provider loads Google's script (about 100 KB), so only pages with this button load it.

// Without a client id, or when Google's script can't load (ad blocker, offline,
// school network), there is nothing to click. Render nothing then, divider included,
// so the form doesn't open with an empty box and an "or" that leads nowhere. While the
// script is still loading, the space stays reserved but the divider is hidden, so a
// working button appears without pushing the form down.
export default function GoogleAuthButton({ text, divider, onSuccess, onError }) {
  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
  const slot = useRef(null);
  const [width, setWidth] = useState(null);
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);
  const theme = useResolvedTheme();
  const unavailable = !clientId || failed;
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
  }, [unavailable]);
  if (unavailable) return null;
  return (
    <>
      <div ref={slot} className="flex min-h-11 w-full justify-center [color-scheme:light]">
        {width && (
          <GoogleOAuthProvider clientId={clientId} onScriptLoadSuccess={() => setReady(true)} onScriptLoadError={() => setFailed(true)}>
            <GoogleLogin size="large" shape="rectangular" theme={theme === 'dark' ? 'filled_black' : 'outline'} text={text} width={String(width)} onSuccess={onSuccess} onError={onError} />
          </GoogleOAuthProvider>
        )}
      </div>
      <div aria-hidden={!ready} className={ready ? undefined : 'invisible'}><AuthDivider>{divider}</AuthDivider></div>
    </>
  );
}

GoogleAuthButton.propTypes = {
  text: PropTypes.oneOf(['signin_with', 'signup_with', 'continue_with', 'signin']).isRequired,
  divider: PropTypes.string.isRequired,
  onSuccess: PropTypes.func.isRequired,
  onError: PropTypes.func.isRequired,
};
