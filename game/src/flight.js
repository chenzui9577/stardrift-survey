// flight.js — in-system flight for Stardrift Survey: inertial ship handling with damping and
// boost, a follow camera, orbit rings, the timing-based planet scan (hit the green window for
// a precision scan), thruster particles, edge markers and the Return Gate approach.

import { WORLD_SIZE } from './sector.js';
import { keys, pressed, thrustVector, boosting } from './input.js';
import { makeStars, drawStarLayer, drawNebula, drawPlanet, drawShip, drawGate } from './render.js';
import { sound } from './audio.js';

const VIEW_W = 1280;
const VIEW_H = 800;
const SCAN_TIME = 1.6;
const GREEN_FROM = 0.6;
const GREEN_TO = 0.8;

export class FlightScene {
  constructor(game) {
    this.game = game;
    this.starsFar = makeStars(7101, 150, 1.3);
    this.starsNear = makeStars(9202, 90, 2.1);
    this.ship = { x: 0, y: 0, vx: 0, vy: 0, angle: 0 };
    this.cam = { x: 0, y: 0 };
    this.particles = [];
    this.system = null;
    this.scan = null; // { planet, t, perfect }
    this.flash = 0; // warp-arrival flash, counts down from 1
    this.nearStarWarned = 0;
  }

  enter(system) {
    this.system = system;
    const cx = WORLD_SIZE / 2;
    const cy = WORLD_SIZE / 2;
    this.ship.x = cx - 980;
    this.ship.y = cy + 620;
    this.ship.vx = 120;
    this.ship.vy = -60;
    this.ship.angle = Math.atan2(this.ship.vy, this.ship.vx);
    this.particles = [];
    this.scan = null;
    this.flash = 1;
    this.centerCamera(1);
  }

  centerCamera(snap = 0) {
    const tx = clamp(this.ship.x - VIEW_W / 2, 0, WORLD_SIZE - VIEW_W);
    const ty = clamp(this.ship.y - VIEW_H / 2, 0, WORLD_SIZE - VIEW_H);
    if (snap) {
      this.cam.x = tx;
      this.cam.y = ty;
    } else {
      this.cam.x += (tx - this.cam.x) * 0.08;
      this.cam.y += (ty - this.cam.y) * 0.08;
    }
  }

  nearestPlanet(maxDist) {
    let best = null;
    let bestD = Infinity;
    for (const p of this.system.planets) {
      const d = Math.hypot(p.x - this.ship.x, p.y - this.ship.y) - p.radius;
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return bestD <= maxDist ? { planet: best, dist: bestD } : null;
  }

  update(dt) {
    const game = this.game;
    const state = game.state;
    if (this.flash > 0) this.flash = Math.max(0, this.flash - dt * 1.4);

    // --- flight model: thrust, damping, boost -------------------------------
    const thrust = thrustVector();
    const wantBoost = boosting() && state.fuel > 0 && (thrust.x !== 0 || thrust.y !== 0);
    const accel = wantBoost ? 430 : 265;
    this.ship.vx += thrust.x * accel * dt;
    this.ship.vy += thrust.y * accel * dt;
    const damp = Math.exp(-dt * (thrust.x || thrust.y ? 0.55 : 1.5));
    this.ship.vx *= damp;
    this.ship.vy *= damp;
    const speed = Math.hypot(this.ship.vx, this.ship.vy);
    const maxSpeed = wantBoost ? 395 : 245;
    if (speed > maxSpeed) {
      this.ship.vx = (this.ship.vx / speed) * maxSpeed;
      this.ship.vy = (this.ship.vy / speed) * maxSpeed;
    }
    if (wantBoost) state.fuel = Math.max(0, state.fuel - 2.1 * dt);
    if (speed > 12) this.ship.angle = Math.atan2(this.ship.vy, this.ship.vx);
    this.ship.x = clamp(this.ship.x + this.ship.vx * dt, 24, WORLD_SIZE - 24);
    this.ship.y = clamp(this.ship.y + this.ship.vy * dt, 24, WORLD_SIZE - 24);
    sound.engine(true, Math.min(1, speed / 380));

    // Thruster particles.
    if ((thrust.x || thrust.y) && speed > 30) {
      const back = this.ship.angle + Math.PI;
      this.particles.push({
        x: this.ship.x + Math.cos(back) * 13,
        y: this.ship.y + Math.sin(back) * 13,
        vx: Math.cos(back) * 60 + rand(-16, 16),
        vy: Math.sin(back) * 60 + rand(-16, 16),
        life: rand(0.3, 0.62),
        age: 0,
        hue: wantBoost ? 265 : 205,
      });
    }
    for (const pt of this.particles) {
      pt.age += dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
    }
    this.particles = this.particles.filter((pt) => pt.age < pt.life);

    // --- star corona and planet bodies --------------------------------------
    const cx = WORLD_SIZE / 2;
    const cy = WORLD_SIZE / 2;
    const starD = Math.hypot(this.ship.x - cx, this.ship.y - cy);
    const corona = this.system.starRadius + 105;
    if (starD < corona) {
      state.hull -= 7 * dt;
      this.nearStarWarned -= dt;
      if (this.nearStarWarned <= 0) {
        this.nearStarWarned = 2.6;
        game.setPrompt('⚠ 正在穿过恒星日冕层，船体受热损伤');
        sound.alarm();
      }
      if (state.hull <= 0) game.endRun('destroyed');
    }
    if (starD < this.system.starRadius + 16) {
      const push = Math.atan2(this.ship.y - cy, this.ship.x - cx);
      this.ship.x = cx + Math.cos(push) * (this.system.starRadius + 16);
      this.ship.y = cy + Math.sin(push) * (this.system.starRadius + 16);
    }
    for (const p of this.system.planets) {
      const d = Math.hypot(p.x - this.ship.x, p.y - this.ship.y);
      if (d < p.radius + 14 && d > 0.01) {
        const push = Math.atan2(this.ship.y - p.y, this.ship.x - p.x);
        this.ship.x = p.x + Math.cos(push) * (p.radius + 14);
        this.ship.y = p.y + Math.sin(push) * (p.radius + 14);
        const impact = Math.hypot(this.ship.vx, this.ship.vy);
        if (impact > 190) {
          state.hull -= 3;
          sound.alarm();
          game.log.add('hazard', `以 ${Math.round(impact)} 的速度擦过${p.name}的大气层，船体轻微受损。`);
          game.refreshHud();
          if (state.hull <= 0) game.endRun('destroyed');
        }
        this.ship.vx *= 0.4;
        this.ship.vy *= 0.4;
      }
    }

    // --- scanning ------------------------------------------------------------
    const near = this.nearestPlanet(120);
    if (this.scan) {
      const p = this.scan.planet;
      const d = Math.hypot(p.x - this.ship.x, p.y - this.ship.y) - p.radius;
      if (d > 175) {
        this.scan = null;
        game.setPrompt(null);
      } else {
        if (!game.freezeScan) this.scan.t += dt / SCAN_TIME;
        const prog = this.scan.t;
        if (pressed.has('KeyE') && prog >= GREEN_FROM && prog <= GREEN_TO && !this.scan.perfect) {
          this.scan.perfect = true;
          sound.scanPerfect();
        }
        if (prog >= 1) {
          const perfect = this.scan.perfect;
          this.scan = null;
          game.setPrompt(null);
          game.applyDiscovery(p, perfect);
        }
      }
    } else if (near && !near.planet.scanned) {
      game.setPrompt(`按 E 扫描 ${near.planet.name}（${near.planet.typeLabel}）— 扫过绿色区时再按一次 E 可精密扫描`);
      if (pressed.has('KeyE')) {
        this.scan = { planet: near.planet, t: 0, perfect: false };
        sound.scanStart();
      }
    } else if (this.system.gate) {
      const gd = Math.hypot(this.ship.x - cx, this.ship.y - cy);
      if (gd < 150) {
        game.setPrompt('按 E 激活归航之门 — 回家');
        if (pressed.has('KeyE')) game.winRun();
      } else {
        game.setPrompt(null);
      }
    } else if (near && near.planet.scanned) {
      game.setPrompt(`${near.planet.name} 已测绘 · 按 M 打开星图跃迁`);
    } else {
      game.setPrompt(null);
    }

    if (pressed.has('KeyM') && !this.system.gate) {
      game.openMap();
    }
    this.centerCamera(0);
  }

  draw(ctx, t) {
    const sys = this.system;
    const camX = this.cam.x;
    const camY = this.cam.y;

    const bg = ctx.createLinearGradient(0, 0, 0, VIEW_H);
    bg.addColorStop(0, '#070b1d');
    bg.addColorStop(0.6, '#0a1030');
    bg.addColorStop(1, '#0d0a26');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    drawNebula(ctx, sys.hue, camX, camY, VIEW_W, VIEW_H, sys.id * 977 + 13);
    drawStarLayer(ctx, this.starsFar, camX, camY, VIEW_W, VIEW_H, t, 0.16);
    drawStarLayer(ctx, this.starsNear, camX, camY, VIEW_W, VIEW_H, t, 0.38);

    ctx.save();
    ctx.translate(-camX, -camY);
    const cx = WORLD_SIZE / 2;
    const cy = WORLD_SIZE / 2;

    // Orbit rings.
    ctx.strokeStyle = 'rgba(140,170,255,0.10)';
    ctx.lineWidth = 1;
    for (const p of sys.planets) {
      ctx.beginPath();
      ctx.arc(cx, cy, p.orbit, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (sys.gate) {
      drawGate(ctx, cx, cy, t, true);
    } else {
      drawStar(ctx, sys, cx, cy, t);
    }

    for (const p of sys.planets) {
      drawPlanet(ctx, p, p.x, p.y, t);
      drawPlanetLabel(ctx, p, t);
    }

    // Scan effects.
    if (this.scan) {
      const p = this.scan.planet;
      const prog = this.scan.t;
      for (let i = 0; i < 3; i++) {
        const rr = ((t * 130 + i * 60) % 190);
        ctx.strokeStyle = `rgba(110,230,255,${0.5 * (1 - rr / 190)})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(this.ship.x, this.ship.y, rr, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(20,30,50,0.85)';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius + 16, -Math.PI / 2, Math.PI * 1.5);
      ctx.stroke();
      ctx.strokeStyle = '#6ee7ff';
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius + 16, -Math.PI / 2, -Math.PI / 2 + prog * Math.PI * 2);
      ctx.stroke();
      drawScanGauge(ctx, p, prog);
    }

    // Particles under the ship.
    for (const pt of this.particles) {
      const k = 1 - pt.age / pt.life;
      ctx.fillStyle = `hsla(${pt.hue}, 95%, 68%, ${k * 0.75})`;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 2.6 * k + 0.6, 0, Math.PI * 2);
      ctx.fill();
    }

    drawShip(ctx, this.ship.x, this.ship.y, this.ship.angle, Math.min(1, Math.hypot(this.ship.vx, this.ship.vy) / 240), t);
    ctx.restore();

    drawEdgeMarkers(ctx, this);
    if (this.flash > 0) {
      ctx.fillStyle = `rgba(190,220,255,${this.flash * 0.55})`;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    }
  }
}

function drawStar(ctx, sys, x, y, t) {
  const r = sys.starRadius;
  const hue = sys.hue;
  const glow = ctx.createRadialGradient(x, y, 0, x, y, r * 3.4);
  glow.addColorStop(0, `hsla(${hue}, 95%, 68%, 0.5)`);
  glow.addColorStop(0.35, `hsla(${hue}, 90%, 55%, 0.16)`);
  glow.addColorStop(1, 'hsla(0, 0%, 0%, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x - r * 3.4, y - r * 3.4, r * 6.8, r * 6.8);
  const body = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
  body.addColorStop(0, '#fff6dd');
  body.addColorStop(0.55, `hsl(${hue}, 92%, 62%)`);
  body.addColorStop(1, `hsl(${hue}, 85%, 42%)`);
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(x, y, r + Math.sin(t * 1.3) * 1.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(230,238,255,0.85)';
  ctx.font = '600 15px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${sys.short} · ${sys.starClass}`, x, y - r - 34);
}

function drawPlanetLabel(ctx, p, t) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = '600 14px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillStyle = p.scanned ? 'rgba(160,220,190,0.9)' : 'rgba(214,228,255,0.92)';
  ctx.fillText(p.scanned ? `${p.name} ✓` : p.name, p.x, p.y - p.radius - 14);
  ctx.font = '11px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillStyle = 'rgba(160,180,220,0.75)';
  ctx.fillText(p.typeLabel, p.x, p.y + p.radius + 20);
  ctx.restore();
}

// The timing gauge shown over a planet being scanned: sweep the marker, tap E in the green.
function drawScanGauge(ctx, p, prog) {
  const w = 150;
  const x = p.x - w / 2;
  const y = p.y - p.radius - 58;
  ctx.save();
  ctx.fillStyle = 'rgba(8,14,30,0.82)';
  ctx.strokeStyle = 'rgba(120,180,255,0.5)';
  ctx.lineWidth = 1;
  roundRect(ctx, x, y, w, 16, 8);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(64,220,150,0.85)';
  ctx.fillRect(x + w * GREEN_FROM, y + 2, w * (GREEN_TO - GREEN_FROM), 12);
  ctx.fillStyle = '#6ee7ff';
  ctx.fillRect(x + 2, y + 2, (w - 4) * Math.min(1, prog), 12);
  const mx = x + w * prog;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(mx - 1.5, y - 4, 3, 24);
  ctx.font = '11px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(220,235,255,0.95)';
  ctx.fillText('扫描中 — 绿区按 E 精密扫描', p.x, y - 8);
  ctx.restore();
}

// Edge markers point toward unscanned planets (and the gate) that sit off-screen.
function drawEdgeMarkers(ctx, scene) {
  const camX = scene.cam.x;
  const camY = scene.cam.y;
  const targets = scene.system.gate
    ? [{ x: WORLD_SIZE / 2, y: WORLD_SIZE / 2, name: '归航之门', done: false }]
    : scene.system.planets.filter((p) => !p.scanned).map((p) => ({ x: p.x, y: p.y, name: p.name, done: false }));
  ctx.save();
  ctx.font = '11px "PingFang SC", "Microsoft YaHei", sans-serif';
  for (const tg of targets) {
    const sx = tg.x - camX;
    const sy = tg.y - camY;
    if (sx > -30 && sx < VIEW_W + 30 && sy > -30 && sy < VIEW_H + 30) continue;
    const cxp = VIEW_W / 2;
    const cyp = VIEW_H / 2;
    const ang = Math.atan2(sy - cyp, sx - cxp);
    const ex = clamp(sx, 40, VIEW_W - 40);
    const ey = clamp(sy, 92, VIEW_H - 38);
    ctx.save();
    ctx.translate(ex, ey);
    ctx.rotate(ang);
    ctx.fillStyle = 'rgba(110,231,255,0.85)';
    ctx.beginPath();
    ctx.moveTo(9, 0);
    ctx.lineTo(-6, -6);
    ctx.lineTo(-6, 6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = 'rgba(190,220,255,0.8)';
    ctx.textAlign = 'center';
    const dist = Math.round(Math.hypot(tg.x - scene.ship.x, tg.y - scene.ship.y));
    ctx.fillText(`${tg.name} ${dist}`, clamp(ex, 52, VIEW_W - 52), ey + 22);
  }
  ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function rand(min, max) {
  return min + Math.random() * (max - min);
}
