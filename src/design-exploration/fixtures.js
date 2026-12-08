// Prototype data for the design exploration only. Shapes mirror the real API
// responses (userspace/files, userspace/folders, plans, plans/me, billing
// catalog) so a chosen direction can be wired to the real services unchanged.
// Plan numbers are the seeded values in backend/docs/PLANS_AND_PRICING.md.

export const NOW = new Date('2026-12-08T10:30:00');
const daysAgo = (days, hour = 14) => {
  const date = new Date(NOW);
  date.setDate(date.getDate() - days);
  date.setHours(hour, 12, 0, 0);
  return date.toISOString();
};
const MB = 1024 * 1024;

export const user = { name: 'Maya Okafor', email: 'maya.okafor@example.com' };

export const folders = [
  { id: 'f1', name: 'CS229 · Machine learning', items: 5, size: 14.6 * MB, created_date: daysAgo(40), tone: 'blue' },
  { id: 'f2', name: 'Linear algebra essentials', items: 3, size: 6.1 * MB, created_date: daysAgo(31), tone: 'aqua' },
  { id: 'f3', name: 'Organic chemistry II', items: 2, size: 9.8 * MB, created_date: daysAgo(22), tone: 'orange' },
  { id: 'f4', name: 'Spanish B1 listening', items: 1, size: 1.2 * MB, created_date: daysAgo(18), tone: 'magenta' },
  { id: 'f5', name: 'System design interviews', items: 2, size: 4.4 * MB, created_date: daysAgo(9), tone: 'yellow' },
];

export const files = [
  { id: 101, name: 'Gradient descent, step by step.pdf', folder_id: 'f1', size: 3.4 * MB, created_date: daysAgo(0, 9) },
  { id: 102, name: 'Lecture 4 — Backpropagation.pdf', folder_id: 'f1', size: 5.1 * MB, created_date: daysAgo(1) },
  { id: 103, name: 'Eigenvectors and eigenvalues.pdf', folder_id: 'f2', size: 2.2 * MB, created_date: daysAgo(2) },
  { id: 104, name: 'Consistent hashing explained.pdf', folder_id: 'f5', size: 1.9 * MB, created_date: daysAgo(3) },
  { id: 105, name: 'SN1 vs SN2 reactions — worked examples.pdf', folder_id: 'f3', size: 6.3 * MB, created_date: daysAgo(4) },
  { id: 106, name: 'Attention is all you need, a walkthrough of the transformer paper and every diagram in it.pdf', folder_id: null, size: 4.8 * MB, created_date: daysAgo(5) },
  { id: 107, name: 'Regularization and the bias–variance trade-off.pdf', folder_id: 'f1', size: 2.6 * MB, created_date: daysAgo(8) },
  { id: 108, name: 'Subjunctive mood practice.pdf', folder_id: 'f4', size: 1.2 * MB, created_date: daysAgo(9) },
  { id: 109, name: 'Determinants, visually.pdf', folder_id: 'f2', size: 1.7 * MB, created_date: daysAgo(12) },
  { id: 110, name: 'Rate limiter design.pdf', folder_id: 'f5', size: 2.5 * MB, created_date: daysAgo(14) },
  { id: 111, name: 'Figma auto layout deep dive.pdf', folder_id: null, size: 3.0 * MB, created_date: daysAgo(16) },
  { id: 112, name: 'Support vector machines.pdf', folder_id: 'f1', size: 1.9 * MB, created_date: daysAgo(21) },
  { id: 113, name: 'Aldol condensation.pdf', folder_id: 'f3', size: 3.5 * MB, created_date: daysAgo(26) },
  { id: 114, name: 'Change of basis.pdf', folder_id: 'f2', size: 2.2 * MB, created_date: daysAgo(33) },
  { id: 115, name: 'K-means clustering.pdf', folder_id: 'f1', size: 1.6 * MB, created_date: daysAgo(38) },
].map(file => ({ ...file, path: '#' }));

// "Large library" state: enough rows to test density, scrolling and grouping.
const TOPICS = ['Lecture', 'Recap', 'Worked examples', 'Office hours', 'Problem set', 'Reading notes'];
export const manyFiles = [...files, ...Array.from({ length: 58 }, (_, index) => ({
  id: 200 + index,
  name: `${TOPICS[index % TOPICS.length]} ${Math.floor(index / TOPICS.length) + 1} — ${['Neural networks', 'Probability', 'Matrices', 'Stereochemistry', 'Caching', 'Listening drills'][index % 6]}.pdf`,
  folder_id: [null, 'f1', 'f2', 'f3', 'f5', 'f4'][index % 6],
  size: ((index * 37) % 60) / 10 * MB + 0.4 * MB,
  created_date: daysAgo(40 + index * 2),
  path: '#',
}))];

export const manyFolders = [...folders, ...['Calculus III', 'Data structures', 'Microeconomics', 'Product design course', 'Physics 101 labs', 'Statistics refresher', 'French A2', 'Rust book club', 'History of art', 'Biochemistry', 'Interview prep: behavioural'].map((name, index) => ({
  id: `g${index}`, name, items: (index * 3) % 11, size: ((index * 13) % 40) * MB, created_date: daysAgo(50 + index * 3), tone: ['blue', 'aqua', 'orange', 'magenta', 'yellow'][index % 5],
}))];

const plan = (slug, name, price, description, limits) => ({ slug, name, monthly_price_usd: price, description, ...limits });
export const plans = [
  plan('guest', 'Guest', 0, 'Try Clip Insights without an account: notes, screenshots and PDF export.', { daily_summaries: 0, daily_chat_messages: 0, transcript_token_budget: 0, storage_limit_mb: 0, max_file_size_mb: 0, max_note_chars: 500, max_notes_per_video: 10, max_screenshots_per_video: 10 }),
  plan('free', 'Free', 0, 'Everything you need to study smarter, free with an account.', { daily_summaries: 5, daily_chat_messages: 15, transcript_token_budget: 8000, storage_limit_mb: 100, max_file_size_mb: 10, max_note_chars: 1000, max_notes_per_video: 100, max_screenshots_per_video: 40 }),
  plan('pro', 'Pro', 5, 'For daily learners: more AI, longer context and 1 GB of storage.', { daily_summaries: 25, daily_chat_messages: 100, transcript_token_budget: 16000, storage_limit_mb: 1024, max_file_size_mb: 25, max_note_chars: 5000, max_notes_per_video: 300, max_screenshots_per_video: 100 }),
  plan('premium', 'Premium', 12, 'Maximum limits for power users, researchers and teams of one.', { daily_summaries: 50, daily_chat_messages: 200, transcript_token_budget: 32000, storage_limit_mb: 5120, max_file_size_mb: 50, max_note_chars: 10000, max_notes_per_video: 1000, max_screenshots_per_video: 200 }),
];
// Annual = 10 × monthly (backend setup_billing ANNUAL_MONTHS).
export const catalog = { pro: { annual_price_usd: 50 }, premium: { annual_price_usd: 120 } };

// "Limits reached" state: a few heavy lecture decks push storage to 96.4 MB.
export const heavyFiles = [
  ['Lecture 6 — Convolutional networks (slides).pdf', 'f1', 9.6, 6],
  ['Spectroscopy lab handbook.pdf', 'f3', 9.2, 11],
  ['Lecture 7 — Sequence models (slides).pdf', 'f1', 8.8, 13],
  ['Distributed systems reading pack.pdf', 'f5', 8.6, 17],
  ['Reaction mechanisms atlas.pdf', 'f3', 8.4, 24],
  ['Conference talk notes, full transcript.pdf', null, 7.9, 29],
].map(([name, folder_id, sizeMb, age], index) => ({ id: 300 + index, name, folder_id, size: sizeMb * MB, created_date: daysAgo(age, 16), path: '#' }));

const sumMb = (list) => Math.round(list.reduce((sum, file) => sum + file.size, 0) / MB * 10) / 10;
const at = (hours) => new Date(NOW.getTime() + hours * 3_600_000).toISOString();

// The backend counts uses in a rolling 24 h window: each one comes back exactly
// 24 h after it was spent, and /plans/me reports the next of those as resets_at.
// `returns` (when every counted use comes back) is NOT in the API yet: the
// refill-timeline dashboard needs it (UsageEvent.created_at + 24 h per event).
const counter = (limit, returnHours) => {
  const returns = returnHours.map(at);
  return { used: returns.length, limit, remaining: Math.max(0, limit - returns.length), resets_at: returns[0] ?? null, returns };
};
export const usageFor = (state) => {
  if (state === 'limit') return {
    summary: counter(5, [3, 3.3, 8.5, 14.2, 20.6]),
    chat: counter(15, [5, 5.1, 5.3, 6.8, 9, 9.2, 12, 12.4, 15, 16.1, 17.5, 19, 21.2, 22, 23.5]),
  };
  if (state === 'empty' || state === 'new') return { summary: counter(5, []), chat: counter(15, []) };
  return {
    summary: counter(5, [2.2, 6.7, 21.1]),
    chat: counter(15, [0.6, 1.2, 1.3, 3.5, 3.6, 3.8, 7, 7.2, 11.5, 18.3, 18.4, 22, 23.6]),
  };
};
// Uses per calendar day, oldest first, today last. NOT in the API yet: the
// 7-day ledger column needs a small history endpoint over UsageEvent.
export const usageHistoryFor = (state) => {
  if (state === 'limit') return { summary: [4, 5, 5, 3, 5, 5, 5], chat: [12, 15, 15, 9, 15, 15, 15] };
  if (state === 'empty' || state === 'new') return { summary: [0, 0, 0, 0, 0, 0, 0], chat: [0, 0, 0, 0, 0, 0, 0] };
  return { summary: [2, 5, 3, 0, 1, 5, 3], chat: [9, 15, 6, 0, 4, 12, 13] };
};
export const storageFor = (state) => {
  if (state === 'limit') return { usedMb: sumMb([...files, ...heavyFiles]), totalMb: 100 };
  if (state === 'empty' || state === 'new') return { usedMb: 0, totalMb: 100 };
  return { usedMb: sumMb(files), totalMb: 100 };
};

export const toneVar = { blue: 'var(--chart-1)', orange: 'var(--chart-2)', aqua: 'var(--chart-3)', yellow: 'var(--chart-4)', magenta: 'var(--chart-5)' };
