import { useState } from 'react';
import { Check, Chrome, Copy, ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';

const STORE_URL = 'https://chromewebstore.google.com/detail/ccgechmifoecebnimnccgahnoklklilj';
const storeLink = campaign => `${STORE_URL}?utm_source=app.clipinsights.org&utm_medium=app&utm_campaign=${campaign}`;

// Chrome extensions can't be installed on phones, so the two variants are swapped with a
// CSS media query rather than user-agent sniffing; the hidden one leaves the accessibility tree.
// Class names stay literal so Tailwind can see them.

export default function InstallExtensionStep() {
  const [status, setStatus] = useState('');
  const share = async () => {
    const url = storeLink('signup-success-mobile');
    try {
      if (navigator.share) { await navigator.share({ title: 'Clip Insights for Chrome', url }); setStatus('Link shared.'); return; }
      await navigator.clipboard.writeText(url);
      setStatus('Link copied. Open it in Chrome on your computer.');
    } catch (failure) {
      if (failure?.name === 'AbortError') return;
      setStatus(`Couldn’t copy the link. Search “Clip Insights” in the Chrome Web Store on your computer.`);
    }
  };
  return <section aria-labelledby="install-heading" className="mt-6 rounded-lg border bg-background p-4">
    <h2 id="install-heading" className="text-base font-semibold">Next: add Clip Insights to Chrome</h2>
    <p className="mt-1 text-sm leading-6 text-muted-foreground">Take notes and screenshots right beside any YouTube lesson.</p>
    <Button asChild variant="outline" className="mt-3 [@media(hover:none)_and_(pointer:coarse)]:hidden">
      <a href={storeLink('signup-success')} target="_blank" rel="noopener noreferrer"><Chrome aria-hidden="true" />Add to Chrome<ExternalLink aria-hidden="true" /><span className="sr-only">(opens in a new tab)</span></a>
    </Button>
    <div className="mt-3 hidden [@media(hover:none)_and_(pointer:coarse)]:block">
      <p className="text-sm leading-6">Chrome extensions can’t be installed on a phone. Open Clip Insights on your computer to add it to Chrome.</p>
      <Button type="button" variant="outline" onClick={share} className="mt-3 min-h-11"><Copy aria-hidden="true" />{typeof navigator.share === 'function' ? 'Share link' : 'Copy link'}</Button>
    </div>
    <p role="status" className="mt-2 flex min-h-0 items-center gap-1.5 text-sm text-muted-foreground empty:hidden">{status && <><Check aria-hidden="true" className="size-4 shrink-0" />{status}</>}</p>
  </section>;
}
