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
      className="anim-slide-down fixed inset-x-3 top-3 z-50 mx-auto flex max-w-md items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-900 shadow-xl"
    >
      <p className="flex-1">A new version is ready.</p>
      <Button size="sm" onClick={() => void updateServiceWorker(true)}>
        Reload
      </Button>
      <button
        className="rounded-lg px-2 py-1 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
        onClick={() => setNeedRefresh(false)}
      >
        Later
      </button>
    </div>
  );
}
