'use client';

import { useEffect, useRef } from 'react';

const MATRIX_CHARS = ['0', '8', 'S', '$', 'X', '#', ' '];

export function SculpturalHorizon({
  variant = 'hero',
}: {
  variant?: 'hero' | 'banner' | 'closing';
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let width = 0;
    let height = 0;
    let dpr = 1;
    let rafId = 0;
    let resizeRaf = 0;
    let isVisible = true;
    let staticBg: HTMLCanvasElement | null = null;
    let cellCols = 0;
    let cellRows = 0;
    let cellFracs = new Float32Array(0);
    let lastDrawMs = 0;

    const buildStaticBackdrop = (w: number, h: number) => {
      const off = document.createElement('canvas');
      off.width = Math.max(64, Math.floor(w));
      off.height = Math.max(64, Math.floor(h));
      const octx = off.getContext('2d');
      if (!octx) return off;

      if (variant === 'banner') {
        // Atmospheric top sky + sculptural rose-plum wave fading seamlessly into #050507 void
        const sky = octx.createLinearGradient(0, 0, w, h);
        sky.addColorStop(0, '#9ba8c4');
        sky.addColorStop(0.26, '#ccb8cf');
        sky.addColorStop(0.54, '#e6c2c6');
        sky.addColorStop(0.84, '#b59db8');
        sky.addColorStop(1, '#050507');
        octx.fillStyle = sky;
        octx.fillRect(0, 0, w, h);

        const img = octx.getImageData(0, 0, off.width, off.height);
        const data = img.data;
        for (let y = 0; y < off.height; y++) {
          const ny = y / off.height;
          for (let x = 0; x < off.width; x++) {
            const nx = x / off.width;
            const dx = nx - 0.5;
            const ridgeY = 0.42 - 0.08 * Math.cos(dx * Math.PI * 2.1);
            const idx = (y * off.width + x) * 4;
            const hash = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
            const noise = (hash - Math.floor(hash) - 0.5) * 24;

            if (ny < ridgeY) {
              const skyDim = 0.62;
              data[idx] = Math.min(255, Math.max(5, data[idx]! * skyDim + noise * 0.4));
              data[idx + 1] = Math.min(255, Math.max(5, data[idx + 1]! * skyDim + noise * 0.4));
              data[idx + 2] = Math.min(255, Math.max(7, data[idx + 2]! * skyDim + noise * 0.4));
            } else {
              const depth = Math.min(1, (ny - ridgeY) / (1 - ridgeY));
              const rim = Math.exp(-Math.pow((ny - (ridgeY + 0.06)) / 0.16, 2)) * 0.55;
              const voidFade = Math.max(0, 1 - depth * 1.15);
              const lit = rim * voidFade;
              data[idx] = Math.min(255, Math.max(5, 5 + lit * 165 + noise * (0.2 + lit)));
              data[idx + 1] = Math.min(255, Math.max(5, 5 + lit * 105 + noise * (0.18 + lit)));
              data[idx + 2] = Math.min(255, Math.max(7, 7 + lit * 116 + noise * (0.2 + lit)));
            }
          }
        }
        octx.putImageData(img, 0, 0);
        return off;
      }

      if (variant === 'closing') {
        const sky = octx.createLinearGradient(0, 0, 0, h);
        sky.addColorStop(0, '#050507');
        sky.addColorStop(0.45, '#191019');
        sky.addColorStop(0.76, '#6e4c5a');
        sky.addColorStop(1, '#d9bcc4');
        octx.fillStyle = sky;
        octx.fillRect(0, 0, w, h);

        const img = octx.getImageData(0, 0, off.width, off.height);
        const data = img.data;
        for (let y = 0; y < off.height; y++) {
          const ny = y / off.height;
          for (let x = 0; x < off.width; x++) {
            const nx = x / off.width;
            const dx = nx - 0.5;
            const lipY = 0.68 - 0.12 * Math.cos(dx * Math.PI * 1.6);
            const idx = (y * off.width + x) * 4;
            const hash = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
            const noise = (hash - Math.floor(hash) - 0.5) * 26;
            const rim = Math.exp(-Math.pow((ny - lipY) / 0.14, 2)) * 0.65;
            const topFade = Math.min(1, Math.max(0, (ny - 0.18) * 1.4));
            const lit = rim * topFade;
            data[idx] = Math.min(255, Math.max(5, 5 + lit * 170 + (ny > 0.72 ? (ny - 0.72) * 210 : 0) + noise * 0.5));
            data[idx + 1] = Math.min(255, Math.max(5, 5 + lit * 118 + (ny > 0.72 ? (ny - 0.72) * 180 : 0) + noise * 0.45));
            data[idx + 2] = Math.min(255, Math.max(7, 7 + lit * 130 + (ny > 0.72 ? (ny - 0.72) * 195 : 0) + noise * 0.48));
          }
        }
        octx.putImageData(img, 0, 0);
        return off;
      }

      // Default 'hero' variant: full atmospheric pastel sky + 3D grainy sculptural torus crater + deep velvet void
      const sky = octx.createLinearGradient(0, 0, w, h * 0.62);
      sky.addColorStop(0, '#aebad4');
      sky.addColorStop(0.28, '#d5c7da');
      sky.addColorStop(0.55, '#f2d8d5');
      sky.addColorStop(0.82, '#d5b9cd');
      sky.addColorStop(1, '#9f99b8');
      octx.fillStyle = sky;
      octx.fillRect(0, 0, w, h);

      const img = octx.getImageData(0, 0, off.width, off.height);
      const data = img.data;

      for (let y = 0; y < off.height; y++) {
        const ny = y / off.height;
        for (let x = 0; x < off.width; x++) {
          const nx = x / off.width;
          const dx = nx - 0.5;

          const farRidgeY =
            0.315 -
            0.055 * Math.cos(dx * Math.PI * 2.15) +
            0.025 * Math.sin(dx * Math.PI * 1.1);

          const frontLipY =
            0.695 +
            0.16 * Math.cos(dx * Math.PI * 1.45) -
            0.03 * Math.sin(dx * Math.PI * 2.4);

          const idx = (y * off.width + x) * 4;

          if (ny < farRidgeY) {
            const grain = (Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1;
            const gVal = (grain - 0.5) * 14;
            data[idx] = Math.min(255, Math.max(0, data[idx]! + gVal));
            data[idx + 1] = Math.min(255, Math.max(0, data[idx + 1]! + gVal));
            data[idx + 2] = Math.min(255, Math.max(0, data[idx + 2]! + gVal));
            continue;
          }

          const ridgeBlend = Math.min(1, (ny - farRidgeY) * 42);
          const frontHighlight =
            ny >= farRidgeY + 0.04
              ? Math.exp(-Math.pow((ny - (frontLipY - 0.015)) / 0.105, 2)) *
                (0.55 + 0.45 * Math.min(1, Math.abs(dx) * 1.85 + 0.28))
              : 0;

          const farCrestGlow =
            Math.exp(-Math.pow((ny - (farRidgeY + 0.025)) / 0.07, 2)) *
            (0.65 + 0.35 * Math.sin(nx * Math.PI));

          const voidFade =
            ny > frontLipY + 0.06 ? Math.max(0, 1 - (ny - (frontLipY + 0.06)) * 5.2) : 1;

          const hash = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
          const noise = (hash - Math.floor(hash) - 0.5) * 34;

          const lit = Math.min(1, (farCrestGlow * 0.72 + frontHighlight * 0.95) * voidFade);
          const rSculpt = Math.min(255, Math.max(5, 5 + lit * 188 + noise * (0.25 + lit * 0.85)));
          const gSculpt = Math.min(255, Math.max(5, 5 + lit * 116 + noise * (0.2 + lit * 0.7)));
          const bSculpt = Math.min(255, Math.max(7, 7 + lit * 122 + noise * (0.22 + lit * 0.75)));

          data[idx] = data[idx]! * (1 - ridgeBlend) + rSculpt * ridgeBlend;
          data[idx + 1] = data[idx + 1]! * (1 - ridgeBlend) + gSculpt * ridgeBlend;
          data[idx + 2] = data[idx + 2]! * (1 - ridgeBlend) + bSculpt * ridgeBlend;
        }
      }

      octx.putImageData(img, 0, 0);
      return off;
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(320, rect.width);
      height = Math.max(180, rect.height);
      dpr = Math.min(1.5, window.devicePixelRatio || 1);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      staticBg = buildStaticBackdrop(
        Math.min(960, Math.floor(width * 0.8)),
        Math.min(600, Math.floor(height * 0.8)),
      );
      const cellW = 14;
      const cellH = 16;
      const maxSkyY =
        variant === 'banner' ? height * 0.55 : variant === 'closing' ? height * 0.85 : height * 0.36;
      cellCols = Math.ceil(width / cellW);
      cellRows = Math.ceil(maxSkyY / cellH);
      cellFracs = new Float32Array(cellCols * cellRows);
      for (let r = 0; r < cellRows; r++) {
        for (let c = 0; c < cellCols; c++) {
          const seed = Math.sin(c * 17.3 + r * 31.7) * 43758.5453;
          cellFracs[r * cellCols + c] = seed - Math.floor(seed);
        }
      }
    };

    const draw = (timeMs: number) => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      if (staticBg) {
        ctx.drawImage(staticBg, 0, 0, width, height);
      }

      const t = reducedMotion ? 0 : timeMs * 0.001;
      const cellW = 14;
      const cellH = 16;
      const cols = cellCols;
      const rows = cellRows;

      ctx.font = '600 11px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textBaseline = 'top';

      const charStep = reducedMotion ? 0 : Math.floor(t * 0.8);
      const intensity = variant === 'banner' ? 0.22 : variant === 'closing' ? 0.28 : 0.36;

      for (let r = 0; r < rows; r++) {
        const yFade =
          variant === 'closing'
            ? Math.min(1, r / Math.max(1, rows)) * 0.75
            : Math.max(0, 1 - r / Math.max(1, rows));
        const rowOffset = r * cols;
        const yPos = r * cellH + 4;
        for (let c = 0; c < cols; c++) {
          const frac = cellFracs[rowOffset + c]!;
          if (frac < 0.36) continue;

          const wave = reducedMotion ? 0.5 : 0.5 + 0.5 * Math.sin(t * 1.1 + c * 0.25 + r * 0.4);
          const alpha = (0.08 + wave * intensity) * yFade;
          if (alpha < 0.04) continue;

          const charIdx = Math.floor((frac * 100 + charStep) % MATRIX_CHARS.length);
          const ch = MATRIX_CHARS[charIdx]!;
          if (ch === ' ') continue;

          ctx.fillStyle = `rgba(255, 255, 255, ${alpha.toFixed(2)})`;
          ctx.fillText(ch, c * cellW + 3, yPos);
        }
      }
    };

    const stopLoop = () => {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const loop = (now: number) => {
      if (!isVisible || document.hidden) {
        rafId = 0;
        return;
      }
      if (now - lastDrawMs >= 40) {
        lastDrawMs = now;
        draw(now);
      }
      rafId = window.requestAnimationFrame(loop);
    };

    const startLoop = () => {
      if (reducedMotion || rafId || !isVisible || document.hidden) return;
      rafId = window.requestAnimationFrame(loop);
    };

    resize();
    draw(0);

    const ro = new ResizeObserver(() => {
      if (resizeRaf) return;
      resizeRaf = window.requestAnimationFrame(() => {
        resizeRaf = 0;
        resize();
        draw(performance.now());
      });
    });
    ro.observe(canvas);

    const io = new IntersectionObserver(
      (entries) => {
        isVisible = entries.some((e) => e.isIntersecting);
        if (isVisible) startLoop();
        else stopLoop();
      },
      { rootMargin: '120px 0px' },
    );
    io.observe(canvas);

    const onVisibility = () => {
      if (document.hidden) stopLoop();
      else startLoop();
    };
    document.addEventListener('visibilitychange', onVisibility);

    startLoop();

    return () => {
      ro.disconnect();
      io.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      if (resizeRaf) window.cancelAnimationFrame(resizeRaf);
      stopLoop();
    };
  }, [variant]);

  return <canvas ref={canvasRef} aria-hidden="true" className="ms-horizon-canvas" />;
}
