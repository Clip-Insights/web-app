import PropTypes from 'prop-types';
import { ArrowLeft, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function RecoveryScreen({ title, description, retry, home = '/login', homeLabel = 'Back to sign in' }) {
  return <main className="flex min-h-screen flex-col bg-background px-6 py-8 text-foreground sm:px-12">
    <a href="https://clipinsights.org" className="w-fit rounded-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50"><img src="/Logo/wordmark.svg" alt="Clip Insights" className="h-8 w-auto" /></a>
    <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-16">
      <p className="mb-4 text-xs font-semibold tracking-widest text-muted-foreground uppercase">A little help getting back</p>
      <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
      <p className="mt-4 text-sm leading-6 text-muted-foreground">{description}</p>
      <div className="mt-8 flex flex-wrap gap-3">
        {retry && <Button onClick={retry} className="font-semibold"><RotateCcw aria-hidden="true" />Try again</Button>}
        {/* A plain link (not the router) so recovery works even if the app state is broken. */}
        <Button asChild variant="outline"><a href={home}><ArrowLeft aria-hidden="true" />{homeLabel}</a></Button>
      </div>
    </div>
    <a href="https://clipinsights.org/contact" className="inline-flex min-h-11 w-fit items-center rounded-sm py-2 text-xs text-muted-foreground underline underline-offset-4">Contact support</a>
  </main>;
}
RecoveryScreen.propTypes = { title: PropTypes.string.isRequired, description: PropTypes.string.isRequired, retry: PropTypes.func, home: PropTypes.string, homeLabel: PropTypes.string };
