// render.js — canvas painting for Stardrift Survey: parallax starfields, per-system nebulae,
// planets drawn by type (banded gas giants, glowing lava cracks, sparkling ice, ocean glints,
// cratered barrens, crystal shards), the survey ship and the Return Gate.

import { mulberry32, range } from './rng.js';

// makeStars builds one parallax layer of stars in a tile that wraps around the camera.
export function makeStars(seed, count, size) {
  const rng = mulberry32(seed);
  const stars = [];
  for (let i = 0; i < count; i++) {
    stars.push({
      x: rng() * 1600,
      y: rng() * 1200,
      r: range(rng, 0.5, size),
      tw: range(rng, 0, Math.PI * 2),
      warm: rng() < 0.22,
    });
  }
  return stars;
}

export function drawStarLayer(ctx, stars, camX, camY, w, h, t, depth) {
  const tileW = 1600;
  const tileH = 1200;
  const ox = ((-camX * depth) % tileW + tileW) % tileW;
  const oy = ((-camY * depth) % tileH + tileH) % tileH;
  ctx.save();
  for (let tx = -1; tx <= Math.ceil(w / tileW); tx++) {
    for (let ty = -1; ty <= Math.ceil(h / tileH); ty++) {
      for (const s of stars) {
        const x = s.x + ox + tx * tileW;
        const y = s.y + oy + ty * tileH;
        if (x < -4 || y < -4 || x > w + 4 || y > h + 4) continue;
        const flicker = 0.72 + 0.28 * Math.sin(t * 1.7 + s.tw);
        ctx.globalAlpha = flicker;
        ctx.fillStyle = s.warm ? '#ffd9a0' : '#dfe9ff';
        ctx.beginPath();
        ctx.arc(x, y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.restore();
}

// drawNebula lays down the system's tinted gas clouds; positions are fixed per system seed.
export function drawNebula(ctx, hue, camX, camY, w, h, seed) {
  const rng = mulberry32(seed);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 5; i++) {
    const bx = rng() * 1500 - camX * 0.08;
    const by = rng() * 1000 - camY * 0.08;
    const br = range(rng, 260, 520);
    const g = ctx.createRadialGradient(bx, by, 0, bx, by, br);
    const hShift = (hue + Math.floor(i * 23)) % 360;
    g.addColorStop(0, `hsla(${hShift}, 78%, 52%, 0.13)`);
    g.addColorStop(0.55, `hsla(${hShift}, 82%, 40%, 0.06)`);
    g.addColorStop(1, 'hsla(0, 0%, 0%, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(bx - br, by - br, br * 2, br * 2);
  }
  ctx.restore();
}

const TYPE_BASE = {
  gas: ['#e8b06a', '#c97e4e'],
  lava: ['#4a2320', '#2a1214'],
  ice: ['#cfe8f4', '#8fb8d8'],
  ocean: ['#3f8fd2', '#17456e'],
  barren: ['#9a8d7a', '#5d5344'],
  crystal: ['#7a5fd0', '#3c2a72'],
};

// planetDecor precomputes the fixed surface features of a planet from its decor seed.
export function planetDecor(planet) {
  if (planet._decor) return planet._decor;
  const rng = mulberry32(planet.decorSeed);
  const decor = { craters: [], bands: [], cracks: [], sparkles: [], shards: [], clouds: [] };
  for (let i = 0; i < 7; i++) {
    decor.craters.push({ a: rng() * Math.PI * 2, d: rng() * 0.62, r: range(rng, 0.08, 0.2) });
  }
  for (let i = 0; i < 6; i++) {
    decor.bands.push({ y: -0.75 + i * 0.3 + range(rng, -0.05, 0.05), h: range(rng, 0.1, 0.2), tone: rng() });
  }
  for (let i = 0; i < 5; i++) {
    const pts = [];
    let a = rng() * Math.PI * 2;
    let d = range(rng, 0.1, 0.5);
    for (let j = 0; j < 4; j++) {
      pts.push({ a, d });
      a += range(rng, -0.5, 0.5);
      d = Math.min(0.85, d + range(rng, 0.05, 0.2));
    }
    decor.cracks.push(pts);
  }
  for (let i = 0; i < 16; i++) {
    decor.sparkles.push({ a: rng() * Math.PI * 2, d: rng() * 0.8, p: rng() * Math.PI * 2 });
  }
  for (let i = 0; i < 7; i++) {
    decor.shards.push({ a: rng() * Math.PI * 2, d: rng() * 0.55, s: range(rng, 0.14, 0.3), rot: rng() * Math.PI });
  }
  for (let i = 0; i < 4; i++) {
    decor.clouds.push({ a: rng() * Math.PI * 2, d: rng() * 0.6, w: range(rng, 0.3, 0.55) });
  }
  planet._decor = decor;
  return decor;
}

export function drawPlanet(ctx, planet, x, y, t) {
  const r = planet.radius;
  const decor = planetDecor(planet);
  const [light, dark] = TYPE_BASE[planet.type];
  ctx.save();
  ctx.translate(x, y);

  // Atmosphere halo.
  const halo = ctx.createRadialGradient(0, 0, r * 0.9, 0, 0, r * 1.5);
  halo.addColorStop(0, 'rgba(140,180,255,0.16)');
  halo.addColorStop(1, 'rgba(140,180,255,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.5, 0, Math.PI * 2);
  ctx.fill();

  if (planet.ring) {
    ctx.save();
    ctx.rotate(-0.32);
    ctx.scale(1, 0.34);
    ctx.strokeStyle = 'rgba(226,204,160,0.5)';
    ctx.lineWidth = r * 0.16;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.55, Math.PI * 0.08, Math.PI * 0.92);
    ctx.stroke();
    ctx.restore();
  }

  // Body with a fixed light direction (upper left).
  const body = ctx.createRadialGradient(-r * 0.4, -r * 0.45, r * 0.15, 0, 0, r * 1.05);
  body.addColorStop(0, light);
  body.addColorStop(1, dark);
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.clip();
  if (planet.type === 'gas') {
    for (const band of decor.bands) {
      ctx.fillStyle = band.tone > 0.5 ? 'rgba(255,230,190,0.27)' : 'rgba(120,60,30,0.27)';
      ctx.fillRect(-r, band.y * r, r * 2, band.h * r);
    }
    ctx.fillStyle = 'rgba(255,120,70,0.35)';
    ctx.beginPath();
    ctx.ellipse(r * 0.25, r * 0.2, r * 0.22, r * 0.13, 0.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (planet.type === 'lava') {
    ctx.strokeStyle = 'rgba(255,110,40,0.85)';
    ctx.lineWidth = Math.max(1.4, r * 0.045);
    ctx.shadowColor = 'rgba(255,90,30,0.9)';
    ctx.shadowBlur = 8;
    for (const crack of decor.cracks) {
      ctx.beginPath();
      crack.forEach((pt, i) => {
        const px = Math.cos(pt.a) * pt.d * r;
        const py = Math.sin(pt.a) * pt.d * r;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      });
      ctx.stroke();
    }
    ctx.shadowBlur = 0;
  } else if (planet.type === 'ice') {
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    for (const s of decor.sparkles) {
      const tw = 0.5 + 0.5 * Math.sin(t * 2 + s.p);
      ctx.globalAlpha = 0.25 + tw * 0.5;
      ctx.fillRect(Math.cos(s.a) * s.d * r - 1, Math.sin(s.a) * s.d * r - 1, 2.2, 2.2);
    }
    ctx.globalAlpha = 1;
  } else if (planet.type === 'ocean') {
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    for (const c of decor.clouds) {
      ctx.beginPath();
      ctx.ellipse(Math.cos(c.a) * c.d * r, Math.sin(c.a) * c.d * r, c.w * r, c.w * r * 0.32, c.a, 0, Math.PI * 2);
      ctx.fill();
    }
    const glint = ctx.createRadialGradient(-r * 0.38, -r * 0.42, 0, -r * 0.38, -r * 0.42, r * 0.5);
    glint.addColorStop(0, 'rgba(255,255,255,0.55)');
    glint.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glint;
    ctx.fillRect(-r, -r, r * 2, r * 2);
  } else if (planet.type === 'barren') {
    for (const c of decor.craters) {
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.beginPath();
      ctx.arc(Math.cos(c.a) * c.d * r, Math.sin(c.a) * c.d * r, c.r * r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,240,210,0.18)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  } else if (planet.type === 'crystal') {
    for (const s of decor.shards) {
      ctx.save();
      ctx.translate(Math.cos(s.a) * s.d * r, Math.sin(s.a) * s.d * r);
      ctx.rotate(s.rot);
      ctx.fillStyle = 'rgba(196,168,255,0.75)';
      ctx.beginPath();
      ctx.moveTo(0, -s.s * r);
      ctx.lineTo(s.s * r * 0.4, s.s * r * 0.7);
      ctx.lineTo(-s.s * r * 0.4, s.s * r * 0.7);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }
  // Night-side shading to sell the sphere.
  const shade = ctx.createRadialGradient(-r * 0.5, -r * 0.5, r * 0.4, r * 0.35, r * 0.3, r * 1.35);
  shade.addColorStop(0, 'rgba(0,0,10,0)');
  shade.addColorStop(1, 'rgba(0,0,14,0.46)');
  ctx.fillStyle = shade;
  ctx.fillRect(-r, -r, r * 2, r * 2);
  ctx.restore();

  if (planet.ring) {
    ctx.save();
    ctx.rotate(-0.32);
    ctx.scale(1, 0.34);
    ctx.strokeStyle = 'rgba(226,204,160,0.65)';
    ctx.lineWidth = r * 0.16;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.55, Math.PI * 1.08, Math.PI * 1.92);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

// drawShip paints the survey ship pointing along `angle`, with a flickering drive flame.
export function drawShip(ctx, x, y, angle, thrust, t) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  if (thrust > 0) {
    const flame = 13 + thrust * 15 + Math.sin(t * 41) * 3.5;
    const fg = ctx.createLinearGradient(-10, 0, -10 - flame, 0);
    fg.addColorStop(0, 'rgba(160,225,255,0.95)');
    fg.addColorStop(0.4, 'rgba(80,160,255,0.7)');
    fg.addColorStop(1, 'rgba(60,80,255,0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(-10, -4.5);
    ctx.lineTo(-10 - flame, 0);
    ctx.lineTo(-10, 4.5);
    ctx.closePath();
    ctx.fill();
  }
  // Side pods.
  ctx.fillStyle = '#5d6f8e';
  ctx.fillRect(-9, -11, 13, 5);
  ctx.fillRect(-9, 6, 13, 5);
  ctx.fillStyle = '#8fa5c8';
  ctx.fillRect(-9, -11, 4, 5);
  ctx.fillRect(-9, 6, 4, 5);
  // Hull.
  const hull = ctx.createLinearGradient(0, -9, 0, 9);
  hull.addColorStop(0, '#e8eefb');
  hull.addColorStop(0.5, '#aebedd');
  hull.addColorStop(1, '#7787a8');
  ctx.fillStyle = hull;
  ctx.beginPath();
  ctx.moveTo(17, 0);
  ctx.lineTo(4, -7.5);
  ctx.lineTo(-10, -6);
  ctx.lineTo(-12, 0);
  ctx.lineTo(-10, 6);
  ctx.lineTo(4, 7.5);
  ctx.closePath();
  ctx.fill();
  // Survey gold stripe + cockpit.
  ctx.fillStyle = '#d9a83f';
  ctx.fillRect(-4, -1.4, 10, 2.8);
  ctx.fillStyle = '#bfe9ff';
  ctx.beginPath();
  ctx.arc(7.5, 0, 3.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// drawGate paints the Return Gate: a slowly turning ring of beacon segments.
export function drawGate(ctx, x, y, t, active) {
  ctx.save();
  ctx.translate(x, y);
  const R = 74;
  const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, R * 2.1);
  glow.addColorStop(0, active ? 'rgba(150,110,255,0.30)' : 'rgba(120,120,160,0.12)');
  glow.addColorStop(1, 'rgba(120,90,255,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(-R * 2.1, -R * 2.1, R * 4.2, R * 4.2);
  for (let ring = 0; ring < 2; ring++) {
    const rr = R - ring * 16;
    const dir = ring === 0 ? 1 : -1;
    for (let i = 0; i < 10; i++) {
      const a0 = t * 0.14 * dir + (i / 10) * Math.PI * 2;
      ctx.strokeStyle = active ? 'rgba(196,168,255,0.9)' : 'rgba(150,150,180,0.55)';
      ctx.lineWidth = 7 - ring * 2;
      ctx.beginPath();
      ctx.arc(0, 0, rr, a0, a0 + 0.42);
      ctx.stroke();
    }
  }
  ctx.fillStyle = active ? '#e6dcff' : '#9aa0b5';
  ctx.beginPath();
  ctx.arc(0, 0, 7 + Math.sin(t * 2.2) * 1.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
