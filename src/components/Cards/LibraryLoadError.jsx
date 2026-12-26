import PropTypes from 'prop-types';
import { Link } from 'react-router';
import { Button } from '@/components/ui/button';
import { Empty, EmptyContent, EmptyDescription, EmptyHeader } from '@/components/ui/empty';

export default function LibraryLoadError({ onRetry = () => window.location.reload(), unavailable = false }) {
  return (
    <Empty role="alert" className="bg-card px-6 py-10 ring-1 ring-foreground/10">
      <EmptyHeader>
        <h2 data-slot="empty-title" className="text-lg font-semibold tracking-tight">
          {unavailable ? 'This folder isn’t available' : 'Your library couldn’t load'}
        </h2>
        <EmptyDescription>
          {unavailable
            ? 'It may have been removed, or you may not have access to it.'
            : 'Check your connection, then try again.'}
        </EmptyDescription>
      </EmptyHeader>
      <EmptyContent className="flex-row flex-wrap justify-center gap-3">
        <Button variant="outline" onClick={onRetry} className="[@media(pointer:coarse)]:min-h-11">
          Try again
        </Button>
        {unavailable && (
          <Button asChild className="[@media(pointer:coarse)]:min-h-11">
            <Link to="/folders">All folders</Link>
          </Button>
        )}
      </EmptyContent>
    </Empty>
  );
}
LibraryLoadError.propTypes = { onRetry: PropTypes.func, unavailable: PropTypes.bool };
