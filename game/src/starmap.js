// starmap.js — the survey chart of Stardrift Survey: a draughtsman's star map with a coordinate
// grid, dashed warp routes priced in fuel, per-system charting rings and the Return Gate node
// that appears once the three beacon fragments are together.

import { warpCost } from './sector.js';
import { mouse } from './input.js';

const OX = 92;
const OY = 84;
const SCALE = 1.1;

export function mapPoint(sys) {
  return { x: OX + sys.x * SCALE, y: OY + sys.y * SCALE };
}

export class StarMap {
  constructor(game) {
    this.game = game;
    this.selected = null;
    this.hovered = null;
  }

  allSystems() {
    const list = this.game.sector.systems.slice();
    if (this.game.state.fragments >= 3) list.push(this.game.sector.gate);
    return list;
  }

  pickAt(x, y) {
    let best = null;
    let bestD = 30;
    for (const sys of this.allSystems()) {
      const p = mapPoint(sys);
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestD) {
        bestD = d;
        best = sys;
      }
    }
    return best;
  }

  update() {
    this.hovered = this.pickAt(mouse.x, mouse.y);
    if (mouse.clicked) {
      const picked = this.pickAt(mouse.x, mouse.y);
      if (picked && picked.id !== this.game.current.id) {
        this.selected = picked;
        this.game.showSystemInfo(picked);
      }
    }
  }

  draw(ctx, t) {
    const game = this.game;
    const current = game.current;

    const bg = ctx.createLinearGradient(0, 0, 0, 800);
    bg.addColorStop(0, '#060a1a');
    bg.addColorStop(1, '#0a0d26');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 1280, 800);

    // Chart grid + frame.
    ctx.strokeStyle = 'rgba(110,150,230,0.10)';
    ctx.lineWidth = 1;
    for (let gx = 0; gx <= 10; gx++) {
      ctx.beginPath();
      ctx.moveTo(OX + gx * 110, OY - 14);
      ctx.lineTo(OX + gx * 110, OY + 682);
      ctx.stroke();
    }
    for (let gy = 0; gy <= 6; gy++) {
      ctx.beginPath();
      ctx.moveTo(OX - 14, OY + gy * 113.7);
      ctx.lineTo(OX + 1114, OY + gy * 113.7);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(150,190,255,0.35)';
    ctx.strokeRect(OX - 14, OY - 14, 1128, 710);
    ctx.fillStyle = 'rgba(170,200,255,0.75)';
    ctx.font = '12px "SF Mono", Consolas, monospace';
    ctx.textAlign = 'left';
    for (let gx = 0; gx <= 10; gx++) {
      ctx.fillText(`RA ${gx * 10}`, OX + gx * 110 - 12, OY - 22);
    }
    ctx.save();
    ctx.fillStyle = 'rgba(216,190,110,0.9)';
    ctx.font = '600 17px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillText('第玖扇区测绘图 · 猎户臂外缘', OX - 8, 44);
    ctx.font = '12px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillStyle = 'rgba(170,200,255,0.7)';
    ctx.fillText('虚线为跃迁航线，数字为燃料消耗 · 金环表示该星系已测绘完毕', OX - 8, 66);
    ctx.restore();

    // Routes from the current system.
    for (const sys of this.allSystems()) {
      if (sys.id === current.id) continue;
      const a = mapPoint(current);
      const b = mapPoint(sys);
      const cost = warpCost(current, sys);
      const afford = game.state.fuel >= cost;
      ctx.save();
      ctx.strokeStyle = this.selected === sys
        ? 'rgba(255,214,120,0.85)'
        : afford ? 'rgba(130,180,255,0.30)' : 'rgba(255,110,110,0.25)';
      ctx.lineWidth = this.selected === sys ? 2 : 1;
      ctx.setLineDash([7, 7]);
      ctx.lineDashOffset = -t * 14;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = afford ? 'rgba(200,225,255,0.85)' : 'rgba(255,150,150,0.9)';
      ctx.font = '600 12px "SF Mono", Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(sys.gate ? '信标共鸣 · 免费' : `⛽ ${cost}`, (a.x + b.x) / 2, (a.y + b.y) / 2 - 6);
      ctx.restore();
    }

    // System nodes.
    for (const sys of this.allSystems()) {
      const p = mapPoint(sys);
      const charted = sys.planets.length > 0 && sys.planets.every((pl) => pl.scanned);
      const isCurrent = sys.id === current.id;
      const isSelected = this.selected === sys;
      const isHovered = this.hovered === sys;

      if (sys.gate) {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(Math.PI / 4);
        ctx.strokeStyle = '#c4a8ff';
        ctx.lineWidth = 2.5;
        const s = 13 + Math.sin(t * 2.4) * 2;
        ctx.strokeRect(-s / 1.4, -s / 1.4, s * 1.43, s * 1.43);
        ctx.restore();
      } else {
        const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 30);
        glow.addColorStop(0, `hsla(${sys.hue}, 90%, 65%, 0.55)`);
        glow.addColorStop(1, 'hsla(0, 0%, 0%, 0)');
        ctx.fillStyle = glow;
        ctx.fillRect(p.x - 30, p.y - 30, 60, 60);
        ctx.fillStyle = `hsl(${sys.hue}, 88%, 66%)`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, isCurrent ? 8 : 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff6dd';
        ctx.beginPath();
        ctx.arc(p.x, p.y, 2.6, 0, Math.PI * 2);
        ctx.fill();
      }

      if (charted) {
        ctx.strokeStyle = 'rgba(255,205,90,0.9)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 15, 0, Math.PI * 2);
        ctx.stroke();
      }
      if (isSelected || isHovered) {
        ctx.strokeStyle = isSelected ? 'rgba(255,214,120,0.95)' : 'rgba(200,225,255,0.6)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 21 + Math.sin(t * 3) * 1.5, 0, Math.PI * 2);
        ctx.stroke();
      }
      if (isCurrent) {
        ctx.fillStyle = '#6ee7ff';
        ctx.font = '600 11px "PingFang SC", "Microsoft YaHei", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('▼ 你在这里', p.x, p.y - 26);
      }
      ctx.fillStyle = sys.visited || isCurrent ? 'rgba(226,238,255,0.96)' : 'rgba(170,190,225,0.8)';
      ctx.font = '600 13px "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(sys.short, p.x, p.y + 34);
      if (!sys.gate) {
        const done = sys.planets.filter((pl) => pl.scanned).length;
        ctx.font = '11px "PingFang SC", "Microsoft YaHei", sans-serif';
        ctx.fillStyle = 'rgba(150,175,215,0.8)';
        ctx.fillText(`行星 ${done}/${sys.planets.length} 已测绘`, p.x, p.y + 51);
      }
    }

    // Compass rose, bottom-left of the chart.
    ctx.save();
    ctx.translate(52, 736);
    ctx.strokeStyle = 'rgba(216,190,110,0.6)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, 0, 20, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, -26);
    ctx.lineTo(4, 0);
    ctx.lineTo(-4, 0);
    ctx.closePath();
    ctx.fillStyle = 'rgba(216,190,110,0.85)';
    ctx.fill();
    ctx.font = '11px "SF Mono", Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.fillText('N', 0, -32);
    ctx.restore();
  }
}
