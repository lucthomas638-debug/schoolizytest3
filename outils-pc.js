/* =============================================================================
   OUTILS PHYSIQUE-CHIMIE (2) : circuits, tableau d'avancement, dilution et dissolution,
   banc d'optique, projectile, oscilloscope.
   Chargé après script.js ($, typeset, escapeHTML), outils.js (frNum, molMasses),
   outils-lycee.js (lyPlot, lyW, balSplitSide, balParseSpecies, balSolve) et outils-maths.js (mTex, mFmt).
   ============================================================================= */

/* =============================================================================
   A. SIMULATEUR DE CIRCUITS (série ou dérivation)
   Modèle : générateur de tension idéale ; lampe, résistance et moteur modélisés par une résistance.
   ============================================================================= */
const CI_TYPES = { lampe: { n: 'Lampe', R: 20, sym: 'lampe' }, res: { n: 'Résistance', R: 100, sym: 'res' }, moteur: { n: 'Moteur', R: 10, sym: 'moteur' }, inter: { n: 'Interrupteur', R: 0, sym: 'inter' } };
const CI = { mode: 'serie', U: 6, serie: [{ k: 'inter', on: true }, { k: 'lampe', R: 20 }, { k: 'res', R: 100 }], branches: [[{ k: 'lampe', R: 20 }], [{ k: 'lampe', R: 20 }, { k: 'inter', on: true }]], main: [{ k: 'inter', on: true }], ready: false };
function initCircuit() { CI.ready = true; ciRender(); }
function ciMode(m) { CI.mode = m; document.querySelectorAll('.ci-mode').forEach(b => b.classList.toggle('active', b.dataset.m === m)); ciRender(); }
// Liste modifiable : 's' = série, 'm' = branche principale, 0/1/2 = branches
function ciList(where) { return where === 's' ? CI.serie : where === 'm' ? CI.main : CI.branches[where]; }
function ciAdd(where, k) { const L = ciList(where); if (L.length >= (where === 's' ? 5 : 3)) return; L.push(k === 'inter' ? { k, on: true } : { k, R: CI_TYPES[k].R }); ciRender(); }
function ciDel(where, i) { ciList(where).splice(i, 1); ciRender(); }
function ciToggle(where, i) { const c = ciList(where)[i]; c.on = !c.on; ciRender(); }
function ciSetR(where, i, v) { const R = parseFloat(String(v).replace(',', '.')); if (R > 0) { ciList(where)[i].R = R; ciRender(false); } }
function ciBranches(n) { while (CI.branches.length < n) CI.branches.push([{ k: 'lampe', R: 20 }]); CI.branches.length = n; ciRender(); }
const ciOpen = L => L.some(c => c.k === 'inter' && !c.on);
const ciRsum = L => L.reduce((s, c) => s + (c.k === 'inter' ? 0 : c.R), 0);
function ciSolve() {
    const U = CI.U, res = { I: 0, items: [] };
    if (CI.mode === 'serie') {
        const open = ciOpen(CI.serie), R = ciRsum(CI.serie);
        res.short = !open && R === 0;
        const I = open || R === 0 ? 0 : U / R;
        res.I = I;
        CI.serie.forEach((c, i) => res.items.push({ where: 's', i, c, I, U: c.k === 'inter' ? (open && !c.on ? U : 0) : I * c.R }));
    } else {
        const mainOpen = ciOpen(CI.main);
        let Itot = 0;
        res.branchI = CI.branches.map((L, b) => {
            const R = ciRsum(L), open = ciOpen(L) || mainOpen;
            if (!open && R === 0) res.short = true;
            const I = open || R === 0 ? 0 : U / R; Itot += I;
            L.forEach((c, i) => res.items.push({ where: b, i, c, I, U: c.k === 'inter' ? (!c.on && !mainOpen ? U : 0) : I * c.R }));
            return I;
        });
        if (res.short) { Itot = 0; res.branchI = res.branchI.map(() => 0); res.items.forEach(it => { it.I = 0; it.U = 0; }); }
        res.I = Itot;
        CI.main.forEach((c, i) => res.items.push({ where: 'm', i, c, I: Itot, U: !c.on ? U : 0 }));
    }
    return res;
}
// Symboles dessinés en SVG (horizontaux, centrés en x, y)
function ciSym(c, x, y, I, where, i) {
    const K = '#2d2d3a';
    if (c.k === 'inter') {
        const s = c.on ? `<line x1="${x - 14}" y1="${y}" x2="${x + 14}" y2="${y}" stroke="${K}" stroke-width="2.4"/>` : `<line x1="${x - 14}" y1="${y}" x2="${x + 11}" y2="${y - 13}" stroke="${K}" stroke-width="2.4"/>`;
        return `<g class="ci-click" onclick="ciToggle('${where}',${i})"><rect x="${x - 22}" y="${y - 22}" width="44" height="34" fill="transparent"/><rect x="${x - 15}" y="${y - 6}" width="30" height="12" fill="#fff"/><circle cx="${x - 14}" cy="${y}" r="3" fill="${K}"/><circle cx="${x + 14}" cy="${y}" r="3" fill="${K}"/>${s}</g>`;
    }
    if (c.k === 'lampe') {
        const P = I * I * c.R, glow = Math.min(1, P / 1.8);
        return `${glow > 0.02 ? `<circle cx="${x}" cy="${y}" r="${16 + 14 * glow}" fill="#ffd43b" opacity="${(0.25 + 0.5 * glow).toFixed(2)}"/>` : ''}<circle cx="${x}" cy="${y}" r="13" fill="${glow > 0.02 ? '#fff3bf' : '#fff'}" stroke="${K}" stroke-width="2"/><line x1="${x - 9}" y1="${y - 9}" x2="${x + 9}" y2="${y + 9}" stroke="${K}" stroke-width="2"/><line x1="${x - 9}" y1="${y + 9}" x2="${x + 9}" y2="${y - 9}" stroke="${K}" stroke-width="2"/>`;
    }
    if (c.k === 'moteur') {
        const spin = I > 0.001 ? `<animateTransform attributeName="transform" type="rotate" from="0 ${x} ${y}" to="360 ${x} ${y}" dur="${Math.max(0.2, 1.5 / (I * 10)).toFixed(2)}s" repeatCount="indefinite"/>` : '';
        return `<circle cx="${x}" cy="${y}" r="13" fill="#fff" stroke="${K}" stroke-width="2"/><g><line x1="${x}" y1="${y - 9}" x2="${x}" y2="${y + 9}" stroke="#adb5bd" stroke-width="2"/>${spin}</g><text x="${x}" y="${y + 5}" font-size="13" font-weight="700" text-anchor="middle">M</text>`;
    }
    return `<rect x="${x - 18}" y="${y - 7}" width="36" height="14" fill="#fff" stroke="${K}" stroke-width="2"/>`;
}
function ciRender(rebuildControls = true) {
    const r = ciSolve(), K = '#2d2d3a', G = '#2b8a3e';
    const lab = (x, y, t, c = '#555', a = 'middle') => `<text x="${x}" y="${y}" font-size="11.5" font-weight="700" fill="${c}" text-anchor="${a}">${t}</text>`;
    const val = it => (it.c.k === 'inter' ? `U = ${frNum(it.U, 2)} V` : `${frNum(it.I * 1000, 1)} mA ; ${frNum(it.U, 2)} V`);
    let svg = '', W, H;
    const gen = (x, yTop, yBot) => {
        const y = (yTop + yBot) / 2;
        return `<line x1="${x}" y1="${yTop}" x2="${x}" y2="${y - 10}" stroke="${K}" stroke-width="2"/><line x1="${x}" y1="${y + 10}" x2="${x}" y2="${yBot}" stroke="${K}" stroke-width="2"/>
            <line x1="${x - 15}" y1="${y - 6}" x2="${x + 15}" y2="${y - 6}" stroke="${K}" stroke-width="2.4"/><line x1="${x - 8}" y1="${y + 6}" x2="${x + 8}" y2="${y + 6}" stroke="${K}" stroke-width="6"/>
            ${lab(x - 22, y - 8, '+', '#c92a2a', 'end')}${lab(x - 22, y + 14, '−', '#1c7ed6', 'end')}${lab(x + 22, y + 4, `${frNum(CI.U, 1)} V`, K, 'start')}`;
    };
    if (CI.mode === 'serie') {
        const n = CI.serie.length, gap = 120; W = Math.max(420, 110 + n * gap); H = 250;
        const x0 = 60, x1 = W - 40, yT = 70, yB = 200;
        svg += gen(x0, yT, yB) + `<line x1="${x0}" y1="${yT}" x2="${x1}" y2="${yT}" stroke="${K}" stroke-width="2"/><line x1="${x1}" y1="${yT}" x2="${x1}" y2="${yB}" stroke="${K}" stroke-width="2"/><line x1="${x0}" y1="${yB}" x2="${x1}" y2="${yB}" stroke="${K}" stroke-width="2"/>`;
        r.items.forEach((it, k) => { const x = x0 + 60 + k * ((x1 - x0 - 60) / Math.max(1, n)) + 10; svg += ciSym(it.c, x, yT, it.I, 's', it.i) + lab(x, yT - 30, CI_TYPES[it.c.k].n + (it.c.k === 'inter' ? '' : ` (${frNum(it.c.R)} Ω)`), '#555') + lab(x, yT + 34, val(it), G); });
        svg += ciAmmeter((x0 + x1) / 2, yB, r.I, 'I');
    } else {
        const nb = CI.branches.length, maxLen = Math.max(...CI.branches.map(b => b.length)), bw = 150;
        W = Math.max(460, 200 + nb * bw); H = 120 + maxLen * 90 + 40;
        const x0 = 60, xs = CI.branches.map((_, b) => 220 + b * bw), yT = 60, yB = H - 30;
        svg += gen(x0, yT, yB);
        svg += `<line x1="${x0}" y1="${yT}" x2="${xs[nb - 1]}" y2="${yT}" stroke="${K}" stroke-width="2"/><line x1="${x0}" y1="${yB}" x2="${xs[nb - 1]}" y2="${yB}" stroke="${K}" stroke-width="2"/>`;
        r.items.filter(it => it.where === 'm').forEach(it => { const x = 140; svg += ciSym(it.c, x, yT, it.I, 'm', it.i) + lab(x, yT - 26, 'Interrupteur général'); });
        svg += ciAmmeter(140, yB, r.I, 'I');
        CI.branches.forEach((L, b) => {
            const x = xs[b];
            svg += `<line x1="${x}" y1="${yT}" x2="${x}" y2="${yB}" stroke="${K}" stroke-width="2"/><circle cx="${x}" cy="${yT}" r="4" fill="${K}"/><circle cx="${x}" cy="${yB}" r="4" fill="${K}"/>`;
            r.items.filter(it => it.where === b).forEach((it, k) => {
                const y = yT + 70 + k * 90;
                svg += `<g transform="rotate(90 ${x} ${y})">${ciSym(it.c, x, y, it.I, b, it.i)}</g>`.replace(/<text([^>]*)>M<\/text>/, `<text$1 transform="rotate(-90 ${x} ${y})">M</text>`);
                svg += lab(x + 24, y - 6, CI_TYPES[it.c.k].n, '#555', 'start') + lab(x + 24, y + 10, it.c.k === 'inter' ? (it.c.on ? 'fermé' : 'ouvert') : `${frNum(it.U, 2)} V`, G, 'start');
            });
            svg += ciAmmeter(x, yB - 34, r.branchI[b], `I${'₁₂₃'[b]}`);
        });
    }
    $('ci-svg').innerHTML = `<svg viewBox="0 0 ${W} ${H}" class="ly-svg ci-svg" style="min-width:${Math.min(760, Math.round(W * 0.7))}px" role="img" aria-label="schéma du circuit">${svg}</svg>`;
    requestAnimationFrame(() => $('ci-svg').classList.toggle('is-wide', $('ci-svg').scrollWidth > $('ci-svg').clientWidth + 4));
    // Lois vérifiées
    let laws = '';
    if (r.short) laws = `<p class="ci-warn">⚠️ <strong>Court-circuit</strong> : une branche sans aucun récepteur relie directement les bornes du générateur. Le courant serait énorme : danger !</p>`;
    else if (CI.mode === 'serie') {
        const Us = r.items.filter(it => it.c.k !== 'inter').map(it => it.U);
        laws = r.I > 0 ? `<p><strong>Unicité de l'intensité</strong> : $I = ${mTex(r.I * 1000, 1)}$ mA partout dans la boucle.</p><p><strong>Additivité des tensions</strong> : $${Us.map(u => mTex(u, 2)).join(' + ')} = ${mTex(Us.reduce((a, b) => a + b, 0), 2)}$ V $= U_G$.</p><p><strong>Loi d'Ohm</strong> : $I = \\dfrac{U_G}{R_{\\text{totale}}} = \\dfrac{${mTex(CI.U)}}{${mTex(ciRsum(CI.serie))}} \\approx ${mTex(r.I, 4)}$ A.</p>`
            : `<p>Le circuit est <strong>ouvert</strong> : aucun courant ne circule. Toute la tension du générateur se retrouve aux bornes de l'interrupteur ouvert.</p>`;
    } else {
        const Is = r.branchI;
        laws = `<p><strong>Loi des nœuds</strong> : $I = ${Is.map((x, b) => `I_${b + 1}`).join(' + ')} = ${Is.map(x => mTex(x * 1000, 1)).join(' + ')} = ${mTex(r.I * 1000, 1)}$ mA.</p><p><strong>Unicité de la tension</strong> : chaque branche est soumise à $U_G = ${mTex(CI.U)}$ V (si l'interrupteur général est fermé).</p><p>Ouvrir une branche n'éteint pas les autres : c'est pour cela que les appareils de la maison sont branchés en dérivation.</p>`;
    }
    const P = r.items.filter(it => it.c.k !== 'inter').reduce((s, it) => s + it.U * it.I, 0);
    $('ci-laws').innerHTML = laws + (r.short ? '' : `<p class="st-note">Puissance reçue par l'ensemble des récepteurs : $P = U \\times I \\approx ${mTex(P, 3)}$ W.</p>`);
    typeset($('ci-laws'));
    if (rebuildControls) ciControls();
}
function ciAmmeter(x, y, I, name) {
    const w = Math.max(68, (name.length + frNum(I * 1000, 1).length + 6) * 7.4 + 14);
    return `<rect x="${x - w / 2}" y="${y - 15}" width="${w}" height="30" rx="15" fill="#fff" stroke="#2b8a3e" stroke-width="2"/><text x="${x}" y="${y + 5}" font-size="12" font-weight="800" text-anchor="middle" fill="#2b8a3e">${name} = ${frNum(I * 1000, 1)} mA</text>`;
}
function ciControls() {
    const item = (where, c, i) => `<div class="ci-item"><span>${CI_TYPES[c.k].n}</span>${c.k === 'inter' ? `<button class="btn-passer" onclick="ciToggle('${where}',${i})">${c.on ? 'Fermé' : 'Ouvert'}</button>` : `<label>R = <input type="number" min="1" step="1" value="${c.R}" onchange="ciSetR('${where}',${i},this.value)"> Ω</label>`}<button class="ci-x" aria-label="Retirer" onclick="ciDel('${where}',${i})">✕</button></div>`;
    const adder = where => `<div class="ci-add">${Object.keys(CI_TYPES).map(k => `<button class="tracer-chip" onclick="ciAdd('${where}','${k}')">+ ${CI_TYPES[k].n}</button>`).join('')}</div>`;
    let h = `<label class="ly-label">Tension du générateur : <strong id="ci-u-val">${frNum(CI.U, 1)} V</strong><input type="range" min="0" max="12" step="0.5" value="${CI.U}" oninput="CI.U=+this.value;$('ci-u-val').textContent=frNum(CI.U,1)+' V';ciRender(false)"></label>`;
    if (CI.mode === 'serie') h += `<h4>Dipôles de la boucle</h4>${CI.serie.map((c, i) => item('s', c, i)).join('')}${adder('s')}`;
    else h += `<label class="ly-label">Nombre de branches <select onchange="ciBranches(+this.value)">${[2, 3].map(n => `<option ${CI.branches.length === n ? 'selected' : ''}>${n}</option>`).join('')}</select></label>`
        + CI.branches.map((L, b) => `<h4>Branche ${b + 1}</h4>${L.map((c, i) => item(b, c, i)).join('')}${adder(b)}`).join('');
    $('ci-controls').innerHTML = h;
}

/* =============================================================================
   B. TABLEAU D'AVANCEMENT
   ============================================================================= */
const AV = { ready: false, sp: [], left: 0, coefs: [] };
const AV_EX = ['CH4 + O2 -> CO2 + H2O', 'Fe + H+ -> Fe2+ + H2', 'C3H8 + O2 -> CO2 + H2O', 'Al + O2 -> Al2O3', 'H2 + O2 -> H2O', 'Cu2+ + HO- -> Cu(OH)2'];
function initAvancement() {
    if (!AV.ready) {
        AV.ready = true;
        $('av-examples').innerHTML = AV_EX.map(e => `<button class="tracer-chip" onclick="$('av-eq').value='${e}';avLoad()">${e.replace(/->/, '→')}</button>`).join('');
        $('av-eq').addEventListener('keydown', e => { if (e.key === 'Enter') avLoad(); });
        $('av-eq').value = AV_EX[0];
        avLoad();
    }
}
function avMolar(sp) { const M = molMasses(); let s = 0; for (const [el, n] of Object.entries(sp.atoms)) { if (!M[el]) return null; s += M[el].a * n; } return s; }
function avLoad() {
    const msg = $('av-msg'); msg.textContent = '';
    try {
        const [L, Rr] = $('av-eq').value.replace(/→|=>|=/g, '->').split('->');
        if (Rr === undefined) throw 'Sépare réactifs et produits par une flèche « -> ».';
        const left = balSplitSide(L).map(balParseSpecies), right = balSplitSide(Rr).map(balParseSpecies);
        const sp = [...left, ...right];
        const sol = balSolve(sp, left.length);
        if (!sol) throw 'Je n\'arrive pas à ajuster cette équation : vérifie les formules.';
        AV.sp = sp; AV.left = left.length; AV.coefs = sol;
    } catch (e) { msg.textContent = typeof e === 'string' ? e : 'Équation non reconnue.'; $('av-result').innerHTML = ''; $('av-inputs').innerHTML = ''; return; }
    const pretty = s => s.formula.replace(/(\d+)/g, '<sub>$1</sub>') + (s.charge ? `<sup>${Math.abs(s.charge) > 1 ? Math.abs(s.charge) : ''}${s.charge > 0 ? '+' : '−'}</sup>` : '');
    $('av-inputs').innerHTML = AV.sp.map((s, i) => {
        const M = avMolar(s);
        return `<div class="av-in"><span class="av-sp">${pretty(s)}</span><label>n<sub>i</sub> <input type="number" min="0" step="any" id="av-n${i}" value="${i < AV.left ? (i === 0 ? 1 : 3) : 0}" oninput="avRun()"> mol</label>${M && i < AV.left ? `<label class="av-m">ou masse <input type="number" min="0" step="any" id="av-m${i}" placeholder="g" oninput="avMass(${i})"> g <small>(M = ${frNum(M, 2)} g/mol)</small></label>` : ''}</div>`;
    }).join('');
    AV.pretty = pretty;
    avRun();
}
function avMass(i) { const m = parseFloat($('av-m' + i).value), M = avMolar(AV.sp[i]); if (m >= 0 && M) { $('av-n' + i).value = +(m / M).toPrecision(4); avRun(); } }
function avRun() {
    const n0 = AV.sp.map((_, i) => Math.max(0, parseFloat($('av-n' + i)?.value) || 0)), c = AV.coefs, P = AV.pretty;
    const xs = AV.sp.slice(0, AV.left).map((_, i) => n0[i] / c[i]);
    const xmax = Math.min(...xs);
    const limit = xs.map((x, i) => Math.abs(x - xmax) < 1e-12 ? i : -1).filter(i => i >= 0);
    const eqHTML = AV.sp.map((s, i) => `${c[i] > 1 ? c[i] + ' ' : ''}${P(s)}`).reduce((acc, t, i) => acc + (i === 0 ? '' : i === AV.left ? ' → ' : ' + ') + t, '');
    const fx = v => frNum(v, 4);
    const expr = i => { const sign = i < AV.left ? '−' : '+', k = c[i] === 1 ? '' : c[i]; return n0[i] === 0 && i >= AV.left ? `${k}x` : `${fx(n0[i])} ${sign} ${k}x`; };
    const nf = AV.sp.map((_, i) => (i < AV.left ? n0[i] - c[i] * xmax : n0[i] + c[i] * xmax));
    const stoech = limit.length === AV.left && AV.left > 1;
    let h = `<div class="st-card"><h4>Équation ajustée</h4><p class="av-eq">${eqHTML}</p></div>
        <div class="st-card av-scroll"><table class="av-table"><tr><th>État</th><th>Avancement</th>${AV.sp.map((s, i) => `<th class="${i < AV.left ? 'av-r' : 'av-p'}">${P(s)}</th>`).join('')}</tr>
        <tr><td>initial</td><td>x = 0</td>${n0.map(v => `<td>${fx(v)}</td>`).join('')}</tr>
        <tr><td>en cours</td><td>x</td>${AV.sp.map((_, i) => `<td>${expr(i)}</td>`).join('')}</tr>
        <tr class="av-final"><td>final</td><td>x<sub>max</sub> = ${fx(xmax)}</td>${nf.map((v, i) => `<td class="${limit.includes(i) ? 'av-lim' : ''}">${fx(Math.max(0, v))}</td>`).join('')}</tr></table><p class="st-note">Quantités en mol.</p></div>`;
    h += `<div class="st-card"><h4>Réactif limitant</h4><p>${AV.sp.slice(0, AV.left).map((s, i) => `${fx(n0[i])} − ${c[i] === 1 ? '' : c[i]}x = 0 ⇔ x = ${fx(xs[i])} mol`).join('<br>')}</p>
        <p>${xmax === 0 ? 'Un réactif est absent : la transformation ne peut pas avoir lieu.' : stoech ? '<strong>Mélange stœchiométrique</strong> : tous les réactifs sont entièrement consommés.' : `La plus petite valeur donne $x_{\\max}$ : le réactif limitant est <strong>${limit.map(i => P(AV.sp[i])).join(' et ')}</strong>.`}</p></div>`;
    $('av-result').innerHTML = h;
    typeset($('av-result'));
}

/* =============================================================================
   C. DILUTION ET DISSOLUTION
   ============================================================================= */
const DI = { tab: 'dil' };
const PIPETTES = [1, 2, 5, 10, 20, 25, 50], FIOLES = [50, 100, 200, 250, 500, 1000];
function initDilution() { diTab(DI.tab); }
function diTab(t) { DI.tab = t; document.querySelectorAll('.di-tab').forEach(b => b.classList.toggle('active', b.dataset.t === t)); document.querySelectorAll('.di-pane').forEach(p => { p.hidden = p.dataset.t !== t; }); diRun(); }
const diN = id => parseFloat(String($(id).value).replace(',', '.'));
function diRun() {
    const box = $('di-result'), msg = $('di-msg'); msg.textContent = '';
    if (DI.tab === 'dil') {
        const C0 = diN('di-c0'), C1 = diN('di-c1'), V1 = diN('di-v1');
        if (!(C0 > 0 && C1 > 0 && V1 > 0)) { msg.textContent = 'Remplis les trois valeurs (positives).'; box.innerHTML = ''; return; }
        if (C1 >= C0) { msg.textContent = 'Une dilution diminue la concentration : il faut C_fille < C_mère.'; box.innerHTML = ''; return; }
        const V0 = C1 * V1 / C0, F = C0 / C1;
        const pip = PIPETTES.find(p => Math.abs(p - V0) < 1e-9), fiole = FIOLES.find(f => Math.abs(f - V1) < 1e-9);
        box.innerHTML = `<div class="st-grid"><div class="st-kpi hl"><span>Volume de solution mère à prélever</span><b>V₀ = ${frNum(V0, 3)} mL</b></div><div class="st-kpi"><span>Facteur de dilution</span><b>F = ${frNum(F, 3)}</b></div></div>
            <div class="st-card"><h4>Calcul</h4><p>Au cours d'une dilution, la quantité de soluté se conserve : $C_0 \\times V_0 = C_1 \\times V_1$.</p><p>$V_0 = \\dfrac{C_1 \\times V_1}{C_0} = \\dfrac{${mTex(C1)} \\times ${mTex(V1)}}{${mTex(C0)}} = ${mTex(V0, 3)}$ mL ; facteur de dilution $F = \\dfrac{C_0}{C_1} = \\dfrac{V_1}{V_0} = ${mTex(F, 3)}$.</p></div>
            <div class="st-card"><h4>Protocole</h4><ol class="tr-steps"><li>Verser un peu de solution mère dans un bécher (on ne pipette jamais dans le flacon).</li><li>Prélever $${mTex(V0, 3)}$ mL avec ${pip ? `une <strong>pipette jaugée de ${pip} mL</strong>` : `une <strong>pipette graduée</strong> (pas de pipette jaugée de ${frNum(V0, 3)} mL)`} munie d'une propipette.</li><li>Verser dans une <strong>fiole jaugée de ${frNum(V1)} mL</strong>${fiole ? '' : ' (vérifie que ce volume existe)'}.</li><li>Ajouter de l'eau distillée aux trois quarts, boucher et agiter.</li><li>Compléter jusqu'au <strong>trait de jauge</strong> (bas du ménisque), boucher et agiter pour homogénéiser.</li></ol></div>`;
    } else {
        const C = diN('di-c'), V = diN('di-v') / 1000, unit = $('di-unit').value, f = $('di-f').value.trim();
        if (!(C > 0 && V > 0)) { msg.textContent = 'Indique une concentration et un volume positifs.'; box.innerHTML = ''; return; }
        let M = null, m, txt;
        if (unit === 'mol') {
            try { const sp = balParseSpecies(f); M = avMolar(sp); } catch (e) { M = null; }
            if (!M) { msg.textContent = 'Formule du soluté non reconnue (ex. NaCl, CuSO4, C6H12O6).'; box.innerHTML = ''; return; }
            const n = C * V; m = n * M;
            txt = `<p>Quantité de soluté : $n = C \\times V = ${mTex(C)} \\times ${mTex(V, 4)} = ${mTex(n, 4)}$ mol.</p><p>Masse molaire de ${escapeHTML(f)} : $M = ${mTex(M, 2)}$ g/mol.</p><p>Masse à peser : $m = n \\times M = ${mTex(n, 4)} \\times ${mTex(M, 2)} \\approx ${mTex(m, 3)}$ g.</p>`;
        } else { m = C * V; txt = `<p>Masse à peser : $m = C_m \\times V = ${mTex(C)} \\times ${mTex(V, 4)} = ${mTex(m, 3)}$ g.</p>`; }
        box.innerHTML = `<div class="st-grid"><div class="st-kpi hl"><span>Masse de soluté à peser</span><b>m ≈ ${frNum(m, 3)} g</b></div>${M ? `<div class="st-kpi"><span>Masse molaire</span><b>${frNum(M, 2)} g/mol</b></div>` : ''}</div>
            <div class="st-card"><h4>Calcul</h4>${txt}</div>
            <div class="st-card"><h4>Protocole de dissolution</h4><ol class="tr-steps"><li>Placer une coupelle sur la balance et faire la tare.</li><li>Peser $${mTex(m, 3)}$ g de soluté avec une spatule.</li><li>L'introduire dans une <strong>fiole jaugée de ${frNum(V * 1000)} mL</strong> à l'aide d'un entonnoir ; rincer coupelle et entonnoir à l'eau distillée au-dessus de la fiole.</li><li>Remplir aux trois quarts d'eau distillée, boucher et agiter jusqu'à dissolution complète.</li><li>Compléter jusqu'au trait de jauge, boucher et agiter.</li></ol></div>`;
    }
    typeset(box);
}

/* =============================================================================
   D. BANC D'OPTIQUE : lentille mince convergente
   Relation de conjugaison : 1/OA' − 1/OA = 1/f' ; grandissement γ = OA'/OA = A'B'/AB
   ============================================================================= */
const OP = { f: 4, OA: -10, AB: 2, ready: false, drag: false };
function initOptique() {
    if (!OP.ready) {
        OP.ready = true;
        const svg = $('op-svg');
        svg.style.touchAction = 'none';
        const toX = e => { const p = svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY; return p.matrixTransform(svg.getScreenCTM().inverse()).x; };
        svg.addEventListener('pointerdown', e => { if (e.target.closest('.op-obj')) { OP.drag = true; svg.setPointerCapture(e.pointerId); } });
        svg.addEventListener('pointermove', e => { if (!OP.drag) return; const x = (toX(e) - OP.cx) / OP.k; OP.OA = Math.max(-30, Math.min(-0.5, Math.round(x * 2) / 2)); $('op-oa').value = OP.OA; opRun(); });
        const end = () => { OP.drag = false; };
        svg.addEventListener('pointerup', end); svg.addEventListener('pointercancel', end);
    }
    opRun();
}
function opRun() {
    OP.f = Math.max(1, parseFloat($('op-f').value) || 4); OP.OA = Math.min(-0.5, parseFloat($('op-oa').value) || -10); OP.AB = parseFloat($('op-ab').value) || 2;
    $('op-f-val').textContent = frNum(OP.f, 1) + ' cm'; $('op-oa-val').textContent = frNum(OP.OA, 1) + ' cm'; $('op-ab-val').textContent = frNum(OP.AB, 1) + ' cm';
    const f = OP.f, OA = OP.OA, AB = OP.AB, atF = Math.abs(OA + f) < 1e-9;
    const OAp = atF ? Infinity : 1 / (1 / f + 1 / OA), g = OAp / OA, ApBp = g * AB;
    // Échelle : la scène va de −32 cm à +32 cm
    const W = 760, H = 300, k = W / 66, cx = W / 2, cy = H / 2; OP.k = k; OP.cx = cx;
    const X = x => cx + x * k, Y = y => cy - y * k * 1.6;
    const K = '#2d2d3a', O = '#e8590c', B = '#1c7ed6';
    let s = `<line x1="0" y1="${cy}" x2="${W}" y2="${cy}" stroke="#adb5bd" stroke-width="1.2"/>`;
    for (let x = -32; x <= 32; x += 2) s += `<line x1="${X(x)}" y1="${cy - 3}" x2="${X(x)}" y2="${cy + 3}" stroke="#ced4da"/>`;
    // lentille
    s += `<line x1="${cx}" y1="${Y(6.5)}" x2="${cx}" y2="${Y(-6.5)}" stroke="${B}" stroke-width="3"/><path d="M${cx - 7} ${Y(6.5) + 9} L${cx} ${Y(6.5)} L${cx + 7} ${Y(6.5) + 9} M${cx - 7} ${Y(-6.5) - 9} L${cx} ${Y(-6.5)} L${cx + 7} ${Y(-6.5) - 9}" fill="none" stroke="${B}" stroke-width="2.5"/>`;
    const dot = (x, t) => `<circle cx="${X(x)}" cy="${cy}" r="3.5" fill="${K}"/><text x="${X(x)}" y="${cy + 18}" font-size="12" font-weight="700" text-anchor="middle">${t}</text>`;
    s += dot(0, 'O') + dot(f, "F'") + dot(-f, 'F');
    const clip = (x1, y1, x2, y2) => { const t = (x => (x - x1) / (x2 - x1)); const xe = x2 > x1 ? 34 : -34; return [xe, y1 + (y2 - y1) * t(xe)]; };
    const ray = (pts, col, dash = false) => `<polyline points="${pts.map(([x, y]) => `${X(x).toFixed(1)},${Y(y).toFixed(1)}`).join(' ')}" fill="none" stroke="${col}" stroke-width="${dash ? 1.4 : 1.8}" ${dash ? 'stroke-dasharray="5 4"' : ''}/>`;
    // 3 rayons issus de B (OA, AB)
    const Bx = OA, By = AB;
    // 1) parallèle à l'axe, puis passe par F'
    let [ex, ey] = clip(0, AB, f, 0); s += ray([[Bx, By], [0, By], [ex, ey]], '#c92a2a');
    // 2) par le centre optique, non dévié
    [ex, ey] = clip(Bx, By, 0, 0); s += ray([[Bx, By], [ex, ey]], '#2b8a3e');
    // 3) passe par F, ressort parallèle (si l'objet n'est pas entre F et O… on le trace quand même : il semble venir de F)
    if (!atF) { const yL = By * (0 - (-f)) / (Bx - (-f)); s += ray([[Bx, By], [0, yL], [34, yL]], '#ae3ec9'); }
    // objet
    s += `<g class="op-obj" style="cursor:ew-resize"><rect x="${X(OA) - 12}" y="${Math.min(Y(AB), cy) - 6}" width="24" height="${Math.abs(Y(AB) - cy) + 12}" fill="transparent"/><line x1="${X(OA)}" y1="${cy}" x2="${X(OA)}" y2="${Y(AB)}" stroke="${O}" stroke-width="3.5"/><path d="M${X(OA) - 6} ${Y(AB) + (AB > 0 ? 9 : -9)} L${X(OA)} ${Y(AB)} L${X(OA) + 6} ${Y(AB) + (AB > 0 ? 9 : -9)}" fill="none" stroke="${O}" stroke-width="3"/><text x="${X(OA)}" y="${cy + 18}" font-size="12" font-weight="700" text-anchor="middle" fill="${O}">A</text><text x="${X(OA) - 10}" y="${Y(AB)}" font-size="12" font-weight="700" text-anchor="end" fill="${O}">B</text></g>`;
    let nature;
    if (atF) nature = 'L\'objet est dans le plan focal objet : l\'image est rejetée <strong>à l\'infini</strong> (les rayons ressortent parallèles).';
    else {
        const virt = OAp < 0;
        if (virt) { // prolongements en pointillés
            s += ray([[0, By], [OAp, ApBp]], '#c92a2a', true) + ray([[0, 0], [OAp, ApBp]], '#2b8a3e', true);
            const yL = By * f / (Bx + f); s += ray([[0, yL], [OAp, ApBp]], '#ae3ec9', true);
        }
        if (Math.abs(OAp) < 34 && Math.abs(ApBp) < 6) s += `<line x1="${X(OAp)}" y1="${cy}" x2="${X(OAp)}" y2="${Y(ApBp)}" stroke="#8459cf" stroke-width="3.5" ${virt ? 'stroke-dasharray="6 4"' : ''}/><path d="M${X(OAp) - 6} ${Y(ApBp) + (ApBp > 0 ? 9 : -9)} L${X(OAp)} ${Y(ApBp)} L${X(OAp) + 6} ${Y(ApBp) + (ApBp > 0 ? 9 : -9)}" fill="none" stroke="#8459cf" stroke-width="3"/><text x="${X(OAp)}" y="${cy + (ApBp > 0 ? 18 : -10)}" font-size="12" font-weight="700" text-anchor="middle" fill="#8459cf">A'</text><text x="${X(OAp) + 10}" y="${Y(ApBp) + 4}" font-size="12" font-weight="700" fill="#8459cf">B'</text>`;
        else s += `<text x="${W - 10}" y="22" font-size="12" text-anchor="end" fill="#8459cf">image hors du cadre</text>`;
        nature = `Image <strong>${virt ? 'virtuelle' : 'réelle'}</strong> (${virt ? 'du même côté que l\'objet : on la voit à travers la lentille, comme avec une loupe' : 'on peut la recueillir sur un écran'}), <strong>${g > 0 ? 'droite' : 'renversée'}</strong>, <strong>${Math.abs(g) > 1 ? 'agrandie' : Math.abs(g) < 1 ? 'réduite' : 'de même taille'}</strong>.`;
    }
    // Petit écran : on cadre sur l'objet, les foyers et l'image au lieu de montrer toute la règle.
    // Le cadrage ne change pas pendant qu'on fait glisser l'objet.
    if (!OP.drag) {
        const far = Math.max(Math.abs(OA), f, Math.abs(OAp) < 34 ? Math.abs(OAp) : 0) + 3;
        OP.R = window.innerWidth > 768 ? 33 : far <= 14 ? 14 : far <= 20 ? 20 : 33;
    }
    $('op-svg').setAttribute('viewBox', `${cx - OP.R * k} 0 ${2 * OP.R * k} ${H}`);
    $('op-svg').innerHTML = s;
    $('op-info').innerHTML = `<div class="st-grid"><div class="st-kpi"><span>$\\overline{OA}$</span><b>${frNum(OA, 1)} cm</b></div><div class="st-kpi hl"><span>$\\overline{OA'}$</span><b>${atF ? '∞' : frNum(OAp, 2) + ' cm'}</b></div><div class="st-kpi"><span>Grandissement γ</span><b>${atF ? '∞' : frNum(g, 2)}</b></div><div class="st-kpi"><span>$\\overline{A'B'}$</span><b>${atF ? '∞' : frNum(ApBp, 2) + ' cm'}</b></div></div>
        <div class="st-card"><h4>Image obtenue</h4><p>${nature}</p>${atF ? '' : `<p>Relation de conjugaison : $\\dfrac{1}{\\overline{OA'}} = \\dfrac{1}{f'} + \\dfrac{1}{\\overline{OA}} = \\dfrac{1}{${mTex(f)}} + \\dfrac{1}{${mTex(OA)}}$ donc $\\overline{OA'} \\approx ${mTex(OAp, 2)}$ cm.</p><p>Grandissement : $\\gamma = \\dfrac{\\overline{OA'}}{\\overline{OA}} \\approx ${mTex(g, 2)}$.</p>`}
        <p class="st-note">Rayons : <span style="color:#c92a2a">parallèle à l'axe → passe par F'</span> ; <span style="color:#2b8a3e">par le centre O → non dévié</span> ; <span style="color:#ae3ec9">passant par F → ressort parallèle</span>. Fais glisser l'objet (flèche orange).</p></div>`;
    typeset($('op-info'));
}

/* =============================================================================
   E. MOUVEMENT D'UN PROJECTILE (chute libre, sans frottements)
   ============================================================================= */
const PJ = { g: 9.81, v0: 15, a: 45, h: 0, t: null, ghosts: [], anim: null };
const PJ_ASTRES = { Terre: 9.81, Lune: 1.62, Mars: 3.71, Jupiter: 24.8 };
function initProjectile() { pjRun(); }
function pjVals() {
    PJ.v0 = parseFloat($('pj-v0').value); PJ.a = parseFloat($('pj-a').value); PJ.h = parseFloat($('pj-h').value); PJ.g = PJ_ASTRES[$('pj-astre').value];
    $('pj-v0-val').textContent = frNum(PJ.v0, 1) + ' m/s'; $('pj-a-val').textContent = frNum(PJ.a) + '°'; $('pj-h-val').textContent = frNum(PJ.h, 1) + ' m';
}
function pjCalc(v0 = PJ.v0, a = PJ.a, h = PJ.h, g = PJ.g) {
    const r = a * Math.PI / 180, vx = v0 * Math.cos(r), vy = v0 * Math.sin(r);
    const tf = (vy + Math.sqrt(vy * vy + 2 * g * h)) / g, range = vx * tf, tm = Math.max(0, vy / g), hmax = h + vy * tm - g * tm * tm / 2;
    return { vx, vy, tf, range, tm, hmax, g, h, v0, a };
}
function pjRun(keep = false) {
    pjVals();
    const c = pjCalc();
    if (!keep) PJ.t = null;
    pjDraw(c);
    $('pj-info').innerHTML = `<div class="st-grid"><div class="st-kpi hl"><span>Portée</span><b>${frNum(c.range, 2)} m</b></div><div class="st-kpi"><span>Hauteur maximale</span><b>${frNum(c.hmax, 2)} m</b></div><div class="st-kpi"><span>Durée du vol</span><b>${frNum(c.tf, 2)} s</b></div><div class="st-kpi"><span>Vitesse à l'impact</span><b>${frNum(Math.hypot(c.vx, c.vy - c.g * c.tf), 2)} m/s</b></div></div>
        <div class="st-card"><h4>Équations horaires</h4><p>Seule force : le poids. Deuxième loi de Newton : $\\vec{a} = \\vec{g}$, donc $a_x = 0$ et $a_y = -g$ avec $g = ${mTex(c.g, 2)}$ m/s².</p>
        <p>$x(t) = v_0 \\cos\\alpha \\; t = ${mTex(c.vx, 2)}\\,t$ &nbsp;&nbsp; $y(t) = -\\dfrac{g}{2}t^2 + v_0 \\sin\\alpha \\; t + h = -${mTex(c.g / 2, 3)}\\,t^2 + ${mTex(c.vy, 2)}\\,t${c.h ? ` + ${mTex(c.h, 1)}` : ''}$</p>
        <p>Trajectoire (parabole) : $y = -\\dfrac{g}{2 v_0^2 \\cos^2\\alpha}\\,x^2 + \\tan\\alpha \\; x + h$.</p>
        <p class="st-note">À vitesse égale et depuis le sol, la portée est maximale pour un angle de 45°. Les trajectoires précédentes restent en gris pour comparer.</p></div>`;
    typeset($('pj-info'));
}
function pjDraw(c, t = PJ.t) {
    const all = [c, ...PJ.ghosts], W = lyW(680);
    const xmax = Math.max(5, ...all.map(o => o.range)) * 1.08, ymax = Math.max(3, ...all.map(o => o.hmax)) * 1.2;
    const nice = v => { const p = 10 ** Math.floor(Math.log10(v)); return [1, 2, 5, 10].map(k => k * p).find(s => s >= v) || 10 * p; };
    const traj = o => { const pts = []; for (let k = 0; k <= 120; k++) { const tt = o.tf * k / 120; pts.push([o.vx * tt, o.h + o.vy * tt - o.g * tt * tt / 2]); } return pts; };
    const tt = t === null ? c.tf : t, bx = c.vx * tt, by = c.h + c.vy * tt - c.g * tt * tt / 2;
    let svg = lyPlot({ w: W, h: 320, xmin: 0, xmax, ymin: 0, ymax, xstep: nice(xmax / 8), ystep: nice(ymax / 5), xlab: 'x (m)', ylab: 'y (m)',
        series: [...PJ.ghosts.map(o => ({ pts: traj(o), color: '#ced4da', width: 2 })), { pts: traj(c), color: '#8459cf', width: 2.6 }],
        marks: [{ x: bx, y: Math.max(0, by), r: 7, color: '#e8590c' }, { x: c.vx * c.tm, y: c.hmax, r: 4, color: '#2b8a3e', label: `sommet (${frNum(c.hmax, 1)} m)` }] });
    // vecteur vitesse au point courant
    const L = 52, Rr = 16, T = 14, B = 42, pw = W - L - Rr, ph = 320 - T - B, X = x => L + x / xmax * pw, Y = y => T + (ymax - y) / ymax * ph;
    const vx = c.vx, vy = c.vy - c.g * tt, sc = 2.2;
    const x1 = X(bx), y1 = Y(Math.max(0, by)), x2 = x1 + vx * sc, y2 = y1 - vy * sc;
    svg = svg.replace('</svg>', `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#1c7ed6" stroke-width="2.5"/><circle cx="${x2}" cy="${y2}" r="3" fill="#1c7ed6"/><text x="${x2 + 6}" y="${y2}" font-size="12" font-weight="700" fill="#1c7ed6">v⃗</text></svg>`);
    $('pj-plot').innerHTML = svg;
    $('pj-t').max = c.tf.toFixed(3); $('pj-t').step = (c.tf / 200).toFixed(4); $('pj-t').value = tt;
    $('pj-t-val').textContent = `t = ${frNum(tt, 2)} s : x = ${frNum(bx, 2)} m ; y = ${frNum(Math.max(0, by), 2)} m ; v = ${frNum(Math.hypot(vx, vy), 2)} m/s`;
}
function pjScrub(v) { PJ.t = parseFloat(v); pjDraw(pjCalc(), PJ.t); }
function pjLaunch() {
    cancelAnimationFrame(PJ.anim);
    const c = pjCalc(), start = performance.now(), dur = Math.min(4000, Math.max(1200, c.tf * 600));
    const step = now => { const k = Math.min(1, (now - start) / dur); PJ.t = c.tf * k; pjDraw(c, PJ.t); if (k < 1) PJ.anim = requestAnimationFrame(step); };
    PJ.anim = requestAnimationFrame(step);
}
function pjKeep() { PJ.ghosts.unshift(pjCalc()); PJ.ghosts = PJ.ghosts.slice(0, 4); pjRun(true); }
function pjClear() { PJ.ghosts = []; pjRun(); }

/* =============================================================================
   F. OSCILLOSCOPE VIRTUEL (+ générateur et écoute)
   ============================================================================= */
const OS = { f: 250, A: 3, shape: 'sine', tb: 1, sv: 1, quiz: null, audio: null };
const OS_TB = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20], OS_SV = [0.5, 1, 2, 5];
function initOscillo() { osRun(); }
function osRead() {
    OS.f = parseFloat($('os-f').value); OS.A = parseFloat($('os-a').value); OS.shape = $('os-shape').value;
    OS.tb = OS_TB[+$('os-tb').value]; OS.sv = OS_SV[+$('os-sv').value];
    $('os-f-val').textContent = frNum(OS.f) + ' Hz'; $('os-a-val').textContent = frNum(OS.A, 1) + ' V';
    $('os-tb-val').textContent = frNum(OS.tb) + ' ms/div'; $('os-sv-val').textContent = frNum(OS.sv) + ' V/div';
}
function osWave(t) { // t en s
    const ph = (t * OS.f) % 1;
    if (OS.shape === 'square') return ph < 0.5 ? OS.A : -OS.A;
    if (OS.shape === 'tri') return OS.A * (ph < 0.5 ? 4 * ph - 1 : 3 - 4 * ph);
    return OS.A * Math.sin(2 * Math.PI * ph);
}
function osRun() {
    osRead();
    const W = 500, H = 400, dx = W / 10, dy = H / 8;
    let s = `<rect width="${W}" height="${H}" fill="#0b2a1c" rx="10"/>`;
    for (let i = 0; i <= 10; i++) s += `<line x1="${i * dx}" y1="0" x2="${i * dx}" y2="${H}" stroke="#2f6f4f" stroke-width="${i === 5 ? 1.6 : 0.8}"/>`;
    for (let j = 0; j <= 8; j++) s += `<line x1="0" y1="${j * dy}" x2="${W}" y2="${j * dy}" stroke="#2f6f4f" stroke-width="${j === 4 ? 1.6 : 0.8}"/>`;
    for (let i = 0; i < 50; i++) s += `<line x1="${i * dx / 5}" y1="${H / 2 - 3}" x2="${i * dx / 5}" y2="${H / 2 + 3}" stroke="#2f6f4f"/>`;
    const tTot = 10 * OS.tb / 1000;
    let d = '';
    for (let k = 0; k <= 1000; k++) { const t = tTot * k / 1000, u = osWave(t); const y = Math.max(0, Math.min(H, H / 2 - u / OS.sv * dy)); d += (k ? 'L' : 'M') + (k * W / 1000).toFixed(1) + ' ' + y.toFixed(1); }
    s += `<path d="${d}" fill="none" stroke="#69f0ae" stroke-width="2.2" style="filter:drop-shadow(0 0 3px #69f0ae)"/>`;
    $('os-screen').innerHTML = `<svg viewBox="0 0 ${W} ${H}" class="ly-svg os-svg" role="img" aria-label="écran de l'oscilloscope">${s}</svg>`;
    const T = 1 / OS.f, Tdiv = T * 1000 / OS.tb, n = Math.floor(10 / Tdiv);
    const audible = OS.f >= 20 && OS.f <= 20000;
    $('os-info').innerHTML = OS.quiz ? '' : `<div class="st-card"><h4>Mesures</h4>
        <p>Période : $T = \\dfrac{1}{f} = \\dfrac{1}{${mTex(OS.f)}} = ${mTex(T * 1000, 4)}$ ms, soit $${mTex(Tdiv, 2)}$ division${Tdiv >= 2 ? 's' : ''} avec ${frNum(OS.tb)} ms/div.${n >= 2 ? ` Pour plus de précision, on mesure ${n} périodes : $${n}T = ${mTex(n * Tdiv, 2)}$ div.` : ''}</p>
        <p>Tension maximale : $U_{\\max} = ${mTex(OS.A, 2)}$ V, soit $${mTex(OS.A / OS.sv, 2)}$ division${OS.A / OS.sv >= 2 ? 's' : ''} avec ${frNum(OS.sv)} V/div ; amplitude crête à crête : $${mTex(2 * OS.A, 2)}$ V.</p>
        <p>${audible ? `${OS.f < 300 ? 'Son grave' : OS.f > 2000 ? 'Son aigu' : 'Son medium'} (audible : entre 20 Hz et 20 kHz).` : OS.f < 20 ? 'Infrason : inaudible pour l\'humain.' : 'Ultrason : inaudible pour l\'humain.'}</p>
        ${Tdiv < 0.5 ? '<p class="ci-warn">Trop de périodes à l\'écran : diminue la base de temps.</p>' : Tdiv > 10 ? '<p class="ci-warn">Moins d\'une période à l\'écran : augmente la base de temps.</p>' : ''}</div>`;
    typeset($('os-info'));
    if (OS.audio) osSoundUpdate();
}
function osSound() {
    if (OS.audio) { OS.audio.osc.stop(); OS.audio.ctx.close(); OS.audio = null; $('os-play').textContent = '🔊 Écouter'; return; }
    const Ctx = window.AudioContext || window.webkitAudioContext; if (!Ctx) return;
    const ctx = new Ctx(), osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.connect(gain).connect(ctx.destination); OS.audio = { ctx, osc, gain };
    osSoundUpdate(); osc.start(); $('os-play').textContent = '🔇 Arrêter le son';
}
function osSoundUpdate() {
    const { osc, gain, ctx } = OS.audio;
    osc.type = OS.shape === 'square' ? 'square' : OS.shape === 'tri' ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(Math.max(20, Math.min(20000, OS.f)), ctx.currentTime);
    gain.gain.setValueAtTime(0.04 * OS.A / 5 * (OS.shape === 'square' ? 0.4 : 1), ctx.currentTime);
}
// Exercice : un signal inconnu, l'élève mesure T et f
function osQuiz() {
    const fs = [50, 100, 125, 200, 250, 400, 500, 1000, 2000], f = fs[Math.floor(Math.random() * fs.length)];
    const tbIdx = OS_TB.findIndex(tb => { const d = 1000 / f / tb; return d >= 1.5 && d <= 5; });
    $('os-f').value = f; $('os-a').value = [1, 1.5, 2, 2.5, 3, 4][Math.floor(Math.random() * 6)]; $('os-tb').value = Math.max(0, tbIdx); $('os-sv').value = 1;
    $('os-shape').value = ['sine', 'square', 'tri'][Math.floor(Math.random() * 3)];
    OS.quiz = { f };
    $('os-f-row').classList.add('os-hidden');
    osRun();
    $('os-info').innerHTML = `<div class="st-card"><h4>🎯 À toi de mesurer</h4><p>Lis la période sur l'écran (base de temps : ${frNum(OS_TB[Math.max(0, tbIdx)])} ms/div), puis calcule la fréquence.</p>
        <div class="os-quiz"><label>T = <input id="os-qt" type="text" inputmode="decimal"> ms</label><label>f = <input id="os-qf" type="text" inputmode="decimal"> Hz</label><button class="btn-passer" onclick="osCheck()">Vérifier</button></div><div id="os-qres"></div></div>`;
}
function osCheck() {
    const T = parseFloat(String($('os-qt').value).replace(',', '.')), f = parseFloat(String($('os-qf').value).replace(',', '.')), tT = 1000 / OS.quiz.f, tf = OS.quiz.f;
    const okT = Math.abs(T - tT) / tT < 0.05, okF = Math.abs(f - tf) / tf < 0.05;
    $('os-qres').innerHTML = `<p>${okT ? '✅' : '❌'} Période : ${okT ? 'bien lu' : `T = ${frNum(tT, 3)} ms`} ; ${okF ? '✅' : '❌'} Fréquence : ${okF ? 'bon calcul' : `f = 1/T = ${frNum(tf)} Hz`}.</p><button class="btn-passer" onclick="osQuiz()">Nouveau signal</button> <button class="btn-passer" onclick="osFree()">Mode libre</button>`;
}
function osFree() { OS.quiz = null; $('os-f-row').classList.remove('os-hidden'); osRun(); }
