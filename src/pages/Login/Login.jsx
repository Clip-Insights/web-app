import {
  paidPlanSelection,
  readPlanSelection,
  withPlanSelection,
  planDestination,
  clearPendingPlanSelection,
} from '../../utils/planSelection';
import { useEffect, useRef, useState } from 'react';
import Ink from '../../components/Brand/Ink';
import { Stars } from '../../components/Brand/Sketches';
import { AuthSubmit } from '../../components/Auth/AuthActions';
import { Link, Navigate, useLocation, useNavigate } from 'react-router';
import AuthLayout from '../../components/Auth/AuthLayout';
import Notice from '../../components/Feedback/Notice';
import AuthField from '../../components/Auth/AuthField';
import { signIn, signInWithGoogle } from '../../services/authService';
import { useAuth } from '../../context/useAuth';
import GoogleAuthButton from '../../components/Auth/GoogleAuthButton';

const GOOGLE_FAILED = 'Google sign-in didn’t work. Try again, or sign in with your email.';

const Login = () => {
  const location = useLocation();
  const selection = readPlanSelection(location.search);
  const paid = paidPlanSelection(selection);
  const from = location.state?.from;
  const fromPricing =
    !paid && location.state?.reason !== 'expired' && typeof from === 'string' && /^\/pricing(?:[/?#]|$)/.test(from);
  const destination = selection
    ? planDestination(selection)
    : typeof from === 'string' && /^\/(?!\/)/.test(from) && !from.includes('\\') && !from.startsWith('/login')
      ? from
      : '/';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});
  const emailInput = useRef(null);
  const passwordInput = useRef(null);
  const { login, isAuthenticated } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (loading) return;
    if (errors.email) emailInput.current?.focus();
    else if (errors.password) passwordInput.current?.focus();
  }, [errors, loading]);

  const handleLogin = async (e) => {
    e.preventDefault();
    if (!email.trim()) return setErrors({ email: 'Enter your email address.' });
    if (!password) return setErrors({ password: 'Enter your password.' });
    setErrors({});
    setLoading(true);

    try {
      const data = await signIn(email, password);
      login({ access: data.token.access, refresh: data.token.refresh });
      clearPendingPlanSelection();
      navigate(destination, { replace: true });
    } catch (error) {
      const { email: emailErrors, password: passwordErrors } = error.fieldErrors || {};
      if (emailErrors?.[0]) {
        setErrors({ email: emailErrors[0] });
      } else if (passwordErrors?.[0]) {
        setErrors({ password: passwordErrors[0] });
      } else if (error.status) {
        setErrors({ password: error.message });
      } else {
        console.error('Login error:', error.message);
        setErrors({ form: 'We couldn’t reach Clip Insights. Check your connection and try again.' });
      }
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async (credentialResponse) => {
    try {
      const data = await signInWithGoogle(credentialResponse.credential);
      login({ access: data.token.access, refresh: data.token.refresh });
      clearPendingPlanSelection();
      navigate(destination, { replace: true });
    } catch (error) {
      console.error('Google login error:', error.message);
      setErrors({ form: error.status ? error.message : GOOGLE_FAILED });
    }
  };

  if (isAuthenticated) return <Navigate to={destination} replace />;

  const clear = (key) => {
    if (errors[key] || errors.form) setErrors({});
  };
  const linkClass =
    'rounded-sm underline-offset-4 hover:underline focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-ring';
  return (
    <AuthLayout>
      <div className="mb-8">
        <h1 className="text-4xl font-semibold tracking-[-.05em] sm:text-5xl">
          Welcome <Ink>back.</Ink>
          <Stars className="twinkle ml-2 inline-block w-[.75em] align-top" />
        </h1>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">
          {location.state?.reason === 'expired'
            ? 'You were signed out after a while away. Sign in to pick up where you left off.'
            : paid
              ? `Sign in to continue with ${paid.name} · ${paid.billing === 'annual' ? 'Annual' : 'Monthly'}. You’ll see the total before you pay.`
              : 'Your library is where you left it.'}
        </p>
      </div>
      {location.state?.passwordUpdated && (
        <div className="mb-6">
          <Notice tone="success">Your password was updated. Sign in with your new password.</Notice>
        </div>
      )}
      {fromPricing && (
        <div className="mb-6">
          <Notice>Sign in to see plans for your account.</Notice>
        </div>
      )}
      {errors.form && (
        <div className="mb-6">
          <Notice tone="error">{errors.form}</Notice>
        </div>
      )}
      <GoogleAuthButton
        text="continue_with"
        divider="or sign in with email"
        onSuccess={handleGoogleLogin}
        onError={() => setErrors({ form: GOOGLE_FAILED })}
      />
      <form onSubmit={handleLogin} aria-label="Sign in" noValidate>
        <fieldset disabled={loading} className="space-y-5">
          <AuthField
            ref={emailInput}
            label="Email address"
            id="email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            error={errors.email}
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              clear('email');
            }}
          />
          <div className="space-y-2">
            <AuthField
              ref={passwordInput}
              label="Password"
              id="password"
              type="password"
              autoComplete="current-password"
              placeholder="Enter your password"
              error={errors.password}
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                clear('password');
              }}
            />
            <div className="flex justify-end">
              <Link
                to="/reset-password"
                className={`auth-inline-link text-sm text-muted-foreground hover:text-primary ${linkClass}`}
              >
                Forgot password?
              </Link>
            </div>
          </div>
          <AuthSubmit busy={loading}>{loading ? 'Signing in…' : 'Sign in'}</AuthSubmit>
        </fieldset>
      </form>
      <p className="mt-8 text-center text-sm text-muted-foreground">
        New to Clip Insights?{' '}
        <Link
          to={withPlanSelection('/signup', selection)}
          className={`auth-inline-link font-semibold text-primary ${linkClass}`}
        >
          {paid ? 'Create an account' : 'Create a free account'}
        </Link>
      </p>
    </AuthLayout>
  );
};

export default Login;
