// shots.js — deterministic screenshot scenes for Stardrift Survey: ?shot=map|flight|scan|end
// arranges a real mid-run game state (fixed seed) so the storefront screenshots show actual
// gameplay — the chart, a flight past a ringed giant, a scan in progress, the settlement.

import { WORLD_SIZE } from './sector.js';

const SHOT_SEED = 20261204;

function markScanned(game, planet) {
  planet.scanned = true;
  const d = planet.discovery;
  if (d.cores) game.state.cores += d.cores;
  if (d.kind === 'fragment') game.state.fragments += 1;
  if (d.kind === 'fuel') game.state.fuel = Math.min(game.state.fuelMax, game.state.fuel + d.fuel);
}

function setupMap(game) {
  game.start(SHOT_SEED);
  const systems = game.sector.systems;
  for (const p of systems[0].planets) markScanned(game, p);
  markScanned(game, systems[1].planets[0]);
  markScanned(game, systems[1].planets[1]);
  const fragHost = systems.find((s) => s.planets.some((p) => p.discovery.kind === 'fragment'));
  const frag = fragHost.planets.find((p) => p.discovery.kind === 'fragment');
  markScanned(game, frag);
  fragHost.visited = true;
  game.state.fuel = 64;
  game.log.add('cache', `${systems[0].name}全部行星测绘完毕，扇区档案奖励 +5 核心。`);
  game.log.add('fragment', '信标碎片的纹路亮了起来，它在指向扇区深处。');
  game.refreshHud();
  game.renderLog();
  game.openMap();
  const target = systems[4];
  game.starmap.selected = target;
  game.showSystemInfo(target);
}

function setupFlight(game) {
  game.start(SHOT_SEED);
  const host = game.sector.systems.find((s) => s.planets.some((p) => p.ring));
  const giant = host.planets.find((p) => p.ring);
  game.current = host;
  host.visited = true;
  game.flight.enter(host);
  const ship = game.flight.ship;
  ship.x = giant.x - giant.radius - 168;
  ship.y = giant.y + 96;
  ship.vx = 120;
  ship.vy = -34;
  ship.angle = Math.atan2(ship.vy, ship.vx);
  for (let i = 0; i < 14; i++) {
    game.flight.particles.push({
      x: ship.x - 16 - i * 7,
      y: ship.y + 4 + Math.sin(i * 1.3) * 3,
      vx: -40, vy: 0,
      life: 0.7, age: i * 0.045, hue: 205,
    });
  }
  game.flight.flash = 0.18;
  game.flight.centerCamera(1);
  game.log.add('warp', `跃迁完成，抵达 ${host.name}。先去看看那颗带环的大家伙。`);
  game.state.fuel = 78;
  game.refreshHud();
  game.renderLog();
}

function setupScan(game) {
  game.start(SHOT_SEED);
  // Stage the scan at a ringed gas giant: the biggest, most photogenic target in the sector.
  const sys = game.sector.systems.find((s) => s.planets.some((p) => p.ring)) || game.current;
  const target = sys.planets.find((p) => p.ring) || sys.planets[0];
  const first = sys.planets.find((p) => p !== target) || target;
  game.current = sys;
  sys.visited = true;
  game.flight.enter(sys);
  markScanned(game, first);
  game.log.add('cache', `在${first.name}的同步轨道上找到一枚前代测绘队的数据核心，密封完好。`);
  const ship = game.flight.ship;
  ship.x = target.x - target.radius - 74;
  ship.y = target.y + 18;
  ship.vx = 0;
  ship.vy = 0;
  ship.angle = 0.12;
  game.freezeScan = true; // hold the sweep mid-scan so the scene shows the timing gauge
  game.flight.scan = { planet: target, t: 0.45, perfect: false };
  game.flight.flash = 0;
  game.flight.centerCamera(1);
  game.state.cores += 12;
  game.state.fuel = 86;
  game.refreshHud();
  game.renderLog();
}

function setupEnd(game) {
  game.start(SHOT_SEED);
  let scanned = 0;
  for (const sys of game.sector.systems) {
    for (const p of sys.planets) {
      if (scanned >= 14) break;
      markScanned(game, p);
      scanned += 1;
    }
  }
  game.state.fragments = 3;
  game.state.cores = 148;
  game.state.fuel = 23;
  game.state.hull = 72;
  game.warpCount = 7;
  game.log.add('fragment', '三块信标碎片拼成完整的星图：归航之门就在扇区边缘，等我们回家。');
  game.winRun();
}

export function setupShot(game, name) {
  const scenes = { map: setupMap, flight: setupFlight, scan: setupScan, end: setupEnd };
  const scene = scenes[name] || setupFlight;
  scene(game);
  window.__shotReady = true;
}
