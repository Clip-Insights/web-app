/* eslint-disable react/prop-types -- throwaway prototype code, removed once a direction is chosen */
import { useState } from 'react';
import { CircleAlert, Eye, EyeOff, Loader2, MailCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { GoogleMark, ProtoLink } from '../shared';

// Direction A: one centred column, no marketing panel. Google first because it
// is the one-click path; email below. Errors sit under the field they belong to.
function AuthFrame({ children, footer }) {
  return (
    <div className="flex min-h-screen flex-col bg-background px-5 text-foreground">
      <header className="mx-auto flex h-16 w-full max-w-5xl items-center"><img src="/Logo/wordmark.svg" alt="Clip Insights" className="h-6 w-auto" /></header>
      <main className="mx-auto flex w-full max-w-[400px] flex-1 flex-col justify-center py-10">{children}</main>
      <footer className="mx-auto w-full max-w-[400px] pb-8 text-center text-sm text-muted-foreground">{footer}</footer>
    </div>
  );
}

export function Field({ id, label, type = 'text', error, hint, value, onChange, autoComplete, trailing, placeholder }) {
  const [shown, setShown] = useState(false);
  const isPassword = type === 'password';
  return (
    <div className="grid gap-2">
      <div className="flex items-baseline justify-between"><Label htmlFor={id}>{label}</Label>{trailing}</div>
      <div className="relative">
        <Input id={id} type={isPassword && shown ? 'text' : type} autoComplete={autoComplete} placeholder={placeholder} value={value} onChange={onChange} aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined} className={`h-11 ${isPassword ? 'pr-11' : ''}`} />
        {isPassword && <button type="button" onClick={() => setShown(!shown)} aria-label={shown ? 'Hide password' : 'Show password'} className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-lg text-muted-foreground hover:text-foreground">{shown ? <EyeOff className="size-4" /> : <Eye className="size-4" />}</button>}
      </div>
      {error ? <p id={`${id}-error`} className="flex items-start gap-1.5 text-[13px] text-destructive"><CircleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />{error}</p> : hint && <p id={`${id}-hint`} className="text-[13px] text-muted-foreground">{hint}</p>}
    </div>
  );
}

function GoogleButton({ label }) {
  return <Button type="button" variant="outline" size="lg" className="w-full gap-3 font-medium"><GoogleMark />{label}</Button>;
}
function Divider() {
  return <div className="my-6 flex items-center gap-3 text-xs text-muted-foreground"><span className="h-px flex-1 bg-border" />or with email<span className="h-px flex-1 bg-border" /></div>;
}
function PlanNote() {
  return <p className="mb-6 rounded-lg bg-secondary px-4 py-3 text-sm text-secondary-foreground">You picked <strong>Pro, yearly</strong>. Sign in and we’ll take you straight to checkout.</p>;
}

export function Login({ state }) {
  const [email, setEmail] = useState(state === 'error' ? 'maya.okafor@example.com' : '');
  const [password, setPassword] = useState(state === 'error' ? 'wrongpass1' : '');
  return (
    <AuthFrame footer={<>New to Clip Insights? <ProtoLink to="signup" className="font-medium text-primary underline-offset-4 hover:underline">Create an account</ProtoLink></>}>
      <h1 className="text-[28px] font-semibold tracking-tight">Sign in</h1>
      <p className="mb-8 mt-2 text-[15px] text-muted-foreground">Your study notes are waiting.</p>
      {state === 'expired' && <p role="status" className="mb-6 rounded-lg border bg-card px-4 py-3 text-sm">You were signed out after a while away. Sign in to go back to <strong className="font-medium">Library</strong>.</p>}
      {state === 'plan' && <PlanNote />}
      <GoogleButton label="Continue with Google" />
      <Divider />
      <form className="grid gap-5" onSubmit={(event) => event.preventDefault()}>
        <Field id="email" label="Email" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} />
        <Field id="password" label="Password" type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} error={state === 'error' ? 'That email and password don’t match. Check for typos, or reset your password.' : null} trailing={<ProtoLink to="recovery" className="text-[13px] text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">Forgot password?</ProtoLink>} />
        <Button type="submit" size="lg" disabled={state === 'busy'} className="w-full">{state === 'busy' ? <><Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden="true" />Signing in…</> : 'Sign in'}</Button>
      </form>
    </AuthFrame>
  );
}

export function Signup({ state }) {
  const error = state === 'error';
  const [values, setValues] = useState(error ? { name: 'Maya', email: 'maya.okafor@example', password: 'short' } : { name: '', email: '', password: '' });
  const set = (key) => (event) => setValues({ ...values, [key]: event.target.value });
  const strong = values.password.length >= 8 && /\d/.test(values.password) && /[a-z]/i.test(values.password);
  return (
    <AuthFrame footer={<>Already have an account? <ProtoLink to="login" className="font-medium text-primary underline-offset-4 hover:underline">Sign in</ProtoLink></>}>
      <h1 className="text-[28px] font-semibold tracking-tight">Create your account</h1>
      <p className="mb-8 mt-2 text-[15px] text-muted-foreground">Free, with 5 AI summaries a day and 100 MB for your PDFs.</p>
      {state === 'plan' && <PlanNote />}
      <GoogleButton label="Sign up with Google" />
      <Divider />
      <form className="grid gap-5" onSubmit={(event) => event.preventDefault()}>
        <Field id="name" label="Name" autoComplete="name" value={values.name} onChange={set('name')} />
        <Field id="email" label="Email" type="email" autoComplete="email" value={values.email} onChange={set('email')} error={error ? 'Enter a full email address, like name@example.com.' : null} />
        {/* Show/hide replaces the "confirm password" field: one field, and typos are visible. */}
        <Field id="password" label="Password" type="password" autoComplete="new-password" value={values.password} onChange={set('password')} error={error ? 'Use at least 8 characters, including a letter and a number.' : null} hint={values.password && strong ? '✓ Strong enough' : 'At least 8 characters, including a letter and a number.'} />
        <Button type="submit" size="lg" className="w-full">Create account</Button>
      </form>
      <p className="mt-4 text-center text-xs leading-5 text-muted-foreground">By creating an account you agree to the <a href="https://clipinsights.org/terms" className="underline">Terms</a> and <a href="https://clipinsights.org/privacy" className="underline">Privacy Policy</a>.</p>
    </AuthFrame>
  );
}

export function Recovery({ state }) {
  const [email, setEmail] = useState('');
  const back = <ProtoLink to="login" className="font-medium text-primary underline-offset-4 hover:underline">Back to sign in</ProtoLink>;
  const screens = {
    forgot: <><h1 className="text-[28px] font-semibold tracking-tight">Reset your password</h1><p className="mb-8 mt-2 text-[15px] leading-7 text-muted-foreground">Enter your account email. We’ll send a link to choose a new password.</p><form className="grid gap-5" onSubmit={(event) => event.preventDefault()}><Field id="reset" label="Email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} /><Button size="lg" className="w-full">Send reset link</Button></form></>,
    sent: <><MailCheck className="size-8 text-primary" aria-hidden="true" /><h1 className="mt-5 text-[28px] font-semibold tracking-tight">Check your inbox</h1><p className="mt-2 text-[15px] leading-7 text-muted-foreground">We sent a link to <strong className="font-medium text-foreground">maya.okafor@example.com</strong>. It expires in 24 hours. Not there? Check spam, or <button type="button" className="text-primary underline-offset-4 hover:underline">send it again</button>.</p></>,
    newPassword: <><h1 className="text-[28px] font-semibold tracking-tight">Choose a new password</h1><p className="mb-8 mt-2 text-[15px] text-muted-foreground">For maya.okafor@example.com</p><form className="grid gap-5" onSubmit={(event) => event.preventDefault()}><Field id="new" label="New password" type="password" value={email} onChange={(event) => setEmail(event.target.value)} hint="At least 8 characters, including a letter and a number." /><Button size="lg" className="w-full">Save and sign in</Button></form></>,
    checkInbox: <><MailCheck className="size-8 text-primary" aria-hidden="true" /><h1 className="mt-5 text-[28px] font-semibold tracking-tight">Confirm your email</h1><p className="mt-2 text-[15px] leading-7 text-muted-foreground">We sent a confirmation link to <strong className="font-medium text-foreground">maya.okafor@example.com</strong>. Open it to activate your account; your Pro selection is saved.</p><div className="mt-6 flex flex-wrap gap-3"><Button asChild variant="outline"><a href="https://mail.google.com" target="_blank" rel="noreferrer">Open Gmail</a></Button><Button variant="ghost">Resend email</Button></div></>,
    verifying: <div role="status" className="flex items-center gap-3 text-[15px] text-muted-foreground"><Loader2 className="size-5 animate-spin text-primary motion-reduce:animate-none" aria-hidden="true" />Confirming your email…</div>,
    expiredLink: <><h1 className="text-[28px] font-semibold tracking-tight">This link has expired</h1><p className="mb-8 mt-2 text-[15px] leading-7 text-muted-foreground">Links work once and expire after a while. Enter your email and we’ll send a fresh one.</p><form className="grid gap-5" onSubmit={(event) => event.preventDefault()}><Field id="again" label="Email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} /><Button size="lg" className="w-full">Send a new link</Button></form></>,
  };
  return <AuthFrame footer={state === 'verifying' ? null : back}>{screens[state] || screens.forgot}</AuthFrame>;
}

export function NotFound({ state }) {
  const crash = state === 'crash';
  return (
    <AuthFrame footer={null}>
      <p className="font-mono text-sm text-muted-foreground">{crash ? 'Error' : '404'}</p>
      <h1 className="mt-3 text-[28px] font-semibold tracking-tight">{crash ? 'Something went wrong on our side' : 'This page doesn’t exist'}</h1>
      <p className="mt-2 text-[15px] leading-7 text-muted-foreground">{crash ? 'Your files are safe. Reloading usually fixes it; if not, tell us what you were doing.' : 'The link may be incomplete, or the page has moved.'}</p>
      <div className="mt-8 flex flex-wrap gap-3">{crash ? <><Button onClick={() => {}}>Reload</Button><Button asChild variant="ghost"><a href="https://clipinsights.org/contact">Report the problem</a></Button></> : <><Button asChild><ProtoLink to="dashboard">Go to Home</ProtoLink></Button><Button asChild variant="ghost"><ProtoLink to="files">Open Library</ProtoLink></Button></>}</div>
    </AuthFrame>
  );
}
