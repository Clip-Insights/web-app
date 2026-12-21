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
  // Non-breaking spaces keep "1 h 20 min" on one line.
  const length = [hours && `${hours}\u00a0h`, rest && `${rest}\u00a0min`].filter(Boolean).join('\u00a0');
  return `Videos up to about ${length}`;
}

/** The exact budget, for secondary text: "8,000 tokens". */
export const formatTokens = (tokens) => `${Number(tokens).toLocaleString('en-US')} tokens`;
