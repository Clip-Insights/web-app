import PropTypes from 'prop-types';
import LearningPreview from './LearningPreview';
import '@fontsource/inter/600.css';
import { ArrowUpRight } from 'lucide-react';

/**
 * The "study shelf" frame for sign-in, sign-up and recovery: the form on paper,
 * and on wide screens a lesson preview showing what people keep with Clip Insights.
 * Every screen in these flows uses it, so they read as one place.
 */
export default function AuthLayout({ children, headline }) {
  return (
    <div className="min-h-screen bg-background text-foreground lg:grid lg:grid-cols-[1fr_1.05fr]">
      <div className="flex min-h-screen flex-col px-6 py-8 sm:px-12 lg:px-16 lg:py-10 xl:px-24">
        <a href="https://clipinsights.org" aria-label="Clip Insights home" className="w-fit rounded-sm focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-8 focus-visible:outline-ring">
          <img src="/Logo/wordmark.svg" alt="Clip Insights" className="h-8 w-auto" />
        </a>
        <div className="enter mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-12 lg:py-10">
          {children}
        </div>
        <footer className="flex flex-wrap items-center justify-between gap-4 text-xs text-muted-foreground">
          <span>Capture. Understand. Keep.</span>
          <a href="https://clipinsights.org/contact" className="auth-inline-link inline-flex min-h-6 items-center gap-1 rounded-sm hover:text-foreground focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-ring">
            Need a hand? <ArrowUpRight size={14} aria-hidden="true" />
          </a>
        </footer>
      </div>
      <LearningPreview headline={headline} />
    </div>
  );
}

AuthLayout.propTypes = { children: PropTypes.node.isRequired, headline: PropTypes.node };
