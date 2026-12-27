// PV Living House – eigene Lovelace-Canvas-Karte.
// Bühne: 6 Wetterbilder (Tag/Nacht × trocken/Regen/Schnee-Hagel).
// Animierte Energieflüsse (Canvas-Partikel), Glas-Chips, 4 Strings, Prognose.
const VERSION = "0.1.0";

const DEFAULTS = {
  title: "PV · Living House",
  pv_entity: "sensor.evcc_pv_power",
  house_entity: "sensor.hausverbrauch_gesamt",
  battery_soc_entity: "sensor.scb_battery_soc",
  battery_power_entity: "sensor.scb_battery_power",
  grid_entity: "sensor.evcc_grid_power",
  tesla_soc_entity: "sensor.batteriestand",
  solar_today_entity: "sensor.solar_heute_gesamt",
  sun_entity: "sun.sun",
  weather_state_entity: "sensor.weisweil_waldeckhof_wetterzustand",
  weather_entity: "weather.forecast_home",
  forecast_today_entity: "sensor.solar_forecast_ml_planungsprognose_p10_blend",
  forecast_tomorrow_entity: "sensor.solar_forecast_ml_prognose_morgen",
  forecast_day3_entity: "sensor.solar_forecast_ml_prognose_ubermorgen",
  strings: [
    { name: "Ost-Alt", entity: "sensor.scb_dc1_power", max: 2960 },
    { name: "Ost-Neu", entity: "sensor.dachboden_scb_neu_dc2_power", max: 6305 },
    { name: "West-Alt", entity: "sensor.scb_dc2_power", max: 2960 },
    { name: "West-Neu", entity: "sensor.dachboden_scb_neu_dc1_power", max: 7275 },
  ],
  images: {},
  height: 560,
};

const RAIN = ["rainy", "pouring", "lightning-rainy", "drizzle", "showers", "lightning"];
const EXTREME = ["snowy", "snowy-rainy", "hail"];

function num(hass, entity) {
  const v = parseFloat(hass?.states?.[entity]?.state);
  return Number.isFinite(v) ? v : null;
}
function fmt(v, unit, digits = 0) {
  if (v === null || v === undefined) return "–";
  return v.toLocaleString("de-DE", { minimumFractionDigits: digits, maximumFractionDigits: digits }) + " " + unit;
}
function esc(s) {
  return String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
}

class PvLivingHouseCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._raf = null;
    this._t0 = performance.now();
  }
  setConfig(config) {
    this._config = { ...DEFAULTS, ...(config || {}), images: { ...(config?.images || {}) } };
    this._render();
  }
  set hass(hass) {
    this._hass = hass;
    this._update();
  }
  getCardSize() { return 12; }
  static getStubConfig() { return { title: DEFAULTS.title }; }
  connectedCallback() { this._start(); }
  disconnectedCallback() { if (this._raf) cancelAnimationFrame(this._raf); this._raf = null; }

  _scene() {
    const c = this._config, h = this._hass;
    const w = h?.states?.[c.weather_state_entity]?.state || h?.states?.[c.weather_entity]?.state || "cloudy";
    const day = h?.states?.[c.sun_entity]?.state === "above_horizon";
    const kind = EXTREME.includes(w) ? "extreme" : RAIN.includes(w) ? "rain" : "dry";
    const key = (day ? "day" : "night") + (kind === "dry" ? "" : kind === "rain" ? "_rain" : "_extreme");
    const label = `${day ? "Tag" : "Nacht"} · ${kind === "dry" ? "trocken" : kind === "rain" ? "Regen" : "Schnee/Hagel"}`;
    return { w, day, kind, img: c.images[key] || c.images.day || "", label };
  }

  _render() {
    const c = this._config;
    this.shadowRoot.innerHTML = `
    <style>
      :host{display:block}
      .wrap{position:relative;height:${c.height}px;border-radius:26px;overflow:hidden;background:#07111f;color:#fff;
        font-family:var(--primary-font-family,inherit);box-shadow:inset 0 0 0 1px rgba(255,255,255,.18)}
      .bg{position:absolute;inset:0;background-size:cover;background-position:center;transition:opacity .8s}
      .shade{position:absolute;inset:0;background:linear-gradient(180deg,rgba(2,6,16,.55),transparent 30%,transparent 55%,rgba(2,6,16,.78))}
      canvas{position:absolute;inset:0;width:100%;height:100%}
      .top{position:absolute;top:18px;left:20px;right:20px;display:flex;justify-content:space-between;gap:12px;align-items:flex-start}
      .title{font-size:30px;font-weight:950;text-shadow:0 3px 18px #000}
      .sub{font-weight:700;text-shadow:0 2px 10px #000;opacity:.95}
      .pill{background:rgba(5,10,20,.68);border:1px solid rgba(255,255,255,.35);border-radius:999px;padding:8px 12px;
        font-weight:800;backdrop-filter:blur(10px);white-space:nowrap}
      .chips{position:absolute;left:16px;right:16px;bottom:86px;display:flex;gap:10px;flex-wrap:wrap}
      .chip{flex:1 1 118px;background:rgba(5,10,20,.68);border:1px solid var(--c);border-radius:16px;padding:10px 12px;
        backdrop-filter:blur(10px);box-shadow:0 8px 28px rgba(0,0,0,.35)}
      .chip .l{font-size:10px;letter-spacing:.16em;opacity:.8}
      .chip .v{font-size:21px;font-weight:850;line-height:1.15}
      .strings{position:absolute;left:16px;right:16px;bottom:14px;display:flex;gap:10px}
      .str{flex:1;background:rgba(5,10,20,.62);border:1px solid rgba(255,255,255,.22);border-radius:12px;padding:7px 10px;backdrop-filter:blur(8px)}
      .str .n{font-size:10px;letter-spacing:.12em;opacity:.85;display:flex;justify-content:space-between}
      .bar{height:6px;border-radius:99px;background:rgba(255,255,255,.18);margin-top:5px;overflow:hidden}
      .bar i{display:block;height:100%;border-radius:99px;background:linear-gradient(90deg,#f59e0b,#fde68a);
        box-shadow:0 0 12px rgba(245,158,11,.8);transition:width .6s}
      .fc{position:absolute;left:20px;top:96px;background:rgba(5,10,20,.62);border:1px solid rgba(245,158,11,.7);
        border-radius:16px;padding:10px 14px;backdrop-filter:blur(10px)}
      .fc .l{font-size:10px;letter-spacing:.16em;opacity:.8}
      .fc .v{font-weight:850}
      .tesla{position:absolute;right:20px;top:96px;background:rgba(5,10,20,.66);border:1px solid #22d3ee;border-radius:18px;
        padding:10px 16px;text-align:center;backdrop-filter:blur(10px)}
      .tesla .car{font-size:32px;line-height:1}
      .tesla .v{font-weight:900}
    </style>
    <div class="wrap">
      <div class="bg"></div><div class="shade"></div><canvas></canvas>
      <div class="top"><div><div class="title">${esc(c.title)}</div><div class="sub"></div></div>
        <div class="pill today"></div></div>
      <div class="fc"><div class="l">PROGNOSE</div><div class="v"></div></div>
      <div class="tesla"><div class="car">🚗</div><div class="v"></div><div style="font-size:12px;opacity:.85">Model Y</div></div>
      <div class="chips"></div><div class="strings"></div>
    </div>`;
    this._canvas = this.shadowRoot.querySelector("canvas");
    this._update();
    this._start();
  }

  _update() {
    if (!this._hass || !this.shadowRoot.querySelector(".wrap")) return;
    const c = this._config, h = this._hass, s = this._scene();
    const q = (sel) => this.shadowRoot.querySelector(sel);
    const bg = q(".bg");
    if (s.img && bg.dataset.img !== s.img) { bg.style.backgroundImage = `url('${s.img}')`; bg.dataset.img = s.img; }
    const temp = h.states[c.weather_entity]?.attributes?.temperature;
    q(".sub").textContent = `${s.label} · ${s.w}${temp !== undefined ? " · " + fmt(temp, "°C", 1) : ""}`;
    q(".today").textContent = `☀ ${fmt(num(h, c.solar_today_entity), "kWh", 1)} heute`;
    q(".fc .v").textContent =
      `Heute ${fmt(num(h, c.forecast_today_entity), "kWh", 1)} · Morgen ${fmt(num(h, c.forecast_tomorrow_entity), "kWh", 1)} · Übermorgen ${fmt(num(h, c.forecast_day3_entity), "kWh", 1)}`;
    q(".tesla .v").textContent = `Tesla ${fmt(num(h, c.tesla_soc_entity), "%")}`;
    const chip = (l, v, col) => `<div class="chip" style="--c:${col}"><div class="l">${l}</div><div class="v">${v}</div></div>`;
    q(".chips").innerHTML =
      chip("PV", fmt(num(h, c.pv_entity), "W"), "#f59e0b") +
      chip("HAUS", fmt(num(h, c.house_entity), "W"), "#22d3ee") +
      chip("BATTERIE", `${fmt(num(h, c.battery_soc_entity), "%")} · ${fmt(num(h, c.battery_power_entity), "W")}`, "#4ade80") +
      chip("NETZ", fmt(num(h, c.grid_entity), "W"), "#f472b6");
    q(".strings").innerHTML = c.strings.map((st) => {
      const v = num(h, st.entity) || 0;
      const pct = Math.max(0, Math.min(100, (v / (st.max || 1)) * 100));
      return `<div class="str"><div class="n"><span>${esc(st.name)}</span><span>${fmt(v, "W")}</span></div>
        <div class="bar"><i style="width:${pct}%"></i></div></div>`;
    }).join("");
    this._flows = [
      { power: num(h, c.pv_entity) || 0, color: "#fbbf24", from: [0.5, 0.30], to: [0.5, 0.62] },
      { power: num(h, c.house_entity) || 0, color: "#22d3ee", from: [0.5, 0.62], to: [0.30, 0.72] },
      { power: num(h, c.battery_power_entity) || 0, color: "#4ade80", from: [0.5, 0.62], to: [0.62, 0.74] },
      { power: num(h, c.grid_entity) || 0, color: "#f472b6", from: [0.5, 0.62], to: [0.08, 0.82] },
    ];
    this._weatherKind = s.kind;
  }

  _start() {
    if (this._raf || !this._canvas) return;
    const draw = (now) => {
      this._raf = requestAnimationFrame(draw);
      const cv = this._canvas, wrap = this.shadowRoot.querySelector(".wrap");
      if (!cv || !wrap) return;
      const W = wrap.clientWidth, H = wrap.clientHeight, dpr = Math.min(2, window.devicePixelRatio || 1);
      if (cv.width !== W * dpr) { cv.width = W * dpr; cv.height = H * dpr; }
      const ctx = cv.getContext("2d");
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      const t = (now - this._t0) / 1000;
      // Dach-Glühen folgt PV-Leistung
      const pv = Math.min(1, Math.abs(this._flows?.[0]?.power || 0) / 8000);
      const g = ctx.createRadialGradient(W / 2, H * 0.30, 10, W / 2, H * 0.30, W * 0.45);
      g.addColorStop(0, `rgba(245,158,11,${0.10 + pv * 0.42})`);
      g.addColorStop(1, "rgba(245,158,11,0)");
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      // Energieflüsse: Partikel auf Bezier-Bahnen, Tempo/Dichte nach Leistung, Richtung nach Vorzeichen
      for (const f of this._flows || []) {
        const p = Math.abs(f.power);
        if (p < 20) continue;
        const [x1, y1] = [f.from[0] * W, f.from[1] * H];
        const [x2, y2] = [f.to[0] * W, f.to[1] * H];
        const cx = (x1 + x2) / 2, cy = Math.min(y1, y2) - H * 0.10;
        ctx.strokeStyle = f.color + "55"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.quadraticCurveTo(cx, cy, x2, y2); ctx.stroke();
        const count = Math.max(2, Math.min(14, Math.round(p / 350)));
        const speed = 0.10 + Math.min(0.5, p / 8000);
        for (let i = 0; i < count; i++) {
          let u = (t * speed + i / count) % 1;
          if (f.power < 0) u = 1 - u;
          const x = (1 - u) ** 2 * x1 + 2 * (1 - u) * u * cx + u ** 2 * x2;
          const y = (1 - u) ** 2 * y1 + 2 * (1 - u) * u * cy + u ** 2 * y2;
          ctx.fillStyle = f.color;
          ctx.shadowColor = f.color; ctx.shadowBlur = 12;
          ctx.beginPath(); ctx.arc(x, y, 3.2, 0, Math.PI * 2); ctx.fill();
        }
        ctx.shadowBlur = 0;
      }
      // Wetter-Partikel
      if (this._weatherKind === "rain" || this._weatherKind === "extreme") {
        const snow = this._weatherKind === "extreme";
        ctx.strokeStyle = snow ? "rgba(255,255,255,.85)" : "rgba(165,220,255,.55)";
        ctx.fillStyle = "rgba(255,255,255,.9)"; ctx.lineWidth = 1.4;
        for (let i = 0; i < 90; i++) {
          const seed = i * 137.5;
          const x = ((seed + t * (snow ? 22 : 60)) % (W + 40)) - 20;
          const y = ((seed * 1.7 + t * (snow ? 55 : 520)) % (H + 30)) - 15;
          if (snow) { ctx.beginPath(); ctx.arc(x, y, 2.2, 0, Math.PI * 2); ctx.fill(); }
          else { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 4, y + 14); ctx.stroke(); }
        }
      }
    };
    this._raf = requestAnimationFrame(draw);
  }
}

if (!customElements.get("pv-living-house-card")) {
  customElements.define("pv-living-house-card", PvLivingHouseCard);
}
window.customCards = window.customCards || [];
window.customCards.push({
  type: "pv-living-house-card",
  name: "PV Living House",
  description: "Wetter-Bühne mit animierten Energieflüssen, Glas-Chips, Strings und Prognose.",
  preview: true,
});
console.info(`%c PV-LIVING-HOUSE %c ${VERSION} `, "background:#f59e0b;color:#111;font-weight:800", "background:#07111f;color:#fff");
