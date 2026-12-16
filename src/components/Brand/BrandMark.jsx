import PropTypes from 'prop-types';
import { cn } from '@/lib/utils';

/**
 * The Clip Insights logo and wordmark, drawn to match the marketing site's brand mark.
 * It is inline so it follows the theme: the tile and letters take the text colour and
 * the dot takes the brand blue. `label` is what screen readers hear; the lettering is
 * hidden from them. `compact` is the smaller phone-header size, which drops to the
 * logo alone on very narrow screens.
 */
export default function BrandMark({ label, compact = false, className }) {
  return (
    <span data-slot="brand-mark" className={cn('inline-flex items-center font-bold whitespace-nowrap text-foreground', compact ? 'gap-1.5 text-[17px] sm:gap-2 sm:text-xl' : 'gap-[9px] text-[23px]', 'tracking-[-0.05em]', className)}>
      <svg aria-hidden="true" viewBox="0 0 28 28" className={cn('shrink-0', compact ? 'size-6 sm:size-7' : 'size-8')}>
        <rect width="28" height="28" rx="12" fill="currentColor" />
        <g transform="rotate(-45 14 14) scale(0.75)" style={{ fill: 'var(--background)' }}>
          <rect x="11" y="10" width="20" height="3" rx="1" />
          <rect x="4" y="17" width="20" height="3" rx="1" />
          <rect x="11" y="24" width="20" height="3" rx="1" />
        </g>
      </svg>
      <span aria-hidden="true" className={compact ? 'max-[389px]:hidden' : undefined}>
        clip<span className="font-semibold">insights</span><span className="text-primary">.</span>
      </span>
      <span className="sr-only">{label}</span>
    </span>
  );
}

BrandMark.propTypes = { label: PropTypes.string.isRequired, compact: PropTypes.bool, className: PropTypes.string };
