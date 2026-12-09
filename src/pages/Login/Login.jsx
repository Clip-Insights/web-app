import { readPlanSelection, withPlanSelection, planDestination, clearPendingPlanSelection } from "../../utils/planSelection";
import { useEffect, useRef, useState } from "react";
import { handleSuccess } from "../../services/Utils";
import { AuthDivider, AuthSubmit } from '../../components/Auth/AuthActions';
import { Link, Navigate, useLocation, useNavigate } from "react-router";
import AuthLayout from "../../components/Auth/AuthLayout";
import Notice from "../../components/Feedback/Notice";
import AuthField from "../../components/Auth/AuthField";
import { getApiUrl } from "../../services/apiService";
import { useAuth } from "../../context/useAuth";
import GoogleAuthButton from "../../components/Auth/GoogleAuthButton";

const Login = () => {
  const location = useLocation();
  const selection = readPlanSelection(location.search);
  const from = location.state?.from;
  const destination = selection ? planDestination(selection) : typeof from === 'string' && /^\/(?!\/)/.test(from) && !from.includes('\\') && !from.startsWith('/login') ? from : '/';
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  // Field errors sit under their field; `form` is for problems that aren't about
  // what was typed (the server or Google being unreachable).
  const [errors, setErrors] = useState({});
  const emailInput = useRef(null);
  const passwordInput = useRef(null);
  const { login, isAuthenticated } = useAuth(); // Access login function from context
  const navigate = useNavigate();

  // Focus the field with the error once the form is enabled again, so screen reader
  // users hear the message (linked with aria-describedby) and can fix it.
  useEffect(() => {
    if (loading) return;
    if (errors.email) emailInput.current?.focus();
    else if (errors.password) passwordInput.current?.focus();
  }, [errors, loading]);

  const handleLogin = async (e) => {
    e.preventDefault();
    if (!email.trim()) return setErrors({ email: "Enter your email address." });
    if (!password) return setErrors({ password: "Enter your password." });
    setErrors({});
    setLoading(true);

    try {
      const url = getApiUrl("account/login/");
      const response = await fetch(url, {
        method: "POST",
        body: JSON.stringify({ email, password }),
        headers: {
          "Content-Type": "application/json",
        },
      });

      const contentType = response.headers.get("content-type");
      if (!contentType || !contentType.includes("application/json")) {
        throw new Error("Server returned non-JSON response");
      }

      const data = await response.json();

      if (response.ok) {
        // AuthContext decides where each token is kept.
        login({ access: data.token.access, refresh: data.token.refresh });

        handleSuccess("Login successful!");
        clearPendingPlanSelection();
        navigate(destination, { replace: true });
      } else {
        // The server's message names the problem ("Email or password is not valid",
        // "verify your email"), so it goes under the password, where people retype.
        const errorMessage = data.errors?.non_field_errors?.[0] ||
                           data.message ||
                           "An unknown error occurred. Please try again.";
        setErrors({ password: errorMessage });
      }
    } catch (error) {
      console.error("Login error:", error.message);
      setErrors({ form: "We couldn’t reach Clip Insights. Check your connection and try again." });
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async (credentialResponse) => {
    try {
      const url = getApiUrl("account/google-login/");
      const response = await fetch(url, {
        method: "POST",
        body: JSON.stringify({ token: credentialResponse.credential }),
        headers: {
          "Content-Type": "application/json",
        },
      });

      const data = await response.json();

      if (response.ok) {
        login({ access: data.token.access, refresh: data.token.refresh });
        handleSuccess("Google login successful!");
        clearPendingPlanSelection();
        navigate(destination, { replace: true });
      } else {
        setErrors({ form: data.error || "Google sign-in didn’t work. Try again, or sign in with your email." });
      }
    } catch (error) {
      console.error("Google login error:", error.message);
      setErrors({ form: "Google sign-in didn’t work. Try again, or sign in with your email." });
    }
  };

  if (isAuthenticated) return <Navigate to={destination} replace />;

  const clear = (key) => { if (errors[key] || errors.form) setErrors({}); };
  const linkClass = "rounded-sm underline-offset-4 hover:underline focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-ring";
  return (
    <AuthLayout>
      <div className="mb-8">
        <h1 className="text-3xl font-semibold tracking-tight">Welcome back.</h1>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">{location.state?.reason === 'expired' ? 'You were signed out after a while away. Sign in to pick up where you left off.' : 'Your library is where you left it.'}</p>
      </div>
      {location.state?.passwordUpdated && <div className="mb-6"><Notice tone="success">Your password was updated. Sign in with your new password.</Notice></div>}
      {selection && <p className="mb-6 rounded-lg border bg-background p-4 text-sm text-muted-foreground">Your selected plan and {selection.billing} billing will be kept while you sign in. You can review the total before payment.</p>}
      {errors.form && <div className="mb-6"><Notice tone="error">{errors.form}</Notice></div>}
      <GoogleAuthButton text="continue_with" onSuccess={handleGoogleLogin} onError={() => setErrors({ form: "Google sign-in didn’t work. Try again, or sign in with your email." })} />
      <AuthDivider>or sign in with email</AuthDivider>
      <form onSubmit={handleLogin} aria-label="Sign in" noValidate>
        <fieldset disabled={loading} className="space-y-5">
          <AuthField ref={emailInput} label="Email address" id="email" type="email" autoComplete="email" placeholder="you@example.com" error={errors.email} value={email} onChange={(e) => { setEmail(e.target.value); clear('email'); }} />
          <div className="space-y-2">
            <AuthField ref={passwordInput} label="Password" id="password" type="password" autoComplete="current-password" placeholder="Enter your password" error={errors.password} value={password} onChange={(e) => { setPassword(e.target.value); clear('password'); }} />
            <div className="flex justify-end">
              <Link to="/reset-password" className={`text-sm text-muted-foreground hover:text-primary ${linkClass}`}>Forgot password?</Link>
            </div>
          </div>
          <AuthSubmit busy={loading}>{loading ? 'Signing in…' : 'Sign in'}</AuthSubmit>
        </fieldset>
      </form>
      <p className="mt-8 text-center text-sm text-muted-foreground">New to Clip Insights? <Link to={withPlanSelection("/signup", selection)} className={`font-semibold text-primary ${linkClass}`}>Create a free account</Link></p>
    </AuthLayout>
  );
};

export default Login;
