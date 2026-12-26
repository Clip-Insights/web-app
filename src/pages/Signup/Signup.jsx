import {
  paidPlanSelection,
  readPlanSelection,
  withPlanSelection,
  planDestination,
  clearPendingPlanSelection,
  rememberPlanSelection,
} from '../../utils/planSelection';
import { useEffect, useRef, useState } from 'react';
import Ink from '../../components/Brand/Ink';
import useAsyncResource from '../../hooks/useAsyncResource';
import { fetchPlans, formatStorage } from '../../services/planService';
import useDocumentTitle from '../../hooks/useDocumentTitle';
import { AuthSubmit } from '../../components/Auth/AuthActions';
import { Link, Navigate, useLocation, useNavigate } from 'react-router';
import AuthLayout from '../../components/Auth/AuthLayout';
import Notice from '../../components/Feedback/Notice';
import AuthField from '../../components/Auth/AuthField';
import GoogleAuthButton from '../../components/Auth/GoogleAuthButton';
import { signUp, signUpWithGoogle } from '../../services/authService';
import { useAuth } from '../../context/useAuth';
import { PASSWORD_HINT, isValidPassword } from '../../lib/password';

const GOOGLE_FAILED = 'Google sign-up didn’t work. Try again, or sign up with your email.';

function FreePlanSummary() {
  const { data } = useAsyncResource(fetchPlans);
  const free = data?.find((plan) => plan.slug === 'free');
  const seePlans = (
    <a
      href="https://clipinsights.org/pricing"
      className="inline-flex min-h-6 items-center rounded-sm font-medium text-primary underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-ring"
    >
      See plans
    </a>
  );

  return (
    <>
      {free ? (
        <>
          The Free plan includes {formatStorage(free.storage_limit_mb)} of storage and {free.daily_summaries} AI{' '}
          {free.daily_summaries === 1 ? 'summary' : 'summaries'} per 24 hours. {seePlans}
        </>
      ) : (
        <>Generous free allowances. {seePlans}</>
      )}
    </>
  );
}

const Signup = () => {
  const selection = readPlanSelection(useLocation().search);
  const paid = paidPlanSelection(selection);
  useDocumentTitle(paid ? `Sign up for ${paid.name}` : '');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [errors, setErrors] = useState({});
  const emailInput = useRef(null);
  const passwordInput = useRef(null);
  const [loading, setLoading] = useState(false);
  const { login, isAuthenticated } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (loading) return;
    if (errors.email) emailInput.current?.focus();
    else if (errors.password) passwordInput.current?.focus();
  }, [errors, loading]);

  const handleSignup = async (e) => {
    e.preventDefault();
    if (!email) return setErrors({ email: 'Enter your email address.' });
    if (!isValidPassword(password)) return setErrors({ password: PASSWORD_HINT });
    setErrors({});
    setLoading(true);

    try {
      await signUp(email, password, name);
      rememberPlanSelection(selection);
      navigate(withPlanSelection('/signup-success', selection));
    } catch (error) {
      const { email: emailErrors, password: passwordErrors } = error.fieldErrors || {};
      if (emailErrors?.[0]) {
        setErrors({
          email: /already exists/i.test(emailErrors[0])
            ? 'An account with this email already exists. Sign in instead.'
            : emailErrors[0],
        });
      } else if (passwordErrors?.[0]) {
        setErrors({ password: passwordErrors[0] });
      } else if (error.status) {
        setErrors({ form: error.message });
      } else {
        console.error('Signup error:', error.message);
        setErrors({ form: 'We couldn’t reach Clip Insights. Check your connection and try again.' });
      }
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignup = async (credentialResponse) => {
    try {
      const data = await signUpWithGoogle(credentialResponse.credential);
      login({ access: data.token.access, refresh: data.token.refresh });
      clearPendingPlanSelection();
      navigate(planDestination(selection));
    } catch (error) {
      console.error('Google signup error:', error.message);
      setErrors({ form: error.status ? error.message : GOOGLE_FAILED });
    }
  };

  if (isAuthenticated) return <Navigate to={planDestination(selection)} replace />;

  const clear = (key) => {
    if (errors[key] || errors.form) setErrors({});
  };
  return (
    <AuthLayout
      headline={
        <>
          Turn the next video into <Ink>notes you’ll keep.</Ink>
        </>
      }
    >
      <div className="mb-8">
        <h1 className="text-4xl font-semibold tracking-[-.05em] sm:text-5xl">
          {paid ? (
            <>
              Create your account <Ink>for {paid.name}.</Ink>
            </>
          ) : (
            <>
              Create your <Ink>free account.</Ink>
            </>
          )}
        </h1>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">
          {paid ? (
            <>
              Keep your study PDFs in one place and get AI summaries of the videos you learn from. You’ll pick up{' '}
              {paid.name} with {paid.billing} billing right after this step and see the total before you pay. Nothing is
              charged until you confirm.
            </>
          ) : (
            <>
              Keep your study PDFs in one place and get AI summaries of the videos you learn from. <FreePlanSummary />
            </>
          )}
        </p>
      </div>
      {errors.form && (
        <div className="mb-6">
          <Notice tone="error">{errors.form}</Notice>
        </div>
      )}
      <GoogleAuthButton
        text="signup_with"
        divider="or sign up with email"
        onSuccess={handleGoogleSignup}
        onError={() => setErrors({ form: GOOGLE_FAILED })}
      />
      <form onSubmit={handleSignup} aria-label="Create account" noValidate>
        <fieldset disabled={loading} className="space-y-4">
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
          <AuthField
            ref={passwordInput}
            label="Password"
            id="password"
            type="password"
            autoComplete="new-password"
            placeholder="Create a password"
            hint={errors.password ? undefined : PASSWORD_HINT}
            error={errors.password}
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              clear('password');
            }}
          />
          <AuthField
            label="Name (optional)"
            id="name"
            required={false}
            autoComplete="name"
            placeholder="What should we call you?"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <AuthSubmit busy={loading}>
            {loading ? 'Creating account…' : paid ? 'Create account and continue' : 'Create free account'}
          </AuthSubmit>
        </fieldset>
      </form>
      <p className="mt-4 text-xs leading-5 text-muted-foreground">
        By creating an account, you agree to our{' '}
        <a
          href="https://clipinsights.org/terms"
          className="inline-flex min-h-6 items-center rounded-sm underline underline-offset-2 hover:text-foreground focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-ring"
        >
          Terms
        </a>{' '}
        and{' '}
        <a
          href="https://clipinsights.org/privacy"
          className="inline-flex min-h-6 items-center rounded-sm underline underline-offset-2 hover:text-foreground focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-ring"
        >
          Privacy Policy
        </a>
        .
      </p>
      <p className="mt-6 text-center text-sm text-muted-foreground">
        Already have an account?{' '}
        <Link
          to={withPlanSelection('/login', selection)}
          className="auth-inline-link rounded-sm font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-ring"
        >
          Sign in
        </Link>
      </p>
    </AuthLayout>
  );
};

export default Signup;
