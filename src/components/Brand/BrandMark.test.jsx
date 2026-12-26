import { expect, test } from 'vitest';
import { render, screen } from '@testing-library/react';
import BrandMark from './BrandMark';

test('names the link from its label and hides the lettering from screen readers', () => {
  render(
    <a href="https://clipinsights.org">
      <BrandMark label="Clip Insights home" />
    </a>
  );
  expect(screen.getByRole('link', { name: 'Clip Insights home' })).toBeTruthy();
  expect(screen.getByText('insights').closest('[aria-hidden="true"]')).toBeTruthy();
});

test('draws with theme colours rather than an image', () => {
  const { container } = render(<BrandMark label="Clip Insights" />);
  expect(container.querySelector('img')).toBeNull();
  expect(container.querySelector('svg rect').getAttribute('fill')).toBe('currentColor');
  expect(screen.getByText('.').className).toContain('text-primary');
});
