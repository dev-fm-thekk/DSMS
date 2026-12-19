import { create } from 'zustand';

export interface Toast {
  id: number;
  tone: 'good' | 'bad';
  text: string;
}

let next = 1;
export const useToasts = create<{
  toasts: Toast[];
  push(tone: Toast['tone'], text: string): void;
  dismiss(id: number): void;
}>((set) => ({
  toasts: [],
  push: (tone, text) => {
    const id = next++;
    set((s) => ({ toasts: [...s.toasts, { id, tone, text }] }));
    setTimeout(() => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })), 5000);
  },
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));

export const toast = {
  ok: (text: string) => useToasts.getState().push('good', text),
  fail: (text: string) => useToasts.getState().push('bad', text),
};
