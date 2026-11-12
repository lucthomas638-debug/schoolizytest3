/* =============================================================================
   CALCUL MENTAL (CP → 6e) : entraînement de 10 calculs ou défi 1 minute
   Chargé après outils.js (utilise frNum) et script.js ($, escapeHTML, navigateTo).
   ============================================================================= */
const CMr = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const CMpick = arr => arr[Math.floor(Math.random() * arr.length)];
// Évite 0,30000000004 : on arrondit au milliardième
const CMround = x => Math.round(x * 1e9) / 1e9;
const CMn = x => frNum(CMround(x), 6);                      // 1 234,5
const Q = (q, a) => ({ q, a: CMround(a) });
const CMgcd = (a, b) => (b ? CMgcd(b, a % b) : a);

const CM_TYPES = {
    // --- CP ---
    add10: { label: 'Additions jusqu\'à 10', ex: '4 + 3', gen: () => { const a = CMr(0, 9), b = CMr(1, 10 - a); return Q(`${a} + ${b}`, a + b); } },
    comp10: { label: 'Compléments à 10', ex: '7 + … = 10', gen: () => { const a = CMr(1, 9); return Q(`${a} + … = 10`, 10 - a); } },
    sub10: { label: 'Soustractions jusqu\'à 10', ex: '9 − 4', gen: () => { const a = CMr(2, 10), b = CMr(1, a); return Q(`${a} − ${b}`, a - b); } },
    double10: { label: 'Doubles', ex: 'double de 6', gen: () => { const a = CMr(1, 10); return Q(`le double de ${a}`, 2 * a); } },
    add20: { label: 'Additions jusqu\'à 20', ex: '8 + 7', gen: () => { const a = CMr(3, 12), b = CMr(2, 20 - a); return Q(`${a} + ${b}`, a + b); } },
    // --- CE1 ---
    add100: { label: 'Additions jusqu\'à 100', ex: '34 + 5 · 40 + 30', gen: () => CMpick([
        () => { const a = CMr(11, 89), b = CMr(1, 9); return Q(`${a} + ${b}`, a + b); },
        () => { const a = CMr(1, 8) * 10, b = CMr(1, 9 - a / 10) * 10; return Q(`${a} + ${b}`, a + b); },
        () => { const a = CMr(11, 89); return Q(`${a} + 10`, a + 10); }])() },
    sub100: { label: 'Soustractions jusqu\'à 100', ex: '58 − 6 · 70 − 20', gen: () => CMpick([
        () => { const u = CMr(2, 9), a = CMr(1, 9) * 10 + u, b = CMr(1, u); return Q(`${a} − ${b}`, a - b); },
        () => { const a = CMr(2, 10) * 10, b = CMr(1, a / 10 - 1) * 10; return Q(`${a} − ${b}`, a - b); },
        () => { const a = CMr(20, 99); return Q(`${a} − 10`, a - 10); }])() },
    comp100t: { label: 'Compléments à 100 (dizaines)', ex: '30 + … = 100', gen: () => { const a = CMr(1, 9) * 10; return Q(`${a} + … = 100`, 100 - a); } },
    tab2345: { label: 'Tables de 2, 3, 4 et 5', ex: '4 × 7', gen: () => { const a = CMpick([2, 3, 4, 5]), b = CMr(1, 10); return Math.random() < 0.5 ? Q(`${a} × ${b}`, a * b) : Q(`${b} × ${a}`, a * b); } },
    half: { label: 'Moitiés', ex: 'moitié de 14', gen: () => { const a = CMpick([CMr(1, 10) * 2, CMr(1, 10) * 20, CMr(6, 50) * 2]); return Q(`la moitié de ${a}`, a / 2); } },
    // --- CE2 ---
    tab29: { label: 'Tables de 2 à 9', ex: '7 × 8', gen: () => { const a = CMr(2, 9), b = CMr(2, 9); return Q(`${a} × ${b}`, a * b); } },
    x10: { label: '× 10 et × 100', ex: '37 × 10', gen: () => { const a = CMr(2, 99), k = CMpick([10, 100]); return Q(`${a} × ${k}`, a * k); } },
    add2: { label: 'Additions à 2 chiffres', ex: '37 + 25', gen: () => { const a = CMr(12, 79), b = CMr(11, 99 - a); return Q(`${a} + ${b}`, a + b); } },
    sub2: { label: 'Soustractions à 2 chiffres', ex: '82 − 37', gen: () => { const a = CMr(30, 99), b = CMr(11, a - 5); return Q(`${a} − ${b}`, a - b); } },
    comp100: { label: 'Compléments à 100', ex: '63 + … = 100', gen: () => { const a = CMr(11, 89); return Q(`${a} + … = 100`, 100 - a); } },
    // --- CM1 ---
    tab210: { label: 'Toutes les tables', ex: '9 × 7', gen: () => { const a = CMr(2, 10), b = CMr(2, 10); return Q(`${a} × ${b}`, a * b); } },
    div: { label: 'Divisions des tables', ex: '56 ÷ 7', gen: () => { const a = CMr(2, 10), b = CMr(2, 10); return Q(`${a * b} ÷ ${a}`, b); } },
    x1000: { label: '× et ÷ par 10, 100, 1 000', ex: '45 × 100 · 3 400 ÷ 10', gen: () => {
        const k = CMpick([10, 100, 1000]);
        if (Math.random() < 0.6) { const a = CMr(2, 99); return Q(`${CMn(a)} × ${CMn(k)}`, a * k); }
        const a = CMr(2, 99) * k; return Q(`${CMn(a)} ÷ ${CMn(k)}`, a / k); } },
    comp1000: { label: 'Compléments à 1 000', ex: '650 + … = 1 000', gen: () => { const a = CMr(1, 19) * 50; return Q(`${a} + … = 1 000`, 1000 - a); } },
    dec1: { label: 'Décimaux (dixièmes)', ex: '2,5 + 1,5', gen: () => {
        const a = CMr(1, 49) / 10, b = CMr(1, 49) / 10;
        if (Math.random() < 0.6) return Q(`${CMn(a)} + ${CMn(b)}`, a + b);
        const [x, y] = a > b ? [a, b] : [b, a]; return Q(`${CMn(x)} − ${CMn(y)}`, x - y); } },
    // --- CM2 ---
    decx10: { label: 'Décimaux × et ÷ 10, 100, 1 000', ex: '3,45 × 10 · 42,7 ÷ 100', gen: () => {
        const k = CMpick([10, 100, 1000]), a = CMr(11, 999) / CMpick([10, 100]);
        return Math.random() < 0.5 ? Q(`${CMn(a)} × ${CMn(k)}`, a * k) : Q(`${CMn(a)} ÷ ${CMn(k)}`, a / k); } },
    mul2: { label: 'Produits malins', ex: '25 × 4 · 15 × 6', gen: () => CMpick([
        () => { const a = CMpick([25, 50]), b = CMpick([2, 4, 6, 8, 12]); return Q(`${a} × ${b}`, a * b); },
        () => { const a = CMr(11, 19), b = CMr(2, 9); return Q(`${a} × ${b}`, a * b); },
        () => { const a = CMr(2, 9) * 10, b = CMr(2, 9); return Q(`${a} × ${b}`, a * b); }])() },
    frac: { label: 'Fractions d\'une quantité', ex: '3/4 de 20', gen: () => {
        const d = CMpick([2, 3, 4, 5, 10]); let n; do { n = CMr(1, d - 1); } while (CMgcd(n, d) !== 1); const k = CMr(2, 10) * d;
        return Q(`<span class="cm-frac"><span>${n}</span><span class="cm-d">${d}</span></span> de ${k}`, n * k / d); } },
    dec2: { label: 'Décimaux (centièmes)', ex: '1,25 + 0,75', gen: () => {
        const a = CMr(5, 500) / 100, b = CMpick([0.25, 0.5, 0.75, 1.5, 2.25, CMr(1, 99) / 100]);
        if (Math.random() < 0.6) return Q(`${CMn(a)} + ${CMn(b)}`, a + b);
        const [x, y] = a > b ? [a, b] : [b, a]; return Q(`${CMn(x)} − ${CMn(y)}`, x - y); } },
    div2: { label: 'Divisions', ex: '120 ÷ 4', gen: () => CMpick([
        () => { const a = CMr(2, 10), b = CMr(2, 10); return Q(`${a * b} ÷ ${a}`, b); },
        () => { const a = CMr(2, 9), b = CMr(2, 9) * 10; return Q(`${a * b} ÷ ${a}`, b); }])() },
    // --- 6e ---
    prio: { label: 'Priorités opératoires', ex: '2 + 3 × 4', gen: () => {
        const a = CMr(2, 9), b = CMr(2, 9), c = CMr(2, 9);
        return CMpick([Q(`${a} + ${b} × ${c}`, a + b * c), Q(`${a} × ${b} − ${Math.min(c, a * b)}`, a * b - Math.min(c, a * b)), Q(`(${a} + ${b}) × ${c}`, (a + b) * c), Q(`${a * b} ÷ ${a} + ${c}`, b + c)]); } },
    pct: { label: 'Pourcentages simples', ex: '25 % de 80', gen: () => {
        const p = CMpick([10, 20, 25, 50, 75, 100]), base = p === 25 || p === 75 ? CMr(1, 20) * 4 : CMr(1, 30) * 10;
        return Q(`${p} % de ${base}`, p * base / 100); } },
    decmul: { label: 'Multiplier des décimaux', ex: '0,5 × 18 · 2,4 × 3', gen: () => CMpick([
        () => { const k = CMpick([0.1, 0.5, 0.01]), a = CMr(2, 99) * (k === 0.5 ? 2 : 1); return Q(`${CMn(k)} × ${a}`, k * a); },
        () => { let t; do { t = CMr(11, 49); } while (t % 10 === 0); const a = t / 10, b = CMr(2, 5); return Q(`${CMn(a)} × ${b}`, a * b); }])() },
    frac6: { label: 'Fractions d\'un nombre', ex: '2/3 de 15', gen: () => {
        const d = CMpick([3, 4, 5, 6, 8]); let n; do { n = CMr(1, d + 2); } while (CMgcd(n, d) !== 1); const k = CMr(1, 6) * d;
        return Q(`<span class="cm-frac"><span>${n}</span><span class="cm-d">${d}</span></span> de ${k}`, n * k / d); } },
    dec6: { label: 'Additions et soustractions décimales', ex: '3,7 + 2,45', gen: () => {
        const a = CMr(10, 99) / 10, b = CMr(10, 999) / 100;
        if (Math.random() < 0.5) return Q(`${CMn(a)} + ${CMn(b)}`, a + b);
        const t = CMpick([10, 20, 100]); const c = CMr(11, (t - 1) * 10) / 10; return Q(`${t} − ${CMn(c)}`, t - c); } }
};
const CM_LEVELS = {
    cp: { label: 'CP', types: ['add10', 'comp10', 'sub10', 'double10', 'add20'] },
    ce1: { label: 'CE1', types: ['add100', 'sub100', 'comp100t', 'tab2345', 'half'] },
    ce2: { label: 'CE2', types: ['tab29', 'x10', 'add2', 'sub2', 'comp100'] },
    cm1: { label: 'CM1', types: ['tab210', 'div', 'x1000', 'comp1000', 'dec1'] },
    cm2: { label: 'CM2', types: ['decx10', 'mul2', 'frac', 'dec2', 'div2'] },
    '6eme': { label: '6e', types: ['prio', 'pct', 'decmul', 'frac6', 'dec6'] }
};

const CM = { level: 'ce2', type: null, tables: [2, 3, 4, 5, 6, 7, 8, 9], mode: 'train', run: null, keyBound: false };

function cmTablesGen() {
    const a = CMpick(CM.tables), b = CMr(1, 10);
    return Math.random() < 0.5 ? Q(`${a} × ${b}`, a * b) : Q(`${b} × ${a}`, a * b);
}
function cmGen() { return CM.type === 'tables' ? cmTablesGen() : CM_TYPES[CM.type].gen(); }
function cmKey() { return CM.type === 'tables' ? 'tables-' + CM.tables.join('.') : CM.type; }
function cmRecord(mode, val) {
    const k = `schoolizy-cm-${mode}-${cmKey()}`;
    try {
        if (val === undefined) return parseInt(localStorage.getItem(k) || '0', 10) || 0;
        localStorage.setItem(k, String(val));
    } catch (e) { return 0; }
    return val;
}

function initCalcul() {
    if (!CM.keyBound) {
        CM.keyBound = true;
        document.addEventListener('keydown', e => {
            if (!CM.run || !CM.run.active || !$('view-tool-calcul').classList.contains('active')) return;
            if (/^[0-9]$/.test(e.key)) cmPress(e.key);
            else if (e.key === ',' || e.key === '.') cmPress(',');
            else if (e.key === 'Backspace') cmPress('del');
            else if (e.key === 'Enter') cmPress('ok');
            else if (e.key === '-') cmPress('-');
            else return;
            e.preventDefault();
        });
    }
    if (CM.run && CM.run.timer) clearInterval(CM.run.timer);
    CM.run = null;
    cmRenderMenu();
}

function cmRenderMenu() {
    const box = $('calcul-content');
    const lv = CM_LEVELS[CM.level];
    if (!CM.type || (CM.type !== 'tables' && !lv.types.includes(CM.type))) CM.type = lv.types[0];
    box.innerHTML = `
        <div class="cm-levels">${Object.entries(CM_LEVELS).map(([k, l]) =>
            `<button class="cm-level ${k === CM.level ? 'active' : ''}" onclick="cmSetLevel('${k}')">${l.label}</button>`).join('')}</div>
        <div class="cm-types">
            ${lv.types.map(t => `<button class="cm-type ${t === CM.type ? 'active' : ''}" onclick="cmSetType('${t}')">
                <b>${CM_TYPES[t].label}</b><span>${CM_TYPES[t].ex}</span>${cmBest(t)}</button>`).join('')}
            <button class="cm-type ${CM.type === 'tables' ? 'active' : ''}" onclick="cmSetType('tables')">
                <b>Tables au choix</b><span>choisis tes tables</span></button>
        </div>
        ${CM.type === 'tables' ? `<div class="cm-tables">${[2, 3, 4, 5, 6, 7, 8, 9, 10].map(n =>
            `<button class="cm-tab ${CM.tables.includes(n) ? 'on' : ''}" onclick="cmToggleTable(${n})">× ${n}</button>`).join('')}</div>` : ''}
        <div class="cm-modes">
            <button class="btn-effectuer cm-go" onclick="cmStart('train')">▶ Entraînement<small>10 calculs, sans chrono</small></button>
            <button class="btn-effectuer cm-go cm-go-defi" onclick="cmStart('defi')">⏱ Défi 1 minute<small>record : ${cmRecordFor('defi')}</small></button>
        </div>`;
}
function cmBest(t) {
    const saved = CM.type; CM.type = t; const r = cmRecord('defi'); CM.type = saved;
    return r ? `<em class="cm-best">🏆 ${r}</em>` : '';
}
function cmRecordFor(mode) { const r = cmRecord(mode); return r ? r + ' bonnes réponses' : 'aucun'; }
function cmSetLevel(k) { CM.level = k; CM.type = null; cmRenderMenu(); }
function cmSetType(t) { CM.type = t; cmRenderMenu(); }
function cmToggleTable(n) {
    const i = CM.tables.indexOf(n);
    if (i >= 0) { if (CM.tables.length > 1) CM.tables.splice(i, 1); } else CM.tables.push(n);
    CM.tables.sort((a, b) => a - b);
    cmRenderMenu();
}

function cmStart(mode) {
    CM.mode = mode;
    const R = CM.run = { active: true, mode, n: 0, ok: 0, streak: 0, best: 0, mistakes: [], input: '', time: 60, cur: null, total: mode === 'train' ? 10 : Infinity, lock: false };
    $('calcul-content').innerHTML = `
        <div class="cm-game">
            <div class="cm-top">
                <button class="btn-passer" onclick="cmStop()">✕ Arrêter</button>
                <span id="cm-count"></span>
                <span id="cm-streak" class="cm-streak"></span>
            </div>
            ${mode === 'defi' ? '<div class="cm-timebar"><span id="cm-time"></span></div>' : '<div class="cm-timebar train"><span id="cm-prog"></span></div>'}
            <div class="cm-card" id="cm-card">
                <div class="cm-q" id="cm-q"></div>
                <div class="cm-answer" id="cm-answer"><span class="cm-caret"></span></div>
                <div class="cm-fb" id="cm-fb"></div>
            </div>
            <div class="cm-pad" id="cm-pad">
                ${['7', '8', '9', '4', '5', '6', '1', '2', '3', ',', '0', 'del'].map(k =>
                    `<button type="button" data-k="${k}" class="${k === 'del' ? 'cm-del' : ''}">${k === 'del' ? '⌫' : k}</button>`).join('')}
                <button type="button" data-k="ok" class="cm-ok">Valider</button>
            </div>
        </div>`;
    $('cm-pad').addEventListener('pointerdown', e => {
        const b = e.target.closest('button'); if (!b) return;
        e.preventDefault(); cmPress(b.dataset.k);
    });
    if (mode === 'defi') {
        R.timer = setInterval(() => {
            R.time -= 0.1;
            const t = $('cm-time'); if (t) t.style.width = Math.max(0, R.time / 60 * 100) + '%';
            if (t && R.time <= 10) t.classList.add('low');
            if (R.time <= 0) cmEnd();
        }, 100);
    }
    cmNext();
}

function cmNext() {
    const R = CM.run;
    if (R.n >= R.total) return cmEnd();
    let q; do { q = cmGen(); } while (R.cur && q.q === R.cur.q);
    R.cur = q; R.input = ''; R.lock = false;
    $('cm-q').innerHTML = q.q.includes('…') ? q.q : `${q.q} =`;
    $('cm-fb').textContent = ''; $('cm-card').className = 'cm-card';
    cmShowInput();
    $('cm-count').textContent = R.mode === 'train' ? `Calcul ${R.n + 1} / ${R.total}` : `${R.ok} bonne${R.ok > 1 ? 's' : ''} réponse${R.ok > 1 ? 's' : ''}`;
    $('cm-streak').textContent = R.streak >= 3 ? `🔥 ${R.streak} d'affilée` : '';
    const p = $('cm-prog'); if (p) p.style.width = (R.n / R.total * 100) + '%';
}
function cmShowInput() { $('cm-answer').innerHTML = `${escapeHTML(CM.run.input)}<span class="cm-caret"></span>`; }

function cmPress(k) {
    const R = CM.run; if (!R || !R.active || R.lock) return;
    if (k === 'del') R.input = R.input.slice(0, -1);
    else if (k === 'ok') return cmCheck();
    else if (k === ',') { if (!R.input.includes(',')) R.input += R.input ? ',' : '0,'; }
    else if (k === '-') { if (!R.input) R.input = '−'; }
    else if (R.input.replace(/\D/g, '').length < 8) R.input += k;
    cmShowInput();
}

function cmCheck() {
    const R = CM.run;
    if (!R.input || R.input === '−') return;
    const v = parseFloat(R.input.replace(',', '.').replace('−', '-'));
    const ok = Math.abs(v - R.cur.a) < 1e-9;
    R.n++; R.lock = true;
    const card = $('cm-card'), fb = $('cm-fb');
    if (ok) {
        R.ok++; R.streak++; R.best = Math.max(R.best, R.streak);
        card.className = 'cm-card ok'; fb.textContent = CMpick(['Bravo !', 'Exact !', 'Bien joué !', 'Oui !']);
        setTimeout(() => R.active && cmNext(), R.mode === 'defi' ? 250 : 500);
    } else {
        R.streak = 0;
        R.mistakes.push({ q: R.cur.q, given: R.input, a: R.cur.a });
        card.className = 'cm-card ko'; fb.innerHTML = `La bonne réponse était <b>${CMn(R.cur.a)}</b>`;
        setTimeout(() => R.active && cmNext(), R.mode === 'defi' ? 1100 : 1600);
    }
}

function cmStop() { const R = CM.run; if (R && R.timer) clearInterval(R.timer); if (R) R.active = false; cmRenderMenu(); }

function cmEnd() {
    const R = CM.run; if (!R || !R.active) return;
    R.active = false; if (R.timer) clearInterval(R.timer);
    const answered = R.n;
    let recordLine = '';
    if (R.mode === 'defi') {
        const prev = cmRecord('defi');
        if (R.ok > prev) { cmRecord('defi', R.ok); recordLine = `<div class="cm-record new">🏆 Nouveau record ! (avant : ${prev || 'aucun'})</div>`; if (window.launchSuccessConfetti && R.ok >= 5) launchSuccessConfetti(); }
        else recordLine = `<div class="cm-record">Ton record : <b>${prev}</b></div>`;
    } else if (R.ok === R.total && window.launchSuccessConfetti) launchSuccessConfetti();
    const pct = answered ? Math.round(R.ok / answered * 100) : 0;
    $('calcul-content').innerHTML = `
        <div class="cm-end">
            <div class="cm-end-score">${R.ok}${R.mode === 'train' ? ` / ${R.total}` : ''}</div>
            <p>${R.mode === 'defi' ? `bonne${R.ok > 1 ? 's' : ''} réponse${R.ok > 1 ? 's' : ''} en 1 minute · ${pct} % de réussite` : (R.ok === R.total ? '🏆 Sans faute !' : R.ok >= 7 ? '👍 Très bien !' : '💪 Continue à t\'entraîner !')}</p>
            ${recordLine}
            ${R.best >= 3 ? `<p class="cm-sub">🔥 Meilleure série : ${R.best} bonnes réponses d'affilée</p>` : ''}
            ${R.mistakes.length ? `<div class="cm-mistakes"><h4>À retravailler</h4>${R.mistakes.map(m =>
                `<div class="cm-mis"><span>${m.q.includes('…') ? m.q.replace('…', `<b>${CMn(m.a)}</b>`) : `${m.q} = <b>${CMn(m.a)}</b>`}</span><s>${escapeHTML(m.given)}</s></div>`).join('')}</div>` : ''}
            <div class="cm-modes">
                <button class="btn-effectuer cm-go" onclick="cmStart('${R.mode}')">↻ Recommencer</button>
                <button class="btn-passer" onclick="cmStop()">Changer d'exercice</button>
            </div>
        </div>`;
}
