import type { ComponentChildren } from 'preact';
import { useEffect, useRef } from 'preact/hooks';

export function HoldButton({ onHold, children }: { onHold: () => void; children: ComponentChildren }) {
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const cancel = () => clearTimeout(timer.current);
  useEffect(() => cancel, []);
  return (
    <button
      class="hold"
      onPointerDown={() => { cancel(); timer.current = setTimeout(onHold, 3000); }}
      onPointerUp={cancel}
      onPointerLeave={cancel}
      onPointerCancel={cancel}
      // a long press on Android would otherwise open the context menu
      onContextMenu={(e) => e.preventDefault()}
    >
      {children}
    </button>
  );
}
