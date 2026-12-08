/* eslint-disable react/prop-types -- throwaway prototype code, removed once a direction is chosen */
import { useState } from 'react';
import { Loader2, MailCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Field } from '../a/auth';
import { GoogleMark, ProtoLink } from '../shared';

// Direction C: an editorial split screen. The ink panel shows what the learner
// is signing in *for* (a captured frame and a note). The brand wordmark sits on
// the paper side, unaltered, exactly where the live AuthLayout puts it; all
// type is Inter, the brand face. Phones drop the ink panel and keep the form.
function Split({ children, footer, headline = 'Good ideas deserve a place to stay.' }) {
  return (
    <div className="min-h-screen bg-background text-foreground lg:grid lg:grid-cols-[1fr_1.05fr]">
      <main className="flex min-h-screen flex-col px-6 py-8 sm:px-12 lg:px-16 lg:py-10 xl:px-24">
        <a href="https://clipinsights.org" aria-label="Clip Insights home" className="w-fit rounded-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
          <img src="/Logo/wordmark.svg" alt="Clip Insights" className="h-8 w-auto" />
        </a>
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-12">
          {children}
          {footer && <p className="mt-8 text-sm text-muted-foreground">{footer}</p>}
        </div>
        <footer className="flex flex-wrap items-center justify-between gap-4 text-xs text-muted-foreground">
          <span>Capture. Understand. Keep.</span>
          <a href="https://clipinsights.org/contact" className="rounded-sm hover:text-foreground">Need a hand?</a>
        </footer>
      </main>
      <aside aria-hidden="true" className="ink-surface relative hidden overflow-hidden bg-[var(--ink)] px-12 py-12 text-[var(--ink-text)] lg:flex lg:flex-col xl:px-16">
        <p className="mt-auto max-w-md text-[44px] font-semibold leading-[1.08] tracking-[-0.025em]">{headline}</p>
        <figure className="mt-10 max-w-lg">
          <div className="overflow-hidden rounded-xl ring-1 ring-[var(--ink-line)]"><img src="/brand/learning-frame.svg" width="720" height="405" alt="" className="block w-full" /></div>
          <div className="relative -mt-10 ml-12 rounded-xl bg-card p-5 text-card-foreground shadow-2xl"><p className="text-xs font-semibold text-primary">02:14 · My note</p><p className="mt-2 text-[17px] font-medium leading-snug tracking-[-0.01em]">The gradient gives the direction; the learning rate decides how far.</p></div>
        </figure>
        <p className="mt-auto pt-10 text-xs text-[var(--ink-muted)]">Capture beside the video · keep it as a PDF · find it here.</p>
      </aside>
    </div>
  );
}

const Google = ({ label }) => <Button variant="outline" size="lg" className="w-full gap-3"><GoogleMark />{label}</Button>;
const Or = () => <div className="my-6 flex items-center gap-3 text-xs text-muted-foreground"><span className="h-px flex-1 bg-border" />or<span className="h-px flex-1 bg-border" /></div>;

export function Login({ state }) {
  const [values, setValues] = useState({ email: state === 'error' ? 'maya.okafor@example.com' : '', password: '' });
  return (
    <Split footer={<>New here? <ProtoLink to="signup" className="font-medium text-primary underline-offset-4 hover:underline">Create a free account</ProtoLink></>}>
      <h1 className="text-[32px] font-semibold leading-tight tracking-[-0.02em]">Welcome back.</h1>
      <p className="mb-8 mt-3 text-[15px] text-muted-foreground">{state === 'expired' ? 'You were signed out after a while away. Sign in to pick up where you left off.' : state === 'plan' ? 'Sign in, then continue to your Pro plan.' : 'Your library is where you left it.'}</p>
      <Google label="Continue with Google" />
      <Or />
      <form className="grid gap-5" onSubmit={(event) => event.preventDefault()}>
        <Field id="c-email" label="Email" type="email" value={values.email} onChange={(event) => setValues({ ...values, email: event.target.value })} />
        <Field id="c-password" label="Password" type="password" value={values.password} onChange={(event) => setValues({ ...values, password: event.target.value })} error={state === 'error' ? 'That password doesn’t match this email.' : null} trailing={<ProtoLink to="recovery" className="text-[13px] text-muted-foreground underline-offset-4 hover:underline">Forgot it?</ProtoLink>} />
        <Button size="lg" className="w-full" disabled={state === 'busy'}>{state === 'busy' ? <><Loader2 className="animate-spin" />Signing in…</> : 'Sign in'}</Button>
      </form>
    </Split>
  );
}

export function Signup({ state }) {
  const error = state === 'error';
  const [values, setValues] = useState({ name: '', email: error ? 'maya.okafor@' : '', password: error ? 'pass' : '' });
  const set = (key) => (event) => setValues({ ...values, [key]: event.target.value });
  return (
    <Split headline="Turn the next video into notes you’ll keep." footer={<>Have an account? <ProtoLink to="login" className="font-medium text-primary underline-offset-4 hover:underline">Sign in</ProtoLink></>}>
      <h1 className="text-[32px] font-semibold leading-tight tracking-[-0.02em]">Create your account.</h1>
      <p className="mb-8 mt-3 text-[15px] text-muted-foreground">{state === 'plan' ? 'Create your account; your Pro choice is saved for checkout.' : 'Free forever, with 5 AI summaries a day.'}</p>
      <Google label="Sign up with Google" />
      <Or />
      <form className="grid gap-5" onSubmit={(event) => event.preventDefault()}>
        <Field id="c-name" label="Your name" value={values.name} onChange={set('name')} />
        <Field id="c-email" label="Email" type="email" value={values.email} onChange={set('email')} error={error ? 'Add the rest of your email address.' : null} />
        <Field id="c-password" label="Password" type="password" value={values.password} onChange={set('password')} error={error ? 'Use 8 or more characters with a letter and a number.' : null} hint="8 or more characters with a letter and a number." />
        <Button size="lg" className="w-full">Create account</Button>
      </form>
      <p className="mt-4 text-xs leading-5 text-muted-foreground">By signing up you agree to the <a className="underline" href="https://clipinsights.org/terms">Terms</a> and <a className="underline" href="https://clipinsights.org/privacy">Privacy Policy</a>.</p>
    </Split>
  );
}

export function Recovery({ state }) {
  const [email, setEmail] = useState('');
  const back = <ProtoLink to="login" className="font-medium text-primary underline-offset-4 hover:underline">Back to sign in</ProtoLink>;
  const screens = {
    forgot: <><h1 className="text-[32px] font-semibold leading-tight tracking-[-0.02em]">Forgot it? It happens.</h1><p className="mb-8 mt-3 text-[15px] text-muted-foreground">We’ll email you a link to choose a new password.</p><form className="grid gap-5" onSubmit={(event) => event.preventDefault()}><Field id="c-reset" label="Email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} /><Button size="lg" className="w-full">Send the link</Button></form></>,
    sent: <><MailCheck className="size-9 text-primary" strokeWidth={1.5} /><h1 className="mt-5 text-[32px] font-semibold leading-tight tracking-[-0.02em]">On its way.</h1><p className="mt-3 text-[15px] leading-7 text-muted-foreground">Check maya.okafor@example.com for the reset link. It can take a minute, and sometimes lands in spam.</p></>,
    newPassword: <><h1 className="text-[32px] font-semibold leading-tight tracking-[-0.02em]">A fresh password.</h1><p className="mb-8 mt-3 text-[15px] text-muted-foreground">Make it one you don’t use elsewhere.</p><form className="grid gap-5" onSubmit={(event) => event.preventDefault()}><Field id="c-new" label="New password" type="password" value={email} onChange={(event) => setEmail(event.target.value)} hint="8 or more characters with a letter and a number." /><Button size="lg" className="w-full">Save password</Button></form></>,
    checkInbox: <><MailCheck className="size-9 text-primary" strokeWidth={1.5} /><h1 className="mt-5 text-[32px] font-semibold leading-tight tracking-[-0.02em]">One last step.</h1><p className="mt-3 text-[15px] leading-7 text-muted-foreground">Open the link we sent to maya.okafor@example.com to activate your account.</p><Button variant="outline" className="mt-6">Send it again</Button></>,
    verifying: <p role="status" className="flex items-center gap-3 text-xl font-semibold tracking-tight"><Loader2 className="size-6 animate-spin text-primary" />Verifying your email…</p>,
    expiredLink: <><h1 className="text-[32px] font-semibold leading-tight tracking-[-0.02em]">That link has expired.</h1><p className="mb-8 mt-3 text-[15px] text-muted-foreground">Links work once. We’ll send you a new one.</p><form className="grid gap-5" onSubmit={(event) => event.preventDefault()}><Field id="c-again" label="Email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} /><Button size="lg" className="w-full">Send a new link</Button></form></>,
  };
  return <Split footer={state === 'verifying' ? null : back}>{screens[state] || screens.forgot}</Split>;
}

export function NotFound({ state }) {
  const crash = state === 'crash';
  return (
    <div className="flex min-h-screen flex-col bg-background px-6 py-8 text-foreground sm:px-12">
      <a href="https://clipinsights.org" aria-label="Clip Insights home" className="w-fit"><img src="/Logo/wordmark.svg" alt="Clip Insights" className="h-8 w-auto" /></a>
      <div className="m-auto flex flex-col items-center py-12 text-center">
      <p className="text-[120px] font-semibold leading-none tracking-[-0.04em] text-primary/15">{crash ? '!' : '404'}</p>
      <h1 className="mt-2 text-[32px] font-semibold leading-tight tracking-[-0.02em]">{crash ? 'A page came loose.' : 'Lost the thread?'}</h1>
      <p className="mt-3 max-w-sm text-[15px] leading-7 text-muted-foreground">{crash ? 'Something broke on our side. Your PDFs are safe.' : 'This page doesn’t exist. The link may be incomplete or out of date.'}</p>
      <div className="mt-8 flex gap-3">{crash ? <Button className="rounded-full">Reload</Button> : <Button asChild className="rounded-full"><ProtoLink to="dashboard">Go to Overview</ProtoLink></Button>}<Button asChild variant="ghost" className="rounded-full"><a href="https://clipinsights.org/contact">Contact support</a></Button></div>
      </div>
    </div>
  );
}
