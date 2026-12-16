// Plans limit AI help by transcript tokens, which means nothing to a learner. Speech
// runs at roughly 200 tokens a minute, so the budget is shown as a video length. Same
// rule as the public pricing page.
const TOKENS_PER_MINUTE = 200;

/** "Videos up to about 40 min", "Videos up to about 1 h 20 min", or "No AI summaries". */
export function formatVideoLength(tokens) {
  const budget = Number(tokens) || 0;
  if (budget <= 0) return 'No AI summaries';
  const minutes = Math.max(10, Math.round(budget / TOKENS_PER_MINUTE / 10) * 10);
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  const length = [hours && `${hours} h`, rest && `${rest} min`].filter(Boolean).join(' ');
  return `Videos up to about ${length}`;
}

/** The exact budget, for secondary text: "8,000 tokens". */
export const formatTokens = (tokens) => `${Number(tokens).toLocaleString('en-US')} tokens`;
