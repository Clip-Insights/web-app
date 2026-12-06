import { useState } from 'react';
import PropTypes from 'prop-types';
import { Eye, EyeOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';

export default function AuthField({ label, hint, type = 'text', id, ...inputProps }) {
  const [visible, setVisible] = useState(false);
  const isPassword = type === 'password';
  return (
    <Field>
      <FieldLabel htmlFor={id} className="font-semibold">{label}</FieldLabel>
      <div className="relative">
        <Input
          {...inputProps}
          id={id}
          type={isPassword && visible ? 'text' : type}
          required
          aria-describedby={hint ? `${id}-hint` : undefined}
          className={`h-12 px-4 md:text-base ${isPassword ? 'pr-12' : ''}`}
        />
        {isPassword && (
          <Button type="button" variant="ghost" size="icon" aria-label={`${visible ? 'Hide' : 'Show'} ${label.toLowerCase()}`} aria-pressed={visible} onClick={() => setVisible(!visible)} className="absolute right-0.5 top-0.5 text-muted-foreground hover:bg-transparent">
            {visible ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
          </Button>
        )}
      </div>
      {hint && <FieldDescription id={`${id}-hint`} className="text-xs leading-5">{hint}</FieldDescription>}
    </Field>
  );
}

AuthField.propTypes = {
  label: PropTypes.string.isRequired,
  hint: PropTypes.string,
  type: PropTypes.string,
  id: PropTypes.string.isRequired,
};
