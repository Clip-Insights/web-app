/* eslint-disable react/prop-types -- throwaway prototype code, removed once a direction is chosen */
import { Toaster } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import { ProtoContext } from './shared';
import { variantFor } from './registry';

// Renders one page in one direction, full size, inside the shell's iframe so
// Tailwind breakpoints respond to the simulated viewport width.
export default function Frame({ params }) {
  const page = params.get('page') || 'dashboard';
  const direction = params.get('v') || 'a';
  const state = params.get('state') || '';
  const Variant = variantFor(page, direction);
  const go = (target) => window.parent?.postMessage({ type: 'ci-proto-go', page: target }, window.location.origin);

  if (!Variant) return <p className="p-8 text-sm text-muted-foreground">No prototype for “{page}” in direction {direction.toUpperCase()}.</p>;
  return (
    <ProtoContext.Provider value={{ go, page, state }}>
      <TooltipProvider delayDuration={300}>
        <Variant key={state} state={state} />
      </TooltipProvider>
      <Toaster position="bottom-center" duration={5000} />
    </ProtoContext.Provider>
  );
}
