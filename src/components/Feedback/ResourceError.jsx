import PropTypes from 'prop-types';
import { RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export default function ResourceError({ title, onRetry, embedded = false }) {
  return (
    <section
      role="alert"
      className={cn(
        'flex flex-col justify-center',
        embedded ? 'p-4' : 'h-full rounded-xl bg-card p-6 ring-1 ring-foreground/10'
      )}
    >
      <h2 className="text-sm font-semibold">{title}</h2>
      <p className="mt-2 text-sm leading-6 text-muted-foreground">Check your connection and try again.</p>
      <Button variant="outline" onClick={onRetry} className="mt-4 w-fit">
        <RotateCcw aria-hidden="true" />
        Try again
      </Button>
    </section>
  );
}
ResourceError.propTypes = {
  title: PropTypes.string.isRequired,
  onRetry: PropTypes.func.isRequired,
  embedded: PropTypes.bool,
};
