import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { AllowanceLine, AllowanceMeter, StatusTag } from './Allowance';
import { aiAllowance, storageAllowance } from '@/lib/allowance';

const segments = (container) => container.querySelector('[data-slot=allowance-meter]').children;

describe('allowance display', () => {
  it('splits a small allowance into one segment per use, filled for each one spent', () => {
    const { container } = render(<AllowanceMeter allowance={aiAllowance({ used: 2, limit: 5 })} />);
    const parts = [...segments(container)];
    expect(parts).toHaveLength(5);
    expect(parts.filter(part => part.className.includes('bg-primary'))).toHaveLength(2);
  });

  it('uses a continuous bar for storage and large limits', () => {
    const { container } = render(<><AllowanceMeter allowance={storageAllowance({ usedMb: 50, totalMb: 100 })} /><AllowanceMeter allowance={aiAllowance({ used: 10, limit: 200 })} /></>);
    container.querySelectorAll('[data-slot=allowance-meter]').forEach(meter => expect(meter.children).toHaveLength(1));
  });

  it('names the status in words, and shows nothing while it is fine', () => {
    const { container, rerender } = render(<StatusTag status="ok" />);
    expect(container.textContent).toBe('');
    rerender(<StatusTag status="low" />);
    expect(screen.getByText('Running low')).toBeTruthy();
    rerender(<StatusTag status="out" />);
    expect(screen.getByText('Used up')).toBeTruthy();
  });

  it('reads the compact line as text for screen readers', () => {
    const { container, rerender } = render(<AllowanceLine label="Summaries" allowance={aiAllowance({ used: 4, limit: 5 })} />);
    expect(container.textContent).toBe('SummariesRunning low: 1 of 5 left');
    rerender(<AllowanceLine label="Summaries" allowance={aiAllowance({ used: 5, limit: 5, resets_at: '2099-01-01T15:40:00Z' })} />);
    expect(container.textContent).toMatch(/^SummariesUsed up\. Back \d/);
  });
});
