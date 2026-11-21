import { DownloadIcon, XIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { useSession } from '@/features/auth';

type InstallEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<unknown>;
};

const DISMISS_KEY = 'pwa-install-dismissed';

const isStandalone = () =>
  window.matchMedia('(display-mode: standalone)').matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true;

const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent);

const dismissed = () => {
  try {
    return localStorage.getItem(DISMISS_KEY) === '1';
  } catch {
    return false;
  }
};

/**
 * Invites the OPERATOR to install the app (offline data is safer and iOS push
 * only works when installed).
 */
export const InstallBanner = () => {
  const session = useSession();
  const [event, setEvent] = useState<InstallEvent | null>(null);
  const [hidden, setHidden] = useState(dismissed);

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setEvent(e as InstallEvent);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    return () => window.removeEventListener('beforeinstallprompt', onPrompt);
  }, []);

  if (hidden || isStandalone() || session.role !== 'OPERATOR') return null;
  if (!event && !isIos()) return null;

  const close = () => {
    try {
      localStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // Private mode: the banner shows again next time.
    }
    setHidden(true);
  };

  return (
    <div className="flex items-center gap-3 border-b bg-primary/5 px-4 py-2 text-sm">
      <DownloadIcon className="size-4 shrink-0" />
      <p className="flex-1">
        {event
          ? 'Instale o app para usar offline com mais segurança.'
          : 'Para instalar: toque em Compartilhar e depois em "Adicionar à Tela de Início".'}
      </p>
      {event ? (
        <Button
          size="sm"
          onClick={async () => {
            await event.prompt();
            setEvent(null);
          }}
        >
          Instalar
        </Button>
      ) : null}
      <Button
        size="icon-sm"
        variant="ghost"
        aria-label="Fechar"
        onClick={close}
      >
        <XIcon />
      </Button>
    </div>
  );
};
