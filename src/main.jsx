import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import "./index.css";
import { AuthProvider } from "./context/AuthContext"; // Import the AuthProvider
import { Analytics } from "@vercel/analytics/react";

import AppErrorBoundary from './components/Feedback/AppErrorBoundary';

import { Toaster } from '@/components/ui/sonner';

createRoot(document.getElementById("root")).render(
  <AppErrorBoundary>
    <AuthProvider>
      <App />
      <Analytics />
      <Toaster position="top-center" duration={5000} closeButton />
    </AuthProvider>
  </AppErrorBoundary>
);
