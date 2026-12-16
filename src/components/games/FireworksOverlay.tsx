import React, { useEffect, useRef } from 'react';
import { gameSound } from './RoarGamesSound';

interface FireworksOverlayProps {
  active: boolean;
  className?: string;
  withSound?: boolean;
  onDone?: () => void;
}

interface FireworkRocket {
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetY: number;
  color: string;
  trail: Array<{ x: number; y: number }>;
}

interface FireworkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  alpha: number;
  decay: number;
  size: number;
  kind: 'spark' | 'star' | 'ribbon';
  rot: number;
  vrot: number;
  strobe?: boolean;
}

interface BurstRing {
  x: number;
  y: number;
  r: number;
  maxR: number;
  color: string;
  alpha: number;
}

const FIREWORK_PALETTE = [
  '#FDE047',
  '#F97316',
  '#EC4899',
  '#38BDF8',
  '#34D399',
  '#A855F7',
  '#FFFFFF',
  '#C6A667',
];

export const FireworksOverlay: React.FC<FireworksOverlayProps> = ({
  active,
  className = '',
  withSound = true,
  onDone,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!active) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let viewW = 360;
    let viewH = 360;

    const resize = () => {
      const parent = canvas.parentElement;
      viewW = parent?.clientWidth || 360;
      viewH = parent?.clientHeight || 360;
      canvas.width = Math.floor(viewW * dpr);
      canvas.height = Math.floor(viewH * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const rockets: FireworkRocket[] = [];
    const particles: FireworkParticle[] = [];
    const rings: BurstRing[] = [];
    let raf = 0;
    let lastTs = performance.now();
    let burstCount = 0;

    const spawnBurstAt = (cx: number, cy: number, color: string) => {
      rings.push({ x: cx, y: cy, r: 6, maxR: 92, color, alpha: 0.9 });
      const count = 58;
      for (let i = 0; i < count; i++) {
        const isInner = i < 20;
        const angle = (i / (isInner ? 20 : count - 20)) * Math.PI * 2 + (Math.random() - 0.5) * 0.22;
        const speed = isInner ? 55 + Math.random() * 80 : 105 + Math.random() * 195;
        particles.push({
          x: cx,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          color: i % 5 === 0 ? '#FFFFFF' : isInner ? '#FDE047' : color,
          alpha: 1,
          decay: 0.62 + Math.random() * 0.48,
          size: i % 6 === 0 ? 3.8 : 2 + Math.random() * 2.4,
          kind: i % 7 === 0 ? 'ribbon' : i % 4 === 0 ? 'star' : 'spark',
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 8,
          strobe: i % 5 === 0,
        });
      }
      if (withSound) {
        gameSound.fireworkBurst(burstCount % 4);
      }
      burstCount += 1;
    };

    const launchRocket = () => {
      const color = FIREWORK_PALETTE[Math.floor(Math.random() * FIREWORK_PALETTE.length)];
      rockets.push({
        x: viewW * (0.16 + Math.random() * 0.68),
        y: viewH + 8,
        vx: (Math.random() - 0.5) * 58,
        vy: -(265 + Math.random() * 120),
        targetY: viewH * (0.14 + Math.random() * 0.34),
        color,
        trail: [],
      });
    };

    // Immediate opening grand chrysanthemum trio + scheduled launches
    spawnBurstAt(viewW * 0.26, viewH * 0.26, '#FDE047');
    spawnBurstAt(viewW * 0.74, viewH * 0.23, '#EC4899');
    const thirdBurstTimer = window.setTimeout(() => spawnBurstAt(viewW * 0.5, viewH * 0.2, '#38BDF8'), 240);
    launchRocket();
    const intervalId = window.setInterval(() => {
      if (rockets.length < 4) launchRocket();
    }, 460);

    const step = (now: number) => {
      const dt = Math.max(0, Math.min(0.04, (now - lastTs) / 1000));
      lastTs = now;

      ctx.clearRect(0, 0, viewW, viewH);

      for (let i = rings.length - 1; i >= 0; i--) {
        const rg = rings[i];
        rg.r = Math.max(0.5, rg.r + (rg.maxR - rg.r) * Math.min(1, dt * 8.5));
        rg.alpha -= dt * 1.9;
        if (rg.alpha <= 0.02) {
          rings.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, rg.alpha));
        ctx.strokeStyle = rg.color;
        ctx.shadowColor = rg.color;
        ctx.shadowBlur = 12;
        ctx.lineWidth = Math.max(0.5, 3 * rg.alpha);
        ctx.beginPath();
        ctx.arc(rg.x, rg.y, rg.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      for (let i = rockets.length - 1; i >= 0; i--) {
        const r = rockets[i];
        r.trail.push({ x: r.x, y: r.y });
        if (r.trail.length > 9) r.trail.shift();
        r.x += r.vx * dt;
        r.y += r.vy * dt;
        r.vy += 95 * dt;

        // Glowing launch trail
        if (r.trail.length > 1) {
          ctx.save();
          ctx.strokeStyle = r.color;
          ctx.lineWidth = 2.4;
          ctx.globalAlpha = 0.65;
          ctx.beginPath();
          r.trail.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
          ctx.stroke();
          ctx.restore();
        }

        ctx.save();
        ctx.fillStyle = '#FFFFFF';
        ctx.shadowColor = r.color;
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(r.x, r.y, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        if (r.y <= r.targetY || r.vy >= -25) {
          spawnBurstAt(r.x, r.y, r.color);
          rockets.splice(i, 1);
        }
      }

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.vx *= Math.exp(-1.75 * dt);
        p.vy = p.vy * Math.exp(-1.5 * dt) + (p.kind === 'ribbon' ? 88 : 128) * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.vrot * dt;
        p.alpha -= p.decay * dt;

        if (p.alpha <= 0.02) {
          particles.splice(i, 1);
          continue;
        }
        const flicker = p.strobe && Math.sin(now * 0.045 + i) < -0.2 ? 0.35 : 1;
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, p.alpha * flicker));
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 8;
        if (p.kind === 'ribbon') {
          ctx.fillRect(-p.size * 1.1, -p.size * 0.45, p.size * 2.2, p.size * 0.9);
        } else if (p.kind === 'star') {
          const s = p.size * 1.4;
          ctx.beginPath();
          ctx.moveTo(0, -s);
          ctx.lineTo(s * 0.28, -s * 0.28);
          ctx.lineTo(s, 0);
          ctx.lineTo(s * 0.28, s * 0.28);
          ctx.lineTo(0, s);
          ctx.lineTo(-s * 0.28, s * 0.28);
          ctx.lineTo(-s, 0);
          ctx.lineTo(-s * 0.28, -s * 0.28);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, Math.max(0.5, p.size), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      raf = window.requestAnimationFrame(step);
    };

    raf = window.requestAnimationFrame(step);
    return () => {
      window.cancelAnimationFrame(raf);
      window.clearInterval(intervalId);
      window.clearTimeout(thirdBurstTimer);
    };
  }, [active, withSound]);

  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  useEffect(() => {
    if (!active || !onDoneRef.current) return;
    const doneTimer = window.setTimeout(() => {
      onDoneRef.current?.();
    }, 3600);
    return () => window.clearTimeout(doneTimer);
  }, [active]);

  if (!active) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 w-full h-full z-20 ${className}`}
    />
  );
};
