import PropTypes from 'prop-types';
import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router';
import { AllowanceDetail } from '../Usage/Allowance';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

const ROWS = [
  { key: 'summary', label: 'Summaries + key points' },
  { key: 'chat', label: 'Chat messages' },
];

/** AI allowances from /plans/me, shown the same way as everywhere else in the workspace. */
const UsagePanel = ({ planName, usage }) => {
  if (!usage) return null;
  return (
    <section aria-labelledby="ai-usage-title" className="flex h-full flex-col rounded-2xl bg-card p-6 ring-1 ring-foreground/10">
      <div className="mb-6 flex items-center justify-between gap-4">
        <div>
          <h2 id="ai-usage-title" className="text-sm font-semibold">AI allowance</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">Each use comes back 24 hours after you spend it.</p>
        </div>
        <Badge variant="secondary" className="h-6 shrink-0 px-2.5 font-semibold">{planName}</Badge>
      </div>
      <div className="grid flex-1 content-center gap-8 sm:grid-cols-2">
        {ROWS.map(({ key, label }) => usage[key] && <AllowanceDetail key={key} label={label} allowance={usage[key]} />)}
      </div>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t pt-4">
        <div><p className="text-sm font-medium">More room to learn</p><p className="mt-1 text-xs text-muted-foreground">Explore plans with higher AI limits.</p></div>
        <Button asChild variant="outline"><Link to="/pricing">Compare plans<ArrowRight aria-hidden="true" /></Link></Button>
      </div>
    </section>
  );
};

UsagePanel.propTypes = { planName: PropTypes.string.isRequired, usage: PropTypes.objectOf(PropTypes.object) };

export default UsagePanel;
