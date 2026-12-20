import { Download, X } from 'lucide-react';
import { useState } from 'react';
import { create } from 'zustand';
import { Button } from '@/components/ui';

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const useInstallStore = create<{ event: BeforeInstallPromptEvent | null }>(() => ({ event: null }));

// the browser offers installation once; keep the offer until the person wants it
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    useInstallStore.setState({ event: e as BeforeInstallPromptEvent });
  });
  window.addEventListener('appinstalled', () => useInstallStore.setState({ event: null }));
}

const standalone = () =>
  typeof window !== 'undefined' &&
  (window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true);
const isIos = () =>
  typeof navigator !== 'undefined' && /iphone|ipad|ipod/i.test(navigator.userAgent);

export function useInstall() {
  const event = useInstallStore((s) => s.event);
  return {
    canInstall: !!event && !standalone(),
    needsIosHint: isIos() && !standalone(),
    prompt: async () => {
      if (!event) return;
      await event.prompt();
      await event.userChoice;
      useInstallStore.setState({ event: null });
    },
  };
}

const DISMISSED = 'dsms.installDismissed';

/** A small card offering to put the app on the home screen. Not shown inside the installed app, nor after "not now". */
export function InstallBanner() {
  const { canInstall, needsIosHint, prompt } = useInstall();
  const [hidden, setHidden] = useState(() => {
    try {
      return localStorage.getItem(DISMISSED) === '1';
    } catch {
      return false;
    }
  });
  if (hidden || (!canInstall && !needsIosHint)) return null;
  const dismiss = () => {
    setHidden(true);
    try {
      localStorage.setItem(DISMISSED, '1');
    } catch {
      /* ignore */
    }
  };
  return (
    <div
      role="region"
      aria-label="Install the app"
      className="anim-fade-up fixed inset-x-3 bottom-20 z-40 mx-auto flex max-w-md items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 shadow-xl md:bottom-4 md:left-auto md:mr-4"
    >
      <Download className="size-5 shrink-0 text-brand" aria-hidden />
      <p className="flex-1 text-sm">
        {canInstall
          ? 'Install the app for quick access, even with a weak signal.'
          : 'To install: tap Share, then "Add to Home Screen".'}
      </p>
      {canInstall && (
        <Button size="sm" onClick={() => void prompt()}>
          Install
        </Button>
      )}
      <button
        aria-label="Not now"
        onClick={dismiss}
        className="rounded p-1 text-slate-500 hover:bg-slate-100"
      >
        <X className="size-4" />
      </button>
    </div>
  );
}
