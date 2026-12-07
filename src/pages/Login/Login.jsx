import { readPlanSelection, withPlanSelection, planDestination, clearPendingPlanSelection } from "../../utils/planSelection";
import { useState } from "react";
import { handleError, handleSuccess } from "../../services/Utils";
import { AuthDivider, AuthSubmit } from '../../components/Auth/AuthActions';
import { Link, Navigate, useLocation, useNavigate } from "react-router";
import AuthLayout from "../../components/Auth/AuthLayout";
import Notice from "../../components/Feedback/Notice";
import AuthField from "../../components/Auth/AuthField";
import { getApiUrl } from "../../services/apiService";
import { useAuth } from "../../context/useAuth";
import { GoogleLogin } from '@react-oauth/google';

const Login = () => {
  const location = useLocation();
  const selection = readPlanSelection(location.search);
  const from = location.state?.from;
  const destination = selection ? planDestination(selection) : typeof from === 'string' && /^\/(?!\/)/.test(from) && !from.includes('\\') && !from.startsWith('/login') ? from : '/';
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const { login, isAuthenticated } = useAuth(); // Access login function from context
  const navigate = useNavigate();

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);

    if (!email || !password) {
      handleError("Please fill in all fields");
      setLoading(false);
      return;
    }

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
        const errorMessage = data.errors?.non_field_errors?.[0] ||
                           data.message ||
                           "An unknown error occurred. Please try again.";
        handleError(errorMessage);
      }
    } catch (error) {
      console.error("Login error:", error.message);
      handleError("Server error. Please try again later.");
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
        handleError(data.error || "Google login failed");
      }
    } catch (error) {
      console.error("Google login error:", error.message);
      handleError("Google login failed. Please try again.");
    }
  };

  if (isAuthenticated) return <Navigate to={destination} replace />;

  return (
    <AuthLayout>
      <div className="mb-8">
        <h1 className="text-3xl font-semibold tracking-tight">Welcome back.</h1>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">Your notes, your ideas, your next study session.</p>
      </div>
      {location.state?.reason === 'expired' && <div className="mb-6"><Notice>Your session has expired. Sign in again to return to where you left off.</Notice></div>}
      {location.state?.passwordUpdated && <div className="mb-6"><Notice tone="success">Your password was updated. Sign in with your new password.</Notice></div>}
      {selection && <p className="mb-6 rounded-lg border bg-background p-4 text-sm text-muted-foreground">Your selected plan and {selection.billing} billing will be kept while you sign in. You can review the total before payment.</p>}
      <form onSubmit={handleLogin} aria-label="Sign in">
        <fieldset disabled={loading} className="space-y-5">
          <AuthField label="Email address" id="email" type="email" autoComplete="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
          <AuthField label="Password" id="password" type="password" autoComplete="current-password" placeholder="Enter your password" value={password} onChange={(e) => setPassword(e.target.value)} />
          <div className="flex justify-end">
            <Link to="/reset-password" className="rounded-sm text-sm text-muted-foreground underline-offset-4 hover:text-primary hover:underline focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-ring">Forgot password?</Link>
          </div>
          <AuthSubmit busy={loading}>{loading ? 'Signing in…' : 'Sign in'}</AuthSubmit>
        </fieldset>
      </form>
      <AuthDivider />
      <div className="flex min-h-11 justify-center">
        <GoogleLogin size="large" shape="rectangular" text="continue_with" width="256" onSuccess={handleGoogleLogin} onError={() => handleError("Google login failed")} />
      </div>
      <p className="mt-8 text-center text-sm text-muted-foreground">New to Clip Insights? <Link to={withPlanSelection("/signup", selection)} className="rounded-sm font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-ring">Create an account</Link></p>

    </AuthLayout>
  );
};

export default Login;
