import { useState } from 'react';
import PropTypes from 'prop-types';
import { Check, Chrome, Copy, ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

const STORE_URL = 'https://chromewebstore.google.com/detail/ccgechmifoecebnimnccgahnoklklilj';
const storeLink = campaign => `${STORE_URL}?utm_source=app.clipinsights.org&utm_medium=app&utm_campaign=${campaign}`;

/**
 * "Get the extension" for both kinds of device. Chrome extensions can't be installed on
 * phones, so touch-only devices get a link to send to their computer instead of the store.
 * The two variants are swapped with a CSS media query rather than user-agent sniffing; the
 * hidden one leaves the accessibility tree. Class names stay literal so Tailwind can see them.
 */
export default function ExtensionCta({ campaign, label, variant = 'outline', size = 'default', explain = true, className }) {
  const [status, setStatus] = useState('');
  const share = async () => {
    const url = storeLink(`${campaign}-mobile`);
    try {
      if (navigator.share) { await navigator.share({ title: 'Clip Insights for Chrome', url }); setStatus('Link shared.'); return; }
      await navigator.clipboard.writeText(url);
      setStatus('Link copied. Open it in Chrome on your computer.');
    } catch (failure) {
      if (failure?.name === 'AbortError') return;
      setStatus('Couldn’t copy the link. Search “Clip Insights” in the Chrome Web Store on your computer.');
    }
  };
  return (
    <div className={cn('min-w-0', className)}>
      <Button asChild variant={variant} size={size} className="[@media(hover:none)_and_(pointer:coarse)]:hidden">
        <a href={storeLink(campaign)} target="_blank" rel="noopener noreferrer"><Chrome aria-hidden="true" />{label}<ExternalLink aria-hidden="true" /><span className="sr-only">(opens in a new tab)</span></a>
      </Button>
      <div className="hidden [@media(hover:none)_and_(pointer:coarse)]:block">
        {explain && <p className="mb-3 text-sm leading-6">Chrome extensions can’t be installed on a phone. Open Clip Insights on your computer to add it to Chrome.</p>}
        <Button type="button" variant={variant} onClick={share} className="min-h-11"><Copy aria-hidden="true" />{typeof navigator.share === 'function' ? 'Share link' : 'Copy link'}</Button>
        {explain && (
          <p className="hidden text-xs text-muted-foreground md:block">
            On a touch laptop? <a href={storeLink(campaign)} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center font-medium text-primary underline underline-offset-4">Open the Chrome Web Store<span className="sr-only"> (opens in a new tab)</span></a>
          </p>
        )}
      </div>
      <p role="status" className="mt-2 flex min-h-0 items-center gap-1.5 text-sm text-muted-foreground empty:hidden">{status && <><Check aria-hidden="true" className="size-4 shrink-0" />{status}</>}</p>
    </div>
  );
}

ExtensionCta.propTypes = {
  campaign: PropTypes.string.isRequired, label: PropTypes.string.isRequired,
  variant: PropTypes.string, size: PropTypes.string, explain: PropTypes.bool, className: PropTypes.string,
};
