import { useEffect, useRef } from 'react';
import { Check, Minus } from 'lucide-react';
import PropTypes from 'prop-types';

export default function SelectionCheckbox({ label, checked, mixed = false, disabled = false, onClick, onChange }) {
  const input = useRef(null);
  useEffect(() => {
    input.current.indeterminate = mixed;
  }, [mixed]);
  const on = checked || mixed;
  return (
    <label
      onClick={(event) => event.stopPropagation()}
      className="relative flex size-11 shrink-0 items-center justify-center"
    >
      <input
        ref={input}
        type="checkbox"
        aria-label={label}
        checked={checked}
        disabled={disabled}
        readOnly={!onChange}
        onClick={onClick}
        onChange={onChange}
        className="peer absolute inset-0 size-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
      />
      <span
        aria-hidden="true"
        className={`pointer-events-none flex size-4 items-center justify-center rounded-[4px] border transition-colors peer-focus-visible:ring-3 peer-focus-visible:ring-ring/50 peer-disabled:opacity-50 ${on ? 'border-primary bg-primary text-primary-foreground' : 'border-foreground/35 bg-card peer-hover:border-primary'}`}
      >
        {mixed ? (
          <Minus className="size-3" strokeWidth={3} />
        ) : checked ? (
          <Check className="size-3" strokeWidth={3} />
        ) : null}
      </span>
    </label>
  );
}
SelectionCheckbox.propTypes = {
  label: PropTypes.string.isRequired,
  checked: PropTypes.bool.isRequired,
  mixed: PropTypes.bool,
  disabled: PropTypes.bool,
  onClick: PropTypes.func,
  onChange: PropTypes.func,
};
