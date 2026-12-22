/* noel-card.js — maison_noel v3.1.0 · 22/12/2026 (v3.1.0 : l'aperçu du sapin reproduit les couleurs ET l'effet de la scène en cours : flux, vague, respiration, scintillement, flamme, fête)
   Sapin de la salle à manger — guirlande Govee H70C5 (30 m, RGBWIC).
   Refonte complète : interface sobre alignée sur le dashboard Accueil (verre violet / or),
   scènes Govee en français avec palette de couleurs, lumières synchronisées
   (vitrine, panneau mural, barres sono) via input_text.noel_palette.
   Le même fichier sert à la version de test (noel-card-v3.js -> <noel-card-v3>). */
const TAG = /noel-card-v3\.js/.test(import.meta.url) ? 'noel-card-v3' : 'noel-card';
(() => {
  const L = 'light.guirlande_de_noel', S = 'sensor.guirlande_govee_etat', AMB = 'input_text.noel_ambiance';
  const PALE = 'input_text.noel_palette', HARM = 'input_boolean.noel_harmonie', TMR = 'timer.noel_minuterie';
  const PROG = 'input_boolean.noel_programme', PLAN = 'binary_sensor.noel_sapin_programme_allume', SAISON = 'binary_sensor.noel_periode_du_sapin';
  const SYNC = [['light.vitrine', 'Vitrine', 'mdi:cabinet'], ['light.salon_panneau_mural', 'Panneau mural', 'mdi:led-strip-variant'], ['light.lumieres_sono', 'Barres sono', 'mdi:speaker']];
  const SH = (cmd, val) => ['shell_command', 'govee_guirlande', { cmd, val: val == null ? '' : String(val) }];
  const COLORS = [['Rouge', [255, 20, 20]], ['Vert sapin', [20, 200, 60]], ['Or', [255, 170, 30]], ['Bleu glacier', [40, 140, 255]], ['Violet', [150, 40, 255]], ['Rose', [255, 60, 150]], ['Cyan', [0, 220, 220]], ['Orange', [255, 90, 0]]];
  const WHITES = [['Bougie', 2000], ['Blanc chaud', 2700], ['Blanc doux', 3500], ['Neutre', 4500], ['Neige', 6500], ['Glacé', 9000]];
  const TABS = [['scenes', 'Scènes', 'mdi:creation'], ['couleurs', 'Couleurs', 'mdi:palette'], ['blancs', 'Blancs', 'mdi:white-balance-sunny'], ['musique', 'Musique', 'mdi:music-note'], ['zones', 'Zones', 'mdi:vector-polyline'], ['programme', 'Programme', 'mdi:calendar-clock'], ['appareil', 'Appareil', 'mdi:information-outline']];
  const N = 64;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const k2rgb = (k) => { const t = k / 100; let r, g, b; if (t <= 66) { r = 255; g = 99.47 * Math.log(t) - 161.1; b = t <= 19 ? 0 : 138.5 * Math.log(t - 10) - 305; } else { r = 329.7 * Math.pow(t - 60, -0.1332); g = 288.1 * Math.pow(t - 60, -0.0755); b = 255; } const c = (v) => Math.max(0, Math.min(255, Math.round(v))); return [c(r), c(g), c(b)]; };
  const hex = (a) => '#' + a.map((v) => v.toString(16).padStart(2, '0')).join('');
  const toRgb = (h) => [1, 3, 5].map((i) => parseInt(h.substr(i, 2), 16));
  const hm = (d) => d.toLocaleTimeString('fr-BE', { hour: '2-digit', minute: '2-digit' });
  const BLANK = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
  const NEONC = {}, NEONP = {};
  // Icônes Govee (fond clair) converties en néon sur fond sombre, comme dans l'app Govee
  const neon = (id) => NEONP[id] || (NEONP[id] = new Promise((res) => {
    const im = new Image();
    im.onload = () => { try {
      const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight;
      const x = c.getContext('2d'); x.drawImage(im, 0, 0); const g = x.getImageData(0, 0, c.width, c.height), d = g.data;
      for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3] < 30) continue;
        const r = d[i] / 255, gg = d[i + 1] / 255, b = d[i + 2] / 255, mx = Math.max(r, gg, b), mn = Math.min(r, gg, b), dd = mx - mn, s = mx ? dd / mx : 0;
        if (s < 0.16) { if (mx > 0.86) d[i + 3] = 0; continue; }
        let h = mx === r ? ((gg - b) / dd) % 6 : mx === gg ? (b - r) / dd + 2 : (r - gg) / dd + 4; h *= 60; if (h < 0) h += 360;
        const S = Math.min(1, s * 1.6 + 0.2), f = (k0) => { const k = (k0 + h / 60) % 6; return 255 * (1 - S * Math.max(Math.min(k, 4 - k, 1), 0)); };
        d[i] = f(5); d[i + 1] = f(3); d[i + 2] = f(1);
      }
      x.putImageData(g, 0, 0); res((NEONC[id] = c.toDataURL()));
    } catch (e) { res(''); } };
    im.onerror = () => res(''); im.src = '/local/plan3d/govee_icons/' + id + '.png';
  }));

  // Planning saisonnier (même règle que binary_sensor.noel_sapin_programme_allume, pour l'affichage)
  const windowFor = (d) => {
    const m = d.getMonth() + 1, j = d.getDate();
    if (!((m === 12 && j >= 6) || (m === 1 && j <= 15))) return null;
    const rev = m === 12 && (j === 24 || j === 31), vac = (m === 12 && j >= 19) || (m === 1 && j <= 3), we = [0, 6].includes(d.getDay());
    const s = new Date(d); s.setHours(rev || vac || we ? 8 : 16, rev || vac || we ? 0 : 30, 0, 0);
    const e = new Date(d); e.setHours(0, 0, 0, 0); e.setHours(rev ? 28 : vac || we ? 25 : 24);
    return { s, e, kind: rev ? 'Réveillon' : vac ? 'Vacances de Noël' : we ? 'Week-end' : 'Semaine' };
  };

  class NoelCard extends HTMLElement {
    setConfig(c) { this.cfg = c || {}; this.tab = 'scenes'; this.cat = 1; this.q = ''; this.sel = new Set(); }
    getCardSize() { return 12; }
    set hass(h) { this._h = h; if (!this._b) this._build(); this._upd(); if (this._foot) this._foot.hass = h; }
    _call(d, s, data, ent) { return this._h.callService(d, s, data || {}, ent ? { entity_id: ent } : undefined).catch((e) => this._toast('Erreur : ' + (e.message || e))); }
    _sh(cmd, val) { return this._call(...SH(cmd, val)).then(() => setTimeout(() => this._call('homeassistant', 'update_entity', {}, S), 1200)); }
    async _cl(cmd, val, ok) {
      try {
        const r = await this._h.callWS({ type: 'call_service', domain: 'shell_command', service: 'govee_guirlande', service_data: { cmd, val: val == null ? '' : String(val) }, return_response: true });
        const o = (r && r.response) || {};
        if (o.returncode) { this._toast('Cloud Govee : ' + String(o.stderr || o.stdout || 'erreur').trim().split('\n').pop().slice(0, 90)); return false; }
        if (ok) this._toast(ok);
        setTimeout(() => this._call('homeassistant', 'update_entity', {}, S), 1200);
        return true;
      } catch (e) { this._toast('Erreur : ' + (e.message || e)); return false; }
    }
    _amb(t, pal) {
      this._call('input_text', 'set_value', { value: String(t).slice(0, 100) }, AMB);
      if (this._h.states[PALE]) this._call('input_text', 'set_value', { value: (pal || []).join(',').slice(0, 100) }, PALE);
    }
    _toast(t) { const e = this.shadowRoot.querySelector('.toast'); e.textContent = t; e.classList.add('on'); clearTimeout(this._tt); this._tt = setTimeout(() => e.classList.remove('on'), 2600); }
    async _load() {
      const get = (f) => fetch('/local/plan3d/' + f + '?t=' + Date.now()).then((r) => (r.ok ? r.json() : null)).catch(() => null);
      [this.catalog, this.caps, this.fr] = await Promise.all([get('govee_h70c5_scenes.json'), get('govee_h70c5_caps.json'), get('govee_h70c5_fr.json')]);
      this._fav = (() => { try { return JSON.parse(localStorage.getItem('noel_fav') || '[]'); } catch (e) { return []; } })();
      this._renderTab();
    }
    _meta(s) { const m = this.fr && this.fr.scenes[String(s.id)]; return { name: (m && m.fr) || s.name, pal: (m && m.pal) || [] }; }
    _catName(c) { const m = this.fr && this.fr.categories.find((x) => x.en === c.name); return m ? m.fr : c.name; }
    _tree() {
      // Sapin réaliste : ~1400 touffes d'aiguilles (dégradé de verts selon profondeur), guirlande en festons
      let seed = 11; const rnd = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
      const TOP = 58, BOT = 452, CX = 200, HW = 160, half = (y) => 4 + ((y - TOP) / (BOT - TOP)) * HW;
      const G = [[10, 38, 24], [14, 50, 31], [19, 64, 39], [26, 80, 48], [36, 98, 58], [52, 118, 70]];
      const tufts = [];
      for (let i = 0; i < 1400; i++) {
        const v = Math.pow(rnd(), 0.8), y = TOP + 10 + v * (BOT - TOP - 16), hw = half(y);
        const tier = ((y - TOP) / (BOT - TOP)) * 7 % 1; // couches : bord inférieur de chaque étage plus large
        const reach = hw * (0.82 + 0.22 * tier);
        const u = (rnd() * 2 - 1), x = CX + u * reach * Math.sqrt(rnd() * 0.5 + 0.5);
        const e = Math.min(1, Math.abs(x - CX) / Math.max(reach, 1)), s = x < CX ? -1 : 1;
        const len = 8 + rnd() * 12 + e * 10, a = (18 + rnd() * 34) * Math.PI / 180;
        const side = x < CX ? 0.35 : 0, lum = Math.min(5, Math.max(0, Math.round(e * 3.0 + (1 - v) * 1.3 + rnd() * 1.8 - 0.7 - side * 2)));
        tufts.push({ x, y, s, len, a, lum, w: 2.2 + rnd() * 2.6 });
      }
      tufts.sort((p, q) => p.lum - q.lum);
      const needles = tufts.map((t) => { const c = G[t.lum]; const x2 = t.x + t.s * t.len * Math.cos(t.a), y2 = t.y + t.len * Math.sin(t.a);
        return `<path d="M${t.x.toFixed(1)} ${t.y.toFixed(1)}Q${((t.x + x2) / 2 + t.s * 2).toFixed(1)} ${((t.y + y2) / 2 - 2).toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}" stroke="rgb(${c})" stroke-width="${t.w.toFixed(1)}" stroke-linecap="round" fill="none"/>`; }).join('');
      // guirlande : guirlandes en festons sur 8 rangs, ampoules devant (vives) et derrière (atténuées)
      let wires = '', bulbs = '', n = 0;
      const rows = [0.1, 0.21, 0.32, 0.43, 0.54, 0.65, 0.76, 0.87];
      rows.forEach((f, r) => {
        const y0 = TOP + f * (BOT - TOP), hw = half(y0) * 0.9, segs = 2 + Math.round(f * 4), sag = 6 + f * 10, tilt = (r % 2 ? 1 : -1) * 6;
        let d = '';
        for (let k = 0; k < segs; k++) {
          const xa = CX - hw + (2 * hw * k) / segs, xb = CX - hw + (2 * hw * (k + 1)) / segs;
          const ya = y0 + tilt * ((xa - CX) / hw), yb = y0 + tilt * ((xb - CX) / hw), xm = (xa + xb) / 2, ym = (ya + yb) / 2 + sag * 2;
          d += (k ? '' : `M${xa.toFixed(1)} ${ya.toFixed(1)}`) + `Q${xm.toFixed(1)} ${ym.toFixed(1)} ${xb.toFixed(1)} ${yb.toFixed(1)}`;
          const m = Math.max(3, Math.round((xb - xa) / 11));
          for (let j = 0; j < m; j++) { const t = (j + 0.5) / m, x = (1 - t) * (1 - t) * xa + 2 * t * (1 - t) * xm + t * t * xb, y = (1 - t) * (1 - t) * ya + 2 * t * (1 - t) * ym + t * t * yb;
            bulbs += `<circle class="bl" data-i="${n++}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="2.6" style="animation-delay:-${((n * 0.37) % 2.4).toFixed(2)}s"/>`; }
        }
        wires += `<path d="${d}"/>`;
      });
      // ampoules du fond (à travers les branches)
      for (let i = 0; i < 46; i++) { const v = 0.08 + rnd() * 0.86, y = TOP + v * (BOT - TOP), x = CX + (rnd() * 2 - 1) * half(y) * 0.7;
        bulbs = `<circle class="bl back" data-i="${n++}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="1.9"/>` + bulbs; }
      this._nb = n;
      return `<svg viewBox="0 0 400 520" class="tree" role="img" aria-label="Aperçu du sapin">
      <defs>
        <radialGradient id="aura" cx=".5" cy=".55" r=".5"><stop offset="0" style="stop-color:var(--c,#f6d68a);stop-opacity:.22"/><stop offset="1" style="stop-color:var(--c,#f6d68a);stop-opacity:0"/></radialGradient>
        <linearGradient id="shade" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#000" stop-opacity=".35"/><stop offset=".45" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".45"/></linearGradient>
        <radialGradient id="star"><stop offset="0" stop-color="#fffbe9"/><stop offset=".35" stop-color="#f6d68a" stop-opacity=".9"/><stop offset="1" stop-color="#f6d68a" stop-opacity="0"/></radialGradient>
        <filter id="glow" x="-300%" y="-300%" width="700%" height="700%"><feGaussianBlur stdDeviation="2.4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
      </defs>
      <ellipse class="aura" cx="200" cy="270" rx="200" ry="230" fill="url(#aura)"/>
      <ellipse cx="200" cy="496" rx="150" ry="13" fill="rgba(0,0,0,.45)"/>
      <path d="M188 440 L212 440 L215 488 L185 488 Z" fill="#3a2516"/>
      <path d="M150 478 Q200 470 250 478 L244 500 Q200 506 156 500 Z" fill="#5b1520"/><path d="M152 480 Q200 473 248 480" stroke="#8a2a33" stroke-width="2" fill="none"/>
      <g class="needles">${needles}</g>
      <g class="wire" fill="none" stroke="rgba(20,24,20,.85)" stroke-width="1">${wires}</g>
      <g class="bulbs" filter="url(#glow)">${bulbs}</g>
      <g class="star"><circle cx="200" cy="52" r="26" fill="url(#star)" class="halo"/><path d="M200 34 L203.5 47.5 L216 44 L206 52 L216 60 L203.5 56.5 L200 70 L196.5 56.5 L184 60 L194 52 L184 44 L196.5 47.5 Z" fill="#f6d68a" stroke="#fff3c6" stroke-width=".8"/></g>
    </svg>`;
    }
    _build() {
      this._b = true;
      const r = this.attachShadow({ mode: 'open' });
      r.innerHTML = `<style>
  :host{display:block;--g:rgba(38,28,58,.55);--g2:rgba(25,18,38,.72);--b:rgba(246,214,138,.18);--b2:rgba(255,255,255,.08);--t:#fff;--m:#d9c4f0;--m2:#9d8fb3;--a:#f6d68a;--a2:#d4a23c;--ok:#7fdc9a;--c:#f6d68a}
  *{box-sizing:border-box}
  ha-icon{--mdc-icon-size:20px;display:inline-flex}
  .w{color:var(--t);font:500 14px/1.4 system-ui,Roboto,sans-serif;padding:12px;display:flex;flex-direction:column;gap:12px}
  .p{background:var(--g);border:1px solid var(--b);border-radius:18px;padding:16px;backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px)}
  .top{display:flex;align-items:center;gap:14px;padding:12px 16px}
  .id{display:flex;align-items:center;gap:12px;flex:1;min-width:0}
  .id .ico{width:44px;height:44px;border-radius:12px;display:grid;place-items:center;background:rgba(246,214,138,.12);color:var(--a)}
  h1{margin:0;font:600 18px system-ui;color:var(--a);letter-spacing:.2px}
  .id p{margin:2px 0 0;color:var(--m2);font-size:12.5px}
  .stat{display:flex;flex-direction:column;align-items:flex-end;gap:4px;min-width:0}
  .pill{display:inline-flex;align-items:center;gap:6px;padding:3px 10px;border-radius:999px;font:600 12px system-ui;background:rgba(255,255,255,.07);color:var(--m)}
  .pill:before{content:'';width:7px;height:7px;border-radius:50%;background:var(--m2)}
  .pill.on{background:rgba(127,220,154,.14);color:var(--ok)}.pill.on:before{background:var(--ok);box-shadow:0 0 8px var(--ok)}
  .pill.ko{background:rgba(240,122,122,.14);color:#f3a0a0}.pill.ko:before{background:#f07a7a}
  .amb{color:var(--m);font-size:12.5px;max-width:260px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .pwr{width:52px;height:52px;border-radius:50%;border:1px solid var(--b);background:rgba(255,255,255,.06);color:var(--m2);cursor:pointer;display:grid;place-items:center;transition:.2s;flex:none}
  .pwr ha-icon{--mdc-icon-size:26px}
  .pwr.on{background:radial-gradient(circle at 50% 35%,#fff3c9,var(--a) 45%,var(--a2));color:#2a1d44;border-color:transparent;box-shadow:0 0 22px rgba(246,214,138,.45)}
  .grid{display:grid;grid-template-columns:minmax(280px,340px) 1fr;gap:12px;align-items:start}
  @media (max-width:860px){.grid{grid-template-columns:1fr}}
  .grid>*{min-width:0}.left{display:flex;flex-direction:column;gap:12px}
  .h{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:0 0 12px;font:700 11px system-ui;letter-spacing:1.1px;text-transform:uppercase;color:var(--m2)}
  .h b{font:600 12px system-ui;letter-spacing:0;text-transform:none;color:var(--m)}
  .hero{padding:10px 14px 14px;display:flex;flex-direction:column;align-items:center}
  .tree{width:100%;max-width:290px;height:auto;display:block}
  .bl{fill:#3a3442;transition:fill .8s}.bl.back{opacity:.45}.aura{transition:opacity .6s}.off .aura{opacity:0}
  .on .bl{animation:tw 2.4s ease-in-out infinite alternate}@keyframes tw{from{opacity:.6}to{opacity:1}}
  .off .star{opacity:.3}.off .halo{display:none}
  .seg .bl{cursor:pointer}.bl.pick{stroke:#fff;stroke-width:2.4}
  .fx .bl{animation:none!important;transition:fill .15s linear,opacity .15s linear}
  @media (prefers-reduced-motion:reduce){.bl,.halo{animation:none!important}}
  .plan{width:100%;display:flex;justify-content:space-between;gap:8px;margin-top:6px;padding-top:10px;border-top:1px solid var(--b2);font-size:12.5px;color:var(--m)}
  .plan b{color:var(--t);font-weight:600}
  .sl{display:flex;align-items:center;gap:12px}
  .sl ha-icon{color:var(--m2)}
  .sl output{min-width:44px;text-align:right;font:600 14px system-ui;color:var(--a)}
  input[type=range]{-webkit-appearance:none;appearance:none;flex:1;height:8px;border-radius:4px;background:linear-gradient(90deg,var(--a) var(--v,50%),rgba(255,255,255,.12) var(--v,50%));outline:none;cursor:pointer}
  input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;width:22px;height:22px;border-radius:50%;background:#fff;border:3px solid var(--a);box-shadow:0 2px 6px rgba(0,0,0,.5)}
  input[type=range]::-moz-range-thumb{width:18px;height:18px;border-radius:50%;background:#fff;border:3px solid var(--a)}
  input[type=range].kel{background:linear-gradient(90deg,#ff8a2a,#ffd9a8,#fff,#cfe4ff)}
  .chips{display:flex;gap:6px;flex-wrap:wrap}
  .chip{border:1px solid var(--b2);background:rgba(255,255,255,.05);color:var(--m);border-radius:10px;padding:7px 12px;font:600 12.5px system-ui;cursor:pointer;transition:.15s}
  .chip:hover{border-color:var(--b);color:var(--t)}.chip.on{background:var(--a);border-color:var(--a);color:#2a1d44}
  .chip.ghost{background:none}
  .sub{color:var(--m2);font-size:12px;margin-top:8px}
  .row{display:flex;align-items:center;gap:12px;padding:10px 0;border-top:1px solid var(--b2)}
  .row:first-of-type{border-top:0;padding-top:0}
  .row .nm{flex:1;min-width:0}.row .nm small{display:block;color:var(--m2);font-size:12px}
  .sw{width:26px;height:26px;border-radius:8px;border:1px solid var(--b2);flex:none;background:#2d2a36}
  .tg{width:46px;height:26px;border-radius:13px;border:0;background:rgba(255,255,255,.16);position:relative;cursor:pointer;flex:none;transition:.2s}
  .tg:after{content:'';position:absolute;top:3px;left:3px;width:20px;height:20px;border-radius:50%;background:#fff;transition:.2s}
  .tg.on{background:var(--a)}.tg.on:after{left:23px}
  .nav{display:flex;gap:4px;padding:4px;background:var(--g2);border-radius:14px;overflow-x:auto;margin-bottom:14px;scrollbar-width:none}
  .nav::-webkit-scrollbar{display:none}
  .nav button{flex:1;min-width:max-content;display:flex;align-items:center;justify-content:center;gap:6px;border:0;background:none;color:var(--m2);border-radius:10px;padding:9px 12px;font:600 13px system-ui;cursor:pointer;transition:.15s}
  .nav button ha-icon{--mdc-icon-size:18px}
  .nav button:hover{color:var(--t)}.nav button.on{background:rgba(246,214,138,.16);color:var(--a)}
  .tool{display:flex;gap:10px;align-items:center;margin-bottom:10px}
  .search{flex:1;display:flex;align-items:center;gap:8px;background:rgba(255,255,255,.06);border:1px solid var(--b2);border-radius:12px;padding:0 12px;color:var(--m2)}
  .search input{flex:1;background:none;border:0;outline:0;color:var(--t);font:500 14px system-ui;padding:10px 0}
  .cats{display:flex;gap:6px;overflow-x:auto;padding-bottom:4px;margin-bottom:12px;scrollbar-width:thin}
  .cats .chip{flex:none}.cats .chip span{opacity:.6;margin-left:4px;font-weight:500}
  .scn{display:grid;grid-template-columns:repeat(auto-fill,minmax(112px,1fr));gap:10px;max-height:calc(100vh - 330px);min-height:280px;overflow-y:auto;padding:2px;scrollbar-width:thin}
  .tile{position:relative;border:1px solid var(--b2);background:rgba(255,255,255,.035);color:var(--t);border-radius:14px;padding:12px 8px 10px;cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:8px;text-align:center;font:600 12.5px/1.25 system-ui;transition:.15s;min-height:132px}
  .tile:hover{background:rgba(255,255,255,.08);border-color:var(--b)}
  .tile .im{width:64px;height:64px;border-radius:50%;background:#1b1823;display:grid;place-items:center;overflow:hidden;box-shadow:inset 0 0 0 1px rgba(255,255,255,.06)}
  .tile img{width:64px;height:64px;object-fit:contain;transform:scale(1.2)}
  .tile .pl{display:flex;gap:3px;margin-top:auto}.tile .pl i{width:9px;height:9px;border-radius:50%}
  .tile.on{border-color:var(--a);background:rgba(246,214,138,.1);box-shadow:0 0 0 1px var(--a) inset}
  .tile.on:after{content:'Actif';position:absolute;top:7px;left:8px;font:700 9.5px system-ui;letter-spacing:.6px;text-transform:uppercase;color:#2a1d44;background:var(--a);padding:2px 6px;border-radius:6px}
  .fv{position:absolute;top:5px;right:5px;width:26px;height:26px;border-radius:8px;display:grid;place-items:center;color:var(--m2);opacity:.55}
  .fv ha-icon{--mdc-icon-size:17px}.fv.y{color:var(--a);opacity:1}.tile:hover .fv{opacity:1}
  .sws{display:grid;grid-template-columns:repeat(auto-fill,minmax(104px,1fr));gap:10px}
  .swb{border:1px solid var(--b2);background:rgba(255,255,255,.035);color:var(--t);border-radius:14px;padding:12px 8px;cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:8px;font:600 12.5px system-ui;transition:.15s}
  .swb:hover{border-color:var(--b)}.swb.on{border-color:var(--a);box-shadow:0 0 0 1px var(--a) inset}
  .swb i{width:34px;height:34px;border-radius:50%;box-shadow:0 0 14px -2px var(--x)}
  .swb small{color:var(--m2);font-weight:500;font-size:11.5px}
  input[type=color]{width:44px;height:36px;border:1px solid var(--b2);border-radius:10px;background:none;padding:2px;cursor:pointer}
  table{width:100%;border-collapse:collapse;font-size:13px}
  td,th{padding:9px 4px;border-top:1px solid var(--b2);text-align:left}th{color:var(--m2);font:700 11px system-ui;text-transform:uppercase;letter-spacing:.8px;border-top:0}
  tr.now td{color:var(--a)}
  .note{color:var(--m2);font-size:12.5px;line-height:1.5}.note b{color:var(--m)}
  .kv{display:grid;grid-template-columns:auto 1fr;gap:8px 16px;font-size:13px}.kv span{color:var(--m2)}
  .btn{border:1px solid var(--b);background:rgba(246,214,138,.12);color:var(--a);border-radius:10px;padding:9px 14px;font:600 13px system-ui;cursor:pointer}
  .btn.pri{background:var(--a);color:#2a1d44;border-color:var(--a)}
  .toast{position:fixed;left:50%;bottom:24px;transform:translate(-50%,40px);opacity:0;background:#241b33;border:1px solid var(--b);color:var(--t);padding:10px 16px;border-radius:12px;transition:.3s;z-index:9;font-size:13px;pointer-events:none}
  .toast.on{opacity:1;transform:translate(-50%,0)}
  .foot:empty{display:none}
  .ftxt{text-align:center;color:var(--m2);font-size:12px}
</style>
<div class="w">
  <div class="p top">
    <div class="id"><div class="ico"><ha-icon icon="mdi:pine-tree"></ha-icon></div><div><h1>Sapin de Noël</h1><p>Salle à manger · Govee H70C5 · 30 m</p></div></div>
    <div class="stat"><span class="pill st">–</span><span class="amb"></span></div>
    <button class="pwr" data-a="toggle" title="Allumer / éteindre" aria-label="Allumer ou éteindre le sapin"><ha-icon icon="mdi:power"></ha-icon></button>
  </div>
  <div class="grid">
    <div class="left">
      <div class="p hero"><div class="tw">${this._tree()}</div><div class="plan"><span class="pl1">–</span><b class="pl2"></b></div></div>
      <div class="p">
        <div class="h">Luminosité</div>
        <div class="sl"><ha-icon icon="mdi:brightness-6"></ha-icon><input type="range" min="1" max="100" step="1" class="br" aria-label="Luminosité"><output class="bv">–</output></div>
        <div class="h" style="margin:16px 0 10px">Minuterie <b class="tmi"></b></div>
        <div class="chips">${[15, 30, 60, 120].map((m) => `<button class="chip" data-a="tmr" data-v="${m}">${m >= 60 ? m / 60 + ' h' : m + ' min'}</button>`).join('')}<button class="chip ghost" data-a="tmr" data-v="0">Annuler</button></div>
      </div>
      <div class="p sync">
        <div class="h">Lumières synchronisées <button class="tg hg" data-a="harm" aria-label="Synchronisation des lumières"></button></div>
        ${SYNC.map(([e, n, i]) => `<div class="row" data-e="${e}"><ha-icon icon="${i}" style="color:var(--m2)"></ha-icon><div class="nm">${n}<small>–</small></div><span class="sw"></span></div>`).join('')}
        <div class="sub">Suivent le sapin pendant la période de Noël et prennent la couleur dominante de la scène choisie ici.</div>
      </div>
    </div>
    <div class="p right">
      <div class="nav">${TABS.map(([k, n, i]) => `<button data-a="tab" data-v="${k}"><ha-icon icon="${i}"></ha-icon>${n}</button>`).join('')}</div>
      <div class="pane"></div>
    </div>
  </div>
  <div class="foot"></div>
  <div class="toast" role="status"></div>
</div>`;
      const w = r.querySelector('.w');
      w.addEventListener('click', (e) => this._click(e));
      w.addEventListener('change', (e) => this._chg(e));
      w.addEventListener('input', (e) => this._inp(e));
      const fd = r.querySelector('.foot');
      if (this.cfg.footer && window.loadCardHelpers) window.loadCardHelpers().then((hp) => { const el = hp.createCardElement(this.cfg.footer); el.hass = this._h; this._foot = el; fd.appendChild(el); }).catch(() => {});
      else fd.innerHTML = `<div class="ftxt">maison_noel · v${esc(this.cfg.version || '3.0.0')} · ${esc(this.cfg.date || '13/12/2026')}</div>`;
      this._load();
    }
    _click(e) {
      const b = e.target.closest('[data-a]'), bulb = e.target.closest('.bl');
      if (bulb && this.tab === 'zones') { const s = this._segOf(+bulb.dataset.i); this.sel.has(s) ? this.sel.delete(s) : this.sel.add(s); this._paintSel(); return; }
      if (!b) return;
      const a = b.dataset.a, v = b.dataset.v;
      if (a === 'toggle') this._call('light', 'toggle', {}, L);
      else if (a === 'tab') { this.tab = v; this._renderTab(); }
      else if (a === 'harm') this._call('input_boolean', 'toggle', {}, HARM);
      else if (a === 'prog') this._call('input_boolean', 'toggle', {}, PROG);
      else if (a === 'col') { const c = COLORS[+v]; this._call('light', 'turn_on', { rgb_color: c[1] }, L); this._amb('Couleur : ' + c[0], []); }
      else if (a === 'wh') { const w = WHITES[+v]; this._call('light', 'turn_on', { color_temp_kelvin: w[1] }, L); this._amb('Blanc : ' + w[0], []); }
      else if (a === 'cat') { this.cat = +v; this.q = ''; this._renderScenes(true); }
      else if (a === 'fav') { e.stopPropagation(); const f = new Set(this._fav); f.has(v) ? f.delete(v) : f.add(v); this._fav = [...f]; try { localStorage.setItem('noel_fav', JSON.stringify(this._fav)); } catch (er) {} this._renderScenes(); }
      else if (a === 'sc') {
        if (e.target.closest('.fv')) return;
        const s = this._scene(v); if (!s) return; const m = this._meta(s);
        if (this._h.states[L] && this._h.states[L].state !== 'on') this._call('light', 'turn_on', {}, L);
        this._sh('scene', v); this._amb('Scène : ' + m.name, m.pal); this._toast('Scène « ' + m.name + ' »');
      }
      else if (a === 'mus') { const s = this.shadowRoot.querySelector('.sens'); this._cl('music', v + ' ' + (s ? s.value : 60), 'Mode musique activé').then((k) => k && this._amb('Musique : ' + b.textContent.trim(), [])); }
      else if (a === 'diy') { this._cl('diy', v, 'Effet DIY lancé').then((k) => k && this._amb('DIY : ' + b.textContent.trim(), [])); }
      else if (a === 'segall') { this.sel = new Set(Array.from({ length: this._nseg() }, (_, i) => i)); this._paintSel(); }
      else if (a === 'segnone') { this.sel.clear(); this._paintSel(); }
      else if (a === 'segapply') {
        if (!this.sel.size) return this._toast('Touchez des ampoules du sapin pour choisir les zones');
        const c = this.shadowRoot.querySelector('.segc').value, n = parseInt(c.slice(1), 16);
        this._segCol = this._segCol || {}; [...this.sel].forEach((s) => (this._segCol[s] = c));
        this._cl('seg', n + ' ' + [...this.sel].sort((x, y) => x - y).join(','), 'Zones colorées').then((k) => k && this._amb('Couleurs par zones', [c.slice(1)])); this._paint();
      }
      else if (a === 'segpat') {
        const n = this._nseg(), cols = v.split(','); this._segCol = {}; const groups = {};
        for (let i = 0; i < n; i++) { const c = cols[i % cols.length]; this._segCol[i] = c; (groups[c] = groups[c] || []).push(i); }
        Object.entries(groups).reduce((p, [c, segs]) => p.then((k) => k !== false && this._cl('seg', parseInt(c.slice(1), 16) + ' ' + segs.join(','))), Promise.resolve()).then((k) => k && this._toast('Motif appliqué'));
        this._amb('Motif : ' + b.title, cols.map((c) => c.slice(1))); this._paint();
      }
      else if (a === 'tmr') { if (v === '0') this._call('timer', 'cancel', {}, TMR); else { const m = +v; this._call('timer', 'start', { duration: `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}:00` }, TMR); this._toast(`Extinction dans ${m >= 60 ? m / 60 + ' h' : m + ' min'}`); } }
      else if (a === 'refresh') { this._toast('Mise à jour…'); this._cl('catalog').then(() => this._cl('caps')).then(() => this._load()).then(() => this._toast(this._cloudOk() ? 'Cloud Govee connecté' : 'Cloud Govee indisponible')); }
    }
    _chg(e) {
      const t = e.target;
      if (t.classList.contains('br')) { this._hold = Date.now(); this._call('light', 'turn_on', { brightness_pct: +t.value }, L); }
      else if (t.classList.contains('pick')) { this._call('light', 'turn_on', { rgb_color: toRgb(t.value) }, L); this._amb('Couleur : ' + t.value, [t.value.slice(1)]); }
      else if (t.classList.contains('kel')) { this._call('light', 'turn_on', { color_temp_kelvin: +t.value }, L); this._amb('Blanc : ' + t.value + ' K', []); }
    }
    _inp(e) {
      const t = e.target;
      if (t.classList.contains('br')) { this._hold = Date.now(); this.shadowRoot.querySelector('.bv').textContent = t.value + ' %'; t.style.setProperty('--v', t.value + '%'); }
      else if (t.classList.contains('q')) { this.q = t.value; clearTimeout(this._qt); this._qt = setTimeout(() => this._renderScenes(), 180); }
      else if (t.classList.contains('kel')) this.shadowRoot.querySelector('.kvv').textContent = t.value + ' K';
      else if (t.classList.contains('sens')) this.shadowRoot.querySelector('.sv').textContent = t.value;
    }
    _nseg() { return (this.caps && this.caps.segments) || 15; }
    _segOf(i) { return Math.min(this._nseg() - 1, Math.floor((i / (this._nb || N)) * this._nseg())); }
    _scene(id) { if (!this.catalog) return null; for (const c of this.catalog.categories) for (const s of c.scenes) if (String(s.id) === String(id)) return s; return null; }
    _cloudOk() { return this.caps && this.caps.cloud === 'ok'; }
    _cloudMsg() { return `<div class="note">Cette fonction passe par le <b>cloud Govee</b> (non disponible en local). ${this.caps && this.caps.error ? 'Erreur : ' + esc(this.caps.error) : 'Vérifiez la clé <b>govee_api_key</b> dans secrets.yaml puis « Mettre à jour » dans l\'onglet Appareil.'}</div>`; }
    _renderTab() {
      const r = this.shadowRoot; if (!r || !this._h) return;
      r.querySelectorAll('.nav button').forEach((b) => b.classList.toggle('on', b.dataset.v === this.tab));
      r.querySelector('.tw').classList.toggle('seg', this.tab === 'zones');
      const p = r.querySelector('.pane'), H = this._h.states, t = this.tab;
      if (t === 'scenes') {
        const n = this.catalog ? this.catalog.categories.reduce((x, c) => x + c.scenes.length, 0) : 0;
        p.innerHTML = this.catalog ? `<div class="tool"><label class="search"><ha-icon icon="mdi:magnify"></ha-icon><input type="search" class="q" placeholder="Rechercher parmi ${n} scènes" value="${esc(this.q)}" aria-label="Rechercher une scène"></label></div><div class="cats"></div><div class="scn"></div>` : `<div class="note">Catalogue des scènes indisponible : onglet Appareil → « Mettre à jour ».</div>`;
        this._renderScenes(true);
      } else if (t === 'couleurs') {
        p.innerHTML = `<div class="h">Couleurs unies</div><div class="sws">${COLORS.map((c, i) => `<button class="swb" data-a="col" data-v="${i}"><i style="background:${hex(c[1])};--x:${hex(c[1])}"></i>${c[0]}</button>`).join('')}</div>
          <div class="row" style="margin-top:14px;border-top:1px solid var(--b2);padding-top:12px"><div class="nm">Couleur personnalisée<small>Choisir n'importe quelle teinte</small></div><input type="color" class="pick" value="#ff1a1a" aria-label="Couleur personnalisée"></div>`;
      } else if (t === 'blancs') {
        p.innerHTML = `<div class="h">Blancs</div><div class="sws">${WHITES.map((w, i) => `<button class="swb" data-a="wh" data-v="${i}"><i style="background:${hex(k2rgb(w[1]))};--x:${hex(k2rgb(w[1]))}"></i>${w[0]}<small>${w[1]} K</small></button>`).join('')}</div>
          <div class="h" style="margin-top:16px">Température <b class="kvv">2700 K</b></div><div class="sl"><input type="range" min="2000" max="9000" step="100" value="2700" class="kel" aria-label="Température de blanc"></div>`;
      } else if (t === 'musique') {
        p.innerHTML = `<div class="h">Synchronisation musicale <b>micro du contrôleur</b></div>${this._cloudOk() && this.caps.music && this.caps.music.length ? `<div class="h" style="margin-bottom:6px">Sensibilité <b class="sv">60</b></div><div class="sl"><input type="range" min="0" max="100" value="60" class="sens" style="--v:60%" aria-label="Sensibilité"></div><div class="sws" style="margin-top:14px">${this.caps.music.map((m) => `<button class="swb" data-a="mus" data-v="${m.id}"><ha-icon icon="mdi:music-note"></ha-icon>${esc(m.name)}</button>`).join('')}</div>` : this._cloudMsg()}`;
      } else if (t === 'zones') {
        p.innerHTML = `<div class="h">Couleur par zones <b>${this._nseg()} zones</b></div>${this._cloudOk() ? `<div class="note">Touchez les ampoules de l'aperçu pour sélectionner des zones, choisissez une couleur puis appliquez.</div>
          <div class="row" style="margin-top:10px"><div class="nm">Couleur<small class="nsel">Aucune zone</small></div><input type="color" class="segc" value="#ff1a1a"></div>
          <div class="chips"><button class="chip on" data-a="segapply">Appliquer</button><button class="chip" data-a="segall">Tout sélectionner</button><button class="chip ghost" data-a="segnone">Effacer</button></div>
          <div class="h" style="margin-top:18px">Motifs</div><div class="sws">${[['Noël classique', '#ff1a1a,#19e63a,#ffc419'], ['Sucre d\'orge', '#ff1a1a,#ffffff'], ['Sapin doré', '#19e63a,#ffb000'], ['Hiver', '#ffffff,#3d9bff'], ['Arc-en-ciel', '#ff0000,#ff8000,#ffd000,#00c828,#3d7bff,#9a3dff'], ['Rose et or', '#ff4fa0,#ffb000']].map(([n, c]) => `<button class="swb" data-a="segpat" data-v="${c}" title="${n}"><span style="display:flex;gap:4px">${c.split(',').map((x) => `<i style="width:16px;height:16px;background:${x};--x:${x}"></i>`).join('')}</span>${n}</button>`).join('')}</div>` : this._cloudMsg()}`;
      } else if (t === 'programme') {
        const pg = H[PROG], now = new Date(), w0 = windowFor(now), rows = [['Semaine (lun. → ven.)', '16:30 → 00:00', 'Semaine'], ['Week-end (sam., dim.)', '08:00 → 01:00', 'Week-end'], ['Vacances (19/12 → 03/01)', '08:00 → 01:00', 'Vacances de Noël'], ['Réveillons (24 et 31/12)', '08:00 → 04:00', 'Réveillon']];
        p.innerHTML = `<div class="row" style="border:0;padding-top:0"><div class="nm">Planning automatique<small>Du 6 décembre au 15 janvier, chaque année</small></div><button class="tg ${pg && pg.state === 'on' ? 'on' : ''}" data-a="prog" aria-label="Planning automatique"></button></div>
          <table><tr><th>Jours</th><th>Horaire</th></tr>${rows.map(([a, b, k]) => `<tr class="${w0 && w0.kind === k ? 'now' : ''}"><td>${a}</td><td>${b}</td></tr>`).join('')}</table>
          <div class="note" style="margin-top:12px">${w0 ? `Aujourd'hui (${w0.kind.toLowerCase()}) : <b>${hm(w0.s)} → ${hm(w0.e)}</b>.` : 'Hors période : le planning est en pause.'} Le planning allume le sapin sans changer sa scène. La minuterie (à gauche) reste prioritaire pour une extinction anticipée.</div>`;
      } else if (t === 'appareil') {
        const s = H[S], c = this.caps, n = this.catalog ? this.catalog.categories.reduce((x, k) => x + k.scenes.length, 0) : 0;
        p.innerHTML = `<div class="kv">
          <span>Modèle</span><b>Govee Christmas String Lights 2 · H70C5 (30 m, RGBWIC)</b>
          <span>Emplacement</span><b>Sapin de la salle à manger</b>
          <span>Adresse IP</span><b>192.168.20.20 (VLAN IoT)</b>
          <span>Réseau local</span><b><span class="pill ${s && s.state !== 'unavailable' ? 'on' : 'ko'}">${s && s.state !== 'unavailable' ? 'Connecté' : 'Injoignable'}</span></b>
          <span>Cloud Govee</span><b><span class="pill ${this._cloudOk() ? 'on' : 'ko'}">${this._cloudOk() ? 'Actif' : c && c.cloud === 'error' ? 'Erreur' : 'Non configuré'}</span></b>
          <span>Scènes</span><b>${n ? n + ' · catalogue du ' + esc(this.catalog.updated) : '—'}</b></div>
          <div style="margin-top:14px"><button class="btn" data-a="refresh">Mettre à jour le catalogue</button></div>
          <div class="note" style="margin-top:14px"><b>Uniquement dans l'app Govee :</b> cartographie des ampoules, création d'effets DIY, DreamView, mises à jour du firmware. Une scène lancée depuis l'app n'est pas connue de Home Assistant : les lumières synchronisées prennent alors la seule couleur transmise par Govee.</div>
          ${this._cloudOk() && c.diy && c.diy.length ? `<div class="h" style="margin-top:16px">Mes effets DIY</div><div class="sws">${c.diy.map((d) => `<button class="swb" data-a="diy" data-v="${d.id}"><ha-icon icon="mdi:auto-fix"></ha-icon>${esc(d.name)}</button>`).join('')}</div>` : ''}`;
      }
      this._upd();
    }
    _renderScenes(cats) {
      const r = this.shadowRoot, box = r.querySelector('.scn'); if (!box || !this.catalog) return;
      const all = this.catalog.categories.flatMap((c) => c.scenes);
      const list = [{ name: 'Favoris', scenes: all.filter((s) => this._fav.includes(String(s.id))) }].concat(this.catalog.categories.map((c) => ({ name: this._catName(c), scenes: c.scenes })));
      if (this.cat >= list.length) this.cat = 1;
      if (cats !== false) r.querySelector('.cats').innerHTML = list.map((c, i) => `<button class="chip ${i === this.cat && !this.q ? 'on' : ''}" data-a="cat" data-v="${i}">${i === 0 ? '★ ' : ''}${esc(c.name)}<span>${c.scenes.length}</span></button>`).join('');
      const q = this.q.trim().toLowerCase();
      const items = q ? all.filter((s) => { const m = this._meta(s); return m.name.toLowerCase().includes(q) || s.name.toLowerCase().includes(q); }) : list[this.cat].scenes;
      const cur = ((this._h.states[AMB] || {}).state || '').replace(/^Scène : /, '');
      box.innerHTML = items.map((s) => { const m = this._meta(s), f = this._fav.includes(String(s.id));
        return `<div class="tile ${cur === m.name ? 'on' : ''}" data-a="sc" data-v="${s.id}" role="button" tabindex="0" title="${esc(m.name)}"><span class="fv ${f ? 'y' : ''}" data-a="fav" data-v="${s.id}" role="button" aria-label="Favori"><ha-icon icon="${f ? 'mdi:star' : 'mdi:star-outline'}"></ha-icon></span><span class="im"><img data-id="${s.id}" src="${NEONC[s.id] || BLANK}" alt=""></span>${esc(m.name)}<span class="pl">${m.pal.slice(0, 4).map((c) => `<i style="background:#${c}"></i>`).join('')}</span></div>`; }).join('') || `<div class="note">${q ? 'Aucune scène ne correspond.' : 'Aucun favori : touchez l\'étoile d\'une scène pour l\'ajouter.'}</div>`;
      box.querySelectorAll('img[data-id]').forEach((im) => { if (!NEONC[im.dataset.id]) neon(im.dataset.id).then((u) => { if (u) im.src = u; }); });
    }
    _paintSel() {
      const r = this.shadowRoot; r.querySelectorAll('.bl').forEach((b) => b.classList.toggle('pick', this.sel.has(this._segOf(+b.dataset.i))));
      const n = r.querySelector('.nsel'); if (n) n.textContent = this.sel.size ? this.sel.size + ' zone' + (this.sel.size > 1 ? 's' : '') + ' sélectionnée' + (this.sel.size > 1 ? 's' : '') : 'Aucune zone';
    }
    _pal() { const v = ((this._h.states[PALE] || {}).state || ''); return /^[0-9a-f]{6}(,[0-9a-f]{6})*$/i.test(v) ? v.split(',').map((x) => '#' + x) : null; }
    // 22/12/2026 v3.1.0 : l'aperçu reproduit l'effet de la scène en cours (couleurs + type d'animation)
    _fxMode(amb) {
      if (/^Musique/.test(amb)) return 'fete';
      if (/^DIY/.test(amb)) return 'flux';
      if (!/^Scène : /.test(amb)) return 'fixe';
      const fr = amb.slice(8); let en = '', cat = '';
      if (this.catalog) for (const c of this.catalog.categories) for (const x of c.scenes) if (this._meta(x).name === fr) { en = x.name; cat = c.name; }
      const t = (fr + ' ' + en).toLowerCase();
      if (/feu|flamme|bougie|chandel|fire|candle|flame|lave|lava/.test(t)) return 'flamme';
      if (/étoil|etoil|neige|flocon|scintill|paillet|artifice|star|snow|twinkl|glitter|firework|spark|météor|meteor|luciole|firefl/.test(t)) return 'scint';
      if (/océan|ocean|aurore|aurora|vague|wave|mer |sea|rivière|river|cascade|water|eau|arc-en-ciel|rainbow/.test(t)) return 'vague';
      if (/disco|fête|fete|party|dance|danse|club|flash|strob|rave|dj/.test(t)) return 'fete';
      if (/respir|breath|sommeil|sleep|médit|medit|yoga|doux|soft|calme|calm|relax|romant/.test(t) || cat === 'Relaxation' || cat === 'Emotion') return 'respi';
      return 'flux';
    }
    _bl() { if (!this._bls) this._bls = [...this.shadowRoot.querySelectorAll('.bl')].map((b) => ({ b, i: +b.dataset.i, y: +b.getAttribute('cy'), k: b.classList.contains('back') ? 0.45 : 1, ph: Math.random() * 6.28, w: 0.6 + Math.random() * 1.8 })); return this._bls; }
    _tick() {
      if (!this.isConnected) { clearInterval(this._anim); this._anim = null; return; }
      if (document.hidden || !this._fx) return;
      const f = this._fx, t = performance.now() / 1000, C = f.cols, n = C.length;
      const mix = (p) => { p = ((p % n) + n) % n; const z = Math.floor(p), a = C[z], b = C[(z + 1) % n], u = p - z; return a.map((v, j) => Math.round(v + (b[j] - v) * u)); };
      for (const q of this._bl()) {
        let c, o = 1;
        switch (f.mode) {
          case 'flux': c = mix(q.i / 9 - t * 0.9); break;
          case 'vague': c = mix(q.y / 70 - t * 0.6); o = 0.7 + 0.3 * Math.sin(q.y / 25 - t * 2.2); break;
          case 'respi': c = mix(q.i / 14 + t * 0.08); o = 0.25 + 0.75 * Math.pow(Math.sin(t * Math.PI / 4), 2); break;
          case 'scint': c = C[q.i % n]; o = 0.25 + 0.75 * Math.pow(Math.max(0, Math.sin(t * q.w * 2 + q.ph)), 6); if (o > 0.9) c = c.map((v) => Math.round(v + (255 - v) * 0.6)); break;
          case 'flamme': c = mix(q.i / 5 + Math.sin(t * 0.7 + q.ph)); o = 0.55 + 0.45 * Math.abs(Math.sin(t * q.w * 5 + q.ph) * Math.sin(t * 3.1 + q.ph * 2)); break;
          case 'fete': { const st = Math.floor(t * 3); c = C[(q.i + st) % n]; o = (st + q.i) % 3 ? 1 : 0.35; break; }
          default: c = C[q.i % n];
        }
        q.b.style.fill = `rgb(${c[0]},${c[1]},${c[2]})`; q.b.style.opacity = (q.k * o).toFixed(2);
      }
    }
    _paint() {
      const r = this.shadowRoot, H = this._h.states, s = H[S], a = (s && s.attributes) || {}, l = H[L] || {}, la = l.attributes || {};
      const on = l.state === 'on', k = +a.kelvin || 0, amb = (H[AMB] || {}).state || '';
      const base = la.rgb_color ? hex(la.rgb_color) : k ? hex(k2rgb(k)) : hex([a.r ?? 255, a.g ?? 210, a.b ?? 140]);
      const pal = on ? this._pal() : null, segm = on && this._segCol && /^(Motif|Couleurs par zones)/.test(amb);
      const tw = r.querySelector('.tw'); tw.classList.toggle('on', on); tw.classList.toggle('off', !on); r.host.style.setProperty('--c', pal && pal.length ? pal[0] : base);
      r.querySelector('.tree').style.filter = on ? `brightness(${0.8 + (la.brightness || 0) / 900})` : 'saturate(.6) brightness(.75)';
      const mode = !on || segm ? 'fixe' : this._fxMode(amb), cols = (pal && pal.length ? pal : [base]).map(toRgb);
      this._fx = { mode, cols }; const anim = on && mode !== 'fixe'; tw.classList.toggle('fx', anim);
      if (anim && !this._anim) this._anim = setInterval(() => this._tick(), 150);
      if (!anim && this._anim) { clearInterval(this._anim); this._anim = null; }
      if (anim) return this._tick();
      r.querySelectorAll('.bl').forEach((b) => { const i = +b.dataset.i; b.style.opacity = ''; b.style.fill = !on ? '' : segm ? (this._segCol[this._segOf(i)] || base) : pal && pal.length > 1 ? pal[i % pal.length] : base; });
    }
    _upd() {
      const r = this.shadowRoot, H = this._h.states, l = H[L], s = H[S]; if (!r) return;
      const on = !!l && l.state === 'on', av = !!l && l.state !== 'unavailable', la = (l && l.attributes) || {};
      const amb = (H[AMB] || {}).state || '', pct = Math.round((la.brightness || 0) / 2.55);
      r.querySelector('.pwr').classList.toggle('on', on);
      const st = r.querySelector('.st'); st.className = 'pill st ' + (!av ? 'ko' : on ? 'on' : ''); st.textContent = !av ? 'Injoignable' : on ? 'Allumé · ' + pct + ' %' : 'Éteint';
      r.querySelector('.amb').textContent = on && amb && amb !== 'unknown' ? amb : '';
      const br = r.querySelector('.br');
      if (!this._hold || Date.now() - this._hold > 4000) { br.value = pct || 1; br.style.setProperty('--v', (pct || 1) + '%'); r.querySelector('.bv').textContent = pct + ' %'; }
      const tm = H[TMR], tmi = r.querySelector('.tmi'); tmi.textContent = tm && tm.state === 'active' ? 'extinction à ' + hm(new Date(tm.attributes.finishes_at)) : '';
      const now = new Date(), w0 = windowFor(now), y = new Date(now); y.setDate(y.getDate() - 1); const wy = windowFor(y);
      const act = [wy, w0].find((w) => w && now >= w.s && now < w.e), pg = H[PROG] && H[PROG].state === 'on';
      r.querySelector('.pl1').textContent = !pg ? 'Planning désactivé' : act ? 'Planning : allumé jusqu\'à' : w0 && now < w0.s ? 'Planning : allumage à' : H[SAISON] && H[SAISON].state === 'on' ? 'Planning : terminé pour aujourd\'hui' : 'Hors période de Noël';
      r.querySelector('.pl2').textContent = pg && act ? hm(act.e) : pg && w0 && now < w0.s ? hm(w0.s) : '';
      const hg = H[HARM]; r.querySelector('.hg').classList.toggle('on', !!hg && hg.state === 'on'); r.querySelector('.sync').style.opacity = hg ? '' : '.5';
      r.querySelectorAll('.sync .row').forEach((row) => { const e = H[row.dataset.e], o = e && e.state === 'on', c = e && e.attributes.rgb_color;
        row.querySelector('small').textContent = !e ? 'Indisponible' : o ? 'Allumé' + (e.attributes.brightness ? ' · ' + Math.round(e.attributes.brightness / 2.55) + ' %' : '') : 'Éteint';
        row.querySelector('.sw').style.background = o && c ? hex(c) : ''; row.querySelector('.sw').style.boxShadow = o && c ? `0 0 12px -2px ${hex(c)}` : ''; });
      r.querySelectorAll('[data-a="col"]').forEach((b) => b.classList.toggle('on', on && amb === 'Couleur : ' + COLORS[+b.dataset.v][0]));
      r.querySelectorAll('[data-a="wh"]').forEach((b) => b.classList.toggle('on', on && amb === 'Blanc : ' + WHITES[+b.dataset.v][0]));
      const cur = amb.replace(/^Scène : /, ''); r.querySelectorAll('.tile').forEach((t) => t.classList.toggle('on', t.title === cur));
      this._paint();
    }
  }
  if (!customElements.get(TAG)) customElements.define(TAG, NoelCard);
  window.customCards = window.customCards || []; window.customCards.push({ type: TAG, name: 'Noël', description: 'Sapin de Noël et guirlande Govee H70C5' });
})();
