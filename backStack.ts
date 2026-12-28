// Back-button handler stack. UI layers (panels, sheets, dialogs) register a closer;
// the native Android back button (Capacitor) or Escape key calls `handleBack()`.
type Handler = () => void;
const stack: { id: number; fn: Handler }[] = [];
let counter = 0;

export function pushBack(fn: Handler): () => void {
  const id = ++counter;
  stack.push({ id, fn });
  return () => {
    const i = stack.findIndex((s) => s.id === id);
    if (i >= 0) stack.splice(i, 1);
  };
}

/** Returns true if a layer consumed the back action. */
export function handleBack(): boolean {
  const top = stack[stack.length - 1];
  if (!top) return false;
  top.fn();
  return true;
}
