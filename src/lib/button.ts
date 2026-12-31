export type ButtonVariant = 'default' | 'secondary' | 'ghost';
export type ButtonSize = 'default' | 'sm' | 'icon';

const BASE_CLASSES =
  'inline-flex items-center justify-center gap-2 rounded-xl font-medium whitespace-nowrap cursor-pointer select-none transition-[background-color,opacity,transform] duration-150';

const VARIANT_STYLES: Record<ButtonVariant, string> = {
  default:
    'bg-primary text-primary-foreground hover:opacity-90 active:scale-[0.985]',
  secondary:
    'bg-secondary text-secondary-foreground border border-border hover:bg-accent active:scale-[0.985]',
  ghost: 'text-foreground hover:bg-secondary',
};

const SIZE_STYLES: Record<ButtonSize, string> = {
  default: 'min-h-11 px-5 py-2.5 text-sm',
  sm: 'min-h-11 px-4 py-2 text-sm',
  icon: 'min-h-11 min-w-11 p-0',
};

export function buttonVariants({
  variant = 'default',
  size = 'default',
  className,
}: {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
} = {}): string {
  return [BASE_CLASSES, VARIANT_STYLES[variant], SIZE_STYLES[size], className]
    .filter(Boolean)
    .join(' ');
}
