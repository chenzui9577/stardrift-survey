// main.js — game orchestration for Stardrift Survey: owns the run state (fuel, hull, cores,
// fragments), the screen machine (title → flight ⇄ star map → settlement), warp events,
// discovery resolution, the captain's log and the end-of-voyage grading.

import { generateSector, warpCost, totalPlanets, chartedPlanets, WORLD_SIZE } from './sector.js';
import { mulberry32, hashSeed } from './rng.js';
import { DISCOVERY_LINES, TYPE_FLAVOUR, WARP_EVENTS, line } from './names.js';
import { initInput, pressed, endFrame } from './input.js';
import { FlightScene } from './flight.js';
import { StarMap } from './starmap.js';
import { Logbook } from './logbook.js';
import { Hud } from './hud.js';
import { sound } from './audio.js';
import { setupShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const $ = (id) => document.getElementById(id);

class Game {
  constructor() {
    this.screen = 'title'; // title | flight | map | over
    this.paused = false;
    this.sector = null;
    this.current = null;
    this.state = null;
    this.log = new Logbook();
    this.hud = new Hud(document.body);
    this.flight = new FlightScene(this);
    this.starmap = new StarMap(this);
    this.warpCount = 0;
    this.best = Number(localStorage.getItem('stardrift.best') || 0);
    $('best-score').textContent = this.best > 0 ? `最佳成绩 ${this.best}` : '尚无航行记录';
    this.wireUi();
  }

  wireUi() {
    $('start-btn').addEventListener('click', () => {
      sound.init();
      sound.click();
      this.start((Date.now() % 2147483646) + 1);
    });
    $('again-btn').addEventListener('click', () => {
      sound.init();
      sound.click();
      this.start((Date.now() % 2147483646) + 1);
    });
    $('warp-btn').addEventListener('click', () => {
      if (this.starmap.selected) this.warpTo(this.starmap.selected);
    });
    $('map-close-btn').addEventListener('click', () => this.closeMap());
    $('btn-map').addEventListener('click', () => {
      if (this.screen === 'flight' && !this.current.gate) this.openMap();
      else if (this.screen === 'map') this.closeMap();
    });
    $('btn-pause').addEventListener('click', () => this.togglePause());
    $('btn-sound').addEventListener('click', (ev) => {
      sound.init();
      sound.setMuted(!sound.muted);
      ev.currentTarget.textContent = sound.muted ? '🔇' : '🔊';
    });
  }

  start(seed) {
    this.sector = generateSector(seed);
    this.current = this.sector.systems[0];
    this.state = {
      fuel: 100, fuelMax: 100,
      hull: 100, hullMax: 100,
      cores: 0, fragments: 0,
      seed,
    };
    this.log = new Logbook();
    this.warpCount = 0;
    this.paused = false;
    this.log.add('start', '测绘船「拾星号」离开船坞。第玖扇区的星图还是一片空白，等我们一笔一笔把它画出来。');
    this.log.add('start', `首站 ${this.current.name}：先把家门口的星系测绘完，再谈远方。`);
    this.flight.enter(this.current);
    this.screen = 'flight';
    $('title-screen').classList.add('hidden');
    $('end-screen').classList.add('hidden');
    $('hud').classList.remove('hidden');
    $('log-panel').classList.remove('hidden');
    $('map-info').classList.add('hidden');
    this.refreshHud();
    this.renderLog();
  }

  refreshHud() {
    if (!this.state) return;
    const charted = `${chartedPlanets(this.sector)} / ${totalPlanets(this.sector)} 行星已测绘`;
    this.hud.update(this.state, this.current ? this.current.name : '', charted);
  }

  renderLog() {
    this.log.renderInto($('log-list'), 5);
  }

  setPrompt(text) {
    const el = $('prompt');
    if (text) {
      el.textContent = text;
      el.classList.add('show');
    } else {
      el.classList.remove('show');
    }
  }

  togglePause() {
    if (this.screen !== 'flight') return;
    this.paused = !this.paused;
    $('pause-overlay').classList.toggle('hidden', !this.paused);
    if (this.paused) sound.engine(false);
  }

  openMap() {
    // Stranding is judged here: no affordable route out and nothing left to find at home.
    const others = this.sector.systems.filter((s) => s.id !== this.current.id);
    const cheapest = Math.min(...others.map((s) => warpCost(this.current, s)));
    const homeOpen = this.current.planets.some((p) => !p.scanned);
    if (this.state.fuel < cheapest && !homeOpen) {
      this.endRun('stranded');
      return;
    }
    this.screen = 'map';
    this.starmap.selected = null;
    sound.engine(false);
    this.setPrompt(null);
    $('log-panel').classList.add('hidden');
    document.querySelector('.hud-left').style.visibility = 'hidden';
    $('map-info').classList.remove('hidden');
    $('map-info-body').innerHTML = `<p class="map-hint">点选一颗恒星查看航线与油耗，再按「跃迁」出发。<br>当前停泊：<b>${this.current.name}</b>（${this.current.starClass}）</p>`;
    $('warp-btn').disabled = true;
    $('warp-btn').textContent = '先选择目的地';
  }

  closeMap() {
    if (this.screen !== 'map') return;
    this.screen = 'flight';
    $('map-info').classList.add('hidden');
    $('log-panel').classList.remove('hidden');
    document.querySelector('.hud-left').style.visibility = '';
    sound.click();
  }

  showSystemInfo(sys) {
    const cost = warpCost(this.current, sys);
    const done = sys.planets.filter((p) => p.scanned).length;
    const afford = this.state.fuel >= cost;
    $('map-info-body').innerHTML = sys.gate
      ? `<h3>${sys.name}</h3><p>三块信标碎片共鸣所指的归途。跃迁由信标共鸣供能，<b>不消耗燃料</b>。</p>`
      : `<h3>${sys.name}</h3>
         <p>${sys.starClass} · 行星 ${sys.planets.length} 颗（已测绘 ${done}）</p>
         <p>跃迁耗燃料 <b class="${afford ? '' : 'bad'}">${cost}</b> · 当前燃料 ${Math.floor(this.state.fuel)}</p>
         ${sys.visited ? '<p>已造访过该星系。</p>' : '<p>未造访：星图上还没有它的行星记录。</p>'}`;
    const btn = $('warp-btn');
    btn.disabled = !afford;
    btn.textContent = sys.gate ? '跃迁 · 归航' : afford ? `跃迁（-${cost} 燃料）` : '燃料不足';
    sound.hover();
  }

  warpTo(sys) {
    const cost = warpCost(this.current, sys);
    if (this.state.fuel < cost) return;
    this.state.fuel -= cost;
    this.warpCount += 1;
    this.log.advance(0.7);
    const from = this.current;
    this.current = sys;
    sys.visited = true;
    this.screen = 'flight';
    $('map-info').classList.add('hidden');
    $('log-panel').classList.remove('hidden');
    document.querySelector('.hud-left').style.visibility = '';
    sound.warp();
    this.flight.enter(sys);

    // Arrival events come from a stream keyed to the warp counter, so a run stays reproducible.
    const rng = mulberry32(hashSeed(`${this.state.seed}:warp:${this.warpCount}`));
    const roll = rng();
    if (sys.gate) {
      this.log.add('fragment', '信标碎片的共鸣牵引着航线尽头——归航之门就在这个星系里，飞向它。');
    } else if (roll < 0.16) {
      this.state.hull = Math.max(1, this.state.hull - 8);
      this.log.add('hazard', WARP_EVENTS.storm);
      this.hud.showBanner('随机事件 · 太阳风暴', '船体 -8。导航日志已记录这次颠簸。');
      sound.alarm();
    } else if (roll < 0.34) {
      this.state.cores += 6;
      this.log.add('cache', WARP_EVENTS.signal);
      this.hud.showBanner('随机事件 · 漂流信标', '数据核心 +6。');
      sound.discover(false);
    } else if (roll < 0.46 && this.state.fragments < 3) {
      this.log.add('fragment', WARP_EVENTS.echo);
    } else {
      this.log.add('warp', WARP_EVENTS.quiet);
    }
    this.log.add('warp', `跃迁完成：${from.short} → ${sys.short}，耗燃料 ${cost}。`);
    this.refreshHud();
    this.renderLog();
  }

  applyDiscovery(planet, perfect) {
    const d = planet.discovery;
    planet.scanned = true;
    planet.perfect = perfect;
    this.log.advance(0.1);
    const rng = mulberry32(hashSeed(`${this.state.seed}:planet:${planet.id}`));
    const name = planet.name;
    let bannerTitle = '测绘完成';
    let bannerText = '';

    switch (d.kind) {
      case 'cache': {
        const gain = Math.round(d.cores * (perfect ? 1.5 : 1));
        this.state.cores += gain;
        bannerTitle = perfect ? '精密扫描 · 数据核心' : '发现 · 数据核心';
        bannerText = `数据核心 +${gain}`;
        this.log.add('cache', line(rng, DISCOVERY_LINES.cache, { name }));
        sound.discover(false);
        break;
      }
      case 'ruins': {
        const gain = Math.round(d.cores * (perfect ? 1.5 : 1));
        this.state.cores += gain;
        bannerTitle = perfect ? '精密扫描 · 远古遗迹' : '发现 · 远古遗迹';
        bannerText = `遗迹数据 +${gain} 核心`;
        this.log.add('ruins', line(rng, DISCOVERY_LINES.ruins, { name }));
        sound.discover(true);
        break;
      }
      case 'fuel': {
        const before = this.state.fuel;
        this.state.fuel = Math.min(this.state.fuelMax, this.state.fuel + d.fuel);
        bannerTitle = '发现 · 燃料晶体';
        bannerText = `燃料 +${Math.round(this.state.fuel - before)}`;
        this.log.add('fuel', line(rng, DISCOVERY_LINES.fuel, { name }));
        sound.discover(false);
        break;
      }
      case 'fragment': {
        this.state.fragments += 1;
        this.state.cores += d.cores;
        bannerTitle = `✦ 信标碎片 ${this.state.fragments} / 3`;
        bannerText = this.state.fragments >= 3
          ? '三块碎片共鸣合一——归航之门已标注在星图上（按 M 打开星图）'
          : '碎片的纹路亮了起来，它在指向什么地方。';
        this.log.add('fragment', line(rng, DISCOVERY_LINES.fragment, { name, n: this.state.fragments }));
        if (this.state.fragments >= 3) {
          this.log.add('fragment', '三块信标碎片拼成完整的星图：归航之门就在扇区边缘，等我们回家。');
        }
        sound.discover(true);
        break;
      }
      case 'hazard': {
        this.state.hull -= d.hull;
        this.state.cores += d.cores;
        bannerTitle = '⚠ 扫描惊动了危险';
        bannerText = `船体 -${d.hull} · 抢出数据 +${d.cores}`;
        this.log.add('hazard', line(rng, DISCOVERY_LINES.hazard, { name }));
        sound.alarm();
        break;
      }
      case 'derelict': {
        if (d.risk) {
          this.state.hull -= d.hull;
          bannerTitle = '漂流残骸 · 有惊无险';
          bannerText = `残骸结构崩塌，船体 -${d.hull}`;
          sound.alarm();
        } else {
          this.state.cores += d.cores;
          bannerTitle = '发现 · 漂流残骸';
          bannerText = `打捞物资折合数据核心 +${d.cores}`;
          sound.discover(false);
        }
        this.log.add('derelict', line(rng, DISCOVERY_LINES.derelict, { name }));
        break;
      }
      default: {
        this.state.cores += d.cores;
        bannerText = `例行测绘 +${d.cores} 核心`;
        this.log.add('empty', line(rng, DISCOVERY_LINES.empty, { name }));
        sound.discover(false);
      }
    }

    this.log.add('flavour', line(rng, TYPE_FLAVOUR[planet.type]));
    if (perfect && d.kind !== 'hazard') {
      this.log.add('cache', `对${name}的精密扫描拿到了教科书级的数据剖面。`);
    }
    const sysDone = this.current.planets.every((p) => p.scanned);
    if (sysDone) {
      this.state.cores += 5;
      this.log.add('cache', `${this.current.name}全部行星测绘完毕，扇区档案奖励 +5 核心。`);
    }
    this.hud.showBanner(bannerTitle, bannerText, d.kind === 'fragment' ? 4600 : 3200);
    this.refreshHud();
    this.renderLog();
    if (this.state.hull <= 0) this.endRun('destroyed');
  }

  score() {
    const s = this.state;
    return Math.round(
      s.cores
      + s.fragments * 40
      + chartedPlanets(this.sector) * 6,
    );
  }

  gradeFor(score, victory) {
    if (victory) {
      if (score >= 560) return 'S';
      if (score >= 450) return 'A';
      if (score >= 340) return 'B';
      return 'C';
    }
    if (score >= 380) return 'B';
    if (score >= 220) return 'C';
    return 'D';
  }

  endRun(kind) {
    if (this.screen === 'over') return;
    const victory = kind === 'victory';
    const finalScore = this.score() + (victory ? 120 + Math.round(this.state.hull) : 0);
    const grade = this.gradeFor(finalScore, victory);
    this.screen = 'over';
    sound.engine(false);
    if (victory) sound.discover(true);
    const titles = {
      victory: '远航归来 · 测绘完成',
      destroyed: '拾星号失联',
      stranded: '漂流者 · 燃料耗尽',
    };
    const remarks = {
      victory: '信标在身后缓缓熄灭，星图在面前徐徐展开——这一片星区，从此有了名字。',
      destroyed: '最后一段遥测停在失联坐标上。扇区档案会替拾星号记住它到过的地方。',
      stranded: '燃料见底，拾星号熄火漂流。但测绘数据已经发回去了：这趟远航不算白来。',
    };
    this.log.add(victory ? 'fragment' : 'hazard', remarks[kind]);
    $('end-grade').textContent = grade;
    $('end-title').textContent = titles[kind];
    $('end-remark').textContent = remarks[kind];
    $('end-stats').innerHTML = [
      ['最终得分', finalScore],
      ['数据核心', this.state.cores],
      ['信标碎片', `${this.state.fragments} / 3`],
      ['行星测绘', `${chartedPlanets(this.sector)} / ${totalPlanets(this.sector)}`],
      ['跃迁次数', this.warpCount],
      ['剩余燃料', Math.max(0, Math.floor(this.state.fuel))],
      ['剩余船体', Math.max(0, Math.floor(this.state.hull))],
    ].map(([k, v]) => `<div class="stat"><span>${k}</span><b>${v}</b></div>`).join('');
    this.log.renderInto($('end-log'));
    $('end-screen').classList.remove('hidden');
    $('log-panel').classList.add('hidden');
    this.setPrompt(null);
    if (finalScore > this.best) {
      this.best = finalScore;
      localStorage.setItem('stardrift.best', String(finalScore));
    }
  }

  winRun() {
    this.log.add('fragment', '归航之门在舰首展开，拾星号穿过光环——回家了。');
    this.endRun('victory');
  }

  update(dt, t) {
    if (this.screen === 'flight') {
      if (pressed.has('KeyP') || pressed.has('Escape')) this.togglePause();
      if (!this.paused) this.flight.update(dt);
    } else if (this.screen === 'map') {
      this.starmap.update();
      if (pressed.has('Enter') && this.starmap.selected) this.warpTo(this.starmap.selected);
      if (pressed.has('KeyM') || pressed.has('Escape')) this.closeMap();
    } else if (this.screen === 'over') {
      if (pressed.has('KeyR')) this.start((Date.now() % 2147483646) + 1);
    } else if (this.screen === 'title') {
      // Idle drift behind the title: the camera circles the home star.
      const cx = WORLD_SIZE / 2;
      const cy = WORLD_SIZE / 2;
      this.flight.cam.x = cx - 640 + Math.cos(t * 0.07) * 330;
      this.flight.cam.y = cy - 400 + Math.sin(t * 0.05) * 240;
    }
  }

  draw(t) {
    if (this.screen === 'map') {
      this.starmap.draw(ctx, t);
    } else {
      this.flight.draw(ctx, t);
    }
  }
}

const game = new Game();
window.__game = game;

// A fresh sector behind the title screen, so the backdrop is a real charted system.
game.sector = generateSector(20261204);
game.current = game.sector.systems[0];
game.state = { fuel: 100, fuelMax: 100, hull: 100, hullMax: 100, cores: 0, fragments: 0, seed: 20261204 };
game.flight.enter(game.current);

initInput(canvas);

const shotParam = new URLSearchParams(location.search).get('shot');
if (shotParam) {
  setupShot(game, shotParam);
}

let last = performance.now();
function frame(now) {
  const t = now / 1000;
  let dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  if (shotParam) dt = 0.016; // deterministic stepping for screenshot scenes
  game.update(dt, t);
  game.draw(t);
  endFrame();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
