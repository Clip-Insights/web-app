/* eslint-disable react/prop-types -- throwaway prototype code, removed once a direction is chosen */
import { useState } from 'react';
import { Loader2, MailCheck, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Field } from '../a/auth';
import { BShell } from './shell';
import { GoogleMark, Kbd, ProtoLink } from '../shared';

// Direction B: auth as a compact panel over a quiet silhouette of the
// workspace. When a session expires, the real page stays behind the panel and
// the learner re-authenticates in place instead of being bounced to /login.
function Backdrop() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 flex select-none blur-[2px]">
      <div className="hidden w-60 border-r bg-sidebar p-3 lg:block">{Array.from({ length: 9 }, (_, index) => <span key={index} className="mb-2.5 block h-3 rounded bg-muted" style={{ width: `${50 + ((index * 23) % 45)}%` }} />)}</div>
      <div className="flex-1 p-6">{Array.from({ length: 12 }, (_, index) => <span key={index} className="mb-3 block h-8 rounded border bg-card" style={{ opacity: 1 - index * 0.07 }} />)}</div>
    </div>
  );
}

function Panel({ children, footer, overApp = false }) {
  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-background p-4 text-[13px] text-foreground">
      {overApp ? <div aria-hidden="true" className="pointer-events-none absolute inset-0 blur-[1.5px]"><BShell crumbs={['Library', 'All files']}><div className="space-y-2 p-6">{Array.from({ length: 10 }, (_, index) => <span key={index} className="block h-8 rounded border bg-card" />)}</div></BShell></div> : <Backdrop />}
      <div className="absolute inset-0 bg-background/60" />
      <main className="relative w-full max-w-[360px] rounded-xl border bg-card p-6 shadow-xl">
        <img src="/Logo/logo-light.svg" alt="Clip Insights" className="size-8" />
        {children}
        {footer && <p className="mt-5 border-t pt-4 text-center text-muted-foreground">{footer}</p>}
      </main>
    </div>
  );
}

const Google = ({ label }) => <Button variant="outline" className="h-10 w-full gap-2.5"><GoogleMark className="size-4" />{label}</Button>;
const Or = () => <div className="my-4 flex items-center gap-3 text-[11px] text-muted-foreground"><span className="h-px flex-1 bg-border" />OR<span className="h-px flex-1 bg-border" /></div>;

export function Login({ state }) {
  const [values, setValues] = useState({ email: state === 'error' || state === 'expired' ? 'maya.okafor@example.com' : '', password: '' });
  const expired = state === 'expired';
  return (
    <Panel overApp={expired} footer={expired ? <>Not you? <ProtoLink to="signup" className="text-primary">Use another account</ProtoLink></> : <>No account? <ProtoLink to="signup" className="font-medium text-primary">Create one free</ProtoLink></>}>
      <h1 className="mt-4 text-base font-semibold">{expired ? 'Sign in to continue' : 'Sign in to Clip Insights'}</h1>
      <p className="mt-1 text-muted-foreground">{expired ? 'Your session timed out. You’ll stay on this page.' : state === 'plan' ? 'Then continue to Pro, yearly checkout.' : 'Pick up your library where you left it.'}</p>
      <div className="mt-5"><Google label="Continue with Google" /></div>
      <Or />
      <form className="grid gap-3.5" onSubmit={(event) => event.preventDefault()}>
        <Field id="b-email" label="Email" type="email" value={values.email} onChange={(event) => setValues({ ...values, email: event.target.value })} />
        <Field id="b-password" label="Password" type="password" value={values.password} onChange={(event) => setValues({ ...values, password: event.target.value })} error={state === 'error' ? 'Email or password is incorrect.' : null} trailing={<ProtoLink to="recovery" className="text-[12px] text-muted-foreground hover:text-foreground">Forgot?</ProtoLink>} />
        <Button type="submit" className="h-10 w-full justify-between" disabled={state === 'busy'}>{state === 'busy' ? <><span className="flex items-center gap-2"><Loader2 className="animate-spin" />Signing in…</span><span /></> : <><span>Sign in</span><Kbd>Enter</Kbd></>}</Button>
      </form>
    </Panel>
  );
}

export function Signup({ state }) {
  const error = state === 'error';
  const [values, setValues] = useState({ name: '', email: error ? 'maya@' : '', password: error ? 'abc' : '' });
  const set = (key) => (event) => setValues({ ...values, [key]: event.target.value });
  return (
    <Panel footer={<>Have an account? <ProtoLink to="login" className="font-medium text-primary">Sign in</ProtoLink></>}>
      <h1 className="mt-4 text-base font-semibold">Create your free account</h1>
      <p className="mt-1 text-muted-foreground">{state === 'plan' ? 'Your Pro, yearly choice is saved for checkout.' : '5 AI summaries a day · 100 MB for PDFs · no card'}</p>
      <div className="mt-5"><Google label="Sign up with Google" /></div>
      <Or />
      <form className="grid gap-3.5" onSubmit={(event) => event.preventDefault()}>
        <Field id="b-name" label="Name" value={values.name} onChange={set('name')} />
        <Field id="b-email" label="Email" type="email" value={values.email} onChange={set('email')} error={error ? 'Enter a complete email address.' : null} />
        <Field id="b-password" label="Password" type="password" value={values.password} onChange={set('password')} error={error ? '8+ characters with a letter and a number.' : null} hint="8+ characters with a letter and a number." />
        <Button type="submit" className="h-10 w-full">Create account</Button>
      </form>
      <p className="mt-3 text-[11px] leading-4 text-muted-foreground">By continuing you accept the <a className="underline" href="https://clipinsights.org/terms">Terms</a> and <a className="underline" href="https://clipinsights.org/privacy">Privacy Policy</a>.</p>
    </Panel>
  );
}

export function Recovery({ state }) {
  const [email, setEmail] = useState('');
  const back = <ProtoLink to="login" className="text-primary">Back to sign in</ProtoLink>;
  const content = {
    forgot: <><h1 className="mt-4 text-base font-semibold">Reset password</h1><p className="mt-1 text-muted-foreground">We’ll email you a reset link.</p><form className="mt-5 grid gap-3.5" onSubmit={(event) => event.preventDefault()}><Field id="b-reset" label="Email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} /><Button className="h-10 w-full">Send link</Button></form></>,
    sent: <><MailCheck className="mt-4 size-5 text-primary" /><h1 className="mt-2 text-base font-semibold">Link sent</h1><p className="mt-1 leading-5 text-muted-foreground">Check maya.okafor@example.com. The link expires in 24 hours.</p><Button variant="outline" className="mt-4 h-9 w-full">Resend in 0:42</Button></>,
    newPassword: <><h1 className="mt-4 text-base font-semibold">New password</h1><form className="mt-5 grid gap-3.5" onSubmit={(event) => event.preventDefault()}><Field id="b-new" label="New password" type="password" value={email} onChange={(event) => setEmail(event.target.value)} hint="8+ characters with a letter and a number." /><Button className="h-10 w-full">Save and sign in</Button></form></>,
    checkInbox: <><MailCheck className="mt-4 size-5 text-primary" /><h1 className="mt-2 text-base font-semibold">Confirm your email</h1><p className="mt-1 leading-5 text-muted-foreground">Open the link we sent to maya.okafor@example.com to activate your account.</p><Button variant="outline" className="mt-4 h-9 w-full">Resend email</Button></>,
    verifying: <p role="status" className="mt-4 flex items-center gap-2 text-muted-foreground"><Loader2 className="size-4 animate-spin" />Verifying your email…</p>,
    expiredLink: <><h1 className="mt-4 text-base font-semibold">Link expired</h1><p className="mt-1 text-muted-foreground">Request a fresh one below.</p><form className="mt-5 grid gap-3.5" onSubmit={(event) => event.preventDefault()}><Field id="b-again" label="Email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} /><Button className="h-10 w-full">Send new link</Button></form></>,
  };
  return <Panel footer={state === 'verifying' ? null : back}>{content[state] || content.forgot}</Panel>;
}

export function NotFound({ state }) {
  const crash = state === 'crash';
  return (
    <BShell crumbs={[crash ? 'Error' : 'Not found']}>
      <div className="mx-auto max-w-md p-10 text-center">
        <p className="font-mono text-[12px] text-muted-foreground">{crash ? 'ERR' : '404'}</p>
        <h1 className="mt-2 text-lg font-semibold">{crash ? 'This view crashed' : 'Nothing lives at this address'}</h1>
        <p className="mt-1 text-[13px] text-muted-foreground">{crash ? 'The rest of the app still works. Reload this view or use the sidebar.' : 'Search for the file or page you wanted instead.'}</p>
        {crash ? <Button size="sm" className="mt-5">Reload view</Button> : <p className="mt-5 inline-flex items-center gap-2 rounded-md border bg-card px-3 py-2 text-[13px] text-muted-foreground"><Search className="size-3.5" />Press <Kbd>Ctrl K</Kbd> to search</p>}
      </div>
    </BShell>
  );
}
