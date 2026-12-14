import { readPlanSelection, withPlanSelection, planDestination, clearPendingPlanSelection, rememberPlanSelection } from "../../utils/planSelection";
import { useEffect, useRef, useState } from "react";
import { AuthDivider, AuthSubmit } from '../../components/Auth/AuthActions';
import { Link, Navigate, useLocation, useNavigate } from "react-router";
import AuthLayout from "../../components/Auth/AuthLayout";
import Notice from "../../components/Feedback/Notice";
import AuthField from "../../components/Auth/AuthField";
import GoogleAuthButton from "../../components/Auth/GoogleAuthButton";
import { signUp, signUpWithGoogle } from "../../services/authService";
import { useAuth } from "../../context/useAuth";

// At least 8 characters with a digit, the rule this form has always checked.
const PASSWORD_RULE = /^(?=.*\d).{8,}$/;

const GOOGLE_FAILED = "Google sign-up didn’t work. Try again, or sign up with your email.";

const Signup = () => {
  const selection = readPlanSelection(useLocation().search);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [errors, setErrors] = useState({});
  const emailInput = useRef(null);
  const passwordInput = useRef(null);
  const [loading, setLoading] = useState(false);
  const { login, isAuthenticated } = useAuth();
  const navigate = useNavigate();

  // Move focus to the field with an error once the form is enabled again, so screen
  // reader users hear the message (linked with aria-describedby) and can fix it.
  useEffect(() => {
    if (loading) return;
    if (errors.email) emailInput.current?.focus();
    else if (errors.password) passwordInput.current?.focus();
  }, [errors, loading]);

  const handleSignup = async (e) => {
    e.preventDefault();
    if (!email) return setErrors({ email: "Enter your email address." });
    if (!PASSWORD_RULE.test(password)) return setErrors({ password: "Use at least 8 characters, including a number." });
    setErrors({});
    setLoading(true);

    try {
      await signUp(email, password, name);
      rememberPlanSelection(selection);
      navigate(withPlanSelection("/signup-success", selection));
    } catch (error) {
      const { email: emailErrors, password: passwordErrors } = error.fieldErrors || {};
      if (emailErrors?.[0]) {
        setErrors({ email: /already exists/i.test(emailErrors[0]) ? "An account with this email already exists. Sign in instead." : emailErrors[0] });
      } else if (passwordErrors?.[0]) {
        setErrors({ password: passwordErrors[0] });
      } else if (error.status) {
        setErrors({ form: error.message });
      } else {
        console.error("Signup error:", error.message);
        setErrors({ form: "We couldn’t reach Clip Insights. Check your connection and try again." });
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
      console.error("Google signup error:", error.message);
      setErrors({ form: error.status ? error.message : GOOGLE_FAILED });
    }
  };

  if (isAuthenticated) return <Navigate to={planDestination(selection)} replace />;

  const clear = (key) => { if (errors[key] || errors.form) setErrors({}); };
  return (
    <AuthLayout headline="Turn the next video into notes you’ll keep.">
      <div className="mb-8">
        <h1 className="text-3xl font-semibold tracking-tight">Create your free account.</h1>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">Keep your study PDFs in one place and get AI summaries of the videos you learn from. The Free plan includes 100&nbsp;MB of storage and 5 AI summaries a day.</p>
      </div>
      {selection && <p className="mb-6 rounded-lg border bg-background p-4 text-sm text-muted-foreground">Your selected plan and {selection.billing} billing will be kept while you sign in. You can review the total before payment.</p>}
      {errors.form && <div className="mb-6"><Notice tone="error">{errors.form}</Notice></div>}
      <GoogleAuthButton text="signup_with" onSuccess={handleGoogleSignup} onError={() => setErrors({ form: GOOGLE_FAILED })} />
      <AuthDivider>or sign up with email</AuthDivider>
      <form onSubmit={handleSignup} aria-label="Create account" noValidate>
        <fieldset disabled={loading} className="space-y-4">
          <AuthField ref={emailInput} label="Email address" id="email" type="email" autoComplete="email" placeholder="you@example.com" error={errors.email} value={email} onChange={(e) => { setEmail(e.target.value); clear('email'); }} />
          <AuthField ref={passwordInput} label="Password" id="password" type="password" autoComplete="new-password" placeholder="Create a password" hint={errors.password ? undefined : "Use at least 8 characters, including a number."} error={errors.password} value={password} onChange={(e) => { setPassword(e.target.value); clear('password'); }} />
          <AuthField label="Name (optional)" id="name" required={false} autoComplete="name" placeholder="What should we call you?" value={name} onChange={(e) => setName(e.target.value)} />
          <AuthSubmit busy={loading}>{loading ? 'Creating account…' : 'Create free account'}</AuthSubmit>
        </fieldset>
      </form>
      <p className="mt-4 text-xs leading-5 text-muted-foreground">By creating an account, you agree to our <a href="https://clipinsights.org/terms" className="rounded-sm underline underline-offset-2 hover:text-foreground focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-ring">Terms</a> and <a href="https://clipinsights.org/privacy" className="rounded-sm underline underline-offset-2 hover:text-foreground focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-ring">Privacy Policy</a>.</p>
      <p className="mt-6 text-center text-sm text-muted-foreground">Already have an account? <Link to={withPlanSelection("/login", selection)} className="rounded-sm font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-ring">Sign in</Link></p>
    </AuthLayout>
  );
};

export default Signup;
