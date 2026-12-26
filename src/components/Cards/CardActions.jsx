import PropTypes from 'prop-types';
import { MoreHorizontal } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

export default function CardActions({ name, disabled = false, actions }) {
  return (
    <div className="absolute right-2 top-2 z-10 [@media(pointer:coarse)]:top-1.5 [@media(pointer:coarse)]:right-0.5">
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            aria-label={`Actions for ${name}`}
            disabled={disabled}
            className="text-muted-foreground [@media(pointer:coarse)]:size-11"
          >
            <MoreHorizontal className="size-5" aria-hidden="true" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-44">
          {actions.map(({ label, onClick, destructive }) => (
            <DropdownMenuItem
              key={label}
              variant={destructive ? 'destructive' : 'default'}
              onSelect={onClick}
              className="min-h-11 px-3"
            >
              {label}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
CardActions.propTypes = {
  name: PropTypes.string.isRequired,
  disabled: PropTypes.bool,
  actions: PropTypes.arrayOf(
    PropTypes.shape({
      label: PropTypes.string.isRequired,
      onClick: PropTypes.func.isRequired,
      destructive: PropTypes.bool,
    })
  ).isRequired,
};
