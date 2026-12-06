import { Fragment } from 'react';
import PropTypes from 'prop-types';
import { Select, SelectContent, SelectItem, SelectSeparator, SelectTrigger, SelectValue } from '@/components/ui/select';

const labels = {
  Latest: 'Newest first',
  Oldest: 'Oldest first',
  'Name (A-Z)': 'Name (A–Z)',
  'Name (Z-A)': 'Name (Z–A)',
  'Size (Small-Large)': 'Size: smallest first',
  'Size (Large-Small)': 'Size: largest first',
};

export default function SortSelect({ value, onChange, options }) {
  return (
    <div className="ml-auto flex items-center gap-3">
      <span className="text-xs text-muted-foreground">Sort by</span>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger aria-label="Sort files and folders" className="min-w-44 gap-4 bg-card px-3 data-[size=default]:h-11">
          <SelectValue>{labels[value] || value}</SelectValue>
        </SelectTrigger>
        <SelectContent position="popper" align="end" sideOffset={8} collisionPadding={12} className="w-60 p-1.5">
          {options.map((option, index) => (
            <Fragment key={option}>
              {/* Options come in pairs (date, name, size); a line separates each pair. */}
              {index > 0 && index % 2 === 0 && <SelectSeparator className="mx-2 my-1.5" />}
              <SelectItem value={option} className="min-h-11 rounded-lg py-2 pr-9 pl-3 data-[state=checked]:font-medium data-[state=checked]:text-primary">{labels[option] || option}</SelectItem>
            </Fragment>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

SortSelect.propTypes = { value: PropTypes.string.isRequired, onChange: PropTypes.func.isRequired, options: PropTypes.arrayOf(PropTypes.string).isRequired };
