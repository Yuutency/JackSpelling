import { useRef } from 'preact/hooks';
import type { Ref } from 'preact';

interface Props {
  canvas: Ref<HTMLCanvasElement>;
  disabled: boolean;
  onInk: () => void;
}

const WIDTH = 900;
const HEIGHT = 300;

export function DrawPad({ canvas, disabled, onInk }: Props) {
  const active = useRef<number | null>(null);
  // once the pen is used, touches are a resting hand
  const pen = useRef(false);

  const at = (e: PointerEvent) => {
    const el = e.currentTarget as HTMLCanvasElement;
    const box = el.getBoundingClientRect();
    return [
      ((e.clientX - box.left) * WIDTH) / (box.width || WIDTH),
      ((e.clientY - box.top) * HEIGHT) / (box.height || HEIGHT),
    ] as const;
  };
  const context = (e: PointerEvent) => (e.currentTarget as HTMLCanvasElement).getContext('2d');

  function down(e: PointerEvent) {
    if (disabled) return;
    if (e.pointerType === 'pen') pen.current = true;
    else if (pen.current || active.current !== null) return;
    active.current = e.pointerId;
    (e.currentTarget as HTMLCanvasElement).setPointerCapture?.(e.pointerId);
    const ctx = context(e);
    if (ctx) {
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#1f2933';
      ctx.beginPath();
      ctx.moveTo(...at(e));
    }
  }

  function move(e: PointerEvent) {
    if (disabled || e.pointerId !== active.current) return;
    const ctx = context(e);
    if (ctx) {
      ctx.lineTo(...at(e));
      ctx.stroke();
    }
    onInk();
  }

  const up = (e: PointerEvent) => {
    if (e.pointerId === active.current) active.current = null;
  };

  return (
    <canvas
      ref={canvas}
      class="pad"
      width={WIDTH}
      height={HEIGHT}
      aria-label="Schrijfvlak"
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onContextMenu={(e) => e.preventDefault()}
    />
  );
}
