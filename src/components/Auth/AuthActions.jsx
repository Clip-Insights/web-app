import PropTypes from 'prop-types';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';

export function AuthSubmit({ busy, children }) {
  return <Button type="submit" size="lg" disabled={busy} aria-busy={busy} className="w-full font-semibold disabled:cursor-wait">
    {busy && <Spinner aria-hidden="true" />}{children}{!busy && <ArrowRight aria-hidden="true" />}
  </Button>;
}
AuthSubmit.propTypes = { busy: PropTypes.bool, children: PropTypes.node.isRequired };

export function BackToSignIn({ to = '/login' }) {
  return <Button asChild variant="link" className="mt-6 px-0 text-muted-foreground hover:text-foreground hover:no-underline">
    <Link to={to}><ArrowLeft aria-hidden="true" />Back to sign in</Link>
  </Button>;
}
BackToSignIn.propTypes = { to: PropTypes.string };
