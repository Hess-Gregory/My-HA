/* camionnette-card.js — maison_camionnette v2.3.0 · 24/12/2026 (v2.3.0 : autonomie selon la conso actuelle + temps de charge à 100 % toujours affichés ; v2.2.0 : flux d'énergie — sens du courant animé (tirets + points) et ≈ ampères / tension nominale par prise ; v2.1.0 : panneau « Coupure à la maison » — actualiser BLUETTI, pas de coupure 24 h, désactiver / remettre en automatique)
   v2.0.0 · 07/12/2026
   Camionnette S30 — batterie BLUETTI Elite 30 V2 (288 Wh, 600 W) via l'intégration officielle « bluetti ».
   Refonte complète : flux d'énergie animé façon app BLUETTI, tous les réglages exposés par l'intégration
   (trouvés automatiquement : switch / select / number / button / light de la plateforme bluetti).
   Les entités peuvent être forcées avec « entities: ». */
(() => {
  const VER = '2.3.0';
  const CAP = 288, MAXW = 600; // Wh, W
  const COUP = 'input_boolean.camionnette_coupure_maison', SUSP = 'input_datetime.camionnette_coupure_suspendue_jusqua', F12 = 'input_datetime.camionnette_12v_forcee_jusqua';
  const ALERT = 'input_boolean.camionnette_alertes', SEUIL = 'input_number.camionnette_seuil_bas', BAT = 'sensor.camionnette_batterie';
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const num = (s) => { const v = parseFloat(s && s.state); return isNaN(v) ? null : v; };
  const ok = (s) => s && !['unavailable', 'unknown'].includes(s.state);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const ago = (iso) => { if (!iso) return '—'; const m = Math.round((Date.now() - new Date(iso)) / 60000); if (m < 1) return "à l'instant"; if (m < 60) return `il y a ${m} min`; const h = Math.floor(m / 60); if (h < 24) return `il y a ${h} h ${String(m % 60).padStart(2, '0')}`; const d = Math.floor(h / 24); return `il y a ${d} j ${h % 24} h`; };
  const dur = (min) => { if (min == null || !isFinite(min) || min <= 0) return '—'; min = Math.round(min); if (min < 60) return min + ' min'; const h = Math.floor(min / 60); return h >= 48 ? `${Math.round(h / 24)} j` : `${h} h ${String(min % 60).padStart(2, '0')}`; };
  const W = (v) => (v == null ? '—' : Math.round(v) + ' W');
  const socCol = (p) => (p == null ? '#59607a' : p <= 15 ? '#ff5a5a' : p <= 35 ? '#ffb35c' : '#3ddc84');

  // rôle → clés de traduction de l'intégration + mots du nom
  const ROLES = {
    soc: [['soc'], /soc|batter/], pv: [['pvalltotalpower'], /pv|solar|solaire|photovolt/], grid: [['gridalltotalpower'], /grid.*total|grid_all|grid_input|secteur/],
    ac: [['acloadalltotalpower'], /ac.?load|ac_output|alternating|sortie.?ac/], dc: [['dcloadalltotalpower'], /dc.?load|dc_output|direct_current|sortie.?dc/],
    dsg: [['dsgfulltime'], /dsg|battery_time|discharg|d[ée]charge/], chg: [['chgfulltime'], /chg.?full|full_charge|charge.?full|charge_time/], inv: [['invworkstate'], /inv.*state|inverter|work.?state/],
  };
  // réglages connus de l'intégration BLUETTI → libellé, aide, icône, groupe
  const KNOWN = {
    setctrlac: ['Sortie AC 230 V', 'Prise secteur de la batterie', 'mdi:power-socket-eu', 'out'],
    setctrldc: ['Sortie DC 12 V / USB', 'Allume-cigare, USB-A et USB-C', 'mdi:usb-port', 'out'],
    setaceco: ['ECO sortie AC', 'Coupe l\'AC si la consommation reste trop faible', 'mdi:leaf', 'eco'],
    setdceco: ['ECO sortie DC', 'Coupe le DC si la consommation reste trop faible', 'mdi:leaf', 'eco'],
    setctrlstandby: ['Veille', 'Met la batterie en veille', 'mdi:power-sleep', 'sys'],
    setctrlworkmodebalco: ['Mode de fonctionnement', '', 'mdi:cog-transfer', 'sys'],
  };
  const GROUPS = { out: 'Sorties', eco: 'Économie d\'énergie', sys: 'Système', oth: 'Autres réglages' };
  const keyOf = (id, e) => { const t = (e && e.translation_key) || ''; if (KNOWN[t]) return t; const s = id.toLowerCase();
    if (/eco/.test(s) && /(^|_)ac/.test(s)) return 'setaceco'; if (/eco/.test(s) && /(^|_)dc/.test(s)) return 'setdceco';
    if (/standby|sleep|veille/.test(s)) return 'setctrlstandby'; if (/work.?mode|mode/.test(s) && s.startsWith('select.')) return 'setctrlworkmodebalco';
    if (/(_|^)dc(_|$)/.test(s.split('.')[1])) return 'setctrldc'; if (/(_|^)ac(_|$)/.test(s.split('.')[1])) return 'setctrlac'; return ''; };
  const OPT = { 'Backup': 'Secours', 'Self-consumption': 'Autoconsommation', 'Time-of-use': 'Heures creuses', 'Standard': 'Standard', 'Customized': 'Personnalisé', 'PV Priority UPS': 'Priorité entrée DC', 'Standard UPS': 'Standard', 'Time Control UPS': 'Plages horaires', 'Customized UPS': 'Personnalisé', unavailable: 'indisponible', unknown: 'inconnu' };

  class CamionnetteCard extends HTMLElement {
    setConfig(c) { this.cfg = c || {}; this.rng = 24; this._pend = {}; }
    getCardSize() { return 14; }
    set hass(h) { this._h = h; if (!this._b) this._build(); this._upd(); }
    _call(d, s, data, ent) { return this._h.callService(d, s, data || {}, ent ? { entity_id: ent } : undefined).catch((e) => { this._toast('Erreur : ' + (e.message || e), true); if (ent) delete this._pend[ent]; this._upd(); }); }
    _set(sel, html) { const e = this.shadowRoot.querySelector(sel); if (e && e.__h !== html) { e.__h = html; e.innerHTML = html; } }
    _toast(t, bad) { const e = this.shadowRoot.querySelector('.toast'); e.textContent = t; e.classList.toggle('bad', !!bad); e.classList.add('on'); clearTimeout(this._tt); this._tt = setTimeout(() => e.classList.remove('on'), 2600); }

    _find() {
      const h = this._h, ents = h.entities || {}, over = this.cfg.entities || {};
      const mine = Object.keys(ents).filter((id) => ents[id].platform === 'bluetti' && !ents[id].hidden);
      const f = { all: mine };
      const name = (id) => (id + ' ' + ((h.states[id] && h.states[id].attributes.friendly_name) || '')).toLowerCase();
      const sens = mine.filter((id) => id.startsWith('sensor.'));
      for (const [r, [tks, re]] of Object.entries(ROLES)) {
        if (over[r]) { f[r] = over[r]; continue; }
        f[r] = sens.find((id) => tks.includes(ents[id].translation_key)) || sens.find((id) => re.test(name(id)) && (r !== 'soc' || (h.states[id] && h.states[id].attributes.device_class === 'battery')))
          || (r === 'soc' ? sens.find((id) => h.states[id] && h.states[id].attributes.device_class === 'battery') : undefined);
      }
      const bins = mine.filter((id) => id.startsWith('binary_sensor.'));
      f.ble = bins.find((id) => /bluetooth/.test(id)); f.online = over.online || bins.find((id) => id !== f.ble);
      f.ctl = mine.filter((id) => /^(switch|select|number|button|light|input_number)\./.test(id));
      const used = new Set(Object.values(f).filter((v) => typeof v === 'string'));
      f.other = mine.filter((id) => /^(sensor|binary_sensor)\./.test(id) && !used.has(id));
      return f;
    }

    /* ---------- batterie : photo + jauge ---------- */
    _hero(soc, live, mode) {
      const p = soc == null ? 0 : clamp(soc, 0, 100), col = socCol(soc);
      const img = this.cfg.image ? `<img src="${esc(this.cfg.image)}" alt="Camionnette S30" loading="lazy">` : '<div class="noimg">🚐</div>';
      return `<div class="ph">${img}${live ? '<span class="lv"><i></i>en ligne</span>' : ''}</div>
        <div class="gb ${live ? 'on' : ''} ${mode === 'chg' ? 'chg' : ''}" role="img" aria-label="Batterie ${soc == null ? 'inconnue' : Math.round(p) + ' %'}">
          <div class="gf" style="width:${p}%;--c:${col}"></div>${Array.from({ length: 9 }, (_, i) => `<s style="left:${(i + 1) * 10}%"></s>`).join('')}
          <b>${mode === 'chg' ? '<ha-icon icon="mdi:lightning-bolt"></ha-icon>' : ''}${soc == null ? '—' : Math.round(p) + ' %'}</b><i></i></div>`;
    }

    /* ---------- flux d'énergie animé (style app BLUETTI) ---------- */
    _flow(v) {
      const act = (x) => x != null && x > 1;
      const speed = (w) => clamp(3.4 - Math.log10(Math.max(w, 2)) * 1.05, 0.7, 3.2).toFixed(2);
      const C = { grid: '#5aa8ff', pv: '#f28c1e', ac: '#ffcc4d', dc: '#b48cff' };
      // 24/12/2026 : l'intégration BLUETTI ne donne que les watts → ampères calculés sur la tension nominale de chaque prise
      const VOLT = { grid: 230, pv: 12, ac: 230, dc: 12 };
      const P = { // entrées : du nœud vers la batterie ; sorties : de la batterie vers le nœud
        grid: 'M78 70 C150 70 160 150 196 150', pv: 'M78 250 C150 250 160 150 196 150',
        ac: 'M284 150 C320 150 330 70 402 70', dc: 'M284 150 C320 150 330 250 402 250' };
      const line = (k) => { const on = act(v[k]), c = C[k], d = P[k];
        let s = `<path d="${d}" class="tr"/>`;
        if (on) { const t = speed(v[k]), n = v[k] > 150 ? 4 : 3;
          s += `<path d="${d}" class="lit dir" style="stroke:${c};--t:${(t * 0.6).toFixed(2)}s"/>`;
          for (let i = 0; i < n; i++) s += `<circle r="4" fill="${c}" filter="url(#gw)"><animateMotion dur="${t}s" begin="-${(t * i / n).toFixed(2)}s" repeatCount="indefinite" path="${d}" keyPoints="0;1" keyTimes="0;1" calcMode="linear"/></circle>`; }
        return s; };
      const p = v.soc == null ? 0 : clamp(v.soc, 0, 100), R = 64, L = 2 * Math.PI * R, col = socCol(v.soc);
      const chg = v.mode === 'chg', dsg = v.mode === 'dsg';
      const svg = `<svg class="flow" viewBox="0 0 480 300" aria-hidden="true">
  <defs>
    <filter id="gw" x="-200%" y="-200%" width="500%" height="500%"><feGaussianBlur stdDeviation="2.4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
    <linearGradient id="bd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f4f5f7"/><stop offset=".6" stop-color="#d9dce1"/><stop offset="1" stop-color="#b8bcc4"/></linearGradient>
    <linearGradient id="fc" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a2e35"/><stop offset="1" stop-color="#14161a"/></linearGradient>
    <radialGradient id="hl" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="${col}" stop-opacity=".28"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></radialGradient>
  </defs>
  ${['grid', 'pv', 'ac', 'dc'].map(line).join('')}
  <circle cx="240" cy="150" r="96" fill="url(#hl)" class="${chg ? 'breath' : ''}"/>
  <circle cx="240" cy="150" r="${R}" fill="none" stroke="rgba(255,255,255,.08)" stroke-width="7"/>
  <circle cx="240" cy="150" r="${R}" fill="none" stroke="${col}" stroke-width="7" stroke-linecap="round" stroke-dasharray="${(L * p / 100).toFixed(1)} ${L.toFixed(1)}" transform="rotate(-90 240 150)" class="ring" opacity="${p ? 1 : 0}"/>
  ${chg ? `<circle cx="240" cy="150" r="${R}" fill="none" stroke="${col}" stroke-width="2" class="pulse"/>` : ''}
  <g transform="translate(240 154)">
    <path d="M-24 -40 Q-24 -52 -12 -52 H12 Q24 -52 24 -40" fill="none" stroke="#9ba1ab" stroke-width="5" stroke-linecap="round"/>
    <rect x="-40" y="-42" width="80" height="78" rx="13" fill="url(#bd)" stroke="#8d939d" stroke-width="1"/>
    <rect x="-33" y="-34" width="66" height="50" rx="8" fill="url(#fc)"/>
    <text y="-6" text-anchor="middle" class="lcd" fill="${col}">${v.soc == null ? '--' : Math.round(p)}<tspan font-size="10">%</tspan></text>
    <rect x="-20" y="2" width="40" height="5" rx="2.5" fill="rgba(255,255,255,.1)"/><rect x="-20" y="2" width="${(40 * p / 100).toFixed(1)}" height="5" rx="2.5" fill="${col}"/>
    <g fill="#5d636d"><rect x="-30" y="22" width="9" height="7" rx="1.5"/><rect x="-18" y="22" width="9" height="7" rx="1.5"/><circle cx="8" cy="25.5" r="4"/><circle cx="22" cy="25.5" r="4"/></g>
    <circle cx="33" cy="-38" r="2" fill="${v.live ? '#3ddc84' : '#59607a'}"/>
  </g>
</svg>`;
      const node = (k, x, y, ic, lb) => { const on = act(v[k]), id = v.ids && v.ids[k]; return `<div class="nd ${on ? 'on' : ''}" ${id ? `data-mi="${id}" role="button" tabindex="0"` : ''} style="left:${x}%;top:${y}%;--c:${C[k]}"><div class="ci"><ha-icon icon="${ic}"></ha-icon></div><b>${W(v[k])}</b>${v[k] != null ? `<em>≈ ${(v[k] / VOLT[k]).toFixed(v[k] / VOLT[k] < 10 ? 1 : 0)} A · ${VOLT[k]} V</em>` : ''}<small>${lb}</small></div>`; };
      const st = !v.live ? 'Hors ligne' : chg ? `En charge · +${Math.round(v.net)} W` : dsg ? `En décharge · ${Math.round(v.net)} W` : 'Au repos';
      return `<div class="fw">${svg}
        ${node('grid', 11, 23, 'mdi:transmission-tower', 'Secteur')}${node('pv', 11, 83, 'mdi:van-utility', 'Allume-cigare')}
        ${node('ac', 89, 23, 'mdi:power-socket-eu', 'Sortie AC')}${node('dc', 89, 83, 'mdi:usb-port', 'Sortie DC')}
        <div class="fs ${chg ? 'c' : dsg ? 'd' : ''}">${st}</div></div>
        <div class="fb"><div><small>Entrée</small><b style="color:${C.pv}">${W(v.live ? v.inP : null)}</b></div><div><small>Sortie</small><b style="color:${C.ac}">${W(v.live ? v.outP : null)}</b></div>
        <div><small>Charge max</small><div class="bar"><i style="width:${clamp((v.outP || 0) / MAXW * 100, 0, 100)}%"></i></div><b class="mut">${Math.round((v.outP || 0) / MAXW * 100)} % de ${MAXW} W</b></div></div>`;
    }

    /* ---------- réglages : tout ce que l'intégration expose ---------- */
    _controls(f, live) {
      const h = this._h, S = h.states, groups = { out: [], eco: [], sys: [], oth: [] };
      for (const id of f.ctl) {
        const s = S[id]; if (!s) continue;
        const k = keyOf(id, h.entities[id]), kn = KNOWN[k], dom = id.split('.')[0];
        const lb = kn ? kn[0] : (s.attributes.friendly_name || id).replace(/^.*?(Elite 30 V2|EL30V2|camionnette)\s*/i, '');
        const help = kn ? kn[1] : '', ic = (kn && kn[2]) || s.attributes.icon || (dom === 'number' ? 'mdi:tune-variant' : dom === 'button' ? 'mdi:gesture-tap-button' : 'mdi:toggle-switch-outline');
        const dis = !ok(s) || !live, pend = this._pend[id] && Date.now() - this._pend[id].t < 12000;
        let html = '';
        if (dom === 'switch' || dom === 'light') {
          const on = s.state === 'on';
          html = `<button class="tile ${on ? 'on' : ''} ${pend ? 'pend' : ''}" data-a="sw" data-v="${id}" data-n="${esc(lb)}" ${dis ? 'disabled' : ''} aria-pressed="${on}">
            <span class="ti"><ha-icon icon="${ic}"></ha-icon></span><span class="tt"><b>${esc(lb)}</b><small>${pend ? 'envoi…' : !ok(s) ? 'indisponible' : on ? 'Activé' : 'Désactivé'}</small></span><span class="tg"></span></button>`;
        } else if (dom === 'select') {
          const o = s.attributes.options || [];
          html = `<div class="tile wide"><span class="ti"><ha-icon icon="${ic}"></ha-icon></span><span class="tt"><b>${esc(lb)}</b><small>${esc(OPT[s.state] || s.state)}</small></span>
            <div class="seg">${o.map((x) => `<button class="${x === s.state ? 'on' : ''}" data-a="opt" data-v="${id}" data-o="${esc(x)}" ${dis ? 'disabled' : ''}>${esc(OPT[x] || x)}</button>`).join('')}</div></div>`;
        } else if (dom === 'number' || dom === 'input_number') {
          const a = s.attributes, u = a.unit_of_measurement || '';
          html = `<div class="tile wide"><span class="ti"><ha-icon icon="${ic}"></ha-icon></span><span class="tt"><b>${esc(lb)}</b><small><span class="nv" data-for="${id}">${esc(s.state)}</span> ${esc(u)}</small></span>
            <input type="range" class="num" data-v="${id}" data-u="${esc(u)}" min="${a.min ?? 0}" max="${a.max ?? 100}" step="${a.step ?? 1}" value="${num(s) ?? 0}" ${dis ? 'disabled' : ''}></div>`;
        } else if (dom === 'button') {
          html = `<button class="tile" data-a="btn" data-v="${id}" data-n="${esc(lb)}" ${dis ? 'disabled' : ''}><span class="ti"><ha-icon icon="${ic}"></ha-icon></span><span class="tt"><b>${esc(lb)}</b><small>Appuyer</small></span></button>`;
        }
        if (html) groups[kn ? kn[3] : 'oth'].push(html);
      }
      const body = Object.entries(groups).filter(([, a]) => a.length).map(([g, a]) => `<div class="gh">${GROUPS[g]}</div><div class="tiles">${a.join('')}</div>`).join('');
      return body || `<div class="empty"><ha-icon icon="mdi:tune-vertical"></ha-icon><span>Les réglages apparaîtront dès que la batterie sera connectée.</span></div>`;
    }

    _build() {
      this._b = true; const r = this.attachShadow({ mode: 'open' });
      r.innerHTML = `<style>
  :host{display:block;--g:rgba(255,255,255,.05);--g2:rgba(255,255,255,.08);--b:rgba(255,255,255,.09);--t:#eef2f8;--m:rgba(238,242,248,.6);--a:#f28c1e;--a2:#ffb35c;--ok:#3ddc84;--wa:#ffb35c;--ko:#ff5a5a}
  *{box-sizing:border-box}
  .w{position:relative;overflow:hidden;border-radius:22px;padding:18px;color:var(--t);font:500 14px/1.35 system-ui,Roboto,sans-serif;min-height:calc(100vh - 70px);
     background:radial-gradient(120% 80% at 20% 0%,#2a313c 0%,#14181f 55%,#0a0c10 100%);isolation:isolate}
  .w:before{content:'';position:absolute;inset:-20%;z-index:-1;background:radial-gradient(30% 25% at 85% 8%,rgba(242,140,30,.15),transparent 70%),radial-gradient(35% 30% at 10% 95%,rgba(61,220,132,.07),transparent 70%)}
  .hd{display:flex;align-items:flex-end;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:16px}
  .ttl{font:300 30px/1.1 system-ui;letter-spacing:-.3px}.ttl b{font-weight:600;color:var(--a)}
  .lg{height:1.3em;width:auto;vertical-align:-.3em;margin-left:.16em;filter:drop-shadow(0 2px 5px rgba(0,0,0,.55)) drop-shadow(0 0 10px rgba(242,140,30,.25))}
  .sub{color:var(--m);font-size:13px;margin-top:5px}
  .chips{display:flex;gap:6px;flex-wrap:wrap}.chip{display:flex;align-items:center;gap:6px;background:var(--g);border:1px solid var(--b);border-radius:20px;padding:6px 11px;font-size:12px;color:var(--m)}
  .chip i{width:8px;height:8px;border-radius:50%;background:#59607a}.chip.ok i{background:var(--ok);box-shadow:0 0 8px var(--ok)}.chip.ko i{background:var(--ko)}.chip b{color:var(--t);font-weight:600}
  .grid{display:grid;grid-template-columns:minmax(300px,1fr) 1.25fr;gap:16px;align-items:start}
  @media (max-width:900px){.grid{grid-template-columns:1fr}}
  .col{display:flex;flex-direction:column;gap:16px;min-width:0}
  .p{background:linear-gradient(180deg,rgba(255,255,255,.065),rgba(255,255,255,.035));border:1px solid var(--b);border-radius:20px;padding:16px;backdrop-filter:blur(8px);min-width:0;box-shadow:0 10px 30px -18px rgba(0,0,0,.8)}
  .h{font-size:11px;letter-spacing:1.3px;text-transform:uppercase;color:var(--m);margin-bottom:12px;display:flex;justify-content:space-between;gap:8px;align-items:center;font-weight:600}
  .h i{font-style:normal;text-transform:none;letter-spacing:0;font-weight:500}
  .h .live{display:inline-flex;align-items:center;gap:6px;color:var(--ok)}.h .live:before{content:'';width:7px;height:7px;border-radius:50%;background:var(--ok);animation:blink 1.6s infinite}
  @keyframes blink{50%{opacity:.25}}
  /* batterie */
  .ph{position:relative;border-radius:16px;overflow:hidden;background:#0d0f13}.ph img{display:block;width:100%;height:auto}
  .ph:after{content:'';position:absolute;inset:0;box-shadow:inset 0 -40px 40px -20px rgba(0,0,0,.55);pointer-events:none}
  .noimg{height:180px;display:grid;place-items:center;font-size:60px}
  .lv{position:absolute;top:10px;right:10px;display:flex;align-items:center;gap:6px;font-size:11px;font-weight:600;color:#3ddc84;background:rgba(0,0,0,.55);padding:4px 9px;border-radius:10px;backdrop-filter:blur(4px)}
  .lv i{width:6px;height:6px;border-radius:50%;background:#3ddc84;animation:blink 1.6s infinite}
  .gb{position:relative;height:38px;margin:14px 8px 0 0;border:2px solid #59607a;border-radius:11px;padding:3px;background:#0f1115}.gb.on{border-color:rgba(255,255,255,.35)}
  .gb>i{position:absolute;right:-9px;top:10px;width:6px;height:14px;border-radius:0 3px 3px 0;background:#59607a}
  .gb s{position:absolute;top:3px;bottom:3px;width:2px;margin-left:-1px;background:rgba(0,0,0,.35)}
  .gf{position:relative;height:100%;border-radius:7px;transition:width .8s cubic-bezier(.2,.8,.2,1);background:linear-gradient(90deg,color-mix(in srgb,var(--c) 70%,#000),var(--c));box-shadow:0 0 16px -2px var(--c);overflow:hidden}
  .gb.chg .gf:after{content:'';position:absolute;inset:0;background:linear-gradient(90deg,transparent,rgba(255,255,255,.45),transparent);transform:translateX(-100%);animation:shine 2.2s infinite}
  @keyframes shine{to{transform:translateX(100%)}}
  .gb b{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;gap:2px;font-size:16px;color:#fff;text-shadow:0 1px 3px rgba(0,0,0,.8)}.gb b ha-icon{--mdc-icon-size:18px;color:#ffe08a}
  .big{display:flex;align-items:baseline;gap:10px;flex-wrap:wrap;margin-top:12px}.big b{font:200 56px/1 system-ui;letter-spacing:-1px}.big span{color:var(--m)}
  .kp{display:grid;grid-template-columns:repeat(2,1fr);gap:8px;margin-top:12px}.kp div{background:rgba(255,255,255,.04);border:1px solid var(--b);border-radius:14px;padding:9px 11px}
  .kp small{display:block;color:var(--m);font-size:11px}.kp b{font-size:16px;font-weight:600}
  /* flux */
  .fw{position:relative;aspect-ratio:480/300}
  .flow{position:absolute;inset:0;width:100%;height:100%}
  .tr{fill:none;stroke:rgba(255,255,255,.09);stroke-width:3;stroke-linecap:round}
  .lit{fill:none;stroke-width:3;stroke-linecap:round;opacity:.35}
  .lcd{font:700 22px system-ui;letter-spacing:-.5px}
  .lit.dir{stroke-dasharray:7 9;animation:flowd var(--t,1.2s) linear infinite}@keyframes flowd{to{stroke-dashoffset:-32}}
  .nd em{display:block;font-style:normal;font-size:10.5px;line-height:1.2;color:var(--m);white-space:nowrap}
  .ring{transition:stroke-dasharray .8s}
  .pulse{transform-origin:240px 150px;animation:pulse 2s ease-out infinite}@keyframes pulse{from{transform:scale(1);opacity:.7}to{transform:scale(1.32);opacity:0}}
  .breath{transform-origin:240px 150px;animation:breath 3s ease-in-out infinite}@keyframes breath{50%{transform:scale(1.08);opacity:.7}}
  .nd{position:absolute;transform:translate(-50%,-50%);display:flex;flex-direction:column;align-items:center;gap:2px;text-align:center;width:24%}
  .ci{width:54px;height:54px;border-radius:50%;display:grid;place-items:center;background:rgba(255,255,255,.05);border:2px solid rgba(255,255,255,.14);transition:.4s;margin-bottom:4px}
  .ci ha-icon{--mdc-icon-size:26px;color:#7c8494;transition:.4s}
  .nd.on .ci{border-color:var(--c);background:color-mix(in srgb,var(--c) 16%,transparent);box-shadow:0 0 22px -4px var(--c)}.nd.on .ci ha-icon{color:var(--c)}
  .nd[data-mi]{cursor:pointer}.nd[data-mi]:hover .ci{transform:scale(1.06)}.dt [data-mi]{cursor:pointer}
  .nd b{font-size:15px;font-weight:700;color:#8d94a6}.nd.on b{color:var(--t)}.nd small{font-size:11px;color:var(--m)}
  .fs{position:absolute;left:50%;bottom:0;transform:translateX(-50%);font-size:12px;font-weight:600;padding:4px 12px;border-radius:20px;background:rgba(255,255,255,.06);border:1px solid var(--b);color:var(--m);white-space:nowrap}
  .fs.c{color:#3ddc84;border-color:rgba(61,220,132,.4)}.fs.d{color:var(--a2);border-color:rgba(255,179,92,.4)}
  .fb{display:grid;grid-template-columns:1fr 1fr 1.6fr;gap:8px;margin-top:14px}.fb>div{background:rgba(255,255,255,.04);border:1px solid var(--b);border-radius:14px;padding:9px 11px}
  .fb small{display:block;color:var(--m);font-size:11px}.fb b{font-size:16px}.fb b.mut{font-size:11px;color:var(--m);font-weight:500}
  .bar{height:6px;border-radius:3px;background:rgba(255,255,255,.1);margin:6px 0 4px;overflow:hidden}.bar i{display:block;height:100%;border-radius:3px;background:linear-gradient(90deg,#3ddc84,#ffcc4d,#ff5a5a);background-size:300px 100%;transition:width .8s}
  @media (prefers-reduced-motion:reduce){.pulse,.breath,.gb.chg .gf:after{animation:none}}
  /* réglages */
  .gh{font-size:12px;color:var(--m);margin:14px 0 8px;font-weight:600}.gh:first-child{margin-top:0}
  .tiles{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:8px}
  .tile{all:unset;box-sizing:border-box;display:flex;align-items:center;gap:11px;padding:11px 12px;border-radius:16px;background:rgba(255,255,255,.04);border:1px solid var(--b);cursor:pointer;transition:.25s;min-width:0;font:inherit;color:var(--t)}
  .tile:hover:not(:disabled){background:rgba(255,255,255,.07)}.tile:focus-visible{outline:2px solid var(--a);outline-offset:2px}
  .tile.wide{grid-column:1/-1;flex-wrap:wrap;cursor:default}
  .tile:disabled{opacity:.45;cursor:not-allowed}
  .ti{width:40px;height:40px;flex:none;border-radius:12px;display:grid;place-items:center;background:rgba(255,255,255,.06);transition:.25s}.ti ha-icon{--mdc-icon-size:22px;color:#9aa1ae}
  .tile.on{border-color:rgba(242,140,30,.55);background:linear-gradient(135deg,rgba(242,140,30,.16),rgba(242,140,30,.05))}
  .tile.on .ti{background:var(--a);box-shadow:0 0 18px -4px var(--a)}.tile.on .ti ha-icon{color:#1a1206}
  .tt{flex:1;min-width:0}.tt b{display:block;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.tt small{color:var(--m);font-size:12px}
  .tg{width:42px;height:24px;flex:none;border-radius:12px;background:rgba(255,255,255,.15);position:relative;transition:.25s}
  .tg:after{content:'';position:absolute;top:3px;left:3px;width:18px;height:18px;border-radius:50%;background:#fff;transition:.25s;box-shadow:0 1px 3px rgba(0,0,0,.4)}
  .tile.on .tg{background:var(--a)}.tile.on .tg:after{left:21px}
  .tile.pend .tg:after{animation:wob .8s ease-in-out infinite}@keyframes wob{50%{transform:scale(.7)}}
  .seg{display:flex;gap:6px;flex-wrap:wrap;width:100%}.seg button,.rg button{border:1px solid var(--b);background:rgba(255,255,255,.04);color:var(--m);border-radius:11px;padding:8px 12px;font:600 12px system-ui;cursor:pointer;transition:.2s}
  .seg button.on,.rg button.on{color:#1a1206;background:var(--a);border-color:var(--a)}.seg button:disabled{opacity:.45;cursor:not-allowed}
  .rg{display:flex;gap:6px}
  .empty{display:flex;align-items:center;gap:10px;color:var(--m);font-size:13px;padding:6px 2px}.empty ha-icon{color:var(--a)}
  .lock{font-size:12px;color:var(--wa)}
  /* historique */
  .cw{position:relative}.chart{width:100%;height:160px;display:block;cursor:crosshair}.ax{fill:var(--m);font-size:10px}
  .tip{position:absolute;top:0;pointer-events:none;transform:translateX(-50%);background:#1b2230;border:1px solid var(--b);border-radius:8px;padding:3px 8px;font-size:11px;white-space:nowrap;opacity:0;transition:opacity .15s}.tip.on{opacity:1}
  .st{display:flex;gap:14px;flex-wrap:wrap;color:var(--m);font-size:12px;margin-top:8px}.st b{color:var(--t)}
  /* alertes / mesures */
  .row{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 0;border-top:1px solid var(--b)}
  .row:first-child{border-top:0}.row small{display:block;color:var(--m);font-size:12px;margin-top:2px}
  .sw{all:unset;width:42px;height:24px;flex:none;border-radius:12px;background:rgba(255,255,255,.15);position:relative;cursor:pointer;transition:.25s}
  .sw:after{content:'';position:absolute;top:3px;left:3px;width:18px;height:18px;border-radius:50%;background:#fff;transition:.25s}.sw.on{background:var(--ok)}.sw.on:after{left:21px}
  input[type=range]{width:100%;accent-color:var(--a);height:26px}
  details summary{cursor:pointer;list-style:none;display:flex;justify-content:space-between;align-items:center}details summary::-webkit-details-marker{display:none}
  details summary:after{content:'▾';transition:.2s;color:var(--m)}details[open] summary:after{transform:rotate(180deg)}details summary .h{margin:0}
  .dt{display:grid;grid-template-columns:1fr auto;gap:5px 12px;font-size:13px;margin-top:12px}.dt span{color:var(--m);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .foot{margin-top:18px;text-align:center;color:var(--m);font-size:11px}
  .toast{position:fixed;left:50%;bottom:24px;transform:translateX(-50%) translateY(30px);opacity:0;background:#16263a;border:1px solid var(--b);padding:10px 16px;border-radius:12px;transition:.3s;pointer-events:none;z-index:9}
  .toast.bad{background:#3a1616}.toast.on{opacity:1;transform:translateX(-50%) translateY(0)}
</style>
<div class="w">
  <div class="hd"><div><div class="ttl">🚐 Camionette ${this.cfg.logo ? `<img class="lg" src="${esc(this.cfg.logo)}" alt="S30">` : '<b>S30</b>'}</div><div class="sub">Fourgon Solutions30 · batterie BLUETTI Elite 30 V2 · 288 Wh · 600 W</div></div><div class="chips"></div></div>
  <div class="grid">
    <div class="col">
      <div class="p"><div class="h">Batterie <i class="lu"></i></div><div class="vanbox"></div><div class="big"><b class="soc">—</b><span class="ste"></span></div><div class="kp"></div></div>
      <div class="p"><div class="h">Historique de charge <span class="rg"><button data-r="24" class="on">24 h</button><button data-r="168">7 jours</button></span></div><div class="cw"><svg class="chart" viewBox="0 0 400 160" preserveAspectRatio="none"></svg><div class="tip"></div></div><div class="st"></div></div>
      <div class="p"><div class="h">Coupure des sorties à la maison</div><div class="cpm"></div></div>
      <div class="p"><div class="h">Alertes sur le téléphone de Greg</div><div class="al"></div></div>
    </div>
    <div class="col">
      <div class="p"><div class="h">Flux d'énergie <i class="fli"></i></div><div class="flowbox"></div></div>
      <div class="p"><div class="h">Réglages de la batterie <i class="cmdi"></i></div><div class="ctl"></div></div>
      <details class="p det"><summary><div class="h">Toutes les mesures</div></summary><div class="dt"></div></details>
    </div>
  </div>
  <div class="foot">✎ <b>maison_camionnette</b> · v${esc(this.cfg.version || VER)} · ${esc(this.cfg.date || new Date().toLocaleDateString('fr-BE'))} · Conçu et maintenu par Gregory via Claude AI</div>
  <div class="toast" role="status"></div>
</div>`;
      const w = r.querySelector('.w');
      w.addEventListener('click', (e) => this._click(e));
      w.addEventListener('change', (e) => { const t = e.target;
        if (t.classList.contains('seuil')) this._call('input_number', 'set_value', { value: +t.value }, SEUIL);
        if (t.classList.contains('num')) { const id = t.dataset.v; this._call(id.split('.')[0], 'set_value', { value: +t.value }, id); this._toast('Réglé à ' + t.value + ' ' + t.dataset.u); } });
      w.addEventListener('input', (e) => { const t = e.target;
        if (t.classList.contains('seuil')) r.querySelector('.sv').textContent = t.value + ' %';
        if (t.classList.contains('num')) { const n = r.querySelector(`.nv[data-for="${t.dataset.v}"]`); if (n) n.textContent = t.value; } });
      const svg = r.querySelector('.chart'), tip = r.querySelector('.tip');
      svg.addEventListener('pointermove', (e) => this._hover(e, svg, tip)); svg.addEventListener('pointerleave', () => { tip.classList.remove('on'); const c = svg.querySelector('.cur'); if (c) c.style.opacity = 0; });
    }

    _click(e) {
      const rg = e.target.closest('[data-r]'); if (rg) { this.rng = +rg.dataset.r; this._hist = null; this._histT = 0; this.shadowRoot.querySelectorAll('[data-r]').forEach((b) => b.classList.toggle('on', b === rg)); this._loadHist(); return; }
      const mi = e.target.closest('[data-mi]'); if (mi) { this.dispatchEvent(new CustomEvent('hass-more-info', { detail: { entityId: mi.dataset.mi }, bubbles: true, composed: true })); return; }
      const b = e.target.closest('[data-a]'); if (!b || b.disabled) return;
      this.dispatchEvent(new CustomEvent('haptic', { detail: 'light', bubbles: true, composed: true }));
      const a = b.dataset.a, v = b.dataset.v;
      if (a === 'sw') { const on = this._h.states[v].state === 'on'; this._pend[v] = { t: Date.now(), from: this._h.states[v].state }; this._call(v.split('.')[0], on ? 'turn_off' : 'turn_on', {}, v); this._toast((on ? 'Arrêt : ' : 'Marche : ') + b.dataset.n); this._upd(); }
      else if (a === 'opt') { this._call('select', 'select_option', { option: b.dataset.o }, v); this._toast('Mode : ' + (OPT[b.dataset.o] || b.dataset.o)); }
      else if (a === 'btn') { this._call('button', 'press', {}, v); this._toast(b.dataset.n); }
      else if (a === 'alr') this._call('input_boolean', 'toggle', {}, ALERT);
      else if (a === 'rfr') { this._call('script', 'turn_on', {}, 'script.camionnette_actualiser_bluetti'); this._toast('Reconnexion à la BLUETTI…'); }
      else if (a === 'sus') { this._call('script', 'turn_on', {}, v === 'on' ? 'script.camionnette_suspendre_coupure_24h' : 'script.camionnette_reprendre_coupure'); this._toast(v === 'on' ? 'Pas de coupure pendant 24 h' : 'Coupure automatique reprise'); }
      else if (a === 'cpm') { const on = this._h.states[COUP].state === 'on'; this._call('input_boolean', on ? 'turn_off' : 'turn_on', {}, COUP); this._toast(on ? 'Coupure désactivée' : 'Coupure remise en automatique'); }
    }

    async _loadHist() {
      if (!this._f || (!this._f.soc && !this._h.states[BAT])) return;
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
      const t1 = Date.now(), t0 = t1 - this.rng * 3600e3, X = (t) => ((t - t0) / (t1 - t0)) * 400, Y = (v) => 148 - (v / 100) * 138;
      this._ax = { t0, t1, X, Y };
      const grid = [0, 25, 50, 75, 100].map((v) => `<line x1="0" x2="400" y1="${Y(v)}" y2="${Y(v)}" stroke="rgba(255,255,255,.07)" vector-effect="non-scaling-stroke"/><text class="ax" x="2" y="${Y(v) - 2}">${v}</text>`).join('');
      const se = this._h.states[SEUIL], th = se ? +se.state : null;
      const thl = th ? `<line x1="0" x2="400" y1="${Y(th)}" y2="${Y(th)}" stroke="#ff5a5a" stroke-dasharray="4 4" opacity=".55" vector-effect="non-scaling-stroke"/>` : '';
      if (!H.length) { svg.innerHTML = grid + thl + `<text class="ax" x="200" y="84" text-anchor="middle">Pas encore d'historique</text>`; st.innerHTML = ''; return; }
      const pts = H.map((p) => [Math.max(0, X(p[0])), Y(p[1])]); pts.push([400, pts[pts.length - 1][1]]);
      const line = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ');
      svg.innerHTML = `<defs><linearGradient id="ar" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f28c1e" stop-opacity=".5"/><stop offset="1" stop-color="#f28c1e" stop-opacity="0"/></linearGradient></defs>${grid}${thl}
        <path d="${line} L400 148 L${pts[0][0].toFixed(1)} 148Z" fill="url(#ar)"/><path d="${line}" fill="none" stroke="#f28c1e" stroke-width="2.2" vector-effect="non-scaling-stroke"/>
        <line class="cur" x1="0" x2="0" y1="0" y2="148" stroke="rgba(255,255,255,.5)" vector-effect="non-scaling-stroke" style="opacity:0"/>`;
      const vs = H.map((p) => p[1]);
      st.innerHTML = `<span>Min <b>${Math.round(Math.min(...vs))} %</b></span><span>Max <b>${Math.round(Math.max(...vs))} %</b></span><span>Mesures <b>${H.length}</b></span>${th ? `<span style="color:#ff8a8a">┄ seuil ${Math.round(th)} %</span>` : ''}`;
    }

    _hover(e, svg, tip) {
      const H = this._hist; if (!H || !H.length || !this._ax) return;
      const rc = svg.getBoundingClientRect(), x = (e.clientX - rc.left) / rc.width * 400, { t0, t1 } = this._ax, t = t0 + x / 400 * (t1 - t0);
      let p = H[0]; for (const q of H) { if (q[0] <= t) p = q; else break; }
      const c = svg.querySelector('.cur'); if (c) { c.setAttribute('x1', x); c.setAttribute('x2', x); c.style.opacity = 1; }
      const d = new Date(t);
      tip.innerHTML = `<b>${Math.round(p[1])} %</b> · ${d.toLocaleString('fr-BE', this.rng > 24 ? { weekday: 'short', hour: '2-digit', minute: '2-digit' } : { hour: '2-digit', minute: '2-digit' })}`;
      tip.style.left = clamp(e.clientX - rc.left, 50, rc.width - 50) + 'px'; tip.classList.add('on');
    }

    _upd() {
      if (!this._h || !this.shadowRoot) return;
      const h = this._h, S = h.states, f = (this._f = this._find()), r = this.shadowRoot, has = f.all.length > 0;
      const g = (id) => (id ? S[id] : undefined);
      // fin des envois en attente quand l'état change
      for (const [id, p] of Object.entries(this._pend)) if (!S[id] || S[id].state !== p.from || Date.now() - p.t > 12000) delete this._pend[id];
      const socS = g(f.soc), live = ok(socS) && (!f.online || (g(f.online) && g(f.online).state === 'on'));
      const socR = num(socS) != null ? num(socS) : num(S[BAT]), soc = (!live && socR === 0) ? null : socR; // 0 % hors ligne = valeur vide du cloud
      const v = { grid: num(g(f.grid)), pv: num(g(f.pv)), ac: num(g(f.ac)), dc: num(g(f.dc)), soc, live, ids: { grid: f.grid, pv: f.pv, ac: f.ac, dc: f.dc } };
      v.inP = (v.grid || 0) + (v.pv || 0); v.outP = (v.ac || 0) + (v.dc || 0); v.net = v.inP - v.outP;
      v.mode = !live ? 'off' : v.net > 5 ? 'chg' : v.net < -5 ? 'dsg' : 'idle';
      const modeTxt = !live ? 'Hors ligne — dernière valeur connue' : v.mode === 'chg' ? 'En charge' : v.mode === 'dsg' ? 'En décharge' : 'Au repos';
      let rest = '—', restL = 'Autonomie';
      const dsg = num(g(f.dsg)), chg = num(g(f.chg)), unit = (id) => (g(id) && g(id).attributes.unit_of_measurement) || 'min';
      const toMin = (x, id) => (x == null ? null : /h/.test(unit(id)) ? x * 60 : /^s/.test(unit(id)) ? x / 60 : x);
      // 24/12/2026 v2.3.0 : autonomie selon la conso actuelle ET temps de charge jusqu'à 100 %, toujours affichés
      // (valeur BLUETTI si dispo, sinon calcul : ~85 % de la capacité réellement utilisable en sortie)
      const dsgM = v.mode === 'dsg' ? toMin(dsg, f.dsg) : null;
      rest = soc == null ? '—' : v.outP > 1 ? dur(dsgM || ((soc / 100) * CAP * 0.85) / v.outP * 60) : 'pas de conso';
      restL = 'Autonomie' + (v.outP > 1 ? ' · ' + Math.round(v.outP) + ' W' : '');
      const chgTxt = soc == null ? '—' : soc >= 99.5 ? 'Pleine' : v.mode === 'chg' ? dur(toMin(chg, f.chg) || ((100 - soc) / 100) * CAP / v.net * 60) : 'pas en charge';
      const chgL = 'Charge à 100 %' + (v.mode === 'chg' ? ' · +' + Math.round(v.net) + ' W' : '');
      const lastIso = socS ? socS.last_updated : S[BAT] && S[BAT].last_updated;
      // en-tête
      const onl = g(f.online), ble = g(f.ble);
      this._set('.chips', !has ? `<div class="chip ko"><i></i>Batterie non détectée</div>`
        : `<div class="chip ${live ? 'ok' : 'ko'}"><i></i><b>${live ? 'En ligne' : 'Hors ligne'}</b>${live ? ' · Wi-Fi' : ''}</div>${ble ? `<div class="chip ${ble.state === 'on' ? 'ok' : ''}"><i></i>Bluetooth</div>` : ''}<div class="chip">Mise à jour <b>${ago(onl && !live ? onl.last_changed : lastIso)}</b></div>`);
      r.querySelector('.lu').textContent = soc == null ? '' : live ? 'temps réel' : 'vue ' + ago(lastIso);
      this._set('.vanbox', this._hero(soc, live, v.mode));
      r.querySelector('.soc').textContent = soc == null ? '—' : Math.round(soc) + ' %';
      r.querySelector('.ste').textContent = has || soc != null ? modeTxt : 'En attente de la batterie';
      const inv = g(f.inv);
      this._set('.kp', `<div><small>${restL}</small><b>${rest}</b></div><div><small>${chgL}</small><b>${chgTxt}</b></div><div><small>Énergie restante</small><b>${soc == null ? '—' : Math.round(soc / 100 * CAP) + ' Wh'}</b></div><div><small>${inv ? 'Onduleur' : 'Bilan'}</small><b>${inv ? esc(inv.state) : (live ? (v.net > 0 ? '+' : '') + Math.round(v.net) + ' W' : '—')}</b></div>`);
      this._set('.flowbox', this._flow(v));
      this._set('.fli', live ? '<span class="live">en direct</span>' : has ? 'hors ligne' : '');
      // réglages
      this._set('.ctl', this._controls(f, live));
      this._set('.cmdi', has && !live ? '<span class="lock">🔒 hors ligne : réglages bloqués</span>' : '');
      // coupure des sorties à la maison (24/12/2026)
      { const until = (e) => { const x = S[e]; if (!x || !/^\d{4}-/.test(x.state)) return null; const d = new Date(x.state.replace(' ', 'T')); return d > new Date() ? d : null; };
        const fmt = (d) => d.toLocaleString('fr-BE', { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
        const cp = S[COUP], su = until(SUSP), f12 = until(F12), auto = cp && cp.state === 'on';
        const st = !cp ? 'Package non chargé' : !auto ? 'Désactivée : les sorties ne sont jamais coupées' : su ? 'Suspendue jusqu\'au ' + fmt(su) : 'Automatique : AC et DC coupées quand tu es à la maison (12 V 10h-11h et 15h-16h)';
        const B = (a, v, ic, t, on) => `<button class="tile ${on ? 'on' : ''}" data-a="${a}" data-v="${v}" style="flex:1;min-width:150px"><span class="ti"><ha-icon icon="${ic}"></ha-icon></span><span class="tt" style="white-space:normal;overflow:visible"><b style="white-space:normal;text-overflow:clip;overflow:visible">${t}</b></span></button>`;
        this._set('.cpm', `<div class="row" style="border-top:0;padding-top:0"><div><b>${esc(st)}</b>${f12 ? `<small>12 V forcé jusqu'au ${esc(fmt(f12))}</small>` : ''}</div></div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px">${B('rfr', '', 'mdi:refresh', 'Actualiser les données BLUETTI')}
          ${auto ? B('sus', su ? 'off' : 'on', su ? 'mdi:timer-play-outline' : 'mdi:timer-pause-outline', su ? 'Reprendre la coupure' : 'Pas de coupure pendant 24 h', !!su) : ''}
          ${B('cpm', '', auto ? 'mdi:power-plug-off' : 'mdi:autorenew', auto ? 'Désactiver la coupure' : 'Remettre en automatique', !auto)}</div>`); }
      // alertes
      const al = S[ALERT], se = S[SEUIL];
      this._set('.al', al ? `<div class="row"><div><b>Notifications</b><small>Retour avec batterie basse · charge terminée · batterie vide depuis 2 jours</small></div><button class="sw ${al.state === 'on' ? 'on' : ''}" data-a="alr" aria-label="Notifications" aria-pressed="${al.state === 'on'}"></button></div>
        <div class="row" style="display:block"><div style="display:flex;justify-content:space-between"><span>Seuil « batterie basse »</span><b class="sv">${se ? Math.round(+se.state) : 20} %</b></div><input type="range" class="seuil" min="5" max="50" step="5" value="${se ? Math.round(+se.state) : 20}"></div>`
        : `<div class="row"><small>Package camionnette.yaml pas encore chargé (redémarrage nécessaire).</small></div>`);
      // détails
      const det = [f.soc, f.grid, f.pv, f.ac, f.dc, f.dsg, f.chg, f.inv, f.online, f.ble, ...f.other].filter(Boolean);
      r.querySelector('.det').style.display = det.length ? '' : 'none';
      this._set('.dt', det.map((id) => { const s = S[id]; return s ? `<span data-mi="${id}">${esc(s.attributes.friendly_name || id)}</span><b data-mi="${id}">${esc(id.startsWith('binary_sensor.') ? (s.state === 'on' ? 'oui' : s.state === 'off' ? 'non' : s.state) : s.state)}${s.attributes.unit_of_measurement ? ' ' + esc(s.attributes.unit_of_measurement) : ''}</b>` : ''; }).join(''));
      this._loadHist();
    }
  }
  if (!customElements.get('camionnette-card')) customElements.define('camionnette-card', CamionnetteCard);
  window.customCards = window.customCards || [];
  window.customCards.push({ type: 'camionnette-card', name: 'Camionnette S30', description: 'Batterie BLUETTI Elite 30 V2 de la camionnette' });
})();
