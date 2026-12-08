/* eslint-disable react/prop-types -- throwaway prototype code, removed once a direction is chosen */
import { ArrowRight } from 'lucide-react';
import { DIRECTIONS, PAGES } from './registry';
import { backlog, designSystem, globalAudit, pageBriefs } from './brief';

const severityStyle = { high: 'bg-destructive/10 text-destructive', medium: 'bg-warning/10 text-warning', low: 'bg-muted text-muted-foreground' };
const Tag = ({ level }) => <span className={`inline-block rounded px-1.5 text-[10px] font-semibold uppercase leading-5 ${severityStyle[level]}`}>{level}</span>;

function H2({ id, children }) {
  return <h2 id={id} className="mt-14 scroll-mt-6 border-t pt-8 text-xl font-semibold tracking-tight">{children}</h2>;
}

export default function Overview({ onOpen }) {
  return (
    <article className="mx-auto max-w-4xl px-8 py-10 text-[15px] leading-7">
      <p className="text-sm font-medium text-primary">Web app · app.clipinsights.org</p>
      <h1 className="mt-1 text-3xl font-semibold tracking-tight">UI/UX audit and design exploration</h1>
      <p className="mt-3 text-muted-foreground">Every route in the web app has three working prototypes, built with the app’s own tokens and shadcn components and fed with realistic data shaped like the real API responses. Nothing in the production app has changed: this page is a separate dev-only entry that <code className="rounded bg-muted px-1 text-sm">vite build</code> doesn’t include.</p>
      <section aria-labelledby="decided" className="mt-6 rounded-xl bg-secondary p-5 text-secondary-foreground">
        <h2 id="decided" className="text-sm font-semibold uppercase tracking-wider">Decided</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li><b>Workspace and account</b> (dashboard, files, folders, setup, plans, settings): <b>Workbench</b>. The dashboard is the refined usage ledger.</li>
          <li><b>Sign-in and recovery</b> (sign in, sign up, recovery, errors): <b>Study shelf</b>, with the brand wordmark and Inter type.</li>
          <li>Each page in the explorer now shows only its chosen design. The sections below are the original audit and comparison, kept for reference.</li>
        </ul>
      </section>
      <ul className="mt-4 list-disc space-y-1 pl-5 text-muted-foreground">
        <li>Pick a page on the left. Switch direction with <b>A / B / C</b>, or <b>Compare</b> to see all three side by side.</li>
        <li>The <b>State</b> menu covers loading, empty, error, limits and large data. The device buttons resize the real viewport, so breakpoints behave as they would on a phone.</li>
        <li>Prototypes are interactive: search, sort, select, rename, move, delete with undo, drop a PDF onto the page, open the dialogs. In B try <b>Ctrl K</b>, <b>J/K</b>, <b>E</b> and <b>?</b>.</li>
      </ul>

      <H2 id="directions">The three directions</H2>
      <div className="mt-5 grid gap-4 sm:grid-cols-3">
        {[
          ['Top bar with three destinations (Home, Library, Plans); bottom tab bar on phones. One centred column, 15px text, time-grouped lists, actions on hover, allowance as a sentence. Files and folders merge into one Library with folder pills.'],
          ['A sidebar that is the folder tree, live allowance meters, a command palette, keyboard shortcuts, sortable tables, inline rename, drag-to-folder, a detail pane. 13px, 40px rows. Sign-in happens in place over the app.'],
          ['A dark ink rail and paper canvas, Fraunces serif headlines, PDFs as covers coloured by notebook, folders as notebooks, a drop tray, rings for allowance, an editorial split for sign-in.'],
        ].map(([text], index) => (
          <section key={DIRECTIONS[index].id} className="rounded-xl bg-card p-5 ring-1 ring-foreground/10">
            <p className="text-sm font-semibold">{DIRECTIONS[index].letter} · {DIRECTIONS[index].name}</p>
            <p className="text-xs text-muted-foreground">{DIRECTIONS[index].kind}</p>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">{text}</p>
          </section>
        ))}
      </div>

      <H2 id="recommendation">Recommendation</H2>
      <p className="mt-3">Don’t ship one direction wholesale. The strongest product is <b>B’s structure at A’s density, with C’s moments</b>:</p>
      <ol className="mt-3 list-decimal space-y-2 pl-5">
        <li><b>Structure from B.</b> One Library page with folders in the sidebar, drop-to-upload, drag-to-folder, inline rename, undo on delete, and Ctrl K. This removes the Files/Folders split and most dialogs, which are the biggest usability costs today.</li>
        <li><b>Density and tone from A.</b> 14–15px text, 48px rows, calm chrome, plain-language allowance. B’s 13px workbench is right for power users but too dense for school students, who are one of the four audiences.</li>
        <li><b>Moments from C.</b> The setup journey for new accounts, the sign-in/sign-up split, and notebook colour as a small dot. Skip full covers until real thumbnails exist.</li>
      </ol>
      <p className="mt-3 text-muted-foreground">Fix the high-severity items (confirm or undo deletes, confirm cancel) first. They don’t depend on any direction.</p>

      <div className="mt-6 overflow-hidden rounded-xl bg-card ring-1 ring-foreground/10">
        <table className="w-full text-sm">
          <thead><tr className="border-b text-left text-xs text-muted-foreground"><th scope="col" className="p-3 font-medium">Page</th><th scope="col" className="p-3 font-medium">Recommended</th><th className="w-10" /></tr></thead>
          <tbody>
            {PAGES.map(page => (
              <tr key={page.id} className="border-b last:border-0 hover:bg-muted/40">
                <th scope="row" className="p-3 text-left align-top font-medium">{page.label}<span className="block font-mono text-[11px] font-normal text-muted-foreground">{page.route}</span></th>
                <td className="p-3 align-top"><span className="font-medium">{pageBriefs[page.id].pick}</span><span className="mt-1 block text-[13px] leading-5 text-muted-foreground">{pageBriefs[page.id].why}</span></td>
                <td className="p-3 align-top"><button type="button" onClick={() => onOpen(page.id)} aria-label={`Open ${page.label} prototypes`} className="rounded p-1 text-primary hover:bg-secondary"><ArrowRight className="size-4" /></button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <H2 id="audit">Audit: across the app</H2>
      <p className="mt-2 text-muted-foreground">From the code and from Playwright screenshots of the current app (API mocked) at 1280px and 390px. Page-level findings are in each page’s Brief panel.</p>
      <ul className="mt-5 space-y-4">
        {globalAudit.map(([level, heading, text]) => <li key={heading} className="flex gap-3"><span className="w-16 shrink-0 pt-0.5"><Tag level={level} /></span><span><b className="font-semibold">{heading}.</b> <span className="text-muted-foreground">{text}</span></span></li>)}
      </ul>
      <p className="mt-6 text-muted-foreground">What already works and should stay: the warm canvas/paper palette and its checked contrast, 44px touch targets, the Radix focus handling in dialogs and menus, the careful recovery flows (expired links, preserved plan selection), and honest limit copy fetched from the backend.</p>

      <H2 id="system">Design system proposal</H2>
      <p className="mt-2 text-muted-foreground">Keep <code className="rounded bg-muted px-1 text-sm">theme.css</code> colours as they are. Add rules, not new abstractions:</p>
      <dl className="mt-5 divide-y rounded-xl bg-card ring-1 ring-foreground/10">
        {designSystem.map(([term, text]) => <div key={term} className="grid gap-1 p-4 sm:grid-cols-[160px_1fr] sm:gap-6"><dt className="text-sm font-semibold">{term}</dt><dd className="text-sm leading-6 text-muted-foreground">{text}</dd></div>)}
      </dl>

      <H2 id="backlog">Ideas beyond the redesign</H2>
      <p className="mt-2 text-muted-foreground">Sized S (under a day), M (2–4 days), L (a week or more). “Backend” means it needs an API or model change.</p>
      <div className="mt-5 overflow-x-auto rounded-xl bg-card ring-1 ring-foreground/10">
        <table className="w-full min-w-[640px] text-sm">
          <thead><tr className="border-b text-left text-xs text-muted-foreground"><th scope="col" className="p-3 font-medium">Type</th><th scope="col" className="p-3 font-medium">Idea</th><th scope="col" className="p-3 font-medium">Why</th><th scope="col" className="p-3 font-medium">Size</th><th scope="col" className="p-3 font-medium">Backend</th></tr></thead>
          <tbody>{backlog.map(([type, idea, why, size, backend]) => <tr key={idea} className="border-b last:border-0"><td className="whitespace-nowrap p-3 text-muted-foreground">{type}</td><td className="p-3">{idea}</td><td className="p-3 text-muted-foreground">{why}</td><td className="p-3 tabular-nums">{size}</td><td className="p-3 text-muted-foreground">{backend}</td></tr>)}</tbody>
        </table>
      </div>

      <H2 id="next">After you choose</H2>
      <ol className="mt-3 list-decimal space-y-2 pl-5 text-muted-foreground">
        <li>Safety fixes on their own branch: confirm or undo every delete, confirm cancel, inline auth errors.</li>
        <li>Tokens and shared components (PageHeader, LibraryRow, EmptyState, InlineError, UndoToast), with no visual change yet.</li>
        <li>The unified Library behind the existing /files and /folders routes, wired to the current endpoints, with tests for selection, undo and drag-to-folder.</li>
        <li>Shell and Home, then Pricing, then Settings and auth. Each step passes lint, the test suite, the build and a screenshot check at 1280 and 390px.</li>
      </ol>
      <p className="mt-6 text-sm text-muted-foreground">Prototype data is local to this page. The real app’s API calls, auth and checkout are untouched.</p>
    </article>
  );
}
