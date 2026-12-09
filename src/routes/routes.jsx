import { Route, createBrowserRouter, createRoutesFromElements, Navigate } from "react-router";
import AuthGuard from "../components/Auth/AuthGuard";
import { RouteErrorScreen } from "../components/Feedback/AppErrorBoundary";
import Main_Layout from "../layouts/MainLayout";
import SessionLoading from "../components/Loading/SessionLoading";
import TitledRoutes from "../layouts/TitledRoutes";

// Each page is its own chunk, loaded when its route is first visited, so the
// first load only downloads the shell and the page being opened. React Router
// waits for the chunk before navigating, so the current page stays on screen
// meanwhile instead of flashing a fallback.
const page = (load, wrap = (Page) => <Page />) => async () => {
  const { default: Page } = await load();
  return { element: wrap(Page) };
};
const guarded = (Page) => <AuthGuard><Page /></AuthGuard>;
const inMain = (Page) => <main><Page /></main>;

const router = createBrowserRouter(
  createRoutesFromElements(
    // Shown on the first visit while the opened page's chunk downloads.
    <Route element={<TitledRoutes />} errorElement={<RouteErrorScreen />} hydrateFallbackElement={<SessionLoading />}>
      <Route path="/" element={<Main_Layout />}>
        <Route path="signup" lazy={page(() => import("../pages/Signup/Signup"))} />
        <Route path="login" lazy={page(() => import("../pages/Login/Login"))} />
        <Route path="/reset-password" lazy={page(() => import("../pages/ResetPassword/ResetPasswordEmail"))} />
        <Route path="/get-started" lazy={page(() => import("../pages/Static/GetStarted"))} />
        <Route path="/products" element={<Navigate to="/get-started" replace />} />
        <Route path="/pricing" lazy={page(() => import("../pages/Pricing/Pricing"))} />
        <Route path="/reset-password/:uid/:token" lazy={page(() => import("../pages/ResetPassword/ResetPasswordNew"))} />

        {/* Protected routes */}
        <Route path="" lazy={page(() => import("../pages/Dashboard/Dashboard"), guarded)} />
        <Route path="/settings" lazy={page(() => import("../pages/Settings/Settings"), guarded)} />
        <Route path="folders" lazy={page(() => import("../pages/Folders/Folders"), guarded)} />
        <Route path="/files/:folder_id?" lazy={page(() => import("../pages/Files/Files"), guarded)} />

      </Route>

      <Route path="*" lazy={page(() => import("../pages/Static/PageNotFound"))} />
        {/* Outside Main_Layout, so they add their own <main> landmark. */}
        <Route path="signup-success" lazy={page(() => import("../pages/Signup/SignupSuccess"), inMain)} />
        <Route path="/verify-email/:uid/:token" lazy={page(() => import("../pages/VerifyEmail/VerifyEmail"), inMain)} />
    </Route>
  )
);

export default router;
