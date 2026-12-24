const TOKENS_PER_MINUTE = 200;

export function formatVideoLength(tokens) {
  const budget = Number(tokens) || 0;
  if (budget <= 0) return 'No AI summaries';
  const minutes = Math.max(10, Math.round(budget / TOKENS_PER_MINUTE / 10) * 10);
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  const length = [hours && `${hours}\u00a0h`, rest && `${rest}\u00a0min`].filter(Boolean).join('\u00a0');
  return `Videos up to about ${length}`;
}

export const formatTokens = (tokens) => `${Number(tokens).toLocaleString('en-US')} tokens`;
