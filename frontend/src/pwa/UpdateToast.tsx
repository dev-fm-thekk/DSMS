import { useRegisterSW } from 'virtual:pwa-register/react';
import { Button } from '@/components/ui';

/** "A new version is ready": the person chooses when to reload, so nothing is lost mid-task. */
export function UpdateToast() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW();
  if (!needRefresh) return null;
  return (
    <div
      role="status"
      className="fixed inset-x-3 top-3 z-50 mx-auto flex max-w-md items-center gap-3 rounded-xl bg-slate-900 p-3 text-sm text-white shadow-lg"
    >
      <p className="flex-1">A new version is ready.</p>
      <Button size="sm" onClick={() => void updateServiceWorker(true)}>
        Reload
      </Button>
      <button
        className="px-2 text-slate-300 hover:text-white"
        onClick={() => setNeedRefresh(false)}
      >
        Later
      </button>
    </div>
  );
}
