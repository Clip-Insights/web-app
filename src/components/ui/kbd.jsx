import { cn } from '@/lib/utils';

function Kbd({ className, ...props }) {
  return (
    <kbd
      data-slot="kbd"
      className={cn(
        'inline-flex h-5 min-w-5 items-center justify-center rounded border bg-background px-1 font-sans text-[11px] font-medium text-muted-foreground',
        className
      )}
      {...props}
    />
  );
}

export { Kbd };
