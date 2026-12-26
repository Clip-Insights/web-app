import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import SignupSuccess from './SignupSuccess';

vi.mock('../../components/Auth/AuthLayout', () => ({ default: ({ children }) => <div>{children}</div> }));

const show = (search = '') =>
  render(
    <MemoryRouter initialEntries={[`/signup-success${search}`]}>
      <SignupSuccess />
    </MemoryRouter>
  );
const STORE = 'https://chromewebstore.google.com/detail/clip-insights/ccgechmifoecebnimnccgahnoklklilj';

beforeEach(() => {
  Object.defineProperty(navigator, 'share', { value: undefined, configurable: true });
});
afterEach(() => vi.unstubAllGlobals());

describe('sign-up success page', () => {
  it('keeps the inbox message as the h1 and adds the install step as an h2', () => {
    show();
    expect(screen.getByRole('heading', { level: 1, name: 'Check your inbox.' })).toBeTruthy();
    expect(screen.getByRole('heading', { level: 2, name: 'Next: add Clip Insights to Chrome' })).toBeTruthy();
    expect(screen.getByText('Take notes and screenshots right beside any YouTube lesson.')).toBeTruthy();
  });

  it('links Add to Chrome to the store in a new tab with desktop attribution', () => {
    show();
    const link = screen.getByRole('link', { name: /Add to Chrome/ });
    expect(link.getAttribute('href')).toBe(
      `${STORE}?utm_source=app.clipinsights.org&utm_medium=app&utm_campaign=signup-success`
    );
    expect(link.getAttribute('target')).toBe('_blank');
    expect(link.getAttribute('rel')).toContain('noopener');
  });

  it('still returns to sign in with the selected plan', () => {
    show('?plan=pro&billing=annual');
    expect(screen.getByRole('link', { name: /Back to sign in/ }).getAttribute('href')).toBe(
      '/login?plan=pro&billing=annual'
    );
  });

  it('copies the mobile link and announces it when sharing is unavailable', async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue();
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    show();
    await user.click(screen.getByRole('button', { name: 'Copy link' }));
    expect(writeText).toHaveBeenCalledWith(
      `${STORE}?utm_source=app.clipinsights.org&utm_medium=app&utm_campaign=signup-success-mobile`
    );
    expect((await screen.findAllByRole('status')).some((node) => /Link copied/.test(node.textContent))).toBe(true);
  });

  it('uses the Web Share API when available', async () => {
    const user = userEvent.setup();
    const share = vi.fn().mockResolvedValue();
    Object.defineProperty(navigator, 'share', { value: share, configurable: true });
    show();
    await user.click(screen.getByRole('button', { name: 'Share link' }));
    expect(share).toHaveBeenCalledWith(
      expect.objectContaining({ url: expect.stringContaining('utm_campaign=signup-success-mobile') })
    );
  });
});
