import { cn } from '@/lib/utils';

export const TenantLogo = ({
  name,
  logoUrl,
  className = 'size-8',
}: {
  name: string;
  logoUrl?: string | null;
  className?: string;
}) =>
  logoUrl ? (
    <img
      src={logoUrl}
      alt={name}
      className={cn(className, 'shrink-0 rounded-lg object-contain')}
    />
  ) : (
    <div
      className={cn(
        className,
        'flex shrink-0 items-center justify-center rounded-lg bg-primary font-semibold text-primary-foreground',
      )}
    >
      {name.slice(0, 1).toUpperCase()}
    </div>
  );
