import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';

const Greeting = ({ name }: { name: string }) => <p>Hello, {name}</p>;

it('discovers and runs TSX tests', () => {
  render(<Greeting name="TSX" />);
  expect(screen.getByText('Hello, TSX')).toBeTruthy();
});
