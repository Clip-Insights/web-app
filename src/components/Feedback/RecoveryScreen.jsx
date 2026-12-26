import PropTypes from 'prop-types';
import { RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import BrandMark from '@/components/Brand/BrandMark';

const SUPPORT_URL = 'https://clipinsights.org/contact';

export default function RecoveryScreen({ code, title, description, retry, home, homeLabel, secondary }) {
  const second = secondary ?? { href: SUPPORT_URL, label: 'Contact support' };
  return (
    <main className="flex min-h-screen flex-col bg-background px-6 py-8 text-foreground sm:px-12">
      <a
        href="https://clipinsights.org"
        className="w-fit rounded-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <BrandMark label="Clip Insights home" />
      </a>
      <div className="m-auto flex max-w-md flex-col items-center py-12 text-center">
        {code && (
          <p
            aria-hidden="true"
            className="select-none text-[120px] font-semibold leading-none tracking-[-0.04em] text-primary/15 dark:text-primary/30"
          >
            {code}
          </p>
        )}
        <h1 className="mt-2 text-3xl font-semibold leading-tight tracking-tight text-balance">{title}</h1>
        <p className="mt-3 text-[15px] leading-7 text-muted-foreground text-pretty">{description}</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          {retry ? (
            <Button onClick={retry} className="px-5">
              <RotateCcw aria-hidden="true" />
              Reload
            </Button>
          ) : (
            home && (
              <Button asChild className="px-5">
                <a href={home}>{homeLabel}</a>
              </Button>
            )
          )}
          <Button asChild variant="ghost" className="px-5">
            <a href={second.href}>{second.label}</a>
          </Button>
        </div>
      </div>
      {secondary && (
        <a
          href={SUPPORT_URL}
          className="mx-auto inline-flex min-h-11 w-fit items-center rounded-sm text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground"
        >
          Contact support
        </a>
      )}
    </main>
  );
}
RecoveryScreen.propTypes = {
  code: PropTypes.string,
  title: PropTypes.string.isRequired,
  description: PropTypes.string.isRequired,
  retry: PropTypes.func,
  home: PropTypes.string,
  homeLabel: PropTypes.string,
  secondary: PropTypes.shape({ href: PropTypes.string.isRequired, label: PropTypes.string.isRequired }),
};
