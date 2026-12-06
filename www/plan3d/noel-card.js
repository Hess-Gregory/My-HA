/* noel-card.js — Dashboard Noël (v1.0.0 · 06/12/2026) — guirlande Govee H70C5 + programme */
(() => {
  const L = 'light.guirlande_de_noel', S = 'sensor.guirlande_govee_etat';
  const PRESETS = [
    ['Blanc chaud', { color_temp_kelvin: 2000 }, '#ffb35c'],
    ['Blanc neige', { color_temp_kelvin: 6500 }, '#eef4ff'],
    ['Rouge Noël', { rgb_color: [255, 0, 0] }, '#ff2a2a'],
    ['Vert sapin', { rgb_color: [0, 200, 40] }, '#16c83a'],
    ['Or', { rgb_color: [255, 150, 0] }, '#ffb000'],
    ['Bleu glacier', { rgb_color: [40, 140, 255] }, '#3d9bff'],
    ['Violet', { rgb_color: [150, 40, 255] }, '#9a3dff'],
    ['Rose', { rgb_color: [255, 60, 150] }, '#ff4fa0'],
  ];
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  class NoelCard extends HTMLElement {
    setConfig(c) { this.cfg = c || {}; }
    getCardSize() { return 8; }
    set hass(h) { this._h = h; if (!this._b) this._build(); this._upd(); }
    _call(d, s, data, ent) { return this._h.callService(d, s, data || {}, ent ? { entity_id: ent } : undefined); }
    _build() {
      this._b = true;
      const r = this.attachShadow({ mode: 'open' });
      const flakes = Array.from({ length: 28 }, (_, i) => `<i style="left:${(i * 37) % 100}%;animation-delay:-${(i * 1.7) % 14}s;animation-duration:${10 + (i % 7) * 2}s;font-size:${8 + (i % 4) * 4}px">❄</i>`).join('');
      r.innerHTML = `<style>
  :host{display:block;--g:rgba(255,255,255,.06);--b:rgba(255,255,255,.1);--t:#f3eee6;--m:rgba(243,238,230,.62);--a:#ffd27a;--c:#ffb35c}
  *{box-sizing:border-box}
  .w{position:relative;overflow:hidden;border-radius:22px;padding:16px;color:var(--t);font:500 14px system-ui,Roboto,sans-serif;
     background:radial-gradient(120% 80% at 50% 0%,#1b1030 0%,#0a0612 60%,#06040b 100%);isolation:isolate}
  .w:before{content:'';position:absolute;inset:-20%;z-index:-1;background:radial-gradient(30% 25% at 15% 8%,rgba(255,40,60,.16),transparent 70%),radial-gradient(30% 25% at 85% 12%,rgba(30,200,90,.13),transparent 70%),radial-gradient(40% 30% at 50% 100%,rgba(255,200,90,.10),transparent 70%)}
  .snow{position:absolute;inset:0;pointer-events:none;z-index:-1}
  .snow i{position:absolute;top:-20px;color:rgba(255,255,255,.55);font-style:normal;animation:fall linear infinite}
  @keyframes fall{to{transform:translateY(110vh) rotate(360deg)}}
  @media (prefers-reduced-motion:reduce){.snow i{animation:none;display:none}}
  .hd{display:flex;align-items:flex-end;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:14px}
  .ttl{font:300 30px/1.1 system-ui;letter-spacing:.5px}.ttl b{font-weight:600;background:linear-gradient(90deg,#ff5a5a,#ffd27a,#3ddc84);-webkit-background-clip:text;background-clip:text;color:transparent}
  .sub{color:var(--m);font-size:13px;margin-top:4px}
  .cd{display:flex;gap:8px}.cd div{background:var(--g);border:1px solid var(--b);border-radius:14px;padding:8px 12px;text-align:center;min-width:78px}
  .cd b{display:block;font:300 26px system-ui;color:var(--a)}.cd span{font-size:11px;color:var(--m)}
  .grid{display:grid;grid-template-columns:minmax(260px,1.1fr) 1.4fr;gap:12px}
  @media (max-width:820px){.grid{grid-template-columns:1fr}}
  .p{background:var(--g);border:1px solid var(--b);border-radius:18px;padding:14px;backdrop-filter:blur(8px)}
  .h{font-size:11px;letter-spacing:1.2px;text-transform:uppercase;color:var(--m);margin-bottom:10px}
  .main{display:flex;flex-direction:column;align-items:center;gap:14px}
  .bulb{width:150px;height:150px;border-radius:50%;border:0;cursor:pointer;display:grid;place-items:center;font-size:54px;color:#fff;transition:.3s;
        background:radial-gradient(circle at 50% 40%,var(--c),color-mix(in srgb,var(--c) 30%,#000) 70%);box-shadow:0 0 50px 8px color-mix(in srgb,var(--c) 55%,transparent),inset 0 0 25px rgba(255,255,255,.25)}
  .bulb.off{background:radial-gradient(circle at 50% 40%,#3a3346,#15111c 70%);box-shadow:inset 0 0 20px rgba(255,255,255,.05);color:rgba(255,255,255,.4)}
  .st{font-size:15px}.st small{display:block;text-align:center;color:var(--m);font-size:12px;margin-top:2px}
  .lights{display:flex;gap:7px;justify-content:center}.lights i{width:10px;height:10px;border-radius:50%;animation:tw 1.6s infinite alternate}
  @keyframes tw{from{opacity:.25}to{opacity:1}}
  .lights.off i{animation:none;opacity:.15}
  .sl{width:100%}.sl label{display:flex;justify-content:space-between;color:var(--m);font-size:12px;margin-bottom:6px}
  input[type=range]{width:100%;accent-color:var(--a);height:28px}
  .pr{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}
  @media (max-width:480px){.pr{grid-template-columns:repeat(2,1fr)}}
  .pr button{border:1px solid var(--b);background:rgba(255,255,255,.04);color:var(--t);border-radius:14px;padding:12px 6px;cursor:pointer;font:600 12px system-ui;display:flex;flex-direction:column;align-items:center;gap:7px;transition:.15s}
  .pr button:hover{background:rgba(255,255,255,.09)}
  .pr button.on{border-color:var(--a);box-shadow:0 0 0 1px var(--a) inset}
  .pr .dot{width:26px;height:26px;border-radius:50%;box-shadow:0 0 14px 2px currentColor}
  .row{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 0;border-top:1px solid var(--b)}
  .row:first-of-type{border-top:0}.row small{display:block;color:var(--m);font-size:12px;margin-top:2px}
  .tg{width:50px;height:28px;border-radius:14px;border:0;background:rgba(255,255,255,.15);position:relative;cursor:pointer;flex:none}
  .tg:after{content:'';position:absolute;top:3px;left:3px;width:22px;height:22px;border-radius:50%;background:#fff;transition:.2s}
  .tg.on{background:#3ddc84}.tg.on:after{left:25px}
  input[type=time]{background:rgba(255,255,255,.06);border:1px solid var(--b);color:var(--t);border-radius:10px;padding:6px 8px;font:600 14px system-ui;color-scheme:dark}
  .foot{text-align:center;font-size:12px;color:var(--m);margin-top:14px}.foot b{color:var(--t);font-weight:600}
  .na{color:#ff9a9a;font-size:12px;text-align:center}
</style>
<div class="w"><div class="snow">${flakes}</div>
  <div class="hd"><div><div class="ttl">🎄 <b>Joyeux Noël</b></div><div class="sub">La guirlande du balcon, en local, sans cloud</div></div>
    <div class="cd"><div><b class="d24">–</b><span>jours avant<br>le réveillon</span></div><div><b class="d1">–</b><span>jours avant<br>Nouvel An</span></div></div></div>
  <div class="grid">
    <div class="p main"><div class="h" style="align-self:flex-start">Guirlande 30 m</div>
      <button class="bulb" data-a="toggle" title="Allumer / éteindre">✦</button>
      <div class="st"><span class="stt">–</span><small class="stm"></small></div>
      <div class="lights">${['#ff3b3b', '#ffd27a', '#3ddc84', '#3d9bff', '#ff4fa0', '#ffd27a', '#ff3b3b'].map((c, i) => `<i style="background:${c};box-shadow:0 0 8px ${c};animation-delay:${i * .23}s"></i>`).join('')}</div>
      <div class="sl"><label><span>Luminosité</span><b class="bv">–</b></label><input type="range" min="1" max="100" step="1" class="br"></div>
      <div class="na" hidden>Guirlande injoignable (débranchée ou Wi-Fi ?)</div>
    </div>
    <div style="display:flex;flex-direction:column;gap:12px">
      <div class="p"><div class="h">Ambiances</div><div class="pr">${PRESETS.map((p, i) => `<button data-a="pre" data-i="${i}"><span class="dot" style="background:${p[2]};color:${p[2]}"></span>${p[0]}</button>`).join('')}</div></div>
      <div class="p"><div class="h">Programme automatique</div>
        <div class="row"><div>Allumage au coucher du soleil<small class="sun">–</small></div><button class="tg" data-a="prog"></button></div>
        <div class="row"><div>Extinction automatique<small>tous les soirs</small></div><input type="time" class="ext"></div>
      </div>
    </div>
  </div>
  <div class="foot">✎ <b>maison_noel</b> · v${esc(this.cfg.version || '1.0.0')} · ${esc(this.cfg.date || new Date().toLocaleDateString('fr-BE'))} · Conçu et maintenu par Gregory via Claude AI</div>
</div>`;
      r.querySelector('.w').addEventListener('click', (e) => {
        const b = e.target.closest('[data-a]'); if (!b) return;
        const a = b.dataset.a;
        if (a === 'toggle') this._call('light', 'toggle', {}, L);
        else if (a === 'pre') this._call('light', 'turn_on', PRESETS[+b.dataset.i][1], L);
        else if (a === 'prog') this._call('input_boolean', 'toggle', {}, 'input_boolean.noel_programme');
      });
      const br = r.querySelector('.br');
      br.addEventListener('input', () => { r.querySelector('.bv').textContent = br.value + ' %'; this._hold = Date.now(); });
      br.addEventListener('change', () => { this._hold = Date.now(); this._call('light', 'turn_on', { brightness_pct: +br.value }, L); });
      const ex = r.querySelector('.ext');
      ex.addEventListener('change', () => { if (ex.value) this._call('input_datetime', 'set_datetime', { time: ex.value + ':00' }, 'input_datetime.noel_extinction'); });
    }
    _upd() {
      const r = this.shadowRoot, H = this._h.states, l = H[L], s = H[S]; if (!r) return;
      const on = l && l.state === 'on', av = l && l.state !== 'unavailable';
      const a = (s && s.attributes) || {};
      const k = +a.kelvin || 0;
      const col = k ? (k < 3500 ? '#ffb35c' : '#eef4ff') : `rgb(${a.r ?? 255},${a.g ?? 255},${a.b ?? 255})`;
      r.host.style.setProperty('--c', col);
      r.querySelector('.bulb').classList.toggle('off', !on);
      r.querySelector('.lights').classList.toggle('off', !on);
      r.querySelector('.na').hidden = !!av;
      r.querySelector('.stt').textContent = !av ? 'Injoignable' : on ? 'Allumée' : 'Éteinte';
      r.querySelector('.stm').textContent = on ? (k ? `Blanc ${k} K` : 'Couleur') + ` · ${a.brightness || 0} %` : '';
      const br = r.querySelector('.br');
      if (!this._hold || Date.now() - this._hold > 4000) { br.value = a.brightness || 1; r.querySelector('.bv').textContent = (a.brightness || 0) + ' %'; }
      const cur = JSON.stringify(k ? { color_temp_kelvin: k < 3500 ? 2000 : 6500 } : { rgb_color: [a.r, a.g, a.b] });
      r.querySelectorAll('.pr button').forEach((b) => b.classList.toggle('on', on && JSON.stringify(PRESETS[+b.dataset.i][1]) === cur));
      const pg = H['input_boolean.noel_programme'];
      r.querySelector('.tg').classList.toggle('on', !!pg && pg.state === 'on');
      const ext = H['input_datetime.noel_extinction'], ex = r.querySelector('.ext');
      if (ext && r.activeElement !== ex) ex.value = (ext.state || '').slice(0, 5);
      const sun = H['sun.sun'];
      if (sun && sun.attributes.next_setting) r.querySelector('.sun').textContent = 'prochain : ' + new Date(sun.attributes.next_setting).toLocaleString('fr-BE', { weekday: 'short', hour: '2-digit', minute: '2-digit' });
      const now = new Date(), y = now.getFullYear();
      const t0 = new Date(y, now.getMonth(), now.getDate()); const days = (d) => Math.max(0, Math.round((d - t0) / 86400e3));
      let rv = new Date(y, 11, 24); if (now > new Date(y, 11, 26)) rv = new Date(y + 1, 11, 24);
      r.querySelector('.d24').textContent = now >= new Date(y, 11, 24) && now < new Date(y, 11, 26) ? '🎅' : days(rv);
      r.querySelector('.d1').textContent = days(new Date(now.getMonth() === 0 && now.getDate() === 1 ? y : y + 1, 0, 1));
    }
  }
  if (!customElements.get('noel-card')) customElements.define('noel-card', NoelCard);
  window.customCards = window.customCards || []; window.customCards.push({ type: 'noel-card', name: 'Noël', description: 'Guirlande de Noël Govee + programme' });
})();
