import PropTypes from 'prop-types';
import { CircleAlert, CheckCircle2, Info } from 'lucide-react';
import { Alert } from '@/components/ui/alert';

// Inline message. Errors are announced at once (role="alert"); other tones are
// polite status updates so they don't interrupt a screen reader mid-sentence.
export default function Notice({ children, tone = 'info', action }) {
  const Icon = tone === 'error' ? CircleAlert : tone === 'success' ? CheckCircle2 : Info;
  return <Alert role={tone === 'error' ? 'alert' : 'status'} className="gap-x-3 bg-background p-4">
    <Icon aria-hidden="true" className={`size-[18px]! ${tone === 'error' ? 'text-destructive!' : 'text-muted-foreground!'}`} />
    <div className="min-w-0 leading-6">{children}{action && <div className="mt-3">{action}</div>}</div>
  </Alert>;
}
Notice.propTypes = { children: PropTypes.node.isRequired, tone: PropTypes.oneOf(['info', 'error', 'success']), action: PropTypes.node };
