import { useState } from 'react';
import PropTypes from 'prop-types';
import { Eye, EyeOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';

export default function AuthField({ label, hint, error, type = 'text', id, required = true, ref, ...inputProps }) {
  const [visible, setVisible] = useState(false);
  const isPassword = type === 'password';
  const describedBy = [error && `${id}-error`, hint && `${id}-hint`].filter(Boolean).join(' ') || undefined;
  return (
    <Field data-invalid={error ? true : undefined}>
      <FieldLabel htmlFor={id} className="font-semibold">
        {label}
      </FieldLabel>
      <div className="relative">
        <Input
          {...inputProps}
          ref={ref}
          id={id}
          type={isPassword && visible ? 'text' : type}
          required={required}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={`h-12 px-4 md:text-base ${isPassword ? 'pr-12' : ''}`}
        />
        {isPassword && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={`${visible ? 'Hide' : 'Show'} ${label.toLowerCase()}`}
            aria-pressed={visible}
            onClick={() => setVisible(!visible)}
            className="absolute right-0.5 top-0.5 text-muted-foreground hover:bg-transparent"
          >
            {visible ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
          </Button>
        )}
      </div>
      {error && (
        <FieldError id={`${id}-error`} className="text-xs leading-5">
          {error}
        </FieldError>
      )}
      {hint && (
        <FieldDescription id={`${id}-hint`} className="text-xs leading-5">
          {hint}
        </FieldDescription>
      )}
    </Field>
  );
}

AuthField.propTypes = {
  label: PropTypes.string.isRequired,
  hint: PropTypes.string,
  error: PropTypes.string,
  type: PropTypes.string,
  id: PropTypes.string.isRequired,
  required: PropTypes.bool,
  ref: PropTypes.oneOfType([PropTypes.func, PropTypes.object]),
};
