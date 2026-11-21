import { CheckIcon, XIcon } from 'lucide-react';
import { PASSWORD_RULES } from 'shared';
import { cn } from '@/lib/utils';

/** Live checklist of the password policy. */
export const PasswordRules = ({ value }: { value: string }) => (
  <ul className="grid gap-1 text-xs">
    {PASSWORD_RULES.map((rule) => {
      const ok = rule.test(value);
      return (
        <li
          key={rule.label}
          className={cn(
            'flex items-center gap-1.5',
            ok
              ? 'text-emerald-600 dark:text-emerald-400'
              : 'text-muted-foreground',
          )}
        >
          {ok ? (
            <CheckIcon className="size-3.5" />
          ) : (
            <XIcon className="size-3.5" />
          )}
          {rule.label}
        </li>
      );
    })}
  </ul>
);
