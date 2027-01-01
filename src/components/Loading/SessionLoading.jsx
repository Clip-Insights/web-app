import styles from './SessionLoading.module.css';

export default function SessionLoading() {
  return (
    <div
      role="status"
      aria-label="Opening your workspace"
      className="flex min-h-screen flex-col items-center justify-center gap-[22px] bg-background p-6 text-foreground"
    >
      <svg aria-hidden="true" viewBox="0 0 28 28" className="size-16 shrink-0">
        <rect width="28" height="28" rx="12" fill="currentColor" />
        <g
          transform="rotate(-45 14 14) scale(0.75)"
          fill="none"
          strokeWidth="3"
          strokeLinecap="round"
          className={`stroke-background ${styles.lines}`}
        >
          <path d="M12.5 11.5h17" />
          <path d="M5.5 18.5h17" />
          <path d="M12.5 25.5h17" />
        </g>
      </svg>
      <span aria-hidden="true" className="text-[30px] leading-[1.15] font-bold tracking-[-0.05em] whitespace-nowrap">
        clip<span className="font-semibold">insights</span>
        <span className="text-primary">.</span>
      </span>
      <span className="sr-only">Opening your workspace…</span>
    </div>
  );
}
