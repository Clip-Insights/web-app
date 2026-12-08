/* eslint-disable react/prop-types -- throwaway prototype code, removed once a direction is chosen */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { BookOpenText, Columns3, ExternalLink, Laptop, Monitor, PanelRightClose, PanelRightOpen, Smartphone, Tablet } from 'lucide-react';
import { DIRECTIONS, PAGES, optionsFor } from './registry';
import { pageBriefs } from './brief';
import Overview from './Overview';

const VIEWPORTS = [
  { id: 'desktop', label: 'Desktop', width: 1440, icon: Monitor },
  { id: 'laptop', label: 'Laptop', width: 1180, icon: Laptop },
  { id: 'tablet', label: 'Tablet', width: 834, icon: Tablet },
  { id: 'mobile', label: 'Phone', width: 390, icon: Smartphone },
];

const readUrl = () => {
  const params = new URLSearchParams(window.location.search);
  return {
    page: params.get('page') || 'overview',
    v: params.get('v') || 'a',
    state: params.get('state') || '',
    vp: params.get('vp') || 'laptop',
    brief: params.get('brief') !== '0',
  };
};

const frameUrl = (page, v, state) => `${window.location.pathname}?frame&page=${page}&v=${v}&state=${state}`;

function Segmented({ label, value, onChange, options }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex rounded-lg border bg-background p-0.5">
      {options.map(option => (
        <button key={option.id} type="button" role="radio" aria-checked={value === option.id} title={option.title} onClick={() => onChange(option.id)}
          className="flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 aria-checked:bg-card aria-checked:text-foreground aria-checked:shadow-xs">
          {option.content}
        </button>
      ))}
    </div>
  );
}

// Scales a full-width iframe down to fit its column, like a device preview.
function ScaledFrame({ src, width, available, height, title }) {
  const scale = Math.min(1, available / width);
  return (
    <div style={{ width: width * scale, height }} className="overflow-hidden rounded-lg bg-card shadow-sm ring-1 ring-foreground/10">
      <iframe title={title} src={src} style={{ width, height: height / scale, transform: `scale(${scale})`, transformOrigin: '0 0', border: 0 }} />
    </div>
  );
}

export default function Shell() {
  const [view, setView] = useState(readUrl);
  const stageRef = useRef(null);
  const [stage, setStage] = useState({ width: 1000, height: 700 });
  const page = PAGES.find(entry => entry.id === view.page);
  const state = page && page.states.some(entry => entry.id === view.state) ? view.state : page?.states[0].id;
  const viewport = VIEWPORTS.find(entry => entry.id === view.vp) || VIEWPORTS[1];
  const options = page ? optionsFor(page.id) : DIRECTIONS;
  // An option id from another page (b3 on Files) falls back to its direction.
  const v = (view.v === 'compare' && options.length > 1) || options.some(option => option.id === view.v) ? view.v
    : options.find(option => option.id === view.v?.[0])?.id ?? options[0].id;
  const compare = v === 'compare';
  const rows = compare && options.length > 3 ? 2 : 1;

  const update = (patch) => setView(previous => ({ ...previous, ...patch }));

  useEffect(() => {
    const params = new URLSearchParams();
    params.set('page', view.page);
    if (view.page !== 'overview') {
      params.set('v', v); params.set('state', state || ''); params.set('vp', view.vp);
      if (!view.brief) params.set('brief', '0');
    }
    window.history.replaceState(null, '', `?${params}`);
  }, [view, v, state]);

  // Prototype nav links ask to change page.
  useEffect(() => {
    const onMessage = (event) => {
      if (event.origin !== window.location.origin || event.data?.type !== 'ci-proto-go') return;
      if (PAGES.some(entry => entry.id === event.data.page)) update({ page: event.data.page, state: '' });
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  useLayoutEffect(() => {
    if (!stageRef.current) return undefined;
    const observer = new ResizeObserver(([entry]) => setStage({ width: entry.contentRect.width, height: entry.contentRect.height }));
    observer.observe(stageRef.current);
    return () => observer.disconnect();
  }, [view.page]);

  // 1–3 pick a direction, 4 compares, [ and ] step through states, \ toggles the brief.
  useEffect(() => {
    const onKey = (event) => {
      if (event.target.closest('input, select, textarea') || event.metaKey || event.ctrlKey || event.altKey || !page) return;
      const index = page.states.findIndex(entry => entry.id === state);
      const option = options.find(entry => entry.letter.toLowerCase() === event.key.toLowerCase());
      if (option) update({ v: option.id });
      else if (options.length > 1 && (event.key === '0' || (event.key === '4' && options === DIRECTIONS))) update({ v: 'compare', brief: false });
      else if (event.key === ']') update({ state: page.states[(index + 1) % page.states.length].id });
      else if (event.key === '[') update({ state: page.states[(index - 1 + page.states.length) % page.states.length].id });
      else if (event.key === '\\') update({ brief: !view.brief });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const groups = useMemo(() => PAGES.reduce((list, entry) => {
    const group = list.find(item => item.name === entry.group);
    if (group) group.pages.push(entry); else list.push({ name: entry.group, pages: [entry] });
    return list;
  }, []), []);

  const brief = page && pageBriefs[page.id];
  const gap = 16;
  const columnWidth = compare ? (stage.width - gap * 2) / 3 : stage.width;
  const frameHeight = Math.max(rows > 1 ? 220 : 320, (stage.height - gap * (rows - 1)) / rows - (compare ? 36 : 0));

  return (
    <div className="flex h-screen bg-background text-foreground">
      <aside className="flex w-60 shrink-0 flex-col border-r bg-card">
        <div className="border-b px-5 py-4">
          <img src="/Logo/wordmark.svg" alt="Clip Insights" className="h-6 w-auto" />
          <p className="mt-2 text-xs font-medium text-muted-foreground">Design exploration · web app</p>
        </div>
        <nav aria-label="Pages" className="flex-1 overflow-y-auto px-3 py-4">
          <button type="button" onClick={() => update({ page: 'overview' })} aria-current={view.page === 'overview' ? 'page' : undefined}
            className="mb-4 flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm font-medium hover:bg-muted aria-[current=page]:bg-secondary aria-[current=page]:text-secondary-foreground">
            <BookOpenText className="size-4" aria-hidden="true" />Overview & audit
          </button>
          {groups.map(group => (
            <div key={group.name} className="mb-4">
              <p className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{group.name}</p>
              {group.pages.map(entry => (
                <button key={entry.id} type="button" onClick={() => update({ page: entry.id, state: '' })} aria-current={view.page === entry.id ? 'page' : undefined}
                  className="block w-full rounded-md px-3 py-1.5 text-left hover:bg-muted aria-[current=page]:bg-secondary">
                  <span className="block text-sm font-medium">{entry.label}</span>
                  <span className="block truncate font-mono text-[11px] text-muted-foreground">{entry.route}</span>
                </button>
              ))}
            </div>
          ))}
        </nav>
        <p className="border-t px-5 py-3 text-[11px] leading-5 text-muted-foreground">{options.length > 1 && <>{options === DIRECTIONS ? <><kbd>1</kbd>–<kbd>3</kbd> direction · <kbd>4</kbd> compare</> : <><kbd>1</kbd>–<kbd>{options.length}</kbd> option · <kbd>0</kbd> compare</>} · </>}<kbd>[</kbd> <kbd>]</kbd> state · <kbd>\</kbd> brief</p>
      </aside>

      {view.page === 'overview' || !page ? (
        <main className="min-w-0 flex-1 overflow-y-auto"><Overview onOpen={(id) => update({ page: id, state: '' })} /></main>
      ) : (
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b bg-card px-5 py-2.5">
            <div className="mr-auto min-w-0">
              <h1 className="text-sm font-semibold">{page.label}</h1>
              <p className="font-mono text-[11px] text-muted-foreground">{page.route}</p>
            </div>
            {/* Compare needs the width, so it closes the brief; it can be reopened. */}
            {options.length === 1 ? <span title={options[0].kind} className="flex h-8 items-center rounded-lg border bg-background px-3 text-xs font-medium"><span className="mr-1.5 font-semibold">{options[0].letter}</span>{options[0].name}</span> : <Segmented label={options === DIRECTIONS ? 'Design direction' : 'Workbench option'} value={v} onChange={(next) => update(next === 'compare' ? { v: next, brief: false } : { v: next })} options={[
              ...options.map(option => ({ id: option.id, title: option.kind, content: <><span className="font-semibold">{option.letter}</span><span className={options.length > 3 ? 'hidden 2xl:inline' : 'hidden xl:inline'}>{option.name}</span></> })),
              { id: 'compare', title: `All ${options.length} side by side`, content: <><Columns3 className="size-3.5" aria-hidden="true" />Compare</> },
            ]} />}
            <label className="flex items-center gap-2 text-xs text-muted-foreground">State
              <select value={state} onChange={(event) => update({ state: event.target.value })} className="h-8 rounded-md border bg-background px-2 text-xs text-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
                {page.states.map(entry => <option key={entry.id} value={entry.id}>{entry.label}</option>)}
              </select>
            </label>
            <Segmented label="Viewport" value={viewport.id} onChange={(vp) => update({ vp })} options={VIEWPORTS.map(entry => ({ id: entry.id, title: `${entry.label} · ${entry.width}px`, content: <><entry.icon className="size-3.5" aria-hidden="true" /><span className="sr-only">{entry.label}</span></> }))} />
            {!compare && <a href={frameUrl(page.id, v, state)} target="_blank" rel="noreferrer" title="Open this prototype full screen" className="flex size-8 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"><ExternalLink className="size-4" aria-hidden="true" /><span className="sr-only">Open full screen</span></a>}
            <button type="button" onClick={() => update({ brief: !view.brief })} aria-pressed={view.brief} className="flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium hover:bg-muted">
              {view.brief ? <PanelRightClose className="size-4" aria-hidden="true" /> : <PanelRightOpen className="size-4" aria-hidden="true" />}Brief
            </button>
          </header>

          <div className="flex min-h-0 flex-1">
            <div ref={stageRef} className="min-w-0 flex-1 overflow-hidden p-4" style={{ background: 'color-mix(in oklch, var(--muted) 70%, var(--background))' }}>
              <div className={rows > 1 ? 'grid h-full grid-cols-3 gap-4' : 'flex h-full justify-center gap-4'}>
                {(compare ? options : options.filter(option => option.id === v)).map(option => (
                  <div key={option.id} className="flex min-w-0 flex-col items-center">
                    {compare && <button type="button" onClick={() => update({ v: option.id })} className="mb-2 h-7 truncate text-xs font-medium text-muted-foreground hover:text-foreground"><span className="font-semibold text-foreground">{option.letter}</span> · {option.name}</button>}
                    <ScaledFrame title={`${page.label}, option ${option.letter}`} src={frameUrl(page.id, option.id, state)} width={viewport.width} available={columnWidth} height={frameHeight - 8} />
                  </div>
                ))}
              </div>
            </div>
            {view.brief && brief && <BriefPanel brief={brief} options={options} current={compare ? null : v} />}
          </div>
        </div>
      )}
    </div>
  );
}

const severityStyle = { high: 'bg-destructive/10 text-destructive', medium: 'bg-warning/10 text-warning', low: 'bg-muted text-muted-foreground' };

function BriefPanel({ brief, options, current }) {
  const variants = options.filter(option => brief.variants[option.id] && (!current || option.id === current)).map(option => [option.id, brief.variants[option.id]]);
  return (
    <aside aria-label="Design brief" className="w-[380px] shrink-0 overflow-y-auto border-l bg-card px-5 py-5 text-sm">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Job of this page</p>
      <p className="mt-1.5 leading-6">{brief.job}</p>

      <p className="mt-6 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Audit of the current page</p>
      <ul className="mt-2 space-y-2.5">
        {brief.audit.map(([severity, text]) => (
          <li key={text} className="flex gap-2.5 leading-5">
            <span className={`mt-0.5 h-5 shrink-0 rounded px-1.5 text-[10px] font-semibold uppercase leading-5 ${severityStyle[severity]}`}>{severity}</span>
            <span className="text-muted-foreground">{text}</span>
          </li>
        ))}
      </ul>

      {variants.map(([id, variant]) => {
        const meta = options.find(entry => entry.id === id);
        return (
          <section key={id} className="mt-6 border-t pt-5">
            <h2 className="text-sm font-semibold">{meta.letter} · {meta.name}</h2>
            <p className="mt-1.5 leading-6 text-muted-foreground">{variant.idea}</p>
            {variant.inspiration && <p className="mt-3 text-xs leading-5 text-muted-foreground"><span className="font-semibold text-foreground">Inspired by </span>{variant.inspiration}</p>}
            {variant.backend && <p className="mt-2 rounded-md bg-muted px-2.5 py-1.5 text-xs leading-5"><span className="font-semibold">Needs backend: </span>{variant.backend}</p>}
            <p className="mt-3 text-xs font-semibold text-success">Strengths</p>
            <ul className="mt-1 list-disc space-y-1 pl-4 text-muted-foreground">{variant.pros.map(item => <li key={item}>{item}</li>)}</ul>
            <p className="mt-3 text-xs font-semibold text-warning">Trade-offs</p>
            <ul className="mt-1 list-disc space-y-1 pl-4 text-muted-foreground">{variant.cons.map(item => <li key={item}>{item}</li>)}</ul>
          </section>
        );
      })}

      <section className="mt-6 rounded-lg bg-secondary p-4 text-secondary-foreground">
        <h2 className="text-xs font-semibold uppercase tracking-wider">Recommendation</h2>
        <p className="mt-1.5 font-semibold">{brief.pick}</p>
        <p className="mt-1.5 leading-6">{brief.why}</p>
      </section>
    </aside>
  );
}
