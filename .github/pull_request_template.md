## Issue

<!-- Link the ticket with #123, owner/repo#123 or a GitHub issue URL. -->

## What changed

<!-- Explain the user-visible outcome and why this change is needed. -->

## Acceptance criteria

<!-- One observable outcome per line. Use a test path relative to this repository.
- [x] A partial answer survives a disconnect | src/features/chat/useChat.test.ts
- [x] The previous answer remains readable | manual: disconnected after the first token and confirmed the text remained
-->
- [ ] <!-- Outcome --> | <!-- path to a test or manual: observation -->

## Before and after

<!-- Attach before and after videos for animation, routing or interaction changes.
For static layout or styling changes, attach paired screenshots. Use the same
viewport, data and steps. Include both formats when separate changes need them.
For nonvisual work, show comparable test or command output. Redact sensitive
data. Use links reviewers can open. Explain any missing evidence. -->

- Scenario and steps:
- Before (base revision and evidence):
- After (tested revision and evidence):
- Observed difference:

## Verification

- [ ] Ran `./scripts/verify`
- [ ] Ran `npm run test:e2e` (for auth, library, routing, or pricing UI changes)
<!-- Include failed cases before the fix, skips and anything CI cannot verify. -->

## Compatibility

<!-- List affected API, storage or routing behavior, companion PRs and release order. Explain when there is no impact. -->

## Recovery

<!-- How can the release owner detect a failure and restore the previous behavior? -->

## Review checklist

<!-- Check an item once it is reviewed, or say under Compatibility or Recovery why it does not apply. These boxes are not acceptance evidence. -->
- [ ] **Changed behavior & tests:** New or changed behavior is covered by colocated tests (and Playwright `e2e/` when browser journeys are affected) with no unapproved skips or retries ([validation](https://github.com/Clip-Insights/web-app/blob/main/docs/VALIDATION.md)).
- [ ] **Contracts & service boundaries:** All HTTP calls stay in `src/services/*`, `contracts/http/` was updated via `node scripts/http-contract.mjs` if backend payloads changed, and `npm run typecheck` passes ([HTTP contracts](https://github.com/Clip-Insights/web-app/blob/main/contracts/http/README.md)).
- [ ] **User-facing states:** Loading, empty, error (`sonner` feedback), and retry states work cleanly, including duplicate-checkout protection and paused/past-due billing alignment where relevant.
- [ ] **Accessibility, layout & routing:** Semantic HTML, keyboard focus/retry paths, responsive mobile widths, and SPA route metadata / deep links are preserved.
- [ ] **Rollback, release & operations:** Compatibility notes, target safety (no secrets or `.invalid` assumptions in production config), recovery steps, and any exception/incident record align with [release & recovery](https://github.com/Clip-Insights/web-app/blob/main/docs/RELEASE_AND_RECOVERY.md) and [operations](https://github.com/Clip-Insights/web-app/blob/main/docs/OPERATIONS.md).
