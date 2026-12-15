// Shared cinema-grade 60fps Canvas VFX & Chill Highland Atmosphere engine
// Powers bokeh ambience, forked lightning arcs, multi-stage bomb fireballs, trauma screen shake, and praise callouts.
import { gameSound } from './RoarGamesSound';

export interface ChillBokeh {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  alpha: number;
  phase: number;
  hue: string;
}

export interface LightningBolt {
  points: Array<{ x: number; y: number }>;
  branches: Array<Array<{ x: number; y: number }>>;
  color: string;
  life: number;
  width: number;
}

export interface ShockwaveRing {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  lineWidth: number;
  life: number;
}

export interface EmberBurst {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  decay: number;
  kind: 'spark' | 'smoke' | 'star';
}

export interface PraiseCallout {
  text: string;
  subtext?: string;
  x: number;
  y: number;
  color: string;
  glow: string;
  life: number;
  scale: number;
}

export interface JuiceState {
  bokeh: ChillBokeh[];
  bolts: LightningBolt[];
  shockwaves: ShockwaveRing[];
  embers: EmberBurst[];
  praises: PraiseCallout[];
  flashAlpha: number;
  flashColor: string;
  shakeTrauma: number;
}

export function createJuiceState(w: number, h: number, bokehCount = 24): JuiceState {
  const hues = ['rgba(254,240,138,0.22)', 'rgba(198,166,103,0.2)', 'rgba(110,231,183,0.16)', 'rgba(253,186,116,0.18)'];
  const bokeh: ChillBokeh[] = [];
  for (let i = 0; i < bokehCount; i++) {
    bokeh.push({
      x: Math.random() * w,
      y: Math.random() * h,
      r: 3 + Math.random() * 14,
      vx: (Math.random() - 0.5) * 0.24,
      vy: -0.12 - Math.random() * 0.28,
      alpha: 0.25 + Math.random() * 0.5,
      phase: Math.random() * Math.PI * 2,
      hue: hues[i % hues.length],
    });
  }
  return {
    bokeh,
    bolts: [],
    shockwaves: [],
    embers: [],
    praises: [],
    flashAlpha: 0,
    flashColor: '#FEF08A',
    shakeTrauma: 0,
  };
}

function buildJaggedPath(x1: number, y1: number, x2: number, y2: number, steps = 8, jitter = 22): Array<{ x: number; y: number }> {
  const pts: Array<{ x: number; y: number }> = [{ x: x1, y: y1 }];
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const bx = x1 + (x2 - x1) * t;
    const by = y1 + (y2 - y1) * t;
    pts.push({
      x: bx + (Math.random() - 0.5) * jitter * 2,
      y: by + (Math.random() - 0.5) * jitter * 1.4,
    });
  }
  pts.push({ x: x2, y: y2 });
  return pts;
}

export function triggerLightning(
  juice: JuiceState,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color = '#7DD3FC',
  withFlash = true
) {
  const main = buildJaggedPath(x1, y1, x2, y2, 9, 24);
  const branches: Array<Array<{ x: number; y: number }>> = [];
  for (let i = 2; i < main.length - 2; i += 2) {
    if (Math.random() < 0.72) {
      const origin = main[i];
      const angle = Math.atan2(y2 - y1, x2 - x1) + (Math.random() > 0.5 ? 0.65 : -0.65);
      const len = 36 + Math.random() * 48;
      branches.push(
        buildJaggedPath(origin.x, origin.y, origin.x + Math.cos(angle) * len, origin.y + Math.sin(angle) * len, 4, 12)
      );
    }
  }
  juice.bolts.push({ points: main, branches, color, life: 1, width: 3.8 });
  if (withFlash) {
    juice.flashAlpha = Math.max(juice.flashAlpha, 0.38);
    juice.flashColor = color === '#FEF08A' ? '#FEF08A' : '#E0F2FE';
    gameSound.emitVfx('lightning', 1.25, color);
  }
  juice.shakeTrauma = Math.min(22, juice.shakeTrauma + 9);
}

export function triggerBombExplosion(
  juice: JuiceState,
  x: number,
  y: number,
  intensity: 'medium' | 'mega' = 'mega',
  accentColor = '#FACC15'
) {
  const isMega = intensity === 'mega';
  juice.shockwaves.push(
    { x, y, radius: 12, maxRadius: isMega ? 195 : 120, color: '#FEF08A', lineWidth: isMega ? 10 : 6.5, life: 1 },
    { x, y, radius: 6, maxRadius: isMega ? 135 : 82, color: '#FB923C', lineWidth: isMega ? 6 : 4, life: 1 },
    { x, y, radius: 2, maxRadius: isMega ? 78 : 48, color: '#FFFFFF', lineWidth: isMega ? 4.5 : 3, life: 0.92 }
  );

  const count = isMega ? 48 : 26;
  const palette = ['#FFFFFF', '#FEF08A', accentColor, '#F97316', '#EF4444', '#38BDF8'];
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const spd = (isMega ? 2.8 : 1.8) + Math.random() * (isMega ? 7.8 : 4.8);
    const isSmoke = i % 5 === 0;
    juice.embers.push({
      x: x + (Math.random() - 0.5) * 12,
      y: y + (Math.random() - 0.5) * 12,
      vx: Math.cos(a) * (isSmoke ? spd * 0.35 : spd),
      vy: Math.sin(a) * (isSmoke ? spd * 0.35 : spd) - (isSmoke ? 1.4 : 2.1),
      size: isSmoke ? 11 + Math.random() * 12 : 3.2 + Math.random() * 5,
      color: isSmoke ? 'rgba(255,237,213,0.48)' : palette[i % palette.length],
      life: 1,
      decay: isSmoke ? 0.02 : 0.024 + Math.random() * 0.016,
      kind: isSmoke ? 'smoke' : i % 3 === 0 ? 'star' : 'spark',
    });
  }
  juice.flashAlpha = Math.max(juice.flashAlpha, isMega ? 0.46 : 0.26);
  juice.flashColor = '#FEF08A';
  juice.shakeTrauma = Math.min(24, juice.shakeTrauma + (isMega ? 17 : 10));
  if (isMega) {
    gameSound.emitVfx('explosion', 1.45, accentColor);
  }
}

export function triggerPraise(
  juice: JuiceState,
  text: string,
  x: number,
  y: number,
  tone: 'gold' | 'lightning' | 'fire' | 'emerald' = 'gold',
  subtext?: string
) {
  const styles: Record<'gold' | 'lightning' | 'fire' | 'emerald', { color: string; glow: string }> = {
    gold: { color: '#FEF08A', glow: '#D97706' },
    lightning: { color: '#E0F2FE', glow: '#0284C7' },
    fire: { color: '#FFEDD5', glow: '#EA580C' },
    emerald: { color: '#D1FAE5', glow: '#059669' },
  };
  const st = styles[tone];
  juice.praises.push({
    text,
    subtext,
    x,
    y,
    color: st.color,
    glow: st.glow,
    life: 1,
    scale: 0.45,
  });
  if (juice.praises.length > 3) juice.praises.shift();
}

export function getPraiseByTier(tier: number, isVi: boolean): { text: string; tone: 'gold' | 'lightning' | 'fire' | 'emerald' } {
  if (tier >= 5) return { text: isVi ? 'HUYỀN THOẠI!!' : 'LEGENDARY!!', tone: 'lightning' };
  if (tier === 4) return { text: isVi ? 'KHÔNG THỂ TIN NỔI!' : 'UNBELIEVABLE!', tone: 'fire' };
  if (tier === 3) return { text: isVi ? 'ĐỈNH CAO!!' : 'AMAZING!!', tone: 'gold' };
  if (tier === 2) return { text: isVi ? 'XUẤT SẮC!' : 'EXCELLENT!', tone: 'emerald' };
  return { text: isVi ? 'TUYỆT VỜI!' : 'GREAT!', tone: 'gold' };
}

export function stepJuice(juice: JuiceState, w: number, h: number) {
  // Chill drifting bokeh
  for (const b of juice.bokeh) {
    b.x += b.vx + Math.sin(b.phase) * 0.12;
    b.y += b.vy;
    b.phase += 0.018;
    if (b.y < -b.r * 2) {
      b.y = h + b.r * 2;
      b.x = Math.random() * w;
    }
    if (b.x < -b.r * 2) b.x = w + b.r * 2;
    if (b.x > w + b.r * 2) b.x = -b.r * 2;
  }

  // Lightning decay
  for (const bolt of juice.bolts) {
    bolt.life -= 0.065;
  }
  juice.bolts = juice.bolts.filter((b) => b.life > 0);

  // Shockwaves
  for (const sw of juice.shockwaves) {
    sw.radius += (sw.maxRadius - sw.radius) * 0.22;
    sw.life -= 0.048;
  }
  juice.shockwaves = juice.shockwaves.filter((s) => s.life > 0);

  // Embers
  for (const e of juice.embers) {
    e.x += e.vx;
    e.y += e.vy;
    if (e.kind !== 'smoke') {
      e.vy += 0.18;
      e.vx *= 0.97;
    } else {
      e.size += 0.35;
    }
    e.life -= e.decay;
  }
  juice.embers = juice.embers.filter((e) => e.life > 0);

  // Praises
  for (const p of juice.praises) {
    p.scale += (1.06 - p.scale) * 0.22;
    p.y -= 0.65;
    p.life -= 0.018;
  }
  juice.praises = juice.praises.filter((p) => p.life > 0);

  if (juice.flashAlpha > 0) juice.flashAlpha = Math.max(0, juice.flashAlpha - 0.045);
  if (juice.shakeTrauma > 0) juice.shakeTrauma *= 0.85;
  if (juice.shakeTrauma < 0.25) juice.shakeTrauma = 0;
}

export function applyJuiceShake(ctx: CanvasRenderingContext2D, juice: JuiceState, w: number, h: number) {
  if (juice.shakeTrauma <= 0.25) return;
  const dx = (Math.random() - 0.5) * juice.shakeTrauma * 1.4;
  const dy = (Math.random() - 0.5) * juice.shakeTrauma * 1.4;
  const rot = (Math.random() - 0.5) * (juice.shakeTrauma * 0.0022);
  ctx.translate(w / 2 + dx, h / 2 + dy);
  ctx.rotate(rot);
  ctx.translate(-w / 2, -h / 2);
}

export function drawChillAtmosphere(ctx: CanvasRenderingContext2D, juice: JuiceState, w: number, h: number) {
  // Soft warm highland roastery spotlight + floating golden bokeh dust
  ctx.save();
  const spot = ctx.createRadialGradient(w * 0.5, h * 0.28, 20, w * 0.5, h * 0.45, Math.max(w, h) * 0.78);
  spot.addColorStop(0, 'rgba(198, 166, 103, 0.09)');
  spot.addColorStop(0.6, 'rgba(16, 185, 129, 0.03)');
  spot.addColorStop(1, 'rgba(2, 10, 6, 0.32)');
  ctx.fillStyle = spot;
  ctx.fillRect(0, 0, w, h);

  for (const b of juice.bokeh) {
    const twinkle = 0.6 + Math.sin(b.phase) * 0.4;
    ctx.globalAlpha = b.alpha * twinkle;
    const g = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r);
    g.addColorStop(0, b.hue);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawJuiceOverlay(ctx: CanvasRenderingContext2D, juice: JuiceState, w: number, h: number) {
  ctx.save();

  // Expanding bomb shockwave rings
  for (const sw of juice.shockwaves) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, sw.life);
    ctx.strokeStyle = sw.color;
    ctx.shadowColor = sw.color;
    ctx.shadowBlur = 14;
    ctx.lineWidth = Math.max(1, sw.lineWidth * sw.life);
    ctx.beginPath();
    ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Fiery embers, smoke & starbursts
  for (const e of juice.embers) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, e.life);
    ctx.fillStyle = e.color;
    if (e.kind === 'star') {
      ctx.translate(e.x, e.y);
      const s = e.size * 1.4;
      ctx.beginPath();
      ctx.moveTo(0, -s);
      ctx.lineTo(s * 0.3, -s * 0.3);
      ctx.lineTo(s, 0);
      ctx.lineTo(s * 0.3, s * 0.3);
      ctx.lineTo(0, s);
      ctx.lineTo(-s * 0.3, s * 0.3);
      ctx.lineTo(-s, 0);
      ctx.lineTo(-s * 0.3, -s * 0.3);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Electric forked lightning bolts
  for (const bolt of juice.bolts) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, bolt.life);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    // Outer plasma glow
    ctx.strokeStyle = bolt.color;
    ctx.shadowColor = bolt.color;
    ctx.shadowBlur = 18;
    ctx.lineWidth = bolt.width * 2.1;
    ctx.beginPath();
    bolt.points.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
    ctx.stroke();
    // White-hot inner filament
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = bolt.width * 0.72;
    ctx.stroke();

    // Sub-branches
    for (const br of bolt.branches) {
      ctx.strokeStyle = bolt.color;
      ctx.lineWidth = bolt.width * 0.85;
      ctx.beginPath();
      br.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
      ctx.stroke();
    }
    ctx.restore();
  }

  // Kinetic Praise Callout Banners
  for (const p of juice.praises) {
    ctx.save();
    const fade = p.life < 0.25 ? p.life / 0.25 : 1;
    ctx.globalAlpha = Math.max(0, fade);
    ctx.translate(p.x, p.y);
    ctx.scale(p.scale, p.scale);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 22px sans-serif';
    ctx.shadowColor = p.glow;
    ctx.shadowBlur = 18;
    ctx.lineWidth = 4.5;
    ctx.strokeStyle = 'rgba(4, 18, 12, 0.92)';
    ctx.strokeText(p.text, 0, 0);
    ctx.fillStyle = p.color;
    ctx.fillText(p.text, 0, 0);
    if (p.subtext) {
      ctx.shadowBlur = 8;
      ctx.font = '800 12px monospace';
      ctx.strokeText(p.subtext, 0, 22);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(p.subtext, 0, 22);
    }
    ctx.restore();
  }

  // Brief impact / lightning screen flash
  if (juice.flashAlpha > 0.01) {
    ctx.fillStyle = juice.flashColor;
    ctx.globalAlpha = juice.flashAlpha;
    ctx.fillRect(0, 0, w, h);
  }

  ctx.restore();
}
