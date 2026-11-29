/** Page-wide record of which video preview may play, so only one ever does. */
let active: string | null = null;
const listeners = new Set<() => void>();

const set = (next: string | null) => {
  if (next === active) return;
  active = next;
  listeners.forEach((l) => l());
};

export const videoSlot = {
  get: () => active,
  claim: (key: string) => set(key),
  release: (key: string) => active === key && set(null),
  subscribe: (listener: () => void) => {
    listeners.add(listener);
    return () => void listeners.delete(listener);
  },
};
