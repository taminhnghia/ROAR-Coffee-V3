import React, { useEffect, useRef, useState } from 'react';
import { gameSound, type StageVfxEvent } from './RoarGamesSound';

export type GraphicsQualityMode = 'ultra' | 'balanced' | 'minimal';

interface RoarStageVfxOverlayProps {
  quality: GraphicsQualityMode;
  musicActive: boolean;
  accentColor?: string;
  containerRef?: React.RefObject<HTMLDivElement | null>;
  bossMode?: boolean;
}

interface SparkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  decay: number;
  kind: 'spark' | 'star' | 'ribbon';
  rot: number;
  vrot: number;
  tilt: number;
  vtilt: number;
}

interface StageShockwave {
  x: number;
  y: number;
  r: number;
  maxR: number;
  color: string;
  life: number;
  width: number;
  shape?: 'circle' | 'hex';
}

interface FireballPlume {
  x: number;
  y: number;
  r: number;
  maxR: number;
  color: string;
  life: number;
}

interface StageBolt {
  pts: Array<{ x: number; y: number }>;
  branches: Array<Array<{ x: number; y: number }>>;
  color: string;
  life: number;
}

interface AmbientMote {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  phase: number;
  color: string;
}

interface CometPoint {
  x: number;
  y: number;
  life: number;
  color: string;
}

interface FloatingCallout {
  text: string;
  x: number;
  y: number;
  vy: number;
  color: string;
  life: number;
  scale: number;
}

const VICTORY_COLORS = ['#FDE047', '#34D399', '#38BDF8', '#F472B6', '#FB923C', '#C6A667', '#FFFFFF'];

function buildArc(x1: number, y1: number, x2: number, y2: number, steps = 10, jitter = 24) {
  const pts: Array<{ x: number; y: number }> = [{ x: x1, y: y1 }];
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    pts.push({
      x: x1 + (x2 - x1) * t + (Math.random() - 0.5) * jitter * 2,
      y: y1 + (y2 - y1) * t + (Math.random() - 0.5) * jitter * 1.4,
    });
  }
  pts.push({ x: x2, y: y2 });
  return pts;
}

function buildPlasmaBolt(x1: number, y1: number, x2: number, y2: number, color: string): StageBolt {
  const pts = buildArc(x1, y1, x2, y2, 11, 26);
  const branches: Array<Array<{ x: number; y: number }>> = [];
  for (let i = 2; i < pts.length - 2; i += 3) {
    const p = pts[i];
    const angle = Math.atan2(y2 - y1, x2 - x1) + (Math.random() < 0.5 ? 0.65 : -0.65);
    const len = 32 + Math.random() * 44;
    branches.push(buildArc(p.x, p.y, p.x + Math.cos(angle) * len, p.y + Math.sin(angle) * len, 4, 10));
  }
  return { pts, branches, color, life: 1 };
}

export const RoarStageVfxOverlay: React.FC<RoarStageVfxOverlayProps> = ({
  quality,
  musicActive,
  accentColor = '#C6A667',
  containerRef,
  bossMode = false,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const qualityRef = useRef(quality);
  const musicActiveRef = useRef(musicActive);
  const accentRef = useRef(accentColor);
  const bossModeRef = useRef(bossMode);
  qualityRef.current = quality;
  musicActiveRef.current = musicActive;
  accentRef.current = accentColor;
  bossModeRef.current = bossMode;

  useEffect(() => {
    if (quality === 'minimal') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = 320;
    let height = 320;
    // Ultra Retina crispness up to 3x DPR
    const dpr = Math.min(window.devicePixelRatio || 1, 3);

    const resize = () => {
      const parent = canvas.parentElement;
      width = Math.max(240, parent?.clientWidth || 320);
      height = Math.max(200, parent?.clientHeight || 320);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    if (ro && canvas.parentElement) ro.observe(canvas.parentElement);

    const sparks: SparkParticle[] = [];
    const waves: StageShockwave[] = [];
    const fireballs: FireballPlume[] = [];
    const bolts: StageBolt[] = [];
    const motes: AmbientMote[] = [];
    const cometTrail: CometPoint[] = [];
    const callouts: FloatingCallout[] = [];

    let flashAlpha = 0;
    let flashColor = '#FDE047';
    let smoothedBass = 0;
    let shakePower = 0;
    let sunburstAlpha = 0;
    let sunburstAngle = 0;
    let sunburstColor = '#FDE047';
    let stageTick = 0;

    // Seed gentle edge-framed aurora fireflies for Ultra HD+ mode
    const motePalette = ['rgba(253,224,71,0.58)', 'rgba(52,211,153,0.5)', 'rgba(198,166,103,0.58)', 'rgba(56,189,248,0.46)'];
    for (let i = 0; i < 24; i++) {
      const edgeSide = i % 2 === 0;
      motes.push({
        x: edgeSide ? (Math.random() < 0.5 ? Math.random() * 68 : width - Math.random() * 68) : Math.random() * width,
        y: Math.random() * height,
        r: 1.5 + Math.random() * 3.2,
        vx: (Math.random() - 0.5) * 0.28,
        vy: -0.2 - Math.random() * 0.38,
        phase: Math.random() * Math.PI * 2,
        color: motePalette[i % motePalette.length],
      });
    }

    const spawnCallout = (text: string, x: number, y: number, color: string, scale = 1) => {
      if (!text) return;
      callouts.push({
        text: text.toUpperCase(),
        x: Math.max(76, Math.min(width - 76, x)),
        y: Math.max(48, Math.min(height - 48, y)),
        vy: -1.15,
        color,
        life: 1,
        scale,
      });
      if (callouts.length > 6) callouts.shift();
    };

    const spawnBurst = (cx: number, cy: number, count: number, colors: string[], speedMul = 1, includeRibbons = false) => {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = (1.8 + Math.random() * 6.2) * speedMul;
        sparks.push({
          x: cx + (Math.random() - 0.5) * 14,
          y: cy + (Math.random() - 0.5) * 14,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd - (includeRibbons ? 2.6 : 1.15),
          size: includeRibbons && i % 3 === 0 ? 5 + Math.random() * 3.8 : 2 + Math.random() * 3.6,
          color: colors[i % colors.length],
          life: 1,
          decay: includeRibbons ? 0.011 + Math.random() * 0.009 : 0.022 + Math.random() * 0.017,
          kind: includeRibbons && i % 3 === 0 ? 'ribbon' : i % 3 === 0 ? 'star' : 'spark',
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 0.28,
          tilt: Math.random() * Math.PI * 2,
          vtilt: 0.14 + Math.random() * 0.22,
        });
      }
      if (sparks.length > 260) sparks.splice(0, sparks.length - 260);
    };

    const handleVfx = (evt: StageVfxEvent) => {
      if (qualityRef.current === 'minimal') return;
      const isUltra = qualityRef.current === 'ultra';
      const intensity = Math.max(0.6, Math.min(1.85, evt.intensity || 1));
      const c = evt.color || accentRef.current;

      if (evt.type === 'victory') {
        const spots = [
          [width * 0.18, height * 0.24],
          [width * 0.82, height * 0.22],
          [width * 0.5, height * 0.28],
          [width * 0.34, height * 0.42],
          [width * 0.66, height * 0.42],
        ];
        spots.forEach(([sx, sy], idx) => {
          waves.push({
            x: sx,
            y: sy,
            r: 8,
            maxR: 165 * intensity,
            color: VICTORY_COLORS[idx % VICTORY_COLORS.length],
            life: 1,
            width: 6.2,
            shape: idx % 2 === 0 ? 'circle' : 'hex',
          });
          fireballs.push({
            x: sx,
            y: sy,
            r: 8,
            maxR: 62 * intensity,
            color: VICTORY_COLORS[idx % VICTORY_COLORS.length],
            life: 0.9,
          });
          spawnBurst(sx, sy, isUltra ? 36 : 20, VICTORY_COLORS, 1.35, true);
        });
        sunburstAlpha = Math.max(sunburstAlpha, 0.42);
        sunburstColor = '#FDE047';
        shakePower = Math.max(shakePower, isUltra ? 8.5 : 4.5);
        flashAlpha = Math.max(flashAlpha, 0.28);
        flashColor = '#FDE047';
        spawnCallout(evt.label || 'STAGE CLEAR!', width * 0.5, height * 0.36, '#FDE047', 1.28);
        return;
      }

      if (evt.type === 'lightning') {
        bolts.push(buildPlasmaBolt(width * 0.04, height * 0.14, width * 0.96, height * 0.26, c));
        if (isUltra) {
          bolts.push(buildPlasmaBolt(width * 0.95, height * 0.72, width * 0.06, height * 0.84, '#FDE047'));
          waves.push(
            { x: width * 0.5, y: height * 0.24, r: 10, maxR: 155 * intensity, color: c, life: 0.98, width: 5.0, shape: 'hex' },
            { x: width * 0.5, y: height * 0.5, r: 14, maxR: 220 * intensity, color: '#FDE047', life: 0.9, width: 3.5, shape: 'circle' }
          );
          sunburstAlpha = Math.max(sunburstAlpha, 0.24);
          sunburstColor = c;
        }
        spawnBurst(width * 0.5, height * 0.22, isUltra ? 38 : 18, ['#FFFFFF', c, '#FDE047', '#38BDF8', '#F472B6'], 1.4, true);
        shakePower = Math.max(shakePower, isUltra ? 7.8 * intensity : 4.0);
        flashAlpha = Math.max(flashAlpha, 0.24);
        flashColor = c;
        if (evt.label) {
          spawnCallout(evt.label, width * 0.5, height * 0.28, c, 1.18);
        }
        return;
      }

      if (evt.type === 'explosion' || evt.type === 'boss') {
        const cx = width * (0.3 + Math.random() * 0.4);
        const cy = height * (0.3 + Math.random() * 0.35);
        // Volumetric 3-stage bomb fireball blast + triple shockwaves + radiating lightning
        fireballs.push(
          { x: cx, y: cy, r: 12, maxR: 112 * intensity, color: '#F97316', life: 1 },
          { x: cx + (Math.random() - 0.5) * 34, y: cy + (Math.random() - 0.5) * 28, r: 8, maxR: 78 * intensity, color: '#FEF08A', life: 0.94 }
        );
        waves.push(
          { x: cx, y: cy, r: 12, maxR: 215 * intensity, color: c, life: 1, width: 8.5, shape: 'circle' },
          { x: cx, y: cy, r: 6, maxR: 155 * intensity, color: '#FEF08A', life: 0.96, width: 5, shape: 'hex' },
          { x: cx, y: cy, r: 4, maxR: 96 * intensity, color: '#FFFFFF', life: 0.9, width: 3.4, shape: 'circle' }
        );
        if (isUltra) {
          const ang = Math.random() * Math.PI * 2;
          bolts.push(buildPlasmaBolt(cx, cy, cx + Math.cos(ang) * 150, cy + Math.sin(ang) * 120, '#FEF08A'));
        }
        spawnBurst(cx, cy, isUltra ? 48 : 24, ['#FFFFFF', '#FEF08A', c, '#F97316', '#EF4444'], 1.48, true);
        shakePower = Math.max(shakePower, isUltra ? 12.5 * intensity : 6.2);
        sunburstAlpha = Math.max(sunburstAlpha, evt.type === 'boss' ? 0.34 : 0.18);
        sunburstColor = evt.type === 'boss' ? '#EF4444' : '#F97316';
        if (evt.type === 'boss') {
          spawnCallout(evt.label || 'BOSS WAVE!', width * 0.5, height * 0.3, '#FCA5A5', 1.28);
        } else if (evt.label) {
          spawnCallout(evt.label, cx, cy - 20, c, 1.12);
        }
        flashAlpha = Math.max(flashAlpha, evt.type === 'boss' ? 0.28 : 0.2);
        flashColor = c;
        return;
      }

      // combo / impact
      const cx = width * (0.25 + Math.random() * 0.5);
      const cy = height * (0.24 + Math.random() * 0.42);
      waves.push({
        x: cx,
        y: cy,
        r: 8,
        maxR: 112 * intensity,
        color: c,
        life: 0.95,
        width: 4.5,
        shape: intensity >= 1.15 ? 'hex' : 'circle',
      });
      spawnBurst(cx, cy, isUltra ? 24 : 12, ['#FFFFFF', c, '#FDE047', '#34D399'], 1.12);
      if (intensity >= 1.0) {
        shakePower = Math.max(shakePower, isUltra ? 5.2 * intensity : 2.6);
      }
      if (evt.label) {
        spawnCallout(evt.label, cx, cy - 14, c, 1.02);
      }
    };

    const unsub = gameSound.onVfxEvent(handleVfx);

    // Passive tactile micro-spark on tap + glowing comet swipe trail on pointermove in Ultra HD+ mode
    const hostEl = containerRef?.current || canvas.parentElement;
    let lastTrailAt = 0;
    const onPointerDown = (e: PointerEvent) => {
      if (qualityRef.current !== 'ultra') return;
      const rect = canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      if (x < 0 || y < 0 || x > rect.width || y > rect.height) return;
      spawnBurst(x, y, 8, ['#FFFFFF', accentRef.current, '#FDE047'], 0.62);
      waves.push({ x, y, r: 4, maxR: 36, color: accentRef.current, life: 0.68, width: 2.2 });
    };
    const onPointerMove = (e: PointerEvent) => {
      if (qualityRef.current !== 'ultra') return;
      if (e.buttons === 0 && e.pointerType === 'mouse') return; // active drag / touch swipe
      const now = performance.now();
      if (now - lastTrailAt < 18) return;
      lastTrailAt = now;
      const rect = canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      if (x < 0 || y < 0 || x > rect.width || y > rect.height) return;
      cometTrail.push({ x, y, life: 1, color: bossModeRef.current ? '#FB923C' : accentRef.current });
      if (cometTrail.length > 26) cometTrail.shift();
    };
    hostEl?.addEventListener('pointerdown', onPointerDown, { passive: true });
    hostEl?.addEventListener('pointermove', onPointerMove, { passive: true });

    let raf = 0;
    const render = () => {
      ctx.clearRect(0, 0, width, height);
      stageTick += 1;

      // Apply GPU-accelerated rotational + translational screen shake on heavy explosions/Boss/Victory
      if (hostEl) {
        if (shakePower > 0.25) {
          const dx = (Math.random() - 0.5) * shakePower * 2.1;
          const dy = (Math.random() - 0.5) * shakePower * 2.1;
          const rot = (Math.random() - 0.5) * Math.min(1.6, shakePower * 0.14);
          hostEl.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) rotate(${rot.toFixed(2)}deg)`;
          shakePower *= 0.83;
        } else if (shakePower > 0) {
          shakePower = 0;
          hostEl.style.transform = '';
        }
      }

      const isUltra = qualityRef.current === 'ultra';
      const isBoss = bossModeRef.current;
      const energy = gameSound.getAudioEnergy();
      smoothedBass += (energy.bass - smoothedBass) * 0.24;

      // 0a. Dual Sweeping Concert Laser Spotlights synced to bass energy in Ultra HD+ mode
      if (isUltra) {
        const beamOpacity = (musicActiveRef.current ? 0.075 + smoothedBass * 0.14 : 0.04) + (isBoss ? 0.05 : 0);
        for (let bIdx = 0; bIdx < 2; bIdx++) {
          const originX = bIdx === 0 ? width * 0.12 : width * 0.88;
          const sweepAngle = Math.sin(stageTick * 0.015 + bIdx * Math.PI) * 0.42 + (bIdx === 0 ? 0.25 : -0.25);
          ctx.save();
          ctx.translate(originX, -8);
          ctx.rotate(sweepAngle);
          const coneGrad = ctx.createLinearGradient(0, 0, 0, height * 0.95);
          const col = isBoss ? '239,68,68' : bIdx === 0 ? '198,166,103' : '52,211,153';
          coneGrad.addColorStop(0, `rgba(${col},${beamOpacity.toFixed(3)})`);
          coneGrad.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = coneGrad;
          ctx.beginPath();
          ctx.moveTo(-14, 0);
          ctx.lineTo(14, 0);
          ctx.lineTo(95, height * 0.95);
          ctx.lineTo(-95, height * 0.95);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
      }

      // 0. Rotating God-Ray Sunburst (Victory / Boss Alert)
      if (sunburstAlpha > 0.01) {
        sunburstAngle += 0.012;
        ctx.save();
        ctx.translate(width * 0.5, height * 0.42);
        ctx.rotate(sunburstAngle);
        ctx.globalAlpha = sunburstAlpha;
        const rayCount = 12;
        const maxRadius = Math.hypot(width, height) * 0.65;
        for (let r = 0; r < rayCount; r++) {
          const a0 = (r / rayCount) * Math.PI * 2;
          const a1 = a0 + (Math.PI / rayCount) * 0.72;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.arc(0, 0, maxRadius, a0, a1);
          ctx.closePath();
          const grad = ctx.createRadialGradient(0, 0, 10, 0, 0, maxRadius);
          grad.addColorStop(0, sunburstColor);
          grad.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = grad;
          ctx.fill();
        }
        ctx.restore();
        sunburstAlpha *= 0.955;
      }

      // 1. Live Beat-Reactive Edge Luminescence, Dual Audio Visualizer Rails & Ambient Fireflies
      if (isUltra) {
        const glowStrength = (musicActiveRef.current ? 0.085 + smoothedBass * 0.22 : 0.05) + (isBoss ? 0.08 : 0);
        const edgeGrad = ctx.createRadialGradient(
          width * 0.5,
          height * 0.5,
          Math.min(width, height) * 0.36,
          width * 0.5,
          height * 0.5,
          Math.max(width, height) * 0.72
        );
        edgeGrad.addColorStop(0, 'rgba(0,0,0,0)');
        edgeGrad.addColorStop(0.76, isBoss ? 'rgba(239,68,68,0.06)' : 'rgba(0,85,43,0.03)');
        edgeGrad.addColorStop(
          1,
          isBoss
            ? `rgba(245,158,11,${Math.min(0.45, glowStrength).toFixed(3)})`
            : `rgba(198,166,103,${glowStrength.toFixed(3)})`
        );
        ctx.fillStyle = edgeGrad;
        ctx.fillRect(0, 0, width, height);

        // Dual Top + Bottom live audio visualizer rails synced to active game theme or 8-channel DJ
        if (musicActiveRef.current && smoothedBass > 0.015) {
          const barCount = 28;
          const bw = width / barCount;
          for (let i = 0; i < barCount; i++) {
            const sym = Math.abs(i - barCount / 2) / (barCount / 2);
            const h = Math.max(1.5, (1 - sym * 0.52) * (energy.bass * 13 + energy.mid * 8 + energy.treble * 6));
            ctx.fillStyle = isBoss
              ? i % 2 === 0
                ? '#F59E0B'
                : '#EF4444'
              : i % 2 === 0
              ? accentRef.current
              : '#34D399';
            ctx.globalAlpha = 0.44;
            ctx.fillRect(i * bw + 1, 0, Math.max(1, bw - 2), h);
            ctx.globalAlpha = 0.34;
            ctx.fillRect(i * bw + 1, height - h * 0.85, Math.max(1, bw - 2), h * 0.85);
          }
          ctx.globalAlpha = 1;
        }

        // Drifting golden aurora motes along stage margins
        for (const m of motes) {
          m.phase += 0.025 + smoothedBass * 0.045;
          m.x += m.vx + Math.sin(m.phase) * 0.22;
          m.y += m.vy - smoothedBass * 0.48;
          if (m.y < -12) {
            m.y = height + 10;
            m.x = Math.random() < 0.72 ? (Math.random() < 0.5 ? Math.random() * 54 : width - Math.random() * 54) : Math.random() * width;
          }
          const alpha = 0.26 + Math.sin(m.phase) * 0.2 + smoothedBass * 0.26;
          ctx.save();
          ctx.globalAlpha = Math.max(0.08, Math.min(0.88, alpha));
          ctx.fillStyle = isBoss ? 'rgba(251,146,60,0.65)' : m.color;
          ctx.beginPath();
          ctx.arc(m.x, m.y, m.r * (1 + smoothedBass * 0.48), 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      // 1b. Glowing Comet Pointer/Swipe Trail
      if (cometTrail.length > 1) {
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        for (let i = 1; i < cometTrail.length; i++) {
          const prev = cometTrail[i - 1];
          const cur = cometTrail[i];
          const t = i / cometTrail.length;
          ctx.globalAlpha = Math.max(0, cur.life * t * 0.78);
          ctx.strokeStyle = cur.color;
          ctx.shadowColor = cur.color;
          ctx.shadowBlur = 10;
          ctx.lineWidth = Math.max(1.2, t * 5.2);
          ctx.beginPath();
          ctx.moveTo(prev.x, prev.y);
          ctx.lineTo(cur.x, cur.y);
          ctx.stroke();
        }
        ctx.restore();
      }
      for (let i = cometTrail.length - 1; i >= 0; i--) {
        cometTrail[i].life -= 0.075;
        if (cometTrail[i].life <= 0.02) cometTrail.splice(i, 1);
      }

      // 2a. Volumetric Bomb Fireball Cores
      for (let i = fireballs.length - 1; i >= 0; i--) {
        const fb = fireballs[i];
        fb.r += (fb.maxR - fb.r) * 0.24;
        fb.life -= 0.052;
        if (fb.life <= 0.02) {
          fireballs.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = fb.life * 0.72;
        const g = ctx.createRadialGradient(fb.x, fb.y, fb.r * 0.1, fb.x, fb.y, fb.r);
        g.addColorStop(0, '#FFFFFF');
        g.addColorStop(0.32, '#FEF08A');
        g.addColorStop(0.7, fb.color);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(fb.x, fb.y, fb.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 2b. Circular & Hexagonal Neon Shockwaves
      for (let i = waves.length - 1; i >= 0; i--) {
        const wv = waves[i];
        wv.r += (wv.maxR - wv.r) * 0.19;
        wv.life -= 0.042;
        if (wv.life <= 0.02) {
          waves.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = wv.life;
        ctx.strokeStyle = wv.color;
        ctx.shadowColor = wv.color;
        ctx.shadowBlur = 16;
        ctx.lineWidth = Math.max(1, wv.width * wv.life);
        ctx.beginPath();
        if (wv.shape === 'hex') {
          for (let side = 0; side < 6; side++) {
            const a = (side / 6) * Math.PI * 2 + stageTick * 0.02;
            const hx = wv.x + Math.cos(a) * wv.r;
            const hy = wv.y + Math.sin(a) * wv.r;
            if (side === 0) ctx.moveTo(hx, hy);
            else ctx.lineTo(hx, hy);
          }
          ctx.closePath();
        } else {
          ctx.arc(wv.x, wv.y, wv.r, 0, Math.PI * 2);
        }
        ctx.stroke();
        ctx.restore();
      }

      // 3. Multi-branching Plasma Lightning Arcs
      for (let i = bolts.length - 1; i >= 0; i--) {
        const b = bolts[i];
        b.life -= 0.068;
        if (b.life <= 0.02) {
          bolts.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = b.life;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = b.color;
        ctx.shadowColor = b.color;
        ctx.shadowBlur = 20;
        ctx.lineWidth = 5.2;
        ctx.beginPath();
        b.pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
        ctx.stroke();

        // Secondary lightning forks
        ctx.lineWidth = 2.4;
        for (const br of b.branches) {
          ctx.beginPath();
          br.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
          ctx.stroke();
        }

        // Hot white plasma core
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.9;
        ctx.beginPath();
        b.pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
        ctx.stroke();
        ctx.restore();
      }

      // 4. Sparks, Stars & 3D Tumbling Metallic Confetti Ribbons
      for (let i = sparks.length - 1; i >= 0; i--) {
        const p = sparks[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vx *= 0.97;
        p.vy += p.kind === 'ribbon' ? 0.11 : 0.16;
        p.rot += p.vrot;
        p.tilt += p.vtilt;
        p.life -= p.decay;
        if (p.life <= 0.02) {
          sparks.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        if (p.kind === 'ribbon') {
          // 3D tumbling foil scale along Y axis
          const tumble = Math.cos(p.tilt);
          ctx.scale(1, Math.max(0.18, Math.abs(tumble)));
          ctx.fillRect(-p.size, -p.size * 0.45, p.size * 2, p.size * 0.9);
          ctx.fillStyle = 'rgba(255,255,255,0.35)';
          ctx.fillRect(-p.size * 0.4, -p.size * 0.45, p.size * 0.8, p.size * 0.9);
        } else if (p.kind === 'star') {
          const s = p.size * 1.48;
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
          ctx.arc(0, 0, p.size, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // 4b. Floating Dynamic Combo / Boss / Victory Callout Text
      for (let i = callouts.length - 1; i >= 0; i--) {
        const co = callouts[i];
        co.y += co.vy;
        co.vy *= 0.96;
        co.life -= 0.02;
        if (co.life <= 0.02) {
          callouts.splice(i, 1);
          continue;
        }
        ctx.save();
        const popScale = co.life > 0.82 ? 0.72 + ((1 - co.life) / 0.18) * 0.38 : 1;
        ctx.globalAlpha = Math.min(1, co.life * 1.4);
        ctx.translate(co.x, co.y);
        ctx.scale(co.scale * popScale, co.scale * popScale);
        ctx.font = '900 18px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 4.5;
        ctx.strokeStyle = 'rgba(7, 23, 16, 0.92)';
        ctx.shadowColor = co.color;
        ctx.shadowBlur = 16;
        ctx.strokeText(co.text, 0, 0);
        ctx.fillStyle = co.color;
        ctx.fillText(co.text, 0, 0);
        ctx.restore();
      }

      // 5. Screen Impact Flash
      if (flashAlpha > 0.008) {
        ctx.save();
        ctx.globalAlpha = flashAlpha;
        ctx.fillStyle = flashColor;
        ctx.fillRect(0, 0, width, height);
        ctx.restore();
        flashAlpha *= 0.84;
      } else {
        flashAlpha = 0;
      }

      raf = window.requestAnimationFrame(render);
    };

    raf = window.requestAnimationFrame(render);

    return () => {
      window.cancelAnimationFrame(raf);
      if (hostEl) hostEl.style.transform = '';
      unsub();
      hostEl?.removeEventListener('pointerdown', onPointerDown);
      hostEl?.removeEventListener('pointermove', onPointerMove);
      ro?.disconnect();
    };
  }, [quality, containerRef]);

  if (quality === 'minimal') return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 w-full h-full z-20 rounded-xl"
    />
  );
};

export const LiveAudioEqBars: React.FC<{ active: boolean; accent?: string }> = ({
  active,
  accent = '#C6A667',
}) => {
  const [bars, setBars] = useState<number[]>([0.25, 0.55, 0.35, 0.45]);

  useEffect(() => {
    if (!active) return;
    let raf = 0;
    let last = 0;
    const tick = (now: number) => {
      if (now - last > 75) {
        last = now;
        const e = gameSound.getAudioEnergy();
        setBars(
          e.bars.map((v, idx) =>
            Math.max(0.18, Math.min(1, v + Math.sin(now * 0.012 + idx * 1.3) * 0.14 + 0.16))
          )
        );
      }
      raf = window.requestAnimationFrame(tick);
    };
    raf = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(raf);
  }, [active]);

  return (
    <span className="inline-flex items-end gap-[2px] h-3.5 w-3.5 justify-center" aria-hidden="true">
      {(active ? bars : [0.28, 0.52, 0.36, 0.24]).map((h, i) => (
        <span
          key={i}
          className="w-[2.5px] rounded-full transition-[height] duration-75"
          style={{
            height: `${Math.round(h * 100)}%`,
            backgroundColor: active ? accent : 'currentColor',
          }}
        />
      ))}
    </span>
  );
};
