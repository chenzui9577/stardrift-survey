// logbook.js — the captain's log of Stardrift Survey: every warp, scan and discovery is written
// here with a stardate, shown in the flight side panel and in full on the settlement screen.

export class Logbook {
  constructor() {
    this.entries = [];
    this.stardate = 2417.163;
  }

  advance(days) {
    this.stardate += days;
  }

  add(kind, text) {
    this.entries.push({ kind, text, date: this.stardate.toFixed(1) });
  }

  // renderInto fills a list element with the newest `limit` entries (or all of them).
  renderInto(el, limit = Infinity) {
    const shown = this.entries.slice(-limit);
    el.innerHTML = shown
      .map((e) => `<li class="log-${e.kind}"><span class="log-date">星历 ${e.date}</span>${escapeHtml(e.text)}</li>`)
      .join('');
    el.scrollTop = el.scrollHeight;
  }
}

function escapeHtml(text) {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}
