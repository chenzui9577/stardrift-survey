// hud.js — the flight heads-up display of Stardrift Survey: fuel and hull bars, data-core and
// beacon-fragment counters, and the transient discovery banner that celebrates a find.

export class Hud {
  constructor(root) {
    this.fuelBar = root.querySelector('#hud-fuel-bar');
    this.fuelText = root.querySelector('#hud-fuel-text');
    this.hullBar = root.querySelector('#hud-hull-bar');
    this.hullText = root.querySelector('#hud-hull-text');
    this.cores = root.querySelector('#hud-cores');
    this.fragments = root.querySelector('#hud-fragments');
    this.place = root.querySelector('#hud-place');
    this.charted = root.querySelector('#hud-charted');
    this.banner = root.querySelector('#banner');
    this.bannerTitle = root.querySelector('#banner-title');
    this.bannerText = root.querySelector('#banner-text');
    this.bannerTimer = null;
  }

  update(state, placeName, chartedText) {
    const fuelPct = Math.max(0, (state.fuel / state.fuelMax) * 100);
    const hullPct = Math.max(0, (state.hull / state.hullMax) * 100);
    this.fuelBar.style.width = `${fuelPct}%`;
    this.fuelBar.classList.toggle('low', fuelPct < 25);
    this.fuelText.textContent = `燃料 ${Math.ceil(state.fuel)}`;
    this.hullBar.style.width = `${hullPct}%`;
    this.hullBar.classList.toggle('low', hullPct < 30);
    this.hullText.textContent = `船体 ${Math.ceil(state.hull)}`;
    this.cores.textContent = `◆ 数据核心 ${state.cores}`;
    this.fragments.textContent = `✦ 信标碎片 ${state.fragments} / 3`;
    this.place.textContent = placeName;
    this.charted.textContent = chartedText;
  }

  showBanner(title, text, ms = 3400) {
    this.bannerTitle.textContent = title;
    this.bannerText.textContent = text;
    this.banner.classList.add('show');
    if (this.bannerTimer) window.clearTimeout(this.bannerTimer);
    this.bannerTimer = window.setTimeout(() => this.banner.classList.remove('show'), ms);
  }

  hideBanner() {
    this.banner.classList.remove('show');
    if (this.bannerTimer) window.clearTimeout(this.bannerTimer);
  }
}
