import { Toaster } from '@/components/ui/sonner';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render as rtlRender, screen, fireEvent, act, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import Pricing from './Pricing';
import { fetchPlans, fetchMyPlan } from '../../services/planService';
import { cancelSubscription, createCheckout, fetchBillingCatalog, fetchSubscription } from '../../services/billingService';
import { openCheckout } from '../../services/paddle';
vi.mock('../../context/useAuth', () => ({useAuth: () => auth}));
let account = null;
// What AccountUsageProvider exposes once plans/me/ has loaded.
const loaded = (slug = 'free', extra = {}) => ({plan:{status:'ready',data:{slug},retry:vi.fn(),refresh:vi.fn().mockResolvedValue(true)},usage:{data:null},refresh:vi.fn().mockResolvedValue(true),...extra});
vi.mock('../../context/useAccountUsage', () => ({useAccountUsage: () => account}));
const render = ui => rtlRender(<>{ui}<Toaster /></>);
const auth = {isAuthenticated:false,authRequest:vi.fn()};
vi.mock('../../services/planService', () => ({fetchPlans:vi.fn(),fetchMyPlan:vi.fn(),formatStorage:value=>`${value} MB`}));
vi.mock('../../services/billingService', () => ({fetchBillingCatalog:vi.fn(),fetchSubscription:vi.fn(),createCheckout:vi.fn(),cancelSubscription:vi.fn()}));
vi.mock('../../services/paddle', () => ({ openCheckout: vi.fn(), isPaddleLoadError: error => error?.code === 'PADDLE_LOAD_FAILED' }));
const plan = {slug:'pro',name:'Pro',description:'For regular learning.',monthly_price_usd:10,daily_summaries:25,daily_chat_messages:100,transcript_token_budget:16000,storage_limit_mb:1024,max_file_size_mb:25,max_note_chars:5000,max_notes_per_video:300,max_screenshots_per_video:100};
beforeEach(() => { vi.resetAllMocks();account=loaded();window.innerWidth=1280;auth.isAuthenticated=true;fetchSubscription.mockResolvedValue(null);fetchPlans.mockResolvedValue([plan]);fetchBillingCatalog.mockResolvedValue([]); });

function Destination() { return <p>{useLocation().pathname + useLocation().search}</p>; }
describe('pricing catalogue', () => {
 it('sends a signed-out visitor with a chosen plan to sign-up, keeping the choice', async () => {
  auth.isAuthenticated=false;
  render(<MemoryRouter initialEntries={['/pricing?plan=pro&billing=annual']}><Routes><Route path="/pricing" element={<Pricing/>}/><Route path="/signup" element={<Destination/>}/></Routes></MemoryRouter>);
  expect(await screen.findByText('/signup?plan=pro&billing=annual')).toBeTruthy();
  expect(fetchPlans).not.toHaveBeenCalled();
 });
 it('sends a signed-out visitor without a plan to sign in', async () => {
  auth.isAuthenticated=false;
  render(<MemoryRouter initialEntries={['/pricing']}><Routes><Route path="/pricing" element={<Pricing/>}/><Route path="/login" element={<Destination/>}/></Routes></MemoryRouter>);
  expect(await screen.findByText('/login')).toBeTruthy();
 });
 it('opens only the chosen plan and cycle after an explicit authenticated confirmation', async () => {
  auth.isAuthenticated=true;
  fetchSubscription.mockResolvedValue(null);
  fetchBillingCatalog.mockResolvedValue([{plan_slug:'pro',annual_price_usd:90,paddle_price_id_annual:'pri_year'}]);
  createCheckout.mockResolvedValue({price_id:'pri_year'});openCheckout.mockResolvedValue();
  render(<MemoryRouter initialEntries={['/pricing?plan=pro&billing=annual']}><Pricing/></MemoryRouter>);
  const confirm=await screen.findByRole('button',{name:'Continue to checkout'});
  expect(screen.getByRole('heading',{name:'Your Pro plan'})).toBeTruthy();
  expect(screen.getByText(/Billed \$90 per year/)).toBeTruthy();
  expect(createCheckout).not.toHaveBeenCalled();
  fireEvent.click(confirm);
  expect(await vi.waitFor(()=>createCheckout.mock.calls.length)).toBe(1);
  expect(createCheckout).toHaveBeenCalledWith(auth.authRequest,'pro','annual');
  expect(openCheckout).toHaveBeenCalledWith({price_id:'pri_year'},expect.any(Object));
 });
 it('shows checkout failures and allows retry while retaining the selected plan', async () => {
  auth.isAuthenticated=true;
  fetchSubscription.mockResolvedValue(null);
  fetchBillingCatalog.mockResolvedValue([{plan_slug:'pro',annual_price_usd:90,paddle_price_id_annual:'pri_year'}]);
  createCheckout.mockRejectedValue({message:'Request failed with status code 500',response:{data:{error:'Checkout unavailable. Please retry.'}}});
  render(<MemoryRouter initialEntries={['/pricing?plan=pro&billing=annual']}><Pricing/></MemoryRouter>);
  fireEvent.click(await screen.findByRole('button',{name:'Continue to checkout'}));
  expect(await screen.findByRole('alert')).toBeTruthy();
  expect(screen.getByText('Checkout unavailable. Please retry.')).toBeTruthy();
  expect(screen.getByRole('button',{name:'Try again'}).disabled).toBe(false);
  expect(screen.getByRole('heading',{name:'Your Pro plan'})).toBeTruthy();
  expect(openCheckout).not.toHaveBeenCalled();
 });
 it('words a blocked checkout script for the learner and retries the same plan', async () => {
  const log=vi.spyOn(console,'error').mockImplementation(()=>{});
  fetchBillingCatalog.mockResolvedValue([{plan_slug:'pro',annual_price_usd:90,paddle_price_id_annual:'pri_year'}]);
  createCheckout.mockResolvedValue({price_id:'pri_year'});
  openCheckout.mockRejectedValueOnce(Object.assign(new Error('Failed to load Paddle.js'),{code:'PADDLE_LOAD_FAILED'})).mockResolvedValue();
  render(<MemoryRouter initialEntries={['/pricing?plan=pro&billing=annual']}><Pricing/></MemoryRouter>);
  fireEvent.click(await screen.findByRole('button',{name:'Continue to checkout'}));
  const alert=await screen.findByRole('alert');
  expect(alert.textContent).toMatch(/Checkout couldn’t load\. An ad blocker or a school or work network may be blocking our payment provider, Paddle\. Allow paddle\.com or try another network, then try again\./);
  expect(alert.textContent).not.toMatch(/Paddle\.js/);
  fireEvent.click(screen.getByRole('button',{name:'Try again'}));
  await vi.waitFor(()=>expect(openCheckout).toHaveBeenCalledTimes(2));
  expect(createCheckout).toHaveBeenLastCalledWith(auth.authRequest,'pro','annual');
  await vi.waitFor(()=>expect(screen.queryByRole('alert')).toBeNull());
  log.mockRestore();
 });
 it.each([375, 1280])('focuses the retry in the tapped plan at width %i and prevents concurrent retry', async width => {
  window.innerWidth = width;
  fetchBillingCatalog.mockResolvedValue([{ plan_slug: 'pro', paddle_price_id_monthly: 'pri_month' }]);
  createCheckout.mockResolvedValue({ price_id: 'pri_month' });
  openCheckout.mockImplementationOnce(async (_config, { onError }) => onError(false));
  let finishOpening;
  openCheckout.mockImplementationOnce(() => new Promise(resolve => { finishOpening = resolve; }));
  render(<MemoryRouter><Pricing /></MemoryRouter>);
  const upgrade = await screen.findByRole('button', { name: 'Upgrade to Pro' });
  const tappedPlan = upgrade.closest(width < 768 ? '#plan-pro' : 'th');
  fireEvent.click(upgrade);
  const retry = await within(tappedPlan).findByRole('button', { name: 'Try again' });
  expect(within(tappedPlan).getByRole('alert').textContent).toMatch(/couldn’t start/);
  expect(screen.getAllByRole('alert')).toHaveLength(1);
  expect(document.activeElement).toBe(retry);
  fireEvent.click(retry);
  expect(retry.disabled).toBe(true);
  fireEvent.click(retry);
  await vi.waitFor(() => expect(openCheckout).toHaveBeenCalledTimes(2));
  expect(createCheckout).toHaveBeenCalledTimes(2);
  await act(async () => finishOpening());
 });
 it('keeps an unconfirmed payment separate from a checkout that can be reopened', async () => {
  fetchBillingCatalog.mockResolvedValue([{ plan_slug: 'pro', paddle_price_id_monthly: 'pri_month' }]);
  createCheckout.mockResolvedValue({ price_id: 'pri_month' });
  openCheckout.mockImplementationOnce(async (_config, { onClose }) => onClose(true));
  render(<MemoryRouter><Pricing /></MemoryRouter>);
  fireEvent.click(await screen.findByRole('button', { name: 'Upgrade to Pro' }));
  expect((await screen.findByRole('alert')).textContent).toMatch(/couldn’t confirm your payment/);
  expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
  expect(document.activeElement).toBe(screen.getByRole('link', { name: 'Contact support' }));
 });
 it('never shows a raw library error when checkout fails to start', async () => {
  const log=vi.spyOn(console,'error').mockImplementation(()=>{});
  fetchBillingCatalog.mockResolvedValue([{plan_slug:'pro',annual_price_usd:90,paddle_price_id_annual:'pri_year'}]);
  createCheckout.mockRejectedValue(new Error('Request failed with status code 500'));
  render(<MemoryRouter initialEntries={['/pricing?plan=pro&billing=annual']}><Pricing/></MemoryRouter>);
  fireEvent.click(await screen.findByRole('button',{name:'Continue to checkout'}));
  expect((await screen.findByRole('alert')).textContent).toBe('Checkout couldn’t start. Please try again.');
  log.mockRestore();
 });
 it('calculates savings from the catalogue and requires a price ID before checkout', async () => {
  fetchBillingCatalog.mockResolvedValue([{plan_slug:'pro',annual_price_usd:90,paddle_price_id_monthly:'pri_month'}]);
  render(<MemoryRouter><Pricing /></MemoryRouter>);
  expect(await screen.findByRole('button',{name:'Upgrade to Pro'})).toBeTruthy();
  fireEvent.click(screen.getByRole('radio',{name:/^Annual billing/}));
  expect(screen.getByText(/Save 25%/)).toBeTruthy();
  expect(screen.getByRole('button',{name:'Coming soon'}).disabled).toBe(true);
  expect(screen.queryByText(/2 months free/)).toBeNull();
 });
 it('badges the annual option with the best saving across purchasable plans', async () => {
  fetchPlans.mockResolvedValue([plan,{...plan,slug:'premium',name:'Premium',monthly_price_usd:12}]);
  fetchBillingCatalog.mockResolvedValue([{plan_slug:'pro',annual_price_usd:48,paddle_price_id_annual:'pri_a'},{plan_slug:'premium',annual_price_usd:100,paddle_price_id_annual:'pri_b'}]);
  render(<MemoryRouter><Pricing /></MemoryRouter>);
  const annual=await screen.findByRole('radio',{name:'Annual billing, save up to 60%'});
  expect(annual.textContent).toMatch(/Save up to 60%/);
  expect(screen.getByRole('radio',{name:'Monthly billing'}).textContent).not.toMatch(/Save/);
 });
 it('hides the badge when the catalogue has no annual saving', async () => {
  fetchBillingCatalog.mockResolvedValue([{plan_slug:'pro',annual_price_usd:120,paddle_price_id_annual:'pri_a'}]);
  render(<MemoryRouter><Pricing /></MemoryRouter>);
  expect((await screen.findByRole('radio',{name:'Annual billing'})).textContent).toBe('Annual');
 });
 it('does not repeat the review panel in a second line on a chosen plan', async () => {
  fetchBillingCatalog.mockResolvedValue([{plan_slug:'pro',annual_price_usd:90,paddle_price_id_annual:'pri_year'}]);
  render(<MemoryRouter initialEntries={['/pricing?plan=pro&billing=annual']}><Pricing/></MemoryRouter>);
  await screen.findByRole('button',{name:'Continue to checkout'});
  expect(screen.queryByText('Your selection is ready to review below.')).toBeNull();
  expect(screen.getByRole('link',{name:'Compare all plans'})).toBeTruthy();
 });
 it('keeps purchase actions unavailable until billing metadata finishes loading', async () => {
  let finish;
  fetchBillingCatalog.mockReturnValue(new Promise(resolve => {finish = resolve;}));
  render(<MemoryRouter><Pricing /></MemoryRouter>);
  expect(await screen.findAllByText('For regular learning.')).toBeTruthy();
  expect(screen.getByRole('status',{name:'Loading Pro plan options'})).toBeTruthy();
  expect(screen.queryByRole('button',{name:'Coming soon'})).toBeNull();
  expect(screen.queryByRole('button',{name:'Upgrade to Pro'})).toBeNull();
  await act(async () => finish([{plan_slug:'pro',annual_price_usd:90,paddle_price_id_monthly:'pri_month'}]));
  expect(screen.getByRole('button',{name:'Upgrade to Pro'})).toBeTruthy();
 });
 describe('shared account data', () => {
  const sharedPlan = status => ({plan:{status,data:null,retry:vi.fn(),refresh:vi.fn()},usage:{data:null},refresh:vi.fn()});
  it('never fetches the plan itself, so plans/me/ is requested once for the whole app', async () => {
   render(<MemoryRouter><Pricing/></MemoryRouter>);
   expect(await screen.findAllByText('For regular learning.')).toBeTruthy();
   expect(fetchMyPlan).not.toHaveBeenCalled();
   expect(fetchSubscription).toHaveBeenCalledTimes(1);
  });
  it('starts the subscription request while the shared plan is still loading, and offers no purchase until it is known', async () => {
   account=sharedPlan('loading');
   fetchBillingCatalog.mockResolvedValue([{plan_slug:'pro',annual_price_usd:90,paddle_price_id_monthly:'pri_month'}]);
   render(<MemoryRouter><Pricing/></MemoryRouter>);
   expect(fetchSubscription).toHaveBeenCalledTimes(1);
   expect(await screen.findAllByText('For regular learning.')).toBeTruthy();
   await vi.waitFor(() => expect(screen.queryByRole('status',{name:'Loading billing options'})).toBeNull());
   expect(screen.getByRole('status',{name:'Loading Pro plan options'})).toBeTruthy();
   expect(screen.queryByRole('button',{name:'Upgrade to Pro'})).toBeNull();
   expect(screen.queryByRole('alert')).toBeNull();
  });
  it('re-reads an already loaded plan on opening, and offers no purchase until that finishes', async () => {
   let settle;
   account=loaded();
   account.plan.refresh=vi.fn(() => new Promise(resolve => {settle = resolve;}));
   fetchBillingCatalog.mockResolvedValue([{plan_slug:'pro',annual_price_usd:90,paddle_price_id_monthly:'pri_month'}]);
   render(<MemoryRouter><Pricing/></MemoryRouter>);
   expect(await screen.findByRole('radio',{name:/^Annual billing/})).toBeTruthy();
   expect(account.plan.refresh).toHaveBeenCalledTimes(1);
   expect(screen.queryByRole('button',{name:'Upgrade to Pro'})).toBeNull();
   await act(async () => settle(true));
   expect(screen.getByRole('button',{name:'Upgrade to Pro'})).toBeTruthy();
  });
  it('blocks purchases when re-reading an already loaded plan fails', async () => {
   account=loaded();
   account.plan.refresh=vi.fn().mockResolvedValue(false);
   render(<MemoryRouter><Pricing/></MemoryRouter>);
   expect(await screen.findByRole('alert')).toBeTruthy();
   expect(screen.getByRole('button',{name:'Plan status unavailable'}).disabled).toBe(true);
  });
  it('does not refetch a plan that is still loading', async () => {
   account=sharedPlan('loading');
   render(<MemoryRouter><Pricing/></MemoryRouter>);
   expect(await screen.findAllByText('For regular learning.')).toBeTruthy();
   expect(account.plan.refresh).not.toHaveBeenCalled();
  });
  it('shows the alert for a failed shared plan, and Retry billing retries the plan resource', async () => {
   account=sharedPlan('error');
   render(<MemoryRouter><Pricing/></MemoryRouter>);
   expect(await screen.findByRole('alert')).toBeTruthy();
   expect(screen.getByRole('button',{name:'Plan status unavailable'}).disabled).toBe(true);
   fireEvent.click(screen.getByRole('button',{name:'Retry billing'}));
   expect(account.plan.retry).toHaveBeenCalledTimes(1);
  });
  it('shows the alert for a failed subscription, keeps the plan, and retries only the subscription', async () => {
   const log=vi.spyOn(console,'error').mockImplementation(()=>{});
   fetchSubscription.mockRejectedValueOnce(new Error('offline')).mockResolvedValue(null);
   render(<MemoryRouter><Pricing/></MemoryRouter>);
   expect(await screen.findByRole('alert')).toBeTruthy();
   expect(screen.getByRole('button',{name:'Plan status unavailable'}).disabled).toBe(true);
   fireEvent.click(screen.getByRole('button',{name:'Retry billing'}));
   await vi.waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
   expect(fetchSubscription).toHaveBeenCalledTimes(2);
   expect(account.plan.retry).not.toHaveBeenCalled();
   expect(screen.queryByRole('button',{name:'Plan status unavailable'})).toBeNull();log.mockRestore();
  });
  it('keeps purchases unavailable while the shared plan is refetched after a cancellation', async () => {
   let settle;
   account=loaded('pro',{refresh:vi.fn(() => new Promise(resolve => {settle = resolve;}))});
   fetchSubscription.mockResolvedValue({status:'active',cancel_at_period_end:false,current_period_end:'2027-01-15T12:00:00Z'});
   cancelSubscription.mockResolvedValue({msg:'Cancellation noted.'});
   render(<MemoryRouter><Pricing/></MemoryRouter>);
   fireEvent.click(await screen.findByRole('button',{name:/Cancel subscription/}));
   fireEvent.click(within(screen.getByRole('dialog',{name:'Cancel your Pro plan?'})).getByRole('button',{name:'Cancel subscription'}));
   expect(await screen.findByText('Cancellation noted.')).toBeTruthy();
   expect(screen.getByRole('status',{name:'Loading Pro plan options'})).toBeTruthy();
   expect(fetchSubscription).toHaveBeenCalledTimes(2);
   expect(fetchMyPlan).not.toHaveBeenCalled();
   await act(async () => settle(true));
   expect(screen.queryByRole('status',{name:'Loading Pro plan options'})).toBeNull();
   expect(screen.queryByRole('alert')).toBeNull();
  });
  it('flags stale figures instead of offering the old plan when the shared refetch fails', async () => {
   account=loaded('pro',{refresh:vi.fn().mockResolvedValue(false)});
   fetchSubscription.mockResolvedValue({status:'active',cancel_at_period_end:false,current_period_end:'2027-01-15T12:00:00Z'});
   cancelSubscription.mockResolvedValue({msg:'Cancellation noted.'});
   render(<MemoryRouter><Pricing/></MemoryRouter>);
   fireEvent.click(await screen.findByRole('button',{name:/Cancel subscription/}));
   fireEvent.click(within(screen.getByRole('dialog',{name:'Cancel your Pro plan?'})).getByRole('button',{name:'Cancel subscription'}));
   expect(await screen.findByRole('alert')).toBeTruthy();
   fireEvent.click(screen.getByRole('button',{name:'Retry billing'}));
   expect(account.plan.retry).toHaveBeenCalledTimes(1);
  });
 });
 describe('cancelling a subscription', () => {
  const subscribed = () => {
   auth.isAuthenticated=true;
   account=loaded('pro');
   fetchSubscription.mockResolvedValue({status:'active',cancel_at_period_end:false,current_period_end:'2027-01-15T12:00:00Z'});
   render(<MemoryRouter><Pricing/></MemoryRouter>);
   return screen.findByRole('button',{name:/Cancel subscription/});
  };
  it('asks for confirmation before calling the API', async () => {
   cancelSubscription.mockResolvedValue({msg:'Your plan ends on Jan 15.'});
   fireEvent.click(await subscribed());
   const dialog = screen.getByRole('dialog',{name:'Cancel your Pro plan?'});
   expect(dialog.textContent).toMatch(/won’t renew/);
   expect(cancelSubscription).not.toHaveBeenCalled();
   fireEvent.click(within(dialog).getByRole('button',{name:'Cancel subscription'}));
   expect(await screen.findByText('Your plan ends on Jan 15.')).toBeTruthy();
   expect(cancelSubscription).toHaveBeenCalledTimes(1);
   expect(screen.queryByRole('dialog')).toBeNull();
  });
  it('refreshes the shared plan figures after cancelling', async () => {
   cancelSubscription.mockResolvedValue({msg:'Your plan ends on Jan 15.'});
   fireEvent.click(await subscribed());
   fireEvent.click(within(screen.getByRole('dialog',{name:'Cancel your Pro plan?'})).getByRole('button',{name:'Cancel subscription'}));
   expect(await screen.findByText('Your plan ends on Jan 15.')).toBeTruthy();
   expect(account.refresh).toHaveBeenCalledTimes(1);
  });
  it('does nothing when the user keeps the plan', async () => {
   fireEvent.click(await subscribed());
   fireEvent.click(screen.getByRole('button',{name:'Keep Pro'}));
   expect(screen.queryByRole('dialog')).toBeNull();
   expect(cancelSubscription).not.toHaveBeenCalled();
  });
  it('keeps the dialog open with the server reason when cancelling fails', async () => {
   cancelSubscription.mockRejectedValue({response:{data:{error:'Billing is unavailable right now.'}}});
   fireEvent.click(await subscribed());
   const dialog = screen.getByRole('dialog',{name:'Cancel your Pro plan?'});
   fireEvent.click(within(dialog).getByRole('button',{name:'Cancel subscription'}));
   expect((await within(dialog).findByRole('alert')).textContent).toBe('Billing is unavailable right now.');
   expect(within(dialog).getByRole('button',{name:'Cancel subscription'}).disabled).toBe(false);
  });
 });
 it('shows remaining usage beside the AI limits for a signed-in learner', async () => {
  auth.isAuthenticated=true;
  account=loaded('free',{usage:{data:{summary:{left:3,limit:5},chat:{left:12,limit:20}}}});
  fetchPlans.mockResolvedValue([{...plan,slug:'free',name:'Free',monthly_price_usd:0,daily_summaries:5,daily_chat_messages:20},plan]);
  fetchSubscription.mockResolvedValue(null);
  render(<MemoryRouter><Pricing/></MemoryRouter>);
  expect(await screen.findByText('You’re on Free: 3 of 5 summaries and 12 of 20 chat messages left right now.')).toBeTruthy();
  expect(screen.getByRole('heading',{name:'Plans & billing'})).toBeTruthy();
  expect(screen.getByText('3 of 5 left now')).toBeTruthy();
  expect(screen.getByRole('columnheader',{name:/Pro/})).toBeTruthy();
 });
 it('links to the plan cards and opens the collapsed comparison on a phone', async () => {
  window.innerWidth=375;
  fetchBillingCatalog.mockResolvedValue([{plan_slug:'pro',annual_price_usd:90,paddle_price_id_monthly:'pri_month'}]);
  render(<MemoryRouter><Pricing/></MemoryRouter>);
  expect(await screen.findByRole('button',{name:'Upgrade to Pro'})).toBeTruthy();
  const planLink = screen.getByRole('link', { name: /Pro.*AI summaries/ });
  expect(document.querySelector(planLink.hash).textContent).toMatch(/Upgrade to Pro/);
  const compareLink = screen.getByRole('link', { name: /Compare all details/ });
  const comparison = document.querySelector(compareLink.hash).closest('details');
  expect(comparison.open).toBe(false);
  fireEvent.click(compareLink);
  expect(comparison.open).toBe(true);
  expect(within(comparison).getByRole('table')).toBeTruthy();
 });
 it.each([['a phone',375],['a desktop',1280]])('shows every limit on %s, with video length in plain language', async (_, width) => {
  window.innerWidth=width;
  render(<MemoryRouter><Pricing/></MemoryRouter>);
  expect(await screen.findAllByText('For regular learning.')).toBeTruthy();
  for (const label of ['Summaries + key points','Chat messages','Video length for AI help','Cloud storage for PDFs','Largest single file','Note length','Notes per video','Screenshots per video','Capture in the extension']) {
   expect(screen.getAllByText(label).length).toBeGreaterThan(0);
  }
  expect(screen.getAllByText('Videos up to about 1 h 20 min').length).toBeGreaterThan(0);
  expect(screen.getAllByText('16,000 tokens').length).toBeGreaterThan(0);
  expect(screen.queryByText(/16k tokens/)).toBeNull();
 });
 it('shows a recoverable error rather than invented prices when plans fail', async () => {
  fetchPlans.mockRejectedValue(new Error('offline'));
  const log=vi.spyOn(console,'error').mockImplementation(()=>{});
  render(<MemoryRouter><Pricing /></MemoryRouter>);
  expect(await screen.findByRole('button',{name:'Retry'})).toBeTruthy();
  expect(screen.queryByText('$10')).toBeNull();log.mockRestore();
 });
});
