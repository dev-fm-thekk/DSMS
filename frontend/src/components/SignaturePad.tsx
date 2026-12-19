import { useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react';
import { Button } from './ui';

export interface SignaturePadHandle {
  /** a small PNG of what was drawn, or null when nothing was drawn */
  toPng(): string | null;
  clear(): void;
}

/** A box to sign in with a finger, stylus or mouse. Kept small (600 × 200) so the picture stays well under the 200 KB limit. */
export function SignaturePad({ handle }: { handle: Ref<SignaturePadHandle> }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const [empty, setEmpty] = useState(true);

  useEffect(() => {
    const c = canvas.current!;
    const ctx = c.getContext('2d')!;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#0f172a';
  }, []);

  const point = (e: React.PointerEvent) => {
    const r = canvas.current!.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * 600, y: ((e.clientY - r.top) / r.height) * 200 };
  };
  const clear = () => {
    const c = canvas.current!;
    c.getContext('2d')!.clearRect(0, 0, c.width, c.height);
    setEmpty(true);
  };
  useImperativeHandle(
    handle,
    () => ({ toPng: () => (empty ? null : canvas.current!.toDataURL('image/png')), clear }),
    [empty],
  );

  return (
    <div>
      <canvas
        ref={canvas}
        width={600}
        height={200}
        aria-label="Signature box"
        className="h-36 w-full touch-none rounded-lg border border-dashed border-slate-400 bg-white"
        onPointerDown={(e) => {
          drawing.current = true;
          canvas.current!.setPointerCapture(e.pointerId);
          const p = point(e);
          const ctx = canvas.current!.getContext('2d')!;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x + 0.1, p.y + 0.1);
          ctx.stroke();
          setEmpty(false);
        }}
        onPointerMove={(e) => {
          if (!drawing.current) return;
          const p = point(e);
          const ctx = canvas.current!.getContext('2d')!;
          ctx.lineTo(p.x, p.y);
          ctx.stroke();
        }}
        onPointerUp={() => (drawing.current = false)}
        onPointerCancel={() => (drawing.current = false)}
      />
      <div className="mt-1 flex justify-between text-xs text-slate-500">
        <span>Sign inside the box</span>
        <Button variant="ghost" size="sm" onClick={clear}>
          Clear
        </Button>
      </div>
    </div>
  );
}
