import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { AllowanceMeter } from './Allowance';
import { aiAllowance, storageAllowance } from '@/lib/allowance';

const segments = (container) => container.querySelector('[data-slot=allowance-meter]').children;

describe('allowance display', () => {
  it('splits a small allowance into one segment per use, filled for each one spent', () => {
    const { container } = render(<AllowanceMeter allowance={aiAllowance({ used: 2, limit: 5 })} />);
    const parts = [...segments(container)];
    expect(parts).toHaveLength(5);
    expect(parts.filter((part) => part.className.includes('bg-primary'))).toHaveLength(2);
  });

  it('uses a continuous bar for storage and large limits', () => {
    const { container } = render(
      <>
        <AllowanceMeter allowance={storageAllowance({ usedMb: 50, totalMb: 100 })} />
        <AllowanceMeter allowance={aiAllowance({ used: 10, limit: 200 })} />
      </>
    );
    container
      .querySelectorAll('[data-slot=allowance-meter]')
      .forEach((meter) => expect(meter.children).toHaveLength(1));
  });
});
