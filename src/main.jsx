import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import "./index.css";
import { AuthProvider } from "./context/AuthContext"; // Import the AuthProvider
import { GoogleOAuthProvider } from '@react-oauth/google';
import { Analytics } from "@vercel/analytics/react";

import AppErrorBoundary from './components/Feedback/AppErrorBoundary';

import { Toaster } from '@/components/ui/sonner';

const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;

createRoot(document.getElementById("root")).render(
  <AppErrorBoundary><GoogleOAuthProvider clientId={googleClientId}>
    <AuthProvider>
      <App />
      <Analytics />
      <Toaster position="top-center" duration={5000} closeButton />
    </AuthProvider>
  </GoogleOAuthProvider></AppErrorBoundary>
);
