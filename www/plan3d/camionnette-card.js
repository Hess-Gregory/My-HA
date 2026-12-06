/* camionnette-card.js — maison_camionnette v1.0.0 · 06/12/2026
   Camionnette S30 — batterie BLUETTI Elite 30 V2 (288 Wh, 600 W) via l'intégration officielle « bluetti ».
   Les entités sont trouvées toutes seules (plateforme bluetti) ; on peut les forcer avec « entities: ». */
(() => {
  const CAP = 288; // Wh
  const ALERT = 'input_boolean.camionnette_alertes', SEUIL = 'input_number.camionnette_seuil_bas', BAT = 'sensor.camionnette_batterie', CON = 'binary_sensor.camionnette_connectee';
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const num = (s) => { const v = parseFloat(s && s.state); return isNaN(v) ? null : v; };
  const ok = (s) => s && !['unavailable', 'unknown'].includes(s.state);
  const ago = (iso) => { if (!iso) return '—'; const m = Math.round((Date.now() - new Date(iso)) / 60000); if (m < 1) return "à l'instant"; if (m < 60) return `il y a ${m} min`; const h = Math.floor(m / 60); if (h < 24) return `il y a ${h} h ${String(m % 60).padStart(2, '0')}`; const d = Math.floor(h / 24); return `il y a ${d} j ${h % 24} h`; };
  const dur = (min) => { if (min == null || !isFinite(min) || min <= 0) return '—'; min = Math.round(min); if (min < 60) return min + ' min'; const h = Math.floor(min / 60); return h >= 48 ? `${Math.round(h / 24)} j` : `${h} h ${String(min % 60).padStart(2, '0')}`; };
  const W = (v) => (v == null ? '—' : Math.round(v) + ' W');
  // rôle → clés de traduction de l'intégration + mots du nom
  const ROLES = {
    soc: [['soc'], /soc|batter/], pv: [['pvalltotalpower'], /pv|solar|solaire/], grid: [['gridalltotalpower'], /grid.*total|grid_all|grid_power$|secteur/],
    ac: [['acloadalltotalpower'], /ac.?load|ac_output|sortie.?ac/], dc: [['dcloadalltotalpower'], /dc.?load|dc_output|sortie.?dc/],
    dsg: [['dsgfulltime'], /dsg|discharg|d[ée]charge/], chg: [['chgfulltime'], /chg.?full|charge.?full|charge_time/], inv: [['invworkstate'], /inv.*state|work.?state/],
  };
  const SW = { setctrlac: ['Sortie AC (230 V)', 'mdi:power-socket-eu'], setctrldc: ['Sortie DC (12 V / USB)', 'mdi:usb-port'], setaceco: ['ECO sortie AC', 'mdi:leaf'], setdceco: ['ECO sortie DC', 'mdi:leaf'], setctrlstandby: ['Veille', 'mdi:sleep'] };
  const swKey = (id, e) => { const t = (e && e.translation_key) || ''; if (SW[t]) return t; const s = id.toLowerCase(); if (/eco/.test(s) && /ac/.test(s)) return 'setaceco'; if (/eco/.test(s) && /dc/.test(s)) return 'setdceco'; if (/standby|sleep|veille/.test(s)) return 'setctrlstandby'; if (/_dc|dc_|dc$/.test(s)) return 'setctrldc'; if (/_ac|ac_|ac$/.test(s)) return 'setctrlac'; return ''; };

  class CamionnetteCard extends HTMLElement {
    setConfig(c) { this.cfg = c || {}; this.rng = 24; }
    getCardSize() { return 12; }
    set hass(h) { this._h = h; if (!this._b) this._build(); this._upd(); }
    _call(d, s, data, ent) { return this._h.callService(d, s, data || {}, ent ? { entity_id: ent } : undefined).catch((e) => this._toast('Erreur : ' + (e.message || e))); }
    _set(sel, html) { const e = this.shadowRoot.querySelector(sel); if (e && e.__h !== html) { e.__h = html; e.innerHTML = html; } }
    _toast(t) { const e = this.shadowRoot.querySelector('.toast'); e.textContent = t; e.classList.add('on'); clearTimeout(this._tt); this._tt = setTimeout(() => e.classList.remove('on'), 2600); }

    _find() {
      const h = this._h, ents = h.entities || {}, over = this.cfg.entities || {};
      const mine = Object.keys(ents).filter((id) => ents[id].platform === 'bluetti' && !ents[id].hidden);
      const f = { all: mine, sw: [], sel: [], other: [] };
      const name = (id) => (id + ' ' + ((h.states[id] && h.states[id].attributes.friendly_name) || '')).toLowerCase();
      for (const [r, [tks, re]] of Object.entries(ROLES)) {
        if (over[r]) { f[r] = over[r]; continue; }
        const sens = mine.filter((id) => id.startsWith('sensor.'));
        f[r] = sens.find((id) => tks.includes(ents[id].translation_key)) || sens.find((id) => re.test(name(id)) && (r !== 'soc' || (h.states[id] && h.states[id].attributes.device_class === 'battery')))
          || (r === 'soc' ? sens.find((id) => h.states[id] && h.states[id].attributes.device_class === 'battery') : undefined);
      }
      const bins = mine.filter((id) => id.startsWith('binary_sensor.'));
      f.ble = bins.find((id) => /bluetooth/.test(id)); f.online = over.online || bins.find((id) => id !== f.ble);
      f.sw = mine.filter((id) => id.startsWith('switch.')); f.sel = mine.filter((id) => id.startsWith('select.'));
      const used = new Set(Object.values(f).filter((v) => typeof v === 'string'));
      f.other = mine.filter((id) => (id.startsWith('sensor.') || id.startsWith('binary_sensor.')) && !used.has(id));
      return f;
    }

    _van(soc, live) {
      const p = soc == null ? 0 : Math.max(0, Math.min(100, soc)), col = p <= 15 ? '#ff5a5a' : p <= 35 ? '#ffb35c' : '#3ddc84', bw = 132 * p / 100;
      return `<svg class="van" viewBox="0 0 420 210" role="img" aria-label="Camionnette, batterie ${soc == null ? 'inconnue' : Math.round(p) + ' %'}">
  <defs><linearGradient id="vb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f4f6fb"/><stop offset="1" stop-color="#c9d0de"/></linearGradient>
  <linearGradient id="gl" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#9fd3ff"/><stop offset="1" stop-color="#3b6b9a"/></linearGradient></defs>
  <ellipse cx="210" cy="192" rx="185" ry="10" fill="rgba(0,0,0,.35)"/>
  <path d="M28 150 V62 Q28 40 50 40 H262 Q282 40 296 54 L348 104 Q392 112 394 140 V158 Q394 168 384 168 H36 Q28 168 28 158Z" fill="url(#vb)" stroke="#8b93a7" stroke-width="2"/>
  <path d="M268 54 H286 Q292 54 298 60 L338 104 H268Z" fill="url(#gl)" opacity=".9"/>
  <rect x="226" y="54" width="34" height="50" rx="5" fill="url(#gl)" opacity=".85"/>
  <line x1="262" y1="44" x2="262" y2="166" stroke="#8b93a7" stroke-width="1.5"/><line x1="216" y1="44" x2="216" y2="166" stroke="#8b93a7" stroke-width="1.5"/>
  <rect x="284" y="116" width="16" height="4" rx="2" fill="#8b93a7"/><rect x="380" y="122" width="12" height="10" rx="3" fill="#ffd27a"/>
  <rect x="28" y="128" width="366" height="6" fill="#2f6fe0" opacity=".85"/>
  <text x="122" y="122" text-anchor="middle" font-size="12" font-weight="700" fill="#5b6478" letter-spacing="2">S30</text>
  <g transform="translate(52 66)"><rect width="140" height="44" rx="8" fill="#1b1f29" stroke="${live ? col : '#59607a'}" stroke-width="2"/>
   <rect x="140" y="14" width="7" height="16" rx="2" fill="#59607a"/>
   <rect x="4" y="4" width="${bw.toFixed(1)}" height="36" rx="5" fill="${col}" opacity="${live ? 1 : .45}"><animate attributeName="opacity" values="${live ? '.75;1;.75' : '.45'}" dur="3s" repeatCount="indefinite"/></rect>
   <text x="70" y="29" text-anchor="middle" font-size="17" font-weight="700" fill="#fff">${soc == null ? '—' : Math.round(p) + ' %'}</text></g>
  ${[96, 330].map((x) => `<g transform="translate(${x} 168)"><circle r="24" fill="#1d2230"/><circle r="12" fill="#9aa3b8"/><circle r="4" fill="#1d2230"/></g>`).join('')}
</svg>`;
    }

    _flow(v) {
      const node = (x, y, ic, lb, val, on, c) => `<g transform="translate(${x} ${y})" class="nd ${on ? 'on' : ''}"><circle r="27" fill="rgba(255,255,255,.06)" stroke="${on ? c : 'rgba(255,255,255,.18)'}" stroke-width="2"/>
        <text y="6" text-anchor="middle" font-size="20">${ic}</text><text y="45" text-anchor="middle" class="fl">${lb}</text><text y="61" text-anchor="middle" class="fv" fill="${on ? c : '#8d94a6'}">${val}</text></g>`;
      const ln = (d, on, c, rev) => `<path d="${d}" fill="none" stroke="rgba(255,255,255,.12)" stroke-width="3"/>${on ? `<path d="${d}" fill="none" stroke="${c}" stroke-width="3" stroke-dasharray="6 10" class="${rev ? 'mv r' : 'mv'}"/>` : ''}`;
      const a = (x) => x != null && x > 1;
      return `<svg class="flow" viewBox="0 0 420 246">
  ${ln('M70 60 C150 60 150 115 190 115', a(v.grid), '#7fb2ff')}${ln('M70 170 C150 170 150 115 190 115', a(v.pv), '#ffd27a')}
  ${ln('M230 115 C270 115 270 60 350 60', a(v.ac), '#ff9a6a')}${ln('M230 115 C270 115 270 170 350 170', a(v.dc), '#c58bff')}
  ${node(48, 60, '🔌', 'Secteur', W(v.grid), a(v.grid), '#7fb2ff')}${node(48, 170, '☀️', 'Solaire', W(v.pv), a(v.pv), '#ffd27a')}
  ${node(372, 60, '⚡', 'Sortie AC', W(v.ac), a(v.ac), '#ff9a6a')}${node(372, 170, '💡', 'Sortie DC', W(v.dc), a(v.dc), '#c58bff')}
  <g transform="translate(210 115)"><rect x="-26" y="-34" width="52" height="68" rx="10" fill="#1b1f29" stroke="${v.col}" stroke-width="2"/>
   <rect x="-20" y="${(28 - 56 * (v.soc || 0) / 100).toFixed(1)}" width="40" height="${(56 * (v.soc || 0) / 100).toFixed(1)}" rx="5" fill="${v.col}" opacity=".85"/>
   <rect x="-9" y="-40" width="18" height="6" rx="2" fill="#59607a"/><text y="54" text-anchor="middle" class="fv" fill="${v.col}">${v.soc == null ? '—' : Math.round(v.soc) + ' %'}</text></g>
</svg>`;
    }

    _build() {
      this._b = true; const r = this.attachShadow({ mode: 'open' });
      r.innerHTML = `<style>
  :host{display:block;--g:rgba(255,255,255,.055);--b:rgba(255,255,255,.1);--t:#eef2f8;--m:rgba(238,242,248,.62);--a:#6fd3ff;--ok:#3ddc84;--wa:#ffb35c;--ko:#ff5a5a}
  *{box-sizing:border-box}
  .w{position:relative;overflow:hidden;border-radius:22px;padding:16px;color:var(--t);font:500 14px system-ui,Roboto,sans-serif;min-height:calc(100vh - 70px);
     background:radial-gradient(120% 80% at 20% 0%,#10233a 0%,#08111d 55%,#04070d 100%);isolation:isolate}
  .w:before{content:'';position:absolute;inset:-20%;z-index:-1;background:radial-gradient(30% 25% at 85% 8%,rgba(111,211,255,.13),transparent 70%),radial-gradient(35% 30% at 10% 95%,rgba(61,220,132,.08),transparent 70%)}
  .hd{display:flex;align-items:flex-end;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:14px}
  .ttl{font:300 30px/1.1 system-ui}.ttl b{font-weight:600;background:linear-gradient(90deg,#6fd3ff,#3ddc84);-webkit-background-clip:text;background-clip:text;color:transparent}
  .sub{color:var(--m);font-size:13px;margin-top:4px}
  .chips{display:flex;gap:6px;flex-wrap:wrap}.chip{display:flex;align-items:center;gap:6px;background:var(--g);border:1px solid var(--b);border-radius:20px;padding:6px 11px;font-size:12px;color:var(--m)}
  .chip i{width:8px;height:8px;border-radius:50%;background:#59607a}.chip.ok i{background:var(--ok);box-shadow:0 0 8px var(--ok)}.chip.ko i{background:var(--ko)}.chip b{color:var(--t);font-weight:600}
  .grid{display:grid;grid-template-columns:minmax(300px,1fr) 1.2fr;gap:14px;align-items:start}
  @media (max-width:900px){.grid{grid-template-columns:1fr}}
  .col{display:flex;flex-direction:column;gap:14px;min-width:0}
  .p{background:var(--g);border:1px solid var(--b);border-radius:18px;padding:14px;backdrop-filter:blur(8px);min-width:0}
  .h{font-size:11px;letter-spacing:1.2px;text-transform:uppercase;color:var(--m);margin-bottom:10px;display:flex;justify-content:space-between;gap:8px;align-items:center}
  .h i{font-style:normal;text-transform:none;letter-spacing:0}
  .van,.flow{width:100%;height:auto;display:block}
  .big{display:flex;align-items:baseline;gap:10px;flex-wrap:wrap;margin-top:6px}.big b{font:300 52px/1 system-ui}.big span{color:var(--m)}
  .kp{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:12px}.kp div{background:rgba(255,255,255,.04);border:1px solid var(--b);border-radius:12px;padding:8px 10px}
  .kp small{display:block;color:var(--m);font-size:11px}.kp b{font-size:16px;font-weight:600}
  .fl{fill:var(--m);font-size:11px}.fv{font-size:13px;font-weight:700}
  .mv{animation:dash 1s linear infinite}.mv.r{animation-direction:reverse}@keyframes dash{to{stroke-dashoffset:-16}}
  @media (prefers-reduced-motion:reduce){.mv{animation:none}}
  .row{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 0;border-top:1px solid var(--b)}
  .row:first-child{border-top:0}.row small{display:block;color:var(--m);font-size:12px;margin-top:2px}.row ha-icon{--mdc-icon-size:20px;color:var(--a);margin-right:8px}
  .rl{display:flex;align-items:center;min-width:0}
  .tg{width:50px;height:28px;border-radius:14px;border:0;background:rgba(255,255,255,.15);position:relative;cursor:pointer;flex:none}
  .tg:after{content:'';position:absolute;top:3px;left:3px;width:22px;height:22px;border-radius:50%;background:#fff;transition:.2s}.tg.on{background:var(--ok)}.tg.on:after{left:25px}
  .tg:disabled{opacity:.35;cursor:not-allowed}
  .seg{display:flex;gap:6px;flex-wrap:wrap;margin-top:4px}.seg button,.rg button{border:1px solid var(--b);background:rgba(255,255,255,.04);color:var(--m);border-radius:11px;padding:7px 11px;font:600 12px system-ui;cursor:pointer}
  .seg button.on,.rg button.on{color:#07121d;background:var(--a);border-color:var(--a)}
  .rg{display:flex;gap:6px}
  .chart{width:100%;height:150px;display:block}.ax{fill:var(--m);font-size:10px}
  .st{display:flex;gap:14px;flex-wrap:wrap;color:var(--m);font-size:12px;margin-top:6px}.st b{color:var(--t)}
  input[type=range]{width:100%;accent-color:var(--a);height:26px}
  .note{background:rgba(111,211,255,.08);border:1px solid rgba(111,211,255,.25);border-radius:14px;padding:12px;font-size:13px;line-height:1.5}
  .note ol{margin:6px 0 0 18px;padding:0}.note b{color:#fff}
  .dt{display:grid;grid-template-columns:1fr auto;gap:4px 12px;font-size:13px}.dt span{color:var(--m);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .foot{margin-top:16px;text-align:center;color:var(--m);font-size:11px}
  .toast{position:fixed;left:50%;bottom:24px;transform:translateX(-50%) translateY(30px);opacity:0;background:#16263a;border:1px solid var(--b);padding:10px 16px;border-radius:12px;transition:.3s;pointer-events:none;z-index:9}
  .toast.on{opacity:1;transform:translateX(-50%) translateY(0)}
</style>
<div class="w">
  <div class="hd"><div><div class="ttl">🚐 Camionette <b>S30</b></div><div class="sub">Batterie BLUETTI Elite 30 V2 · 288 Wh · 600 W</div></div><div class="chips"></div></div>
  <div class="grid">
    <div class="col">
      <div class="p"><div class="h">Batterie <i class="lu"></i></div><div class="vanbox"></div><div class="big"><b class="soc">—</b><span class="ste"></span></div><div class="kp"></div></div>
      <div class="p"><div class="h">Historique de charge <span class="rg"><button data-r="24" class="on">24 h</button><button data-r="168">7 jours</button></span></div><svg class="chart" viewBox="0 0 400 150" preserveAspectRatio="none"></svg><div class="st"></div></div>
    </div>
    <div class="col">
      <div class="setup"></div>
      <div class="p"><div class="h">Flux d'énergie <i>en direct</i></div><div class="flowbox"></div></div>
      <div class="p"><div class="h">Commandes <i class="cmdi"></i></div><div class="ctl"></div></div>
      <div class="p"><div class="h">Alertes sur le téléphone de Greg</div><div class="al"></div></div>
      <div class="p det"><div class="h">Toutes les mesures</div><div class="dt"></div></div>
    </div>
  </div>
  <div class="foot">✎ <b>maison_camionnette</b> · v${esc(this.cfg.version || '1.0.0')} · ${esc(this.cfg.date || new Date().toLocaleDateString('fr-BE'))} · Conçu et maintenu par Gregory via Claude AI</div>
  <div class="toast"></div>
</div>`;
      const w = r.querySelector('.w');
      w.addEventListener('click', (e) => this._click(e));
      w.addEventListener('change', (e) => { const t = e.target; if (t.classList.contains('seuil')) this._call('input_number', 'set_value', { value: +t.value }, SEUIL); });
      w.addEventListener('input', (e) => { const t = e.target; if (t.classList.contains('seuil')) r.querySelector('.sv').textContent = t.value + ' %'; });
    }

    _click(e) {
      const rg = e.target.closest('[data-r]'); if (rg) { this.rng = +rg.dataset.r; this._hist = null; this._histT = 0; this.shadowRoot.querySelectorAll('[data-r]').forEach((b) => b.classList.toggle('on', b === rg)); this._loadHist(); return; }
      const b = e.target.closest('[data-a]'); if (!b) return;
      const a = b.dataset.a, v = b.dataset.v;
      if (a === 'sw') { const on = this._h.states[v].state === 'on'; this._call('switch', on ? 'turn_off' : 'turn_on', {}, v); this._toast((on ? 'Arrêt : ' : 'Marche : ') + b.dataset.n); }
      else if (a === 'opt') { this._call('select', 'select_option', { option: b.dataset.o }, v); this._toast('Mode : ' + b.dataset.o); }
      else if (a === 'alr') this._call('input_boolean', 'toggle', {}, ALERT);
    }

    async _loadHist() {
      if (!this._f || !this._f.soc && !this._h.states[BAT]) return;
      if (this._histT && Date.now() - this._histT < 300000) return; this._histT = Date.now();
      const id = this._h.states[BAT] ? BAT : this._f.soc;
      try {
        const st = new Date(Date.now() - this.rng * 3600e3).toISOString();
        const r = await this._h.callWS({ type: 'history/history_during_period', start_time: st, entity_ids: [id], minimal_response: true, no_attributes: true, significant_changes_only: false });
        this._hist = (r[id] || []).map((p) => [new Date((p.lu || p.lc) * 1000 || p.last_changed).getTime(), parseFloat(p.s != null ? p.s : p.state)]).filter((p) => !isNaN(p[1]));
      } catch (er) { this._hist = []; }
      this._drawHist();
    }

    _drawHist() {
      const svg = this.shadowRoot.querySelector('.chart'), st = this.shadowRoot.querySelector('.st'), H = this._hist || [];
      const t1 = Date.now(), t0 = t1 - this.rng * 3600e3, X = (t) => ((t - t0) / (t1 - t0)) * 400, Y = (v) => 140 - (v / 100) * 130;
      let grid = [0, 25, 50, 75, 100].map((v) => `<line x1="0" x2="400" y1="${Y(v)}" y2="${Y(v)}" stroke="rgba(255,255,255,.07)"/><text class="ax" x="2" y="${Y(v) - 2}">${v}</text>`).join('');
      if (!H.length) { svg.innerHTML = grid + `<text class="ax" x="200" y="80" text-anchor="middle">Pas encore d'historique</text>`; st.innerHTML = ''; return; }
      const pts = H.map((p) => [Math.max(0, X(p[0])), Y(p[1])]); pts.push([400, pts[pts.length - 1][1]]);
      const line = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ');
      svg.innerHTML = `<defs><linearGradient id="ar" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6fd3ff" stop-opacity=".45"/><stop offset="1" stop-color="#6fd3ff" stop-opacity="0"/></linearGradient></defs>${grid}
        <path d="${line} L400 140 L${pts[0][0].toFixed(1)} 140Z" fill="url(#ar)"/><path d="${line}" fill="none" stroke="#6fd3ff" stroke-width="2" vector-effect="non-scaling-stroke"/>`;
      const vs = H.map((p) => p[1]);
      st.innerHTML = `<span>Min <b>${Math.round(Math.min(...vs))} %</b></span><span>Max <b>${Math.round(Math.max(...vs))} %</b></span><span>Mesures <b>${H.length}</b></span>`;
    }

    _upd() {
      if (!this._h || !this.shadowRoot) return;
      const h = this._h, S = h.states, f = (this._f = this._find()), r = this.shadowRoot, has = f.all.length > 0;
      const g = (id) => (id ? S[id] : undefined);
      const socS = g(f.soc), live = ok(socS) && (!f.online || (g(f.online) && g(f.online).state === 'on'));
      const soc = num(socS) != null ? num(socS) : num(S[BAT]);
      const v = { grid: num(g(f.grid)), pv: num(g(f.pv)), ac: num(g(f.ac)), dc: num(g(f.dc)), soc };
      v.col = soc == null ? '#59607a' : soc <= 15 ? '#ff5a5a' : soc <= 35 ? '#ffb35c' : '#3ddc84';
      const inP = (v.grid || 0) + (v.pv || 0), outP = (v.ac || 0) + (v.dc || 0), net = inP - outP;
      const mode = !live ? 'Hors ligne — dernière valeur connue' : net > 5 ? 'En charge' : net < -5 ? 'En décharge' : 'Au repos';
      let rest = '—', restL = 'Autonomie';
      const dsg = num(g(f.dsg)), chg = num(g(f.chg)), unit = (id) => (g(id) && g(id).attributes.unit_of_measurement) || 'min';
      const toMin = (x, id) => (x == null ? null : /h/.test(unit(id)) ? x * 60 : /^s/.test(unit(id)) ? x / 60 : x);
      if (live && net > 5) { restL = 'Plein dans'; rest = dur(toMin(chg, f.chg) || (soc != null ? ((100 - soc) / 100) * CAP / net * 60 : null)); }
      else if (live && net < -5) { rest = dur(toMin(dsg, f.dsg) || (soc != null ? (soc / 100) * CAP / -net * 60 : null)); }
      const lastIso = socS ? socS.last_updated : S[BAT] && S[BAT].last_updated;
      // en-tête
      const onl = g(f.online), ble = g(f.ble);
      this._set('.chips', !has ? `<div class="chip ko"><i></i>Intégration à connecter</div>`
        : `<div class="chip ${live ? 'ok' : 'ko'}"><i></i><b>${live ? 'En ligne' : 'Hors ligne'}</b>${live ? ' · Wi-Fi maison' : ''}</div>${ble ? `<div class="chip ${ble.state === 'on' ? 'ok' : ''}"><i></i>Bluetooth</div>` : ''}<div class="chip">Mise à jour <b>${ago(onl && !live ? onl.last_changed : lastIso)}</b></div>`);
      r.querySelector('.lu').textContent = soc == null ? '' : live ? 'temps réel' : 'vue ' + ago(lastIso);
      this._set('.vanbox', this._van(soc, live));
      r.querySelector('.soc').textContent = soc == null ? '—' : Math.round(soc) + ' %';
      r.querySelector('.ste').textContent = has || soc != null ? mode : 'En attente de la batterie';
      const inv = g(f.inv);
      this._set('.kp', `<div><small>${restL}</small><b>${rest}</b></div><div><small>Énergie restante</small><b>${soc == null ? '—' : Math.round(soc / 100 * CAP) + ' Wh'}</b></div><div><small>${inv ? 'Onduleur' : 'Bilan'}</small><b>${inv ? esc(inv.state) : (live ? (net > 0 ? '+' : '') + Math.round(net) + ' W' : '—')}</b></div>`);
      this._set('.flowbox', this._flow(v));
      // mise en route
      this._set('.setup', has ? '' : `<div class="note"><b>L'intégration BLUETTI est installée, il reste à la connecter :</b><ol>
        <li>Redémarre Home Assistant (Paramètres → Système → Redémarrer).</li><li>Paramètres → Appareils et services → <b>Ajouter une intégration</b> → <b>BLUETTI</b>.</li>
        <li>Connecte-toi avec ton compte Bluetti (le même que l'app) et autorise Home Assistant.</li><li>La batterie doit être allumée et sur le Wi-Fi de la maison : ce tableau se remplit tout seul.</li></ol></div>`);
      // commandes
      const ctl = r.querySelector('.ctl');
      if (!has) ctl.innerHTML = `<div class="row"><div><b>Sorties AC / DC, ECO, veille, mode</b><small>Disponibles dès que la batterie est connectée.</small></div></div>`;
      else {
        const rows = f.sw.map((id) => { const s = S[id], k = swKey(id, h.entities[id]), d = SW[k] || [(s && s.attributes.friendly_name) || id, 'mdi:toggle-switch'], dis = !ok(s);
          return `<div class="row"><div class="rl"><ha-icon icon="${d[1]}"></ha-icon><div>${esc(d[0])}<small>${dis ? 'indisponible hors Wi-Fi' : s.state === 'on' ? 'activé' : 'désactivé'}</small></div></div><button class="tg ${s && s.state === 'on' ? 'on' : ''}" data-a="sw" data-v="${id}" data-n="${esc(d[0])}" ${dis ? 'disabled' : ''} aria-label="${esc(d[0])}"></button></div>`; });
        const sels = f.sel.map((id) => { const s = S[id]; if (!s) return ''; const o = s.attributes.options || [];
          return `<div class="row" style="display:block"><div class="rl"><ha-icon icon="mdi:cog-transfer"></ha-icon><div>Mode de fonctionnement<small>${esc(s.state)}</small></div></div>${o.length ? `<div class="seg">${o.map((x) => `<button class="${x === s.state ? 'on' : ''}" data-a="opt" data-v="${id}" data-o="${esc(x)}" ${ok(s) ? '' : 'disabled'}>${esc(x)}</button>`).join('')}</div>` : ''}</div>`; });
        ctl.innerHTML = rows.join('') + sels.join('') || `<div class="row"><small>Aucune commande exposée par ce modèle.</small></div>`;
        r.querySelector('.cmdi').textContent = live ? '' : 'hors ligne : commandes bloquées';
      }
      // alertes
      const al = S[ALERT], se = S[SEUIL];
      this._set('.al', al ? `<div class="row"><div><b>Notifications</b><small>Retour avec batterie basse · charge terminée · batterie vide depuis 2 jours</small></div><button class="tg ${al.state === 'on' ? 'on' : ''}" data-a="alr" aria-label="Notifications"></button></div>
        <div class="row" style="display:block"><div style="display:flex;justify-content:space-between"><span>Seuil « batterie basse »</span><b class="sv">${se ? Math.round(+se.state) : 20} %</b></div><input type="range" class="seuil" min="5" max="50" step="5" value="${se ? Math.round(+se.state) : 20}"></div>`
        : `<div class="row"><small>Package camionnette.yaml pas encore chargé (redémarrage nécessaire).</small></div>`);
      // détails
      const det = [f.soc, f.grid, f.pv, f.ac, f.dc, f.dsg, f.chg, f.inv, f.online, f.ble, ...f.other].filter(Boolean);
      r.querySelector('.det').style.display = det.length ? '' : 'none';
      this._set('.dt', det.map((id) => { const s = S[id]; return s ? `<span>${esc(s.attributes.friendly_name || id)}</span><b>${esc(id.startsWith('binary_sensor.') ? (s.state === 'on' ? 'oui' : s.state === 'off' ? 'non' : s.state) : s.state)}${s.attributes.unit_of_measurement ? ' ' + esc(s.attributes.unit_of_measurement) : ''}</b>` : ''; }).join(''));
      this._loadHist();
    }
  }
  if (!customElements.get('camionnette-card')) customElements.define('camionnette-card', CamionnetteCard);
  window.customCards = window.customCards || [];
  window.customCards.push({ type: 'camionnette-card', name: 'Camionnette S30', description: 'Batterie BLUETTI Elite 30 V2 de la camionnette' });
})();
