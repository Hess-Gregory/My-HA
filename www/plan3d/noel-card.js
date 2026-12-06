/* noel-card.js — maison_noel v2.1.0 · 06/12/2026
   Sapin de la salle à manger — guirlande Govee H70C5 (30 m, RGBWIC)
   Local (LAN) : marche/arrêt, luminosité, couleurs, blancs, 130+ scènes Govee.
   Cloud (clé API dans secrets.yaml) : modes musique, couleur par zones, DIY. */
(() => {
  const L = 'light.guirlande_de_noel', S = 'sensor.guirlande_govee_etat', AMB = 'input_text.noel_ambiance', TMR = 'timer.noel_minuterie';
  const SH = (cmd, val) => ['shell_command', 'govee_guirlande', { cmd, val: val == null ? '' : String(val) }];
  const COLORS = [['Rouge Noël', [255, 0, 0]], ['Vert sapin', [0, 200, 40]], ['Or', [255, 150, 0]], ['Bleu glacier', [40, 140, 255]], ['Violet', [150, 40, 255]], ['Rose', [255, 60, 150]], ['Cyan', [0, 220, 220]], ['Orange', [255, 80, 0]]];
  const WHITES = [['Bougie', 2000], ['Blanc chaud', 2700], ['Blanc doux', 3500], ['Blanc neutre', 4500], ['Blanc neige', 6500], ['Blanc glacé', 9000]];
  const N = 64; // ampoules dessinées sur le sapin
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const k2rgb = (k) => { const t = k / 100; let r, g, b; if (t <= 66) { r = 255; g = 99.47 * Math.log(t) - 161.1; b = t <= 19 ? 0 : 138.5 * Math.log(t - 10) - 305; } else { r = 329.7 * Math.pow(t - 60, -0.1332); g = 288.1 * Math.pow(t - 60, -0.0755); b = 255; } const c = (v) => Math.max(0, Math.min(255, Math.round(v))); return [c(r), c(g), c(b)]; };
  const hex = (a) => '#' + a.map((v) => v.toString(16).padStart(2, '0')).join('');
  const PAL = { noel: ['#ff2a2a', '#16c83a', '#ffd27a', '#ffffff'], neige: ['#ffffff', '#bfe3ff', '#7fc4ff'], feu: ['#ff4500', '#ff9a00', '#ffd27a'], ocean: ['#00b4ff', '#0066ff', '#00e0c0'], fete: ['#ff2a2a', '#ffd000', '#16c83a', '#3d7bff', '#b63dff', '#ff4fa0'] };
  const palFor = (n) => { n = (n || '').toLowerCase(); if (/no[eë]l|christ|xmas|santa|sapin|tree|gift|cadeau/.test(n)) return PAL.noel; if (/neige|snow|ice|glace|winter|hiver|frost/.test(n)) return PAL.neige; if (/feu|fire|candle|bougie|sunset|sunrise|aurore/.test(n)) return PAL.feu; if (/ocean|mer|sea|aurora|boréale|wave/.test(n)) return PAL.ocean; return PAL.fete; };

  class NoelCard extends HTMLElement {
    setConfig(c) { this.cfg = c || {}; this.tab = 'couleurs'; this.cat = 0; this.q = ''; this.sel = new Set(); }
    getCardSize() { return 12; }
    set hass(h) { this._h = h; if (!this._b) this._build(); this._upd(); }
    _call(d, s, data, ent) { return this._h.callService(d, s, data || {}, ent ? { entity_id: ent } : undefined).catch((e) => this._toast('Erreur : ' + (e.message || e))); }
    _sh(cmd, val) { return this._call(...SH(cmd, val)).then(() => setTimeout(() => this._call('homeassistant', 'update_entity', {}, S), 1200)); }
    // commandes cloud : on lit la réponse du script pour afficher l'erreur éventuelle
    async _cl(cmd, val, ok) {
      try {
        const r = await this._h.callWS({ type: 'call_service', domain: 'shell_command', service: 'govee_guirlande', service_data: { cmd, val: val == null ? '' : String(val) }, return_response: true });
        const o = (r && r.response) || {};
        if (o.returncode) { this._toast('☁️ ' + String(o.stderr || o.stdout || 'erreur cloud').trim().split('\n').pop().slice(0, 90)); return false; }
        if (ok) this._toast(ok);
        setTimeout(() => this._call('homeassistant', 'update_entity', {}, S), 1200);
        return true;
      } catch (e) { this._toast('Erreur : ' + (e.message || e)); return false; }
    }
    _amb(t) { return this._call('input_text', 'set_value', { value: String(t).slice(0, 100) }, AMB); }
    _toast(t) { const e = this.shadowRoot.querySelector('.toast'); e.textContent = t; e.classList.add('on'); clearTimeout(this._tt); this._tt = setTimeout(() => e.classList.remove('on'), 2600); }
    async _load() {
      const get = (f) => fetch('/local/plan3d/' + f + '?t=' + Date.now()).then((r) => (r.ok ? r.json() : null)).catch(() => null);
      [this.catalog, this.caps] = await Promise.all([get('govee_h70c5_scenes.json'), get('govee_h70c5_caps.json')]);
      this._fav = (() => { try { return JSON.parse(localStorage.getItem('noel_fav') || '[]'); } catch (e) { return []; } })();
      this._renderTab();
      // clé ajoutée après coup : on revérifie le cloud tout seul (max 1 fois / 2 min)
      if (!this._cloudOk() && Date.now() - (window.__noelCapsTry || 0) > 120000) {
        window.__noelCapsTry = Date.now();
        await this._cl('caps');
        const c = await get('govee_h70c5_caps.json'); if (c) { this.caps = c; this._renderTab(); }
      }
    }
    _tree() {
      // sapin : 4 étages, guirlande en spirale (4,5 tours) devant/derrière
      let pts = '', bulbs = '';
      const P = [];
      for (let i = 0; i < N; i++) {
        const t = (i + 0.5) / N, y = 92 + t * 352, hw = 14 + t * 150, a = t * Math.PI * 2 * 4.5;
        const x = 200 + hw * Math.sin(a), z = Math.cos(a);
        P.push({ x, y, z, seg: 0 });
      }
      for (let i = 0; i <= 160; i++) { const t = i / 160, y = 92 + t * 352, hw = 14 + t * 150, a = t * Math.PI * 2 * 4.5; pts += `${(200 + hw * Math.sin(a)).toFixed(1)},${y.toFixed(1)} `; }
      this._P = P;
      P.forEach((p, i) => { bulbs += `<circle class="bl ${p.z < 0 ? 'back' : ''}" data-i="${i}" cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${p.z < 0 ? 4.2 : 6}" style="animation-delay:-${((i * 0.37) % 2.4).toFixed(2)}s"/>`; });
      return `<svg viewBox="0 0 400 540" class="tree" role="img" aria-label="Sapin de Noël">
  <defs>
    <linearGradient id="g1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2f8a4a"/><stop offset="1" stop-color="#0f4a26"/></linearGradient>
    <linearGradient id="g2" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#0c3b1f"/><stop offset=".55" stop-color="#1f6b3a"/><stop offset="1" stop-color="#0a2f19"/></linearGradient>
    <radialGradient id="st"><stop offset="0" stop-color="#fff6c8"/><stop offset=".5" stop-color="#ffd24a"/><stop offset="1" stop-color="#ffb300" stop-opacity="0"/></radialGradient>
    <filter id="glow" x="-200%" y="-200%" width="500%" height="500%"><feGaussianBlur stdDeviation="3.2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
  </defs>
  <ellipse cx="200" cy="505" rx="150" ry="16" fill="rgba(0,0,0,.35)"/>
  <rect x="182" y="448" width="36" height="52" rx="4" fill="#5a3418"/><rect x="150" y="488" width="100" height="22" rx="6" fill="#8b1e2b"/><rect x="150" y="488" width="100" height="6" rx="3" fill="#b8323f"/>
  <path d="M200 70 L92 210 L135 210 L60 320 L112 320 L36 452 L364 452 L288 320 L340 320 L265 210 L308 210 Z" fill="url(#g2)"/>
  <path d="M200 70 L92 210 L135 210 L60 320 L112 320 L36 452 L200 452 Z" fill="url(#g1)" opacity=".55"/>
  <g class="snowcap" fill="rgba(255,255,255,.75)"><path d="M92 210 q20 8 43 0 q-12 -6 -43 0z"/><path d="M265 210 q22 8 43 0 q-20 -6 -43 0z"/><path d="M60 320 q26 10 52 0 q-26 -7 -52 0z"/><path d="M288 320 q26 10 52 0 q-26 -7 -52 0z"/></g>
  <polyline points="${pts}" fill="none" stroke="rgba(30,40,30,.9)" stroke-width="1.4" class="wire"/>
  <g class="bulbs" filter="url(#glow)">${bulbs}</g>
  <g class="star"><circle cx="200" cy="66" r="34" fill="url(#st)" class="halo"/><path d="M200 40 l7.6 15.4 17 2.5 -12.3 12 2.9 17 -15.2 -8 -15.2 8 2.9 -17 -12.3 -12 17 -2.5z" fill="#ffd24a" stroke="#fff3b0" stroke-width="1.2"/></g>
</svg>`;
    }
    _build() {
      this._b = true;
      const r = this.attachShadow({ mode: 'open' });
      const flakes = Array.from({ length: 34 }, (_, i) => `<i style="left:${(i * 29) % 100}%;animation-delay:-${(i * 1.3) % 16}s;animation-duration:${11 + (i % 7) * 2}s;font-size:${7 + (i % 4) * 4}px">❄</i>`).join('');
      r.innerHTML = `<style>
  :host{display:block;--g:rgba(255,255,255,.055);--b:rgba(255,255,255,.1);--t:#f3eee6;--m:rgba(243,238,230,.62);--a:#ffd27a;--c:#ffb35c;--ok:#3ddc84}
  *{box-sizing:border-box}
  .w{position:relative;overflow:hidden;border-radius:22px;padding:16px;color:var(--t);font:500 14px system-ui,Roboto,sans-serif;min-height:calc(100vh - 70px);
     background:radial-gradient(120% 80% at 30% 0%,#1d1131 0%,#0b0714 55%,#06040b 100%);isolation:isolate}
  .w:before{content:'';position:absolute;inset:-20%;z-index:-1;background:radial-gradient(30% 25% at 12% 6%,rgba(255,40,60,.15),transparent 70%),radial-gradient(30% 25% at 88% 10%,rgba(30,200,90,.12),transparent 70%),radial-gradient(40% 30% at 30% 100%,rgba(255,200,90,.10),transparent 70%)}
  .snow{position:absolute;inset:0;pointer-events:none;z-index:-1}.snow i{position:absolute;top:-24px;color:rgba(255,255,255,.5);font-style:normal;animation:fall linear infinite}
  @keyframes fall{to{transform:translateY(115vh) rotate(360deg)}}
  .hd{display:flex;align-items:flex-end;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:14px}
  .ttl{font:300 30px/1.1 system-ui}.ttl b{font-weight:600;background:linear-gradient(90deg,#ff5a5a,#ffd27a,#3ddc84);-webkit-background-clip:text;background-clip:text;color:transparent}
  .sub{color:var(--m);font-size:13px;margin-top:4px}
  .cd{display:flex;gap:8px;flex-wrap:wrap}.cd div{background:var(--g);border:1px solid var(--b);border-radius:14px;padding:8px 12px;text-align:center;min-width:80px}
  .cd b{display:block;font:300 24px system-ui;color:var(--a)}.cd span{font-size:11px;color:var(--m);line-height:1.2;display:block}
  .grid{display:grid;grid-template-columns:minmax(300px,0.95fr) 1.35fr;gap:14px;align-items:start}
  @media (max-width:900px){.grid{grid-template-columns:1fr}}
  .p{background:var(--g);border:1px solid var(--b);border-radius:18px;padding:14px;backdrop-filter:blur(8px)}
  .h{font-size:11px;letter-spacing:1.2px;text-transform:uppercase;color:var(--m);margin-bottom:10px;display:flex;justify-content:space-between;gap:8px;align-items:center}
  .h i{font-style:normal;text-transform:none;letter-spacing:0}
  .left{display:flex;flex-direction:column;gap:12px;position:sticky;top:8px}
  .treebox{position:relative;display:flex;flex-direction:column;align-items:center}
  .tree{width:100%;max-width:400px;height:auto}
  .bl{fill:#333;transition:fill .5s}
  .bl.back{opacity:.55}
  .on .bl{animation:tw 2.4s ease-in-out infinite alternate}
  .off .bl{fill:#2a2a30!important;animation:none}
  .music .bl{animation:beat .45s ease-in-out infinite alternate}
  @keyframes tw{from{opacity:.55}to{opacity:1}}
  @keyframes beat{from{opacity:.35;transform-box:fill-box;transform-origin:center;transform:scale(.8)}to{opacity:1;transform:scale(1.15)}}
  .seg .bl{cursor:pointer}.bl.pick{stroke:#fff;stroke-width:2.4}
  .off .star{opacity:.35}.off .halo{display:none}
  .halo{animation:pulse 3s ease-in-out infinite alternate}@keyframes pulse{to{opacity:.5}}
  @media (prefers-reduced-motion:reduce){.snow i,.bl,.halo{animation:none!important}}
  .pw{display:flex;align-items:center;gap:12px;width:100%}
  .bulb{width:58px;height:58px;border-radius:50%;border:0;cursor:pointer;display:grid;place-items:center;font-size:24px;color:#fff;flex:none;
        background:radial-gradient(circle at 50% 40%,var(--c),color-mix(in srgb,var(--c) 30%,#000) 75%);box-shadow:0 0 26px 4px color-mix(in srgb,var(--c) 55%,transparent)}
  .bulb.off{background:#2a2433;box-shadow:none;color:rgba(255,255,255,.45)}
  .stt{font-size:16px}.stm{display:block;color:var(--m);font-size:12px;margin-top:2px}
  .sl{width:100%}.sl label{display:flex;justify-content:space-between;color:var(--m);font-size:12px;margin-bottom:4px}
  input[type=range]{width:100%;accent-color:var(--a);height:26px}
  .tabs{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px}
  .tabs button{border:1px solid var(--b);background:rgba(255,255,255,.04);color:var(--m);border-radius:12px;padding:8px 12px;font:600 13px system-ui;cursor:pointer}
  .tabs button.on{color:#15101f;background:var(--a);border-color:var(--a)}
  .gr{display:grid;grid-template-columns:repeat(auto-fill,minmax(96px,1fr));gap:8px}
  .ch{border:1px solid var(--b);background:rgba(255,255,255,.04);color:var(--t);border-radius:14px;padding:10px 6px;cursor:pointer;font:600 12px system-ui;display:flex;flex-direction:column;align-items:center;gap:7px;text-align:center;min-height:74px;position:relative}
  .ch:hover{background:rgba(255,255,255,.09)}.ch.on{border-color:var(--a);box-shadow:0 0 0 1px var(--a) inset}
  .ch .dot{width:26px;height:26px;border-radius:50%;box-shadow:0 0 14px 2px currentColor}
  .ch img{width:30px;height:30px;object-fit:contain;filter:drop-shadow(0 0 4px rgba(255,210,122,.4))}
  .ch .fv{position:absolute;top:3px;right:6px;font-size:13px;opacity:.35}.ch .fv.y{opacity:1}
  .row{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 0;border-top:1px solid var(--b)}
  .row:first-child{border-top:0}.row small{display:block;color:var(--m);font-size:12px;margin-top:2px}
  .tg{width:50px;height:28px;border-radius:14px;border:0;background:rgba(255,255,255,.15);position:relative;cursor:pointer;flex:none}
  .tg:after{content:'';position:absolute;top:3px;left:3px;width:22px;height:22px;border-radius:50%;background:#fff;transition:.2s}.tg.on{background:var(--ok)}.tg.on:after{left:25px}
  input[type=time],input[type=search]{background:rgba(255,255,255,.06);border:1px solid var(--b);color:var(--t);border-radius:10px;padding:7px 10px;font:600 14px system-ui;color-scheme:dark}
  input[type=search]{width:100%;margin-bottom:10px}
  input[type=color]{width:46px;height:38px;border:1px solid var(--b);border-radius:10px;background:none;padding:2px;cursor:pointer}
  .cats{display:flex;gap:6px;overflow-x:auto;padding-bottom:6px;margin-bottom:8px}
  .cats button{flex:none;border:1px solid var(--b);background:none;color:var(--m);border-radius:10px;padding:5px 10px;font:600 12px system-ui;cursor:pointer}.cats button.on{color:var(--a);border-color:var(--a)}
  .bt{border:1px solid var(--b);background:rgba(255,255,255,.05);color:var(--t);border-radius:11px;padding:8px 12px;font:600 13px system-ui;cursor:pointer}
  .bt.pri{background:var(--a);color:#15101f;border-color:var(--a)}
  .tm{display:flex;gap:6px;flex-wrap:wrap}
  .note{color:var(--m);font-size:12px;line-height:1.45}.note b{color:var(--t)}
  .info{display:grid;grid-template-columns:auto 1fr;gap:4px 12px;font-size:12.5px}.info span{color:var(--m)}
  .pill{display:inline-block;padding:2px 8px;border-radius:9px;font-size:11px;font-weight:700}.pill.ok{background:rgba(61,220,132,.15);color:var(--ok)}.pill.ko{background:rgba(255,120,120,.15);color:#ff9a9a}
  .toast{position:fixed;left:50%;bottom:22px;transform:translate(-50%,40px);opacity:0;background:#241b33;border:1px solid var(--b);padding:10px 16px;border-radius:12px;transition:.3s;z-index:9;font-size:13px}
  .toast.on{opacity:1;transform:translate(-50%,0)}
  .foot{text-align:center;font-size:12px;color:var(--m);margin-top:14px}.foot b{color:var(--t);font-weight:600}
</style>
<div class="w"><div class="snow">${flakes}</div>
  <div class="hd"><div><div class="ttl">🎄 <b>Joyeux Noël</b></div><div class="sub">Le sapin de la salle à manger · guirlande Govee 30 m</div></div>
    <div class="cd"><div><b class="d24">–</b><span>jours avant<br>le réveillon</span></div><div><b class="d25">–</b><span>jours avant<br>Noël</span></div><div><b class="d1">–</b><span>jours avant<br>Nouvel An</span></div></div></div>
  <div class="grid">
    <div class="left">
      <div class="p treebox"><div class="h" style="align-self:stretch">Le sapin <i class="ambl"></i></div><div class="tw">${this._tree()}</div></div>
      <div class="p">
        <div class="pw"><button class="bulb" data-a="toggle" title="Allumer / éteindre">⏻</button><div style="flex:1"><span class="stt">–</span><span class="stm"></span></div></div>
        <div class="sl" style="margin-top:10px"><label><span>Luminosité</span><b class="bv">–</b></label><input type="range" min="1" max="100" step="1" class="br"></div>
      </div>
    </div>
    <div class="p">
      <div class="tabs">${[['couleurs', '🎨 Couleurs'], ['blancs', '🕯️ Blancs'], ['scenes', '✨ Scènes'], ['musique', '🎵 Musique'], ['zones', '🧩 Zones'], ['programme', '⏰ Programme'], ['infos', 'ℹ️ Infos']].map(([k, n]) => `<button data-a="tab" data-v="${k}">${n}</button>`).join('')}</div>
      <div class="pane"></div>
    </div>
  </div>
  <div class="foot">✎ <b>maison_noel</b> · v${esc(this.cfg.version || '2.1.0')} · ${esc(this.cfg.date || new Date().toLocaleDateString('fr-BE'))} · Conçu et maintenu par Gregory via Claude AI</div>
  <div class="toast"></div>
</div>`;
      r.querySelector('.w').addEventListener('click', (e) => this._click(e));
      r.querySelector('.w').addEventListener('change', (e) => this._chg(e));
      r.querySelector('.w').addEventListener('input', (e) => this._inp(e));
      this._load();
    }
    _click(e) {
      const b = e.target.closest('[data-a]');
      const bulb = e.target.closest('.bl');
      if (bulb && this.tab === 'zones') { const i = +bulb.dataset.i, s = this._segOf(i); this.sel.has(s) ? this.sel.delete(s) : this.sel.add(s); this._paintSel(); return; }
      if (!b) return;
      const a = b.dataset.a, v = b.dataset.v;
      if (a === 'toggle') this._call('light', 'toggle', {}, L);
      else if (a === 'tab') { this.tab = v; this._renderTab(); }
      else if (a === 'col') { const c = COLORS[+v]; this._call('light', 'turn_on', { rgb_color: c[1] }, L); this._amb(c[0]); }
      else if (a === 'wh') { const w = WHITES[+v]; this._call('light', 'turn_on', { color_temp_kelvin: w[1] }, L); this._amb(w[0]); }
      else if (a === 'cat') { this.cat = +v; this._renderTab(); }
      else if (a === 'sc') {
        if (e.target.closest('.fv')) { const f = new Set(this._fav); f.has(v) ? f.delete(v) : f.add(v); this._fav = [...f]; try { localStorage.setItem('noel_fav', JSON.stringify(this._fav)); } catch (er) {} this._renderTab(); return; }
        const s = this._scene(v); this._sh('scene', v); this._amb('Scène : ' + (s ? s.name : v)); this._toast('✨ ' + (s ? s.name : 'Scène'));
      }
      else if (a === 'mus') { const s = this.shadowRoot.querySelector('.sens'); this._cl('music', v + ' ' + (s ? s.value : 60), '🎵 Mode musique').then((k) => k && this._amb('Musique : ' + b.textContent.trim())); }
      else if (a === 'diy') { this._cl('diy', v, '🎨 DIY').then((k) => k && this._amb('DIY : ' + b.textContent.trim())); }
      else if (a === 'segall') { const n = this._nseg(); this.sel = new Set(Array.from({ length: n }, (_, i) => i)); this._paintSel(); }
      else if (a === 'segnone') { this.sel.clear(); this._paintSel(); }
      else if (a === 'segapply') {
        if (!this.sel.size) return this._toast('Touche des ampoules du sapin pour choisir les zones');
        const c = this.shadowRoot.querySelector('.segc').value, n = parseInt(c.slice(1), 16);
        this._segCol = this._segCol || {}; [...this.sel].forEach((s) => (this._segCol[s] = c));
        this._cl('seg', n + ' ' + [...this.sel].sort((x, y) => x - y).join(','), '🧩 Zones colorées').then((k) => k && this._amb('Couleurs par zones')); this._paint();
      }
      else if (a === 'segpat') {
        const n = this._nseg(), cols = v.split(','); this._segCol = {};
        const groups = {}; for (let i = 0; i < n; i++) { const c = cols[i % cols.length]; this._segCol[i] = c; (groups[c] = groups[c] || []).push(i); }
        Object.entries(groups).reduce((p, [c, segs]) => p.then((k) => k !== false && this._cl('seg', parseInt(c.slice(1), 16) + ' ' + segs.join(','))), Promise.resolve()).then((k) => k && this._toast('🧩 Motif appliqué'));
        this._amb('Motif : ' + b.title); this._paint();
      }
      else if (a === 'tmr') { if (v === '0') this._call('timer', 'cancel', {}, TMR); else { const m = +v; this._call('timer', 'start', { duration: `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}:00` }, TMR); this._toast(`⏳ Extinction dans ${m >= 60 ? m / 60 + ' h' : m + ' min'}`); } }
      else if (a === 'prog') this._call('input_boolean', 'toggle', {}, 'input_boolean.noel_programme');
      else if (a === 'refresh') { this._toast('Mise à jour…'); window.__noelCapsTry = Date.now(); this._cl('catalog').then(() => this._cl('caps')).then(() => this._load()).then(() => this._toast(this._cloudOk() ? '☁️ Cloud Govee connecté' : '☁️ Cloud : ' + ((this.caps && (this.caps.error || this.caps.cloud)) || '?'))); }
    }
    _chg(e) {
      const t = e.target;
      if (t.classList.contains('br')) { this._hold = Date.now(); this._call('light', 'turn_on', { brightness_pct: +t.value }, L); }
      else if (t.classList.contains('pick')) { const h = t.value; this._call('light', 'turn_on', { rgb_color: [1, 3, 5].map((i) => parseInt(h.substr(i, 2), 16)) }, L); this._amb('Couleur ' + h); }
      else if (t.classList.contains('kel')) { this._call('light', 'turn_on', { color_temp_kelvin: +t.value }, L); this._amb('Blanc ' + t.value + ' K'); }
      else if (t.classList.contains('ext') && t.value) this._call('input_datetime', 'set_datetime', { time: t.value + ':00' }, 'input_datetime.noel_extinction');
      else if (t.classList.contains('allu') && t.value) this._call('input_datetime', 'set_datetime', { time: t.value + ':00' }, 'input_datetime.noel_allumage');
      else if (t.classList.contains('modep')) this._call('input_select', 'select_option', { option: t.value }, 'input_select.noel_allumage_mode');
    }
    _inp(e) {
      const t = e.target;
      if (t.classList.contains('br')) { this._hold = Date.now(); this.shadowRoot.querySelector('.bv').textContent = t.value + ' %'; }
      else if (t.classList.contains('q')) { this.q = t.value; clearTimeout(this._qt); this._qt = setTimeout(() => this._renderScenes(), 200); }
      else if (t.classList.contains('kel')) this.shadowRoot.querySelector('.kv').textContent = t.value + ' K';
      else if (t.classList.contains('sens')) this.shadowRoot.querySelector('.sv').textContent = t.value;
    }
    _nseg() { return (this.caps && this.caps.segments) || 15; }
    _segOf(i) { return Math.min(this._nseg() - 1, Math.floor((i / N) * this._nseg())); }
    _scene(id) { if (!this.catalog) return null; for (const c of this.catalog.categories) for (const s of c.scenes) if (String(s.id) === String(id)) return s; return null; }
    _cloudOk() { return this.caps && this.caps.cloud === 'ok'; }
    _cloudMsg() {
      const st = this.caps ? this.caps.cloud : 'absent';
      return `<div class="note">Cette fonction passe par le <b>cloud Govee officiel</b> (le réseau local ne la permet pas).<br>
        ${st === 'no_key' || st === 'absent' ? `Pour l'activer, ajoute dans <b>secrets.yaml</b> la ligne <b>govee_api_key: ta_clé</b>. La carte la détecte toute seule (ou touche « Mettre à jour » dans l'onglet Infos).` : `Erreur cloud : ${esc(this.caps.error || '')}`}</div>`;
    }
    _renderTab() {
      const r = this.shadowRoot; if (!r) return;
      r.querySelectorAll('.tabs button').forEach((b) => b.classList.toggle('on', b.dataset.v === this.tab));
      r.querySelector('.tw').classList.toggle('seg', this.tab === 'zones');
      const p = r.querySelector('.pane'), H = this._h.states;
      const t = this.tab;
      if (t === 'couleurs') p.innerHTML = `<div class="h">Couleurs unies</div><div class="gr">${COLORS.map((c, i) => `<button class="ch" data-a="col" data-v="${i}"><span class="dot" style="background:${hex(c[1])};color:${hex(c[1])}"></span>${c[0]}</button>`).join('')}</div>
        <div class="row" style="margin-top:12px"><div>Couleur libre<small>16 millions de couleurs</small></div><input type="color" class="pick" value="#ff0000"></div>`;
      else if (t === 'blancs') p.innerHTML = `<div class="h">Blancs</div><div class="gr">${WHITES.map((w, i) => `<button class="ch" data-a="wh" data-v="${i}"><span class="dot" style="background:${hex(k2rgb(w[1]))};color:${hex(k2rgb(w[1]))}"></span>${w[0]}<small style="color:var(--m)">${w[1]} K</small></button>`).join('')}</div>
        <div class="sl" style="margin-top:12px"><label><span>Température réglable</span><b class="kv">2700 K</b></label><input type="range" min="2000" max="9000" step="100" value="2700" class="kel"></div>`;
      else if (t === 'scenes') { p.innerHTML = `<div class="h">Scènes Govee <i>${this.catalog ? this.catalog.categories.reduce((n, c) => n + c.scenes.length, 0) + ' effets' : ''}</i></div>${this.catalog ? `<input type="search" class="q" placeholder="Rechercher une scène…" value="${esc(this.q)}"><div class="cats"></div><div class="gr scn"></div>` : `<div class="note">Le catalogue n'est pas encore chargé. Touche « Mettre à jour » dans l'onglet Infos.</div>`}`; this._renderScenes(); }
      else if (t === 'musique') p.innerHTML = `<div class="h">Synchronisation musicale <i>micro intégré du contrôleur</i></div>${this._cloudOk() && this.caps.music && this.caps.music.length ? `<div class="sl"><label><span>Sensibilité</span><b class="sv">60</b></label><input type="range" min="0" max="100" value="60" class="sens"></div><div class="gr" style="margin-top:8px">${this.caps.music.map((m) => `<button class="ch" data-a="mus" data-v="${m.id}">🎵<br>${esc(m.name)}</button>`).join('')}</div>` : this._cloudMsg()}`;
      else if (t === 'zones') p.innerHTML = `<div class="h">Couleur par zones <i>RGBWIC · ${this._nseg()} zones</i></div>${this._cloudOk() ? `<div class="note">Touche les ampoules du sapin pour choisir des zones, choisis la couleur, puis « Appliquer ».</div>
        <div class="row"><div>Couleur<small class="nsel">0 zone choisie</small></div><input type="color" class="segc" value="#ff0000"></div>
        <div class="tm"><button class="bt pri" data-a="segapply">Appliquer</button><button class="bt" data-a="segall">Tout</button><button class="bt" data-a="segnone">Aucune</button></div>
        <div class="h" style="margin-top:14px">Motifs</div><div class="gr">${[['Noël classique', '#ff0000,#00c828,#ffd27a'], ['Sucre d\'orge', '#ff0000,#ffffff'], ['Sapin doré', '#00c828,#ffb000'], ['Hiver', '#ffffff,#3d9bff'], ['Arc-en-ciel', '#ff0000,#ff8000,#ffd000,#00c828,#3d7bff,#9a3dff'], ['Rose & or', '#ff4fa0,#ffb000']].map(([n, c]) => `<button class="ch" data-a="segpat" data-v="${c}" title="${n}"><span style="display:flex;gap:3px">${c.split(',').map((x) => `<span class="dot" style="width:14px;height:14px;background:${x};color:${x}"></span>`).join('')}</span>${n}</button>`).join('')}</div>` : this._cloudMsg()}`;
      else if (t === 'programme') {
        const pg = H['input_boolean.noel_programme'], ex = H['input_datetime.noel_extinction'], al = H['input_datetime.noel_allumage'], md = H['input_select.noel_allumage_mode'], tm = H[TMR], sun = H['sun.sun'];
        p.innerHTML = `<div class="h">Programme automatique</div>
        <div class="row"><div>Programme actif<small>tous les jours</small></div><button class="tg ${pg && pg.state === 'on' ? 'on' : ''}" data-a="prog"></button></div>
        <div class="row"><div>Allumage<small>${sun && sun.attributes.next_setting ? 'coucher du soleil : ' + new Date(sun.attributes.next_setting).toLocaleTimeString('fr-BE', { hour: '2-digit', minute: '2-digit' }) : ''}</small></div>
          <div style="display:flex;gap:6px;align-items:center"><select class="modep bt">${(md ? md.attributes.options : []).map((o) => `<option ${md.state === o ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>${md && md.state === 'Heure fixe' ? `<input type="time" class="allu" value="${al ? al.state.slice(0, 5) : '16:30'}">` : ''}</div></div>
        <div class="row"><div>Extinction<small>chaque soir</small></div><input type="time" class="ext" value="${ex ? ex.state.slice(0, 5) : '23:00'}"></div>
        <div class="h" style="margin-top:14px">Minuterie <i class="tmi">${tm && tm.state === 'active' ? 'en cours' : ''}</i></div>
        <div class="tm">${[15, 30, 60, 120].map((m) => `<button class="bt" data-a="tmr" data-v="${m}">${m >= 60 ? m / 60 + ' h' : m + ' min'}</button>`).join('')}<button class="bt" data-a="tmr" data-v="0">Annuler</button></div>`;
      }
      else if (t === 'infos') {
        const s = H[S], c = this.caps;
        p.innerHTML = `<div class="h">Appareil</div><div class="info">
          <span>Modèle</span><b>Govee Christmas String Lights 2 · H70C5 (30 m, RGBWIC)</b>
          <span>Emplacement</span><b>Sapin de la salle à manger</b>
          <span>Adresse IP</span><b>192.168.20.20 (VLAN IoT)</b>
          <span>Contrôle local</span><b><span class="pill ${s && s.state !== 'unavailable' ? 'ok' : 'ko'}">${s && s.state !== 'unavailable' ? 'Connecté' : 'Injoignable'}</span></b>
          <span>Cloud Govee</span><b><span class="pill ${this._cloudOk() ? 'ok' : 'ko'}">${this._cloudOk() ? 'Actif' : c && c.cloud === 'error' ? 'Erreur' : 'Non configuré'}</span></b>
          <span>Scènes</span><b>${this.catalog ? this.catalog.categories.reduce((n, x) => n + x.scenes.length, 0) + ' · màj ' + esc(this.catalog.updated) : '—'}</b>
          <span>Zones</span><b>${this._cloudOk() ? this._nseg() : '—'}</b></div>
          <div class="tm" style="margin-top:12px"><button class="bt pri" data-a="refresh">Mettre à jour catalogue et capacités</button></div>
          <div class="note" style="margin-top:12px"><b>Dans l'app Govee uniquement :</b> cartographie des ampoules (Shape Mapping, vidéo), effets DIY à créer, bot IA d'effets, DreamView (synchro avec d'autres appareils Govee), Matter, Alexa/Google, mises à jour du firmware. Les effets DIY créés dans l'app apparaissent ici une fois le cloud actif.</div>
          ${this._cloudOk() && c.diy && c.diy.length ? `<div class="h" style="margin-top:12px">Mes effets DIY</div><div class="gr">${c.diy.map((d) => `<button class="ch" data-a="diy" data-v="${d.id}">🎨<br>${esc(d.name)}</button>`).join('')}</div>` : ''}`;
      }
      this._upd();
    }
    _renderScenes() {
      const r = this.shadowRoot, box = r.querySelector('.scn'); if (!box || !this.catalog) return;
      const cats = [{ name: '⭐ Favoris', scenes: [] }].concat(this.catalog.categories);
      const all = this.catalog.categories.flatMap((c) => c.scenes);
      cats[0].scenes = all.filter((s) => this._fav.includes(String(s.id)));
      if (this.cat >= cats.length) this.cat = 1;
      if (this.cat === 0 && !cats[0].scenes.length) this.cat = 1;
      r.querySelector('.cats').innerHTML = cats.map((c, i) => `<button data-a="cat" data-v="${i}" class="${i === this.cat ? 'on' : ''}">${esc(c.name)} (${c.scenes.length})</button>`).join('');
      const q = this.q.trim().toLowerCase(), list = q ? all.filter((s) => s.name.toLowerCase().includes(q)) : cats[this.cat].scenes;
      const amb = ((this._h.states[AMB] || {}).state || '').replace('Scène : ', '');
      box.innerHTML = list.map((s) => `<button class="ch ${amb === s.name ? 'on' : ''}" data-a="sc" data-v="${s.id}"><span class="fv ${this._fav.includes(String(s.id)) ? 'y' : ''}" title="Favori">★</span>${s.icon ? `<img loading="lazy" src="${esc(s.icon)}" alt="">` : '✨'}${esc(s.name)}</button>`).join('') || '<div class="note">Aucune scène.</div>';
    }
    _paintSel() {
      const r = this.shadowRoot; r.querySelectorAll('.bl').forEach((b) => b.classList.toggle('pick', this.sel.has(this._segOf(+b.dataset.i))));
      const n = r.querySelector('.nsel'); if (n) n.textContent = this.sel.size + ' zone' + (this.sel.size > 1 ? 's' : '') + ' choisie' + (this.sel.size > 1 ? 's' : '');
    }
    _paint() {
      const r = this.shadowRoot, H = this._h.states, s = H[S], a = (s && s.attributes) || {}, amb = (H[AMB] || {}).state || '';
      const on = H[L] && H[L].state === 'on', k = +a.kelvin || 0;
      const base = k ? hex(k2rgb(k)) : hex([a.r ?? 255, a.g ?? 255, a.b ?? 255]);
      const tw = r.querySelector('.tw'); tw.classList.toggle('on', !!on); tw.classList.toggle('off', !on); tw.classList.toggle('music', on && amb.startsWith('Musique'));
      const multi = on && (amb.startsWith('Scène') || amb.startsWith('Musique') || amb.startsWith('DIY')), segm = on && (amb.startsWith('Motif') || amb === 'Couleurs par zones') && this._segCol;
      const pal = multi ? palFor(amb) : null;
      r.querySelectorAll('.bl').forEach((b, i) => { b.style.fill = segm ? (this._segCol[this._segOf(i)] || base) : pal ? pal[(i + (this._ph || 0)) % pal.length] : base; });
      r.host.style.setProperty('--c', multi ? pal[0] : base);
      if (multi && !this._anim) this._anim = setInterval(() => { this._ph = (this._ph || 0) + 1; this._paint(); }, 900);
      if (!multi && this._anim) { clearInterval(this._anim); this._anim = null; }
      r.querySelector('.tree').style.filter = on ? `brightness(${0.75 + (a.brightness || 0) / 400})` : 'none';
    }
    _upd() {
      const r = this.shadowRoot, H = this._h.states, l = H[L], s = H[S]; if (!r) return;
      const on = l && l.state === 'on', av = l && l.state !== 'unavailable', a = (s && s.attributes) || {}, k = +a.kelvin || 0;
      const amb = (H[AMB] || {}).state || '';
      r.querySelector('.bulb').classList.toggle('off', !on);
      r.querySelector('.stt').textContent = !av ? 'Injoignable' : on ? 'Allumée' : 'Éteinte';
      r.querySelector('.stm').textContent = on ? (amb && amb !== 'unknown' ? amb : k ? `Blanc ${k} K` : 'Couleur') + ` · ${a.brightness || 0} %` : (H[TMR] && H[TMR].state === 'active' ? '' : '');
      r.querySelector('.ambl').textContent = on ? (amb && amb !== 'unknown' ? amb : '') : 'éteint';
      const br = r.querySelector('.br');
      if (!this._hold || Date.now() - this._hold > 4000) { br.value = a.brightness || 1; r.querySelector('.bv').textContent = (a.brightness || 0) + ' %'; }
      r.querySelectorAll('[data-a="col"]').forEach((b) => b.classList.toggle('on', on && !k && amb === COLORS[+b.dataset.v][0]));
      r.querySelectorAll('[data-a="wh"]').forEach((b) => b.classList.toggle('on', on && amb === WHITES[+b.dataset.v][0]));
      const tm = H[TMR], tmi = r.querySelector('.tmi'); if (tmi) tmi.textContent = tm && tm.state === 'active' ? 'extinction à ' + new Date(tm.attributes.finishes_at).toLocaleTimeString('fr-BE', { hour: '2-digit', minute: '2-digit' }) : '';
      const now = new Date(), y = now.getFullYear(), t0 = new Date(y, now.getMonth(), now.getDate());
      const days = (d) => Math.max(0, Math.round((d - t0) / 86400e3));
      const nx = (m, d) => { let x = new Date(y, m, d); if (x < t0) x = new Date(y + 1, m, d); return x; };
      r.querySelector('.d24').textContent = days(nx(11, 24)) || '🎅';
      r.querySelector('.d25').textContent = days(nx(11, 25)) || '🎁';
      r.querySelector('.d1').textContent = days(nx(0, 1)) || '🥂';
      this._paint();
    }
  }
  if (!customElements.get('noel-card')) customElements.define('noel-card', NoelCard);
  window.customCards = window.customCards || []; window.customCards.push({ type: 'noel-card', name: 'Noël', description: 'Sapin de Noël et guirlande Govee H70C5' });
})();
