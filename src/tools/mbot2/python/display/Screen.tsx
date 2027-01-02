import { memo, useLayoutEffect, useRef } from 'react';
import type { Caption, ScreenFrame } from './Display';
import { side } from './Surface';

function drawText(ctx: CanvasRenderingContext2D, caption: Caption) {
  const { text, size, color, x, y, width, height, horizontal, vertical } = caption;
  const lines = text.split('\n');
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, width, height);
  ctx.clip();
  ctx.fillStyle = '#' + color.toString(16).padStart(6, '0');
  ctx.font = size + 'px monospace';
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = horizontal === 1 ? 'center' : horizontal === 2 ? 'right' : 'left';
  const top = y + (height - lines.length * size) * vertical / 2;
  for (const [i, line] of lines.entries()) {
    const baseline = top + (i + 0.82) * size;
    if (baseline >= 0 && baseline < side + size) {
      ctx.fillText(line, Math.round(x + width * horizontal / 2), Math.round(baseline));
    }
  }
  ctx.restore();
}

export const Screen = memo(function Screen({ frame, text }: { frame?: ScreenFrame; text: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const buffer = useRef<ImageData | null>(null);
  useLayoutEffect(() => {
    if (!frame) {
      // Reset also clears the bitmap, including when a new program has no output.
      if (buffer.current) canvas.current!.getContext('2d')?.clearRect(0, 0, side, side);
      return;
    }
    const ctx = canvas.current!.getContext('2d');
    if (!ctx) return;
    buffer.current ??= ctx.createImageData(side, side);
    const image = buffer.current;
    for (let i = 0; i < frame.pixels.length; i++) {
      const color = frame.pixels[i];
      image.data[i * 4] = color >> 16;
      image.data[i * 4 + 1] = (color >> 8) & 255;
      image.data[i * 4 + 2] = color & 255;
      image.data[i * 4 + 3] = 255;
    }
    ctx.putImageData(image, 0, 0);
    for (const label of frame.captions) drawText(ctx, label);
  }, [frame]);
  return <div className="mbot-screen">
    <canvas width={side} height={side} ref={canvas} role="img" aria-label="CyberPi-Display"
      aria-description={text} style={{ opacity: frame?.on ? frame.brightness / 100 : 0,
        transform: 'rotate(' + (frame?.rotation ?? 0) + 'deg)' }}>{text}</canvas>
  </div>;
});
