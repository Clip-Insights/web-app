import PropTypes from 'prop-types';
import { Underline } from './Sketches';

export default function Ink({ children }) {
  return (
    <span className="ink relative inline-block max-w-full text-primary">
      {children}
      <Underline className="ink-line pointer-events-none absolute inset-x-0 -bottom-[.1em] h-[.18em] w-full" />
    </span>
  );
}

Ink.propTypes = { children: PropTypes.node.isRequired };
