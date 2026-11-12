/* =============================================================================
   OUTILS LYCÉE : équilibrer une équation, statistiques & probabilités, titrage pH
   Chargé après outils.js (frNum) et script.js ($, escapeHTML).
   ============================================================================= */

/* ---------- Petit traceur SVG commun (net à toutes les tailles) ---------- */
// Largeur de dessin adaptée à l'écran : sur téléphone, le texte reste lisible
const lyW = max => Math.max(320, Math.min(max, (window.innerWidth || max) - 70));
function lyPlot(o) {
    const W = o.w || 560, H = o.h || 340, L = 52, R = o.right || 16, T = 14, B = 42;
    const pw = W - L - R, ph = H - T - B;
    const X = x => L + (x - o.xmin) / (o.xmax - o.xmin) * pw;
    const Y = y => T + (o.ymax - y) / (o.ymax - o.ymin) * ph;
    const dec = s => (s < 1 ? (s < 0.1 ? 2 : 1) : 0);
    let g = '';
    (o.bands || []).forEach(b => {
        const y1 = Y(Math.min(o.ymax, b.y2)), y2 = Y(Math.max(o.ymin, b.y1));
        g += `<rect x="${L}" y="${y1}" width="${pw}" height="${Math.max(0, y2 - y1)}" fill="${b.color}" opacity="${b.opacity || 0.25}"/>`;
        if (b.label) g += `<text x="${L + 6}" y="${y1 + 13}" text-anchor="start" font-size="11" fill="${b.text || '#555'}" font-weight="700">${b.label}</text>`;
    });
    for (let x = Math.ceil(o.xmin / o.xstep) * o.xstep; x <= o.xmax + 1e-9; x += o.xstep) {
        g += `<line x1="${X(x)}" y1="${T}" x2="${X(x)}" y2="${T + ph}" stroke="#ececf4"/>`;
        g += `<text x="${X(x)}" y="${T + ph + 16}" text-anchor="middle" font-size="11" fill="#777">${o.xfmt ? o.xfmt(x) : frNum(x, dec(o.xstep))}</text>`;
    }
    for (let y = Math.ceil(o.ymin / o.ystep) * o.ystep; y <= o.ymax + 1e-9; y += o.ystep) {
        g += `<line x1="${L}" y1="${Y(y)}" x2="${L + pw}" y2="${Y(y)}" stroke="#ececf4"/>`;
        g += `<text x="${L - 6}" y="${Y(y) + 4}" text-anchor="end" font-size="11" fill="#777">${frNum(y, dec(o.ystep))}</text>`;
    }
    g += `<line x1="${L}" y1="${T + ph}" x2="${L + pw}" y2="${T + ph}" stroke="#2d2d3a" stroke-width="1.4"/><line x1="${L}" y1="${T}" x2="${L}" y2="${T + ph}" stroke="#2d2d3a" stroke-width="1.4"/>`;
    g += `<text x="${L + pw}" y="${H - 6}" text-anchor="end" font-size="12" font-style="italic" fill="#2d2d3a">${o.xlab || ''}</text>`;
    g += `<text x="${L - 8}" y="${T - 2}" font-size="12" font-style="italic" fill="#2d2d3a">${o.ylab || ''}</text>`;
    (o.vlines || []).forEach(v => {
        g += `<line x1="${X(v.x)}" y1="${T}" x2="${X(v.x)}" y2="${T + ph}" stroke="${v.color || '#999'}" stroke-dasharray="5 4" stroke-width="1.3"/>`;
        if (v.label) g += `<text x="${X(v.x) + 5}" y="${T + ph - 6}" font-size="11" fill="${v.color || '#999'}" font-weight="700">${v.label}</text>`;
    });
    (o.hlines || []).forEach(v => {
        g += `<line x1="${L}" y1="${Y(v.y)}" x2="${L + pw}" y2="${Y(v.y)}" stroke="${v.color || '#999'}" stroke-dasharray="5 4" stroke-width="1.3"/>`;
        if (v.label) g += `<text x="${L + 6}" y="${Y(v.y) - 5}" font-size="11" fill="${v.color || '#999'}" font-weight="700">${v.label}</text>`;
    });
    (o.bars || []).forEach(b => {
        const x1 = X(b.x - b.w / 2), x2 = X(b.x + b.w / 2);
        g += `<rect x="${x1}" y="${Y(b.y)}" width="${x2 - x1}" height="${Y(o.ymin) - Y(b.y)}" fill="${b.color || '#8459cf'}" rx="2"/>`;
        if (b.mark !== undefined) g += `<line x1="${x1 - 3}" x2="${x2 + 3}" y1="${Y(b.mark)}" y2="${Y(b.mark)}" stroke="#e8590c" stroke-width="2.5"/>`;
    });
    (o.series || []).forEach(s => {
        let d = '', pen = false;
        s.pts.forEach(([x, y]) => {
            if (!isFinite(y)) { pen = false; return; }
            const yy = Math.max(T - 4, Math.min(T + ph + 4, Y(y)));
            d += (pen ? 'L' : 'M') + X(x).toFixed(1) + ' ' + yy.toFixed(1); pen = true;
        });
        g += `<path d="${d}" fill="none" stroke="${s.color || '#8459cf'}" stroke-width="${s.width || 2.5}" ${s.dash ? `stroke-dasharray="${s.dash}"` : ''} stroke-linejoin="round"/>`;
    });
    (o.marks || []).forEach(m => {
        g += `<circle cx="${X(m.x)}" cy="${Y(m.y)}" r="${m.r || 5}" fill="${m.color || '#f5a623'}" stroke="#fff" stroke-width="2"/>`;
        if (m.label) {
            const right = X(m.x) < L + pw * 0.7;
            g += `<text x="${X(m.x) + (right ? 9 : -9)}" y="${Y(m.y) + (m.dy || -8)}" text-anchor="${right ? 'start' : 'end'}" font-size="12" font-weight="700" fill="${m.text || '#2d2d3a'}" paint-order="stroke" stroke="#fff" stroke-width="3">${m.label}</text>`;
        }
    });
    return `<svg viewBox="0 0 ${W} ${H}" class="ly-svg" role="img" aria-label="${escapeHTML(o.title || 'graphique')}">${g}</svg>`;
}

/* =============================================================================
   1. ÉQUILIBRER UNE ÉQUATION CHIMIQUE
   ============================================================================= */
const BAL_EXAMPLES = [
    ['Combustion du méthane', 'CH4 + O2 -> CO2 + H2O'],
    ['Combustion du propane', 'C3H8 + O2 -> CO2 + H2O'],
    ['Synthèse de l\'eau', 'H2 + O2 -> H2O'],
    ['Rouille', 'Fe + O2 -> Fe2O3'],
    ['Photosynthèse', 'CO2 + H2O -> C6H12O6 + O2'],
    ['Combustion de l\'éthanol', 'C2H6O + O2 -> CO2 + H2O'],
    ['Cuivre et ions argent', 'Cu + Ag+ -> Cu2+ + Ag'],
    ['Aluminium et acide', 'Al + H+ -> Al3+ + H2'],
    ['Précipité d\'hydroxyde', 'Fe3+ + HO- -> Fe(OH)3'],
    ['Permanganate (Première)', 'MnO4- + Fe2+ + H+ -> Mn2+ + Fe3+ + H2O']
];
const BAL = { species: [], left: 0, ready: false };

// Coupe un côté en espèces : « + » est un séparateur s'il est suivi d'une espèce
function balSplitSide(side) {
    const out = []; let cur = '';
    for (let i = 0; i < side.length; i++) {
        const c = side[i];
        if (c === '+') {
            let j = i + 1; while (side[j] === ' ') j++;
            const nxt = side[j];
            const prev = cur.trimEnd().slice(-1);
            if (nxt && /[A-Za-z0-9(\[]/.test(nxt) && prev !== '^' && cur.trim()) { out.push(cur.trim()); cur = ''; continue; }
        }
        cur += c;
    }
    if (cur.trim()) out.push(cur.trim());
    return out;
}

// « 2Fe3+ » -> { formula:'Fe', charge:3, atoms:{Fe:1} } ; « MnO4- » -> MnO4, −1 ; « SO42- » -> SO4, −2
function balParseSpecies(txt) {
    let t = txt.replace(/\s+/g, '').replace(/−/g, '-').replace(/⁺/g, '+').replace(/⁻/g, '-');
    const cm = t.match(/^(\d+)(?=[A-Za-z(])/);                   // coefficient tapé par l'élève : on le garde pour qu'il vérifie
    const coef0 = cm ? Math.max(1, Math.min(30, +cm[1])) : 1;
    if (cm) t = t.slice(cm[1].length);
    if (!t) throw `Espèce vide.`;
    if (/^e-?$/.test(t)) return { formula: 'e', charge: -1, atoms: {}, electron: true, raw: txt, coef0 };
    let formula = t, charge = 0;
    const exp = t.match(/^(.*)\^(\d*)([+-])$/);
    if (exp) { formula = exp[1]; charge = (exp[2] ? +exp[2] : 1) * (exp[3] === '+' ? 1 : -1); }
    else {
        const m = t.match(/^(.*?)(\d*)([+-])$/);
        if (m) {
            let body = m[1], digits = m[2];
            const mono = /^[A-Z][a-z]?$/.test(body);
            let q;
            if (!digits) q = 1;
            else if (mono) q = +digits;                          // Fe3+ : ion monoatomique, le chiffre est la charge
            else if (digits.length >= 2) { q = +digits.slice(-1); body += digits.slice(0, -1); }   // SO42- -> SO4 et 2−
            else { body += digits; q = 1; }                      // MnO4- , NH4+ , H3O+ : le chiffre est un indice
            formula = body; charge = q * (m[3] === '+' ? 1 : -1);
        }
    }
    const atoms = balAtoms(formula);
    return { formula, charge, atoms, raw: txt, coef0 };
}

function balAtoms(f) {
    const re = /([A-Z][a-z]?)(\d*)|(\()|(\))(\d*)|(·|\.)(\d*)|(\S)/g;
    const stack = [{}]; let m, hydrate = null;
    while ((m = re.exec(f)) !== null) {
        if (m[1]) { const g = stack[stack.length - 1]; g[m[1]] = (g[m[1]] || 0) + (m[2] ? +m[2] : 1); }
        else if (m[3]) stack.push({});
        else if (m[4] !== undefined && m[0][0] === ')') {
            if (stack.length < 2) throw 'Parenthèse fermante en trop.';
            const k = m[5] ? +m[5] : 1, g = stack.pop(), p = stack[stack.length - 1];
            for (const a in g) p[a] = (p[a] || 0) + g[a] * k;
        } else if (m[6]) { hydrate = m[7] ? +m[7] : 1; stack.push({}); }
        else if (m[8]) throw `Caractère « ${m[8]} » non reconnu dans ${f}.`;
    }
    if (hydrate !== null) { const g = stack.pop(), p = stack[stack.length - 1]; for (const a in g) p[a] = (p[a] || 0) + g[a] * hydrate; }
    if (stack.length !== 1) throw 'Parenthèse non fermée.';
    if (!Object.keys(stack[0]).length) throw `« ${f} » n'est pas une formule.`;
    return stack[0];
}

function balPretty(sp) {
    if (sp.electron) return 'e<sup>−</sup>';
    let s = escapeHTML(sp.formula).replace(/([A-Za-z)\]])(\d+)/g, '$1<sub>$2</sub>');
    if (sp.charge) s += `<sup>${Math.abs(sp.charge) > 1 ? Math.abs(sp.charge) : ''}${sp.charge > 0 ? '+' : '−'}</sup>`;
    return s;
}

function initBalance() {
    if (!BAL.ready) {
        BAL.ready = true;
        $('bal-examples').innerHTML = BAL_EXAMPLES.map(([l], k) => `<button type="button" class="tracer-chip" data-k="${k}">${l}</button>`).join('');
        $('bal-examples').addEventListener('click', e => {
            const b = e.target.closest('[data-k]'); if (!b) return;
            $('bal-input').value = BAL_EXAMPLES[+b.dataset.k][1]; balLoad();
        });
        $('bal-input').addEventListener('input', () => { clearTimeout(BAL.t); BAL.t = setTimeout(balLoad, 350); });
        $('bal-input').value = BAL_EXAMPLES[0][1];
    }
    balLoad();
}

function balLoad() {
    const txt = $('bal-input').value.trim(), err = $('bal-error');
    const parts = txt.split(/\s*(?:->|→|=>|=)\s*/);
    BAL.species = [];
    if (parts.length !== 2 || !parts[0] || !parts[1]) {
        err.textContent = txt ? 'Sépare les réactifs et les produits par une flèche « -> ».' : '';
        $('bal-zone').innerHTML = ''; return;
    }
    try {
        const L = balSplitSide(parts[0]).map(balParseSpecies), Rr = balSplitSide(parts[1]).map(balParseSpecies);
        BAL.left = L.length;
        BAL.species = [...L, ...Rr].map(s => ({ ...s, coef: s.coef0 || 1 }));
        err.textContent = '';
    } catch (e) {
        err.textContent = typeof e === 'string' ? e : 'Équation non reconnue.';
        $('bal-zone').innerHTML = ''; return;
    }
    BAL.solution = balSolve(BAL.species, BAL.left);
    balRender();
}

function balCounts() {
    const els = [], side = [{}, {}], charge = [0, 0];
    BAL.species.forEach((s, i) => {
        const k = i < BAL.left ? 0 : 1;
        for (const a in s.atoms) { if (!els.includes(a)) els.push(a); side[k][a] = (side[k][a] || 0) + s.atoms[a] * s.coef; }
        charge[k] += s.charge * s.coef;
    });
    const hasCharge = BAL.species.some(s => s.charge);
    return { els, side, charge, hasCharge };
}

function balRender(message) {
    const { els, side, charge, hasCharge } = balCounts();
    const sp = BAL.species;
    const box = s => `<div class="bal-sp">
        <div class="bal-step"><button type="button" onclick="balCoef(${s},-1)" aria-label="Diminuer">−</button><span class="${sp[s].coef === 1 ? 'one' : ''}">${sp[s].coef}</span><button type="button" onclick="balCoef(${s},1)" aria-label="Augmenter">+</button></div>
        <div class="bal-f">${sp[s].coef > 1 ? `<b>${sp[s].coef}</b>` : ''}${balPretty(sp[s])}</div></div>`;
    let eq = '';
    sp.forEach((_, i) => {
        if (i === BAL.left) eq += '<div class="bal-arrow">⟶</div>';
        else if (i > 0) eq += '<div class="bal-plus">+</div>';
        eq += box(i);
    });
    const rows = els.map(a => {
        const l = side[0][a] || 0, r = side[1][a] || 0;
        return `<tr class="${l === r ? 'ok' : 'ko'}"><td><b>${a}</b></td><td>${l}</td><td>${r}</td><td>${l === r ? '✓' : '✗'}</td></tr>`;
    }).join('') + (hasCharge ? `<tr class="${charge[0] === charge[1] ? 'ok' : 'ko'}"><td><b>Charge</b></td><td>${balCharge(charge[0])}</td><td>${balCharge(charge[1])}</td><td>${charge[0] === charge[1] ? '✓' : '✗'}</td></tr>` : '');
    const balanced = els.every(a => (side[0][a] || 0) === (side[1][a] || 0)) && charge[0] === charge[1];
    const g = sp.map(s => s.coef).reduce((a, b) => balGcd(a, b));
    let status;
    if (balanced && g > 1) status = `<div class="bal-status warn">C'est équilibré, mais on peut tout diviser par ${g} : on écrit les plus petits coefficients entiers.</div>`;
    else if (balanced) status = `<div class="bal-status ok">✅ Équation équilibrée ! Les éléments${hasCharge ? ' et les charges' : ''} sont conservés.</div>`;
    else status = `<div class="bal-status">${message || 'Ajuste les coefficients avec les flèches : il faut autant de chaque élément de chaque côté.'}</div>`;
    if (!BAL.solution) status += `<div class="bal-status warn">Cette équation ne peut pas être équilibrée : vérifie les formules (par exemple la charge des ions).</div>`;
    $('bal-zone').innerHTML = `
        <div class="bal-eq">${eq}</div>
        ${status}
        <div class="bal-actions">
            <button class="btn-passer" onclick="balHint()">💡 Indice</button>
            <button class="btn-passer" onclick="balReset()">↺ Tout à 1</button>
            <button class="btn-effectuer" onclick="balShowSolution()" ${BAL.solution ? '' : 'disabled'}>Voir la solution</button>
        </div>
        <table class="bal-table"><thead><tr><th>Élément</th><th>Réactifs</th><th>Produits</th><th></th></tr></thead><tbody>${rows}</tbody></table>`;
}
const balCharge = q => (q === 0 ? '0' : (q > 0 ? '+' : '−') + Math.abs(q));
const balGcd = (a, b) => (b ? balGcd(b, a % b) : Math.abs(a));
function balCoef(i, d) { const s = BAL.species[i]; s.coef = Math.max(1, Math.min(30, s.coef + d)); balRender(); }
function balReset() { BAL.species.forEach(s => { s.coef = 1; }); balRender(); }
function balShowSolution() { if (!BAL.solution) return; BAL.species.forEach((s, i) => { s.coef = BAL.solution[i]; }); balRender(); }

function balHint() {
    const { els, side, charge } = balCounts();
    // On conseille de commencer par un élément présent dans une seule espèce de chaque côté, et de finir par H puis O
    const order = [...els].sort((a, b) => (a === 'O') - (b === 'O') || (a === 'H') - (b === 'H'));
    const bad = order.find(a => (side[0][a] || 0) !== (side[1][a] || 0));
    let msg;
    if (bad) {
        const l = side[0][bad] || 0, r = side[1][bad] || 0;
        msg = `💡 Regarde l'élément <b>${bad}</b> : ${l} à gauche, ${r} à droite. Ajuste le coefficient d'une espèce qui contient ${bad} du côté où il en manque${bad === 'O' || bad === 'H' ? ' (on règle souvent O et H en dernier)' : ''}.`;
    } else if (charge[0] !== charge[1]) {
        msg = `💡 Les éléments sont conservés mais pas les charges (${balCharge(charge[0])} à gauche, ${balCharge(charge[1])} à droite) : ajuste les coefficients des ions.`;
    } else msg = '💡 Tout est conservé : divise les coefficients par leur plus grand diviseur commun si possible.';
    balRender(msg);
}

// Solution : plus petits entiers positifs (élimination de Gauss en fractions exactes)
function balSolve(sp, left) {
    const els = [...new Set(sp.flatMap(s => Object.keys(s.atoms)))];
    const rows = els.map(a => sp.map((s, i) => (s.atoms[a] || 0) * (i < left ? 1 : -1)));
    if (sp.some(s => s.charge)) rows.push(sp.map((s, i) => s.charge * (i < left ? 1 : -1)));
    const n = sp.length;
    const fr = (p, q = 1) => { if (q < 0) { p = -p; q = -q; } const g = balGcd(p, q) || 1; return [p / g, q / g]; };
    const sub = (a, b) => fr(a[0] * b[1] - b[0] * a[1], a[1] * b[1]);
    const mul = (a, b) => fr(a[0] * b[0], a[1] * b[1]);
    const div = (a, b) => fr(a[0] * b[1], a[1] * b[0]);
    const M = rows.map(r => r.map(v => fr(v)));
    const pivCols = []; let r = 0;
    for (let c = 0; c < n && r < M.length; c++) {
        const p = M.findIndex((row, k) => k >= r && row[c][0] !== 0);
        if (p < 0) continue;
        [M[r], M[p]] = [M[p], M[r]];
        const pv = M[r][c];
        M[r] = M[r].map(v => div(v, pv));
        M.forEach((row, k) => { if (k !== r && row[c][0] !== 0) { const f = row[c]; M[k] = row.map((v, j) => sub(v, mul(f, M[r][j]))); } });
        pivCols.push(c); r++;
    }
    const free = [...Array(n).keys()].filter(c => !pivCols.includes(c));
    if (free.length === 1) {
        const fc = free[0], x = new Array(n).fill(null);
        x[fc] = [1, 1];
        pivCols.forEach((c, k) => { x[c] = fr(-M[k][fc][0], M[k][fc][1]); });
        const lcm = x.reduce((l, v) => l * v[1] / balGcd(l, v[1]), 1);
        let ints = x.map(v => v[0] * lcm / v[1]);
        if (ints.every(v => v < 0)) ints = ints.map(v => -v);
        if (!ints.every(v => v > 0)) return null;
        const g = ints.reduce((a, b) => balGcd(a, b));
        return ints.map(v => v / g);
    }
    if (free.length === 0) return null;
    // Plusieurs solutions possibles : on cherche la plus petite par essais (petites équations)
    if (n > 6) return null;
    let best = null;
    const tryC = (i, cur) => {
        if (best && cur.reduce((a, b) => a + b, 0) >= best.reduce((a, b) => a + b, 0)) return;
        if (i === n) { if (rows.every(row => row.reduce((s2, v, j) => s2 + v * cur[j], 0) === 0)) best = [...cur]; return; }
        for (let k = 1; k <= 12; k++) { cur.push(k); tryC(i + 1, cur); cur.pop(); }
    };
    tryC(0, []);
    return best;
}

/* =============================================================================
   2. STATISTIQUES ET PROBABILITÉS
   ============================================================================= */
const ST = { tab: 'stats', sim: { exp: 'coin', counts: {}, n: 0, track: [] }, ready: false };
const ST_EXAMPLES = [
    ['Notes d\'une classe', '12 8 15 10 9 14 11 13 7 16 12 10 18 9 11 14 12 6 13 15'],
    ['Tailles (cm)', '152 158 160 161 163 165 165 167 168 170 171 172 175 178 181'],
    ['Temps de trajet (min)', '5 8 10 10 12 15 15 15 18 20 25 30 35 45']
];
const SIM_EXP = {
    coin: { label: 'Pile ou face', outcomes: ['Pile', 'Face'], p: [0.5, 0.5], draw: () => (Math.random() < 0.5 ? 0 : 1), event: 'Pile' },
    die: { label: 'Dé à 6 faces', outcomes: ['1', '2', '3', '4', '5', '6'], p: Array(6).fill(1 / 6), draw: () => Math.floor(Math.random() * 6), event: '6' },
    two: { label: 'Somme de deux dés', outcomes: ['2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'], p: [1, 2, 3, 4, 5, 6, 5, 4, 3, 2, 1].map(k => k / 36), draw: () => Math.floor(Math.random() * 6) + Math.floor(Math.random() * 6), event: '7' }
};

function initStats() {
    if (!ST.ready) {
        ST.ready = true;
        $('st-examples').innerHTML = ST_EXAMPLES.map(([l], k) => `<button type="button" class="tracer-chip" data-k="${k}">${l}</button>`).join('');
        $('st-examples').addEventListener('click', e => {
            const b = e.target.closest('[data-k]'); if (!b) return;
            $('st-mode').value = 'list'; stMode();
            $('st-values').value = ST_EXAMPLES[+b.dataset.k][1]; stCompute();
        });
        ['st-values', 'st-eff'].forEach(id => $(id).addEventListener('input', stCompute));
        ['tr-a', 'tr-ba', 'tr-bna'].forEach(id => $(id).addEventListener('input', stTree));
        $('st-values').value = ST_EXAMPLES[0][1];
    }
    stTab(ST.tab);
}
function stTab(t) {
    ST.tab = t;
    document.querySelectorAll('.st-tab').forEach(b => b.classList.toggle('active', b.dataset.t === t));
    document.querySelectorAll('.st-pane').forEach(p => { p.style.display = p.dataset.t === t ? '' : 'none'; });
    if (t === 'stats') stCompute();
    if (t === 'sim') stSimRender();
    if (t === 'tree') stTree();
}
function stMode() {
    const pairs = $('st-mode').value === 'pairs';
    $('st-eff-row').style.display = pairs ? '' : 'none';
    $('st-values-label').textContent = pairs ? 'Valeurs (sans répétition)' : 'Valeurs (séparées par des espaces ou des ;)';
    stCompute();
}
const stNums = s => String(s).replace(/;/g, ' ').replace(/\n/g, ' ').split(/\s+/).filter(Boolean).map(x => parseFloat(x.replace(',', '.')));

function stCompute() {
    const out = $('st-result'), msg = $('st-msg');
    const vals = stNums($('st-values').value);
    let data = [];
    if ($('st-mode').value === 'pairs') {
        const eff = stNums($('st-eff').value);
        if (vals.length !== eff.length) { msg.textContent = `Il faut autant d'effectifs que de valeurs (${vals.length} valeurs, ${eff.length} effectifs).`; out.innerHTML = ''; return; }
        if (eff.some(e => !Number.isInteger(e) || e < 0)) { msg.textContent = 'Les effectifs doivent être des entiers positifs.'; out.innerHTML = ''; return; }
        vals.forEach((v, i) => { for (let k = 0; k < eff[i]; k++) data.push(v); });
    } else data = vals;
    if (data.some(v => !isFinite(v))) { msg.textContent = 'Une des valeurs n\'est pas un nombre (utilise la virgule ou le point pour les décimales).'; out.innerHTML = ''; return; }
    if (data.length < 2) { msg.textContent = 'Entre au moins deux valeurs.'; out.innerHTML = ''; return; }
    msg.textContent = '';
    const s = [...data].sort((a, b) => a - b), n = s.length;
    const mean = s.reduce((a, b) => a + b, 0) / n;
    const variance = s.reduce((a, b) => a + (b - mean) ** 2, 0) / n;
    const med = n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2;
    const r1 = Math.ceil(n / 4), r3 = Math.ceil(3 * n / 4);
    const q1 = s[r1 - 1], q3 = s[r3 - 1];
    const f = v => frNum(v, 2);
    const freq = new Map(); s.forEach(v => freq.set(v, (freq.get(v) || 0) + 1));
    const maxF = Math.max(...freq.values()), modes = [...freq.entries()].filter(([, c]) => c === maxF).map(([v]) => v);
    // diagramme en boîte
    const lo = s[0], hi = s[n - 1], span = hi - lo || 1;
    const W = lyW(560), X = v => 30 + (v - lo) / span * (W - 60);
    let box = `<svg viewBox="0 0 ${W} 110" class="ly-svg st-box" role="img" aria-label="Diagramme en boîte">
        <line x1="${X(lo)}" y1="45" x2="${X(q1)}" y2="45" stroke="#2d2d3a" stroke-width="2"/>
        <line x1="${X(q3)}" y1="45" x2="${X(hi)}" y2="45" stroke="#2d2d3a" stroke-width="2"/>
        <rect x="${X(q1)}" y="22" width="${Math.max(2, X(q3) - X(q1))}" height="46" fill="#efe7fc" stroke="#8459cf" stroke-width="2" rx="3"/>
        <line x1="${X(med)}" y1="22" x2="${X(med)}" y2="68" stroke="#e8590c" stroke-width="3"/>
        ${[lo, hi].map(v => `<line x1="${X(v)}" y1="34" x2="${X(v)}" y2="56" stroke="#2d2d3a" stroke-width="2"/>`).join('')}`;
    const labels = [[lo, 'min'], [q1, 'Q₁'], [med, 'Me'], [q3, 'Q₃'], [hi, 'max']];
    let lastX = -99, lastRow = 0;
    labels.forEach(([v, l]) => {
        const x = X(v); const row = x - lastX < 46 ? 1 - lastRow : 0; lastX = x; lastRow = row;
        box += `<text x="${x}" y="${86 + row * 16}" text-anchor="middle" font-size="12" fill="${l === 'Me' ? '#e8590c' : '#5b3fa0'}" font-weight="700">${l} ${f(v)}</text>`;
    });
    box += '</svg>';
    // diagramme en bâtons (si peu de valeurs différentes)
    let bars = '';
    if (freq.size <= 25) {
        const xs = [...freq.keys()];
        const step = xs.length > 1 ? Math.min(...xs.slice(1).map((x, i) => x - xs[i])) : 1;
        const ymax = Math.ceil(maxF * 1.15) || 1;
        bars = lyPlot({ w: lyW(560), h: 220, xmin: lo - step, xmax: hi + step, ymin: 0, ymax, xstep: stNice((hi - lo + 2 * step) / 8), ystep: Math.max(1, Math.ceil(ymax / 5)), xlab: 'valeur', ylab: 'effectif',
            bars: [...freq.entries()].map(([x, c]) => ({ x, y: c, w: step * 0.6 })), title: 'Diagramme en bâtons' });
    }
    out.innerHTML = `
        <div class="st-grid">
            <div class="st-kpi"><span>Effectif total</span><b>${n}</b></div>
            <div class="st-kpi"><span>Moyenne</span><b>${f(mean)}</b></div>
            <div class="st-kpi hl"><span>Médiane</span><b>${f(med)}</b></div>
            <div class="st-kpi"><span>Q₁ · Q₃</span><b>${f(q1)} · ${f(q3)}</b></div>
            <div class="st-kpi"><span>Étendue</span><b>${f(hi - lo)}</b></div>
            <div class="st-kpi"><span>Écart interquartile</span><b>${f(q3 - q1)}</b></div>
            <div class="st-kpi"><span>Écart-type σ</span><b>${f(Math.sqrt(variance))}</b></div>
            <div class="st-kpi"><span>Mode${modes.length > 1 ? 's' : ''}</span><b>${modes.slice(0, 3).map(f).join(' ; ')}${modes.length > 3 ? '…' : ''}</b></div>
        </div>
        <div class="st-card"><h4>Diagramme en boîte</h4>${box}</div>
        ${bars ? `<div class="st-card"><h4>Diagramme en bâtons</h4>${bars}</div>` : ''}
        <details class="st-how"><summary>Comment sont calculés médiane et quartiles ?</summary>
            <p>Série rangée dans l'ordre croissant : <span class="st-sorted">${s.slice(0, 60).map(f).join(' ; ')}${n > 60 ? ' …' : ''}</span></p>
            <p><b>Médiane :</b> ${n % 2 ? `n = ${n} est impair : c'est la ${(n + 1) / 2}<sup>e</sup> valeur, ${f(med)}.` : `n = ${n} est pair : c'est la moyenne des ${n / 2}<sup>e</sup> et ${n / 2 + 1}<sup>e</sup> valeurs, (${f(s[n / 2 - 1])} + ${f(s[n / 2])}) ÷ 2 = ${f(med)}.`}</p>
            <p><b>Q₁ :</b> n ÷ 4 = ${frNum(n / 4, 2)}, on arrondit à l'entier supérieur : ${r1}. Q₁ est la ${r1}<sup>e</sup> valeur, ${f(q1)}.</p>
            <p><b>Q₃ :</b> 3n ÷ 4 = ${frNum(3 * n / 4, 2)} → ${r3}. Q₃ est la ${r3}<sup>e</sup> valeur, ${f(q3)}.</p>
            <p><b>Moyenne :</b> somme des valeurs ÷ effectif = ${f(s.reduce((a, b) => a + b, 0))} ÷ ${n} ≈ ${f(mean)}.</p>
        </details>`;
}
function stNice(raw) { const p = 10 ** Math.floor(Math.log10(raw || 1)); return [1, 2, 5, 10].map(k => k * p).find(v => v >= raw) || 10 * p; }

// --- Simulation ---
function stSimSet(exp) { ST.sim = { exp, counts: {}, n: 0, track: [] }; stSimRender(); }
function stSimRun(k) {
    const S = ST.sim, E = SIM_EXP[S.exp], ev = E.outcomes.indexOf(E.event);
    for (let i = 0; i < k; i++) {
        const o = E.draw(); S.counts[o] = (S.counts[o] || 0) + 1; S.n++;
        if (S.n <= 200 || S.n % Math.ceil(S.n / 200) === 0) S.track.push([S.n, (S.counts[ev] || 0) / S.n]);
    }
    stSimRender();
}
function stSimRender() {
    const S = ST.sim, E = SIM_EXP[S.exp];
    document.querySelectorAll('.sim-exp').forEach(b => b.classList.toggle('active', b.dataset.e === S.exp));
    const box = $('sim-result');
    const freqs = E.outcomes.map((_, i) => (S.n ? (S.counts[i] || 0) / S.n : 0));
    const ymax = Math.min(1, Math.max(...E.p, ...freqs) * 1.25 + 0.02);
    const bars = lyPlot({ w: lyW(560), h: 240, xmin: -0.7, xmax: E.outcomes.length - 0.3, ymin: 0, ymax, xstep: 1, ystep: ymax > 0.5 ? 0.2 : ymax > 0.25 ? 0.1 : 0.05, ylab: 'fréquence',
        bars: freqs.map((y, i) => ({ x: i, y, w: 0.6, mark: E.p[i] })), xfmt: x => E.outcomes[Math.round(x)] ?? '', title: 'Fréquences observées' });
    const ev = E.outcomes.indexOf(E.event), pe = E.p[ev];
    const line = S.track.length > 1 ? lyPlot({ w: lyW(560), h: 220, xmin: 0, xmax: S.n, ymin: 0, ymax: Math.min(1, pe * 2.2), xstep: stNice(S.n / 6), ystep: pe > 0.3 ? 0.1 : 0.05, xlab: 'nombre de lancers', ylab: `fréquence de « ${E.event} »`,
        hlines: [{ y: pe, color: '#e8590c', label: `probabilité ${frNum(pe, 3)}` }], series: [{ pts: S.track, color: '#8459cf', width: 2 }], title: 'Évolution de la fréquence' }) : '';
    box.innerHTML = `
        <p class="sim-n">${S.n ? `<b>${frNum(S.n)}</b> lancer${S.n > 1 ? 's' : ''} simulé${S.n > 1 ? 's' : ''}` : 'Lance la simulation avec les boutons ci-dessus.'}</p>
        <div class="st-card"><h4>Fréquences observées <small>(trait orange : probabilité théorique)</small></h4>${bars}</div>
        <div class="mol-table-wrap"><table class="mol-table st-table"><thead><tr><th>Issue</th>${E.outcomes.map(o => `<th>${o}</th>`).join('')}</tr></thead><tbody>
            <tr><td>Effectif</td>${E.outcomes.map((_, i) => `<td>${S.counts[i] || 0}</td>`).join('')}</tr>
            <tr><td>Fréquence</td>${freqs.map(v => `<td>${S.n ? frNum(v, 3) : '—'}</td>`).join('')}</tr>
            <tr><td>Probabilité</td>${E.p.map(v => `<td>${frNum(v, 3)}</td>`).join('')}</tr></tbody></table></div>
        ${line ? `<div class="st-card"><h4>La fréquence de « ${E.event} » se rapproche de sa probabilité</h4>${line}<p class="st-note">Plus on fait de lancers, plus la fréquence observée se stabilise autour de la probabilité : c'est la loi des grands nombres.</p></div>` : ''}`;
}

// --- Arbre pondéré ---
function stProb(s) {
    s = String(s).trim().replace(',', '.').replace('%', '');
    let v;
    if (/^\d+\s*\/\s*\d+$/.test(s)) { const [a, b] = s.split('/').map(Number); v = a / b; }
    else v = parseFloat(s);
    if (String(s).includes('%') || v > 1 && v <= 100) v = v / 100;
    return isFinite(v) && v >= 0 && v <= 1 ? v : NaN;
}
function stTree() {
    const pa = stProb($('tr-a').value), pba = stProb($('tr-ba').value), pbn = stProb($('tr-bna').value);
    const out = $('tree-result');
    if ([pa, pba, pbn].some(isNaN)) { out.innerHTML = '<p class="mol-error">Chaque probabilité doit être un nombre entre 0 et 1 (exemples : 0,3 ou 1/4 ou 30 %).</p>'; return; }
    const f = v => frNum(v, 4);
    const pAB = pa * pba, pAnB = pa * (1 - pba), pnAB = (1 - pa) * pbn, pnAnB = (1 - pa) * (1 - pbn);
    const pB = pAB + pnAB;
    const W = lyW(560), Hh = 300, narrow = W < 480;
    const xA = narrow ? W * 0.36 : 178, xB = narrow ? W * 0.84 : 348;
    const node = (x, y, t) => `<g><circle cx="${x}" cy="${y}" r="17" fill="#fff" stroke="#8459cf" stroke-width="2"/><text x="${x}" y="${y + 5}" text-anchor="middle" font-size="14" font-weight="800" fill="#5b3fa0">${t}</text></g>`;
    const edge = (x1, y1, x2, y2, p, up) => {
        const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
        return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#b9a5e6" stroke-width="2"/>
            <text x="${mx}" y="${my + (up ? -8 : 18)}" text-anchor="middle" font-size="13" font-weight="700" fill="#2d2d3a" paint-order="stroke" stroke="#fdfdff" stroke-width="5">${f(p)}</text>`;
    };
    const ys = [40, 110, 190, 260], yA = 75, yN = 225;
    const leaves = [[pAB, 'A∩B'], [pAnB, 'A∩B̄'], [pnAB, 'Ā∩B'], [pnAnB, 'Ā∩B̄']];
    const svg = `<svg viewBox="0 0 ${W} ${Hh}" class="ly-svg" role="img" aria-label="Arbre pondéré">
        <circle cx="16" cy="150" r="5" fill="#8459cf"/>
        ${edge(21, 150, xA - 18, yA, pa, true)}${edge(21, 150, xA - 18, yN, 1 - pa, false)}
        ${edge(xA + 17, yA, xB - 18, ys[0], pba, true)}${edge(xA + 17, yA, xB - 18, ys[1], 1 - pba, false)}
        ${edge(xA + 17, yN, xB - 18, ys[2], pbn, true)}${edge(xA + 17, yN, xB - 18, ys[3], 1 - pbn, false)}
        ${node(xA, yA, 'A')}${node(xA, yN, 'Ā')}
        ${node(xB, ys[0], 'B')}${node(xB, ys[1], 'B̄')}${node(xB, ys[2], 'B')}${node(xB, ys[3], 'B̄')}
        ${narrow ? '' : leaves.map(([p, l], k) =>
            `<text x="380" y="${ys[k] + 5}" font-size="13" fill="#555">P(${l}) = <tspan font-weight="800" fill="#2d2d3a">${f(p)}</tspan></text>`).join('')}
    </svg>${narrow ? `<div class="tree-leaves">${leaves.map(([p, l]) => `<span>P(${l}) = <b>${f(p)}</b></span>`).join('')}</div>` : ''}`;
    const indep = Math.abs(pba - pbn) < 1e-9;
    out.innerHTML = `<div class="st-card">${svg}</div>
        <div class="st-card tree-calc">
            <p><b>Probabilités totales :</b> P(B) = P(A∩B) + P(Ā∩B) = ${f(pa)} × ${f(pba)} + ${f(1 - pa)} × ${f(pbn)} = <b>${f(pB)}</b></p>
            ${pB > 0 ? `<p><b>Probabilité conditionnelle inversée :</b> P<sub>B</sub>(A) = P(A∩B) ÷ P(B) = ${f(pAB)} ÷ ${f(pB)} ≈ <b>${f(pAB / pB)}</b></p>` : ''}
            <p><b>Indépendance :</b> ${indep ? 'P<sub>A</sub>(B) = P<sub>Ā</sub>(B), donc A et B sont indépendants : P(A∩B) = P(A) × P(B).' : `P<sub>A</sub>(B) ≠ P<sub>Ā</sub>(B), donc A et B ne sont pas indépendants (P(A∩B) = ${f(pAB)} et P(A) × P(B) = ${f(pa * pB)}).`}</p>
            <p class="st-note">Sur chaque branche on lit une probabilité conditionnelle ; la somme des branches issues d'un même nœud vaut 1, et on multiplie le long d'un chemin.</p>
        </div>`;
}

/* =============================================================================
   3. SIMULATEUR DE TITRAGE pH-MÉTRIQUE
   ============================================================================= */
const TIT_SPECIES = {
    hcl: { label: 'Acide chlorhydrique (acide fort)', kind: 'acid', strong: true, name: 'H₃O⁺ + Cl⁻' },
    eth: { label: 'Acide éthanoïque (pKa 4,76)', kind: 'acid', pKa: 4.76, name: 'CH₃COOH' },
    meth: { label: 'Acide méthanoïque (pKa 3,75)', kind: 'acid', pKa: 3.75, name: 'HCOOH' },
    benz: { label: 'Acide benzoïque (pKa 4,20)', kind: 'acid', pKa: 4.2, name: 'C₆H₅COOH' },
    nh4: { label: 'Ion ammonium (pKa 9,25)', kind: 'acid', pKa: 9.25, name: 'NH₄⁺', charged: true },
    naoh: { label: 'Soude (base forte)', kind: 'base', strong: true, name: 'Na⁺ + HO⁻' },
    nh3: { label: 'Ammoniac (pKa 9,25)', kind: 'base', pKa: 9.25, name: 'NH₃' },
    acetate: { label: 'Ion éthanoate (pKa 4,76)', kind: 'base', pKa: 4.76, name: 'CH₃COO⁻', charged: true }
};
const TIT_IND = {
    none: { label: 'Aucun indicateur' },
    hel: { label: 'Hélianthine (3,1 – 4,4)', lo: 3.1, hi: 4.4, c1: '#e03131', c2: '#f59f00' },
    rm: { label: 'Rouge de méthyle (4,2 – 6,2)', lo: 4.2, hi: 6.2, c1: '#e03131', c2: '#fcc419' },
    bbt: { label: 'Bleu de bromothymol (6,0 – 7,6)', lo: 6.0, hi: 7.6, c1: '#fab005', c2: '#1c7ed6' },
    phph: { label: 'Phénolphtaléine (8,2 – 10,0)', lo: 8.2, hi: 10.0, c1: '#f8f9fa', c2: '#e64980' }
};
const TIT = { ready: false, v: null };

// pH exact : bilan des charges (électroneutralité), résolu par dichotomie sur log[H3O+].
// Concentrations après mélange : n0 = espèce titrée, nt = ion apporté par le titrant (Na+ ou Cl-).
function titPH(sp, C0, V0, Ct, V) {
    const Kw = 1e-14, Vt = V0 + V, n0 = C0 * V0 / Vt, nt = Ct * V / Vt;
    const Ka = sp.strong ? 0 : 10 ** -sp.pKa;
    const g = lh => {                       // (charges +) − (charges −), croissante avec [H3O+]
        const h = 10 ** lh, oh = Kw / h;
        if (sp.kind === 'acid') {           // + Na+ apporté par la soude
            if (sp.strong) return h + nt - oh - n0;                          // Cl- spectateur
            if (sp.charged) return h + nt + n0 * h / (Ka + h) - oh - n0;     // NH4+ (+ Cl- spectateur)
            return h + nt - oh - n0 * Ka / (Ka + h);                         // HA -> A-
        }
        // base titrée : + Cl- apporté par l'acide chlorhydrique
        if (sp.strong) return h + n0 - oh - nt;                              // Na+ spectateur
        if (sp.charged) return h + n0 - oh - nt - n0 * Ka / (Ka + h);        // A- (+ Na+ spectateur)
        return h + n0 * h / (Ka + h) - oh - nt;                              // B -> BH+
    };
    let lo = -15, hi = 1;
    for (let i = 0; i < 70; i++) { const mid = (lo + hi) / 2; if (g(mid) > 0) hi = mid; else lo = mid; }
    return -(lo + hi) / 2;
}

function initTitrage() {
    if (!TIT.ready) {
        TIT.ready = true;
        $('tit-sp').innerHTML = `<optgroup label="Acide titré par la soude">${Object.entries(TIT_SPECIES).filter(([, s]) => s.kind === 'acid').map(([k, s]) => `<option value="${k}">${s.label}</option>`).join('')}</optgroup>
            <optgroup label="Base titrée par l'acide chlorhydrique">${Object.entries(TIT_SPECIES).filter(([, s]) => s.kind === 'base').map(([k, s]) => `<option value="${k}">${s.label}</option>`).join('')}</optgroup>`;
        $('tit-sp').value = 'eth';
        $('tit-ind').innerHTML = Object.entries(TIT_IND).map(([k, s]) => `<option value="${k}">${s.label}</option>`).join('');
        $('tit-ind').value = 'phph';
        ['tit-sp', 'tit-c0', 'tit-v0', 'tit-ct', 'tit-ind', 'tit-deriv'].forEach(id => $(id).addEventListener('input', () => { TIT.v = null; titRender(); }));
        $('tit-slider').addEventListener('input', e => { TIT.v = +e.target.value; titRender(); });
    }
    titRender();
}

function titRender() {
    const sp = TIT_SPECIES[$('tit-sp').value];
    const num = id => parseFloat(String($(id).value).replace(',', '.'));
    const C0 = num('tit-c0'), V0 = num('tit-v0'), Ct = num('tit-ct');
    const msg = $('tit-msg');
    if (![C0, V0, Ct].every(v => isFinite(v) && v > 0) || C0 > 5 || Ct > 5 || V0 > 500) { msg.textContent = 'Entre des concentrations positives (au plus 5 mol/L) et un volume positif.'; return; }
    msg.textContent = '';
    $('tit-titrant').textContent = sp.kind === 'acid' ? 'Titrant : soude (Na⁺ + HO⁻)' : 'Titrant : acide chlorhydrique (H₃O⁺ + Cl⁻)';
    const VE = C0 * V0 / Ct, Vmax = Math.max(VE * 2, 1);
    const slider = $('tit-slider'); slider.max = Vmax.toFixed(1); slider.step = (Vmax / 400).toFixed(3);
    if (TIT.v === null || TIT.v > Vmax) TIT.v = Math.min(Vmax, Math.round(VE * 0.5 * 10) / 10);
    slider.value = TIT.v;
    const N = 400, pts = [];
    for (let i = 0; i <= N; i++) { const V = Vmax * i / N; pts.push([V, titPH(sp, C0, V0, Ct, V)]); }
    const pHE = titPH(sp, C0, V0, Ct, VE), pH0 = pts[0][1], pHv = titPH(sp, C0, V0, Ct, TIT.v);
    const deriv = $('tit-deriv').checked;
    const dpts = deriv ? pts.slice(1, -1).map((p, i) => [p[0], Math.abs(pts[i + 2][1] - pts[i][1]) / (pts[i + 2][0] - pts[i][0])]) : [];
    const dmax = deriv ? Math.max(...dpts.map(p => p[1])) : 1;
    const ind = TIT_IND[$('tit-ind').value];
    const marks = [{ x: VE, y: pHE, label: `E (${frNum(VE, 2)} mL ; pH ${frNum(pHE, 2)})`, color: '#e8590c' }];
    const weak = !sp.strong;
    if (weak) marks.push({ x: VE / 2, y: titPH(sp, C0, V0, Ct, VE / 2), label: `½E : pH ≈ pKa = ${frNum(sp.pKa, 2)}`, color: '#2b8a3e', dy: sp.kind === 'acid' ? 24 : -14 });
    marks.push({ x: TIT.v, y: pHv, color: '#1c7ed6', r: 6 });
    const series = [{ pts, color: '#8459cf', width: 2.8 }];
    if (deriv) series.push({ pts: dpts.map(([x, y]) => [x, y / dmax * 13]), color: '#20c997', width: 1.8, dash: '6 4' });
    const bands = ind.lo ? [{ y1: ind.lo, y2: ind.hi, color: ind.c2, opacity: 0.18, label: 'zone de virage', text: '#555' }] : [];
    const tw = lyW(620);
    $('tit-chart').innerHTML = lyPlot({ w: tw, h: Math.round(tw * 0.62), xmin: 0, xmax: Vmax, ymin: 0, ymax: 14, xstep: stNice(Vmax / 8), ystep: 2,
        xlab: 'V versé (mL)', ylab: 'pH', bands, vlines: [{ x: VE, color: '#e8590c', label: 'V<tspan baseline-shift="sub" font-size="9">E</tspan>' }], series, marks, title: 'Courbe de titrage' })
        + (deriv ? '<p class="tit-legend"><span class="lg-d"></span> dérivée |dpH/dV| (échelle arbitraire) : son maximum repère l\'équivalence</p>' : '');
    // Couleur de la solution dans le bécher
    let color = '#e7f5ff', colName = '';
    if (ind.lo) {
        const t = Math.max(0, Math.min(1, (pHv - ind.lo) / (ind.hi - ind.lo)));
        color = titMix(ind.c1, ind.c2, t);
        colName = pHv < ind.lo ? 'teinte acide' : pHv > ind.hi ? 'teinte basique' : 'teinte sensible (zone de virage)';
    }
    $('tit-beaker').innerHTML = `<svg viewBox="0 0 120 130" class="tit-beaker-svg" aria-hidden="true">
        <path d="M22 18 L22 112 Q22 122 32 122 L88 122 Q98 122 98 112 L98 18" fill="none" stroke="#868e96" stroke-width="3"/>
        <path d="M25 ${122 - Math.min(90, 40 + TIT.v / Vmax * 50)} L95 ${122 - Math.min(90, 40 + TIT.v / Vmax * 50)} L95 112 Q95 119 88 119 L32 119 Q25 119 25 112 Z" fill="${color}" stroke="none"/>
        </svg><div><b>V = ${frNum(TIT.v, 2)} mL</b><br>pH = <b>${frNum(pHv, 2)}</b>${colName ? `<br><small>${colName}</small>` : ''}</div>`;
    // Saut de pH et choix de l'indicateur
    const jlo = titPH(sp, C0, V0, Ct, VE * 0.98), jhi = titPH(sp, C0, V0, Ct, VE * 1.02);
    const [s1, s2] = [Math.min(jlo, jhi), Math.max(jlo, jhi)];
    let verdict = '';
    if (ind.lo) {
        const inZone = pHE >= ind.lo && pHE <= ind.hi, inJump = ind.lo >= s1 && ind.hi <= s2;
        verdict = inZone || inJump
            ? `<p class="tit-ok">✅ ${ind.label.split(' (')[0]} convient : sa zone de virage [${frNum(ind.lo, 1)} ; ${frNum(ind.hi, 1)}] ${inZone ? `contient le pH à l'équivalence (${frNum(pHE, 2)})` : 'est dans le saut de pH'}.</p>`
            : `<p class="tit-ko">❌ ${ind.label.split(' (')[0]} ne convient pas : sa zone de virage [${frNum(ind.lo, 1)} ; ${frNum(ind.hi, 1)}] ne contient pas le pH à l'équivalence (${frNum(pHE, 2)}).</p>`;
    }
    const tName = sp.kind === 'acid' ? 'HO⁻' : 'H₃O⁺';
    $('tit-result').innerHTML = `
        <div class="st-grid tit-grid">
            <div class="st-kpi"><span>pH initial</span><b>${frNum(pH0, 2)}</b></div>
            <div class="st-kpi hl"><span>Volume à l'équivalence</span><b>${frNum(VE, 2)} mL</b></div>
            <div class="st-kpi"><span>pH à l'équivalence</span><b>${frNum(pHE, 2)}</b></div>
            <div class="st-kpi"><span>Saut de pH (±2 %)</span><b>${frNum(s1, 1)} → ${frNum(s2, 1)}</b></div>
        </div>
        <div class="st-card tree-calc">
            <p><b>À l'équivalence</b>, les réactifs ont été introduits dans les proportions stœchiométriques : n(${escapeHTML(sp.name)}) = n(${tName}) versé, soit C × V₀ = C' × V<sub>E</sub>.</p>
            <p>V<sub>E</sub> = C × V₀ ÷ C' = ${frNum(C0, 4)} × ${frNum(V0, 2)} ÷ ${frNum(Ct, 4)} = <b>${frNum(VE, 2)} mL</b>.</p>
            <p>${sp.strong ? `Titrage d'un${sp.kind === 'acid' ? ' acide fort par une base forte' : 'e base forte par un acide fort'} : le pH à l'équivalence vaut 7 (solution neutre).`
                : `Espèce faible : à l'équivalence la solution contient sa base (ou son acide) conjuguée, donc pH<sub>E</sub> ${sp.kind === 'acid' ? '> 7' : '< 7'}. À la demi-équivalence (V = ${frNum(VE / 2, 2)} mL), [acide] = [base], donc <b>pH = pKa = ${frNum(sp.pKa, 2)}</b>.`}</p>
            ${verdict}
        </div>`;
}
function titMix(a, b, t) {
    const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
    const [x, y] = [p(a), p(b)];
    return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('');
}
