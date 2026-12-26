import { useState } from 'react';
import { Link, useParams } from 'react-router';
import AuthLayout from '../../components/Auth/AuthLayout';
import AuthField from '../../components/Auth/AuthField';
import { AuthSubmit, BackToSignIn } from '../../components/Auth/AuthActions';
import Notice from '../../components/Feedback/Notice';
import { Button } from '@/components/ui/button';
import { updatePassword } from '../../services/accountService';
import { PASSWORD_HINT, isValidPassword } from '../../lib/password';

export default function ResetPasswordNew() {
  const { uid, token } = useParams();
  const [password, setPassword] = useState('');
  const [ruleError, setRuleError] = useState('');
  const [status, setStatus] = useState('idle');
  const [error, setError] = useState('');
  const [invalidLink, setInvalidLink] = useState(false);
  const submit = async (event) => {
    event.preventDefault();
    if (status === 'saving') return;
    setError('');
    if (!isValidPassword(password)) {
      setRuleError(PASSWORD_HINT);
      return;
    }
    setStatus('saving');
    try {
      await updatePassword(uid, token, password);
      setStatus('saved');
    } catch (failure) {
      setError(failure.message);
      setInvalidLink(
        [401, 403, 404, 410].includes(failure.status) || /token|expired|invalid link/i.test(failure.message)
      );
      setStatus('idle');
    }
  };
  return (
    <AuthLayout>
      <h1 className="text-3xl font-semibold tracking-tight">
        {status === 'saved' ? 'You’re ready to sign in.' : 'Choose a new password.'}
      </h1>
      <p className="mb-8 mt-3 text-sm leading-6 text-muted-foreground">
        {status === 'saved'
          ? 'Your password has been updated. Use it the next time you sign in.'
          : 'Make it unique to your Clip Insights account.'}
      </p>
      {status === 'saved' ? (
        <Notice tone="success">Password updated successfully.</Notice>
      ) : (
        <form onSubmit={submit} aria-label="Choose a new password" className="space-y-5">
          {error && (
            <Notice
              tone="error"
              action={
                invalidLink && (
                  <Button asChild variant="link" className="h-11 px-0">
                    <Link to="/reset-password">Request a new reset link</Link>
                  </Button>
                )
              }
            >
              {error}
            </Notice>
          )}
          <fieldset disabled={status === 'saving'} className="space-y-5">
            <AuthField
              label="New password"
              id="new-password"
              type="password"
              autoComplete="new-password"
              autoFocus
              hint={ruleError ? undefined : PASSWORD_HINT}
              error={ruleError}
              value={password}
              onChange={(event) => {
                setPassword(event.target.value);
                setRuleError('');
              }}
            />
            <AuthSubmit busy={status === 'saving'}>
              {status === 'saving' ? 'Updating password…' : 'Update password'}
            </AuthSubmit>
          </fieldset>
        </form>
      )}
      <BackToSignIn />
    </AuthLayout>
  );
}
