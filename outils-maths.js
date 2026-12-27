/* =============================================================================
   OUTILS MATHS (2) : Python, tableaux de variations, géométrie dynamique, suites,
   trigonométrie du triangle rectangle, fractions, lois de probabilité.
   Chargé après script.js ($, typeset, escapeHTML), outils.js (frNum) et outils-lycee.js (lyPlot, lyW).
   ============================================================================= */

/* ---------- Outils communs ---------- */
const mFmt = (v, d = 4) => frNum(v, d);                                     // affichage français
const mTex = (v, d = 4) => frNum(v, d).replace('−', '-').replace(/ /g, '\\,').replace(',', '{,}');   // nombre pour MathJax
const mGcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a; };
// Fraction simple si le nombre en est (presque) une, sinon décimal
function mNice(v, tex = true) {
    if (!isFinite(v)) return v > 0 ? '+\\infty' : '-\\infty';
    if (Math.abs(v - Math.round(v)) < 1e-9) return tex ? mTex(Math.round(v)) : mFmt(Math.round(v));
    for (let q = 2; q <= 12; q++) {
        const p = Math.round(v * q);
        if (Math.abs(p / q - v) < 1e-9 && mGcd(p, q) === 1) return tex ? `${p < 0 ? '-' : ''}\\frac{${Math.abs(p)}}{${q}}` : `${p < 0 ? '−' : ''}${Math.abs(p)}/${q}`;
    }
    return tex ? '\\approx ' + mTex(v, 3) : '≈ ' + mFmt(v, 3);
}

/* ---------- Analyseur d'expressions (sans eval) ---------- */
// Grammaire : somme -> produit -> puissance -> unaire -> primaire. Multiplication implicite : 2x, 3(x+1), x(x-1), 2e^x
function mParse(src, varName = 'x') {
    let s = String(src || '').replace(/\s+/g, '').replace(/[−–]/g, '-').replace(/×|·/g, '*').replace(/÷/g, '/').replace(/²/g, '^2').replace(/³/g, '^3').replace(/,/g, '.').replace(/π/g, 'pi');
    if (!s) throw 'Expression vide.';
    let i = 0;
    const peek = () => s[i], eat = c => { if (s[i] === c) { i++; return true; } return false; };
    const FN = ['sqrt', 'exp', 'ln', 'log', 'sin', 'cos', 'tan', 'abs', 'racine'];
    function primary() {
        if (eat('(')) { const e = sum(); if (!eat(')')) throw 'Parenthèse fermante manquante.'; return e; }
        const num = s.slice(i).match(/^\d+(\.\d+)?|^\.\d+/);
        if (num) { i += num[0].length; return { t: 'num', v: parseFloat(num[0]) }; }
        const w = s.slice(i).match(/^[a-zA-Z]+/);
        if (w) {
            const word = w[0];
            const f = FN.find(fn => word.startsWith(fn));
            if (f) {
                i += f.length;
                let arg;
                if (s[i] === '(') { i++; arg = sum(); if (!eat(')')) throw 'Parenthèse fermante manquante.'; }
                else arg = power();                                        // ln x, sqrt x
                return { t: 'fn', f: f === 'racine' ? 'sqrt' : f, a: arg };
            }
            if (word.startsWith('pi')) { i += 2; return { t: 'num', v: Math.PI, pi: true }; }
            if (word[0] === varName) { i += 1; return { t: 'var' }; }
            if (word[0] === 'e') { i += 1; return { t: 'num', v: Math.E, e: true }; }
            throw `Je ne connais pas « ${word} ». Variable : ${varName}.`;
        }
        throw i >= s.length ? 'Expression incomplète.' : `Caractère inattendu : « ${s[i]} ».`;
    }
    function power() {
        let b = primary();
        if (eat('^')) {
            let e;
            if (s[i] === '-' || s[i] === '+') { const sg = s[i++]; e = power(); if (sg === '-') e = { t: 'neg', a: e }; }
            else e = power();
            // e^x écrit comme exponentielle
            if (b.t === 'num' && b.e) return { t: 'fn', f: 'exp', a: e };
            return { t: 'pow', a: b, b: e };
        }
        return b;
    }
    function unary() {
        if (eat('-')) return { t: 'neg', a: unary() };
        if (eat('+')) return unary();
        return power();
    }
    function product() {
        let l = unary();
        for (;;) {
            if (eat('*')) l = { t: 'mul', a: l, b: unary() };
            else if (eat('/')) l = { t: 'div', a: l, b: unary() };
            else if (i < s.length && /[a-zA-Z(\d.]/.test(peek())) l = { t: 'mul', a: l, b: power() };   // implicite
            else return l;
        }
    }
    function sum() {
        let l = product();
        for (;;) {
            if (eat('+')) l = { t: 'add', a: l, b: product() };
            else if (eat('-')) l = { t: 'sub', a: l, b: product() };
            else return l;
        }
    }
    const tree = sum();
    if (i < s.length) throw `Caractère inattendu : « ${s[i]} ».`;
    return tree;
}

function mEval(n, x) {
    switch (n.t) {
        case 'num': return n.v;
        case 'var': return x;
        case 'neg': return -mEval(n.a, x);
        case 'add': return mEval(n.a, x) + mEval(n.b, x);
        case 'sub': return mEval(n.a, x) - mEval(n.b, x);
        case 'mul': return mEval(n.a, x) * mEval(n.b, x);
        case 'div': { const d = mEval(n.b, x); return d === 0 ? NaN : mEval(n.a, x) / d; }
        case 'pow': {
            const b = mEval(n.a, x), e = mEval(n.b, x);
            if (b < 0 && !Number.isInteger(e)) { const q = Math.round(1 / e); if (Math.abs(1 / e - q) < 1e-9 && q % 2) return -Math.pow(-b, e); return NaN; }
            return Math.pow(b, e);
        }
        case 'fn': {
            const a = mEval(n.a, x);
            switch (n.f) {
                case 'sqrt': return a < 0 ? NaN : Math.sqrt(a);
                case 'exp': return Math.exp(a);
                case 'ln': return a <= 0 ? NaN : Math.log(a);
                case 'log': return a <= 0 ? NaN : Math.log10(a);
                case 'sin': return Math.sin(a); case 'cos': return Math.cos(a); case 'tan': return Math.tan(a);
                case 'abs': return Math.abs(a);
            }
        }
    }
    return NaN;
}

/* ---- Simplification légère et dérivation symbolique ---- */
const N = v => ({ t: 'num', v });
const isN = (n, v) => n.t === 'num' && (v === undefined || Math.abs(n.v - v) < 1e-12);
function mSimp(n) {
    if (!n || n.t === 'num' || n.t === 'var') return n;
    if (n.t === 'fn') return { t: 'fn', f: n.f, a: mSimp(n.a) };
    if (n.t === 'neg') { const a = mSimp(n.a); if (a.t === 'num') return N(-a.v); if (a.t === 'neg') return a.a; return { t: 'neg', a }; }
    const a = mSimp(n.a), b = mSimp(n.b);
    const both = a.t === 'num' && b.t === 'num' && !a.pi && !b.pi && !a.e && !b.e;
    switch (n.t) {
        case 'add':
            if (both) return N(a.v + b.v);
            if (isN(a, 0)) return b; if (isN(b, 0)) return a;
            if (b.t === 'neg') return mSimp({ t: 'sub', a, b: b.a });
            if (b.t === 'num' && b.v < 0) return { t: 'sub', a, b: N(-b.v) };
            return { t: 'add', a, b };
        case 'sub':
            if (both) return N(a.v - b.v);
            if (isN(b, 0)) return a; if (isN(a, 0)) return mSimp({ t: 'neg', a: b });
            if (b.t === 'neg') return { t: 'add', a, b: b.a };
            if (b.t === 'num' && b.v < 0) return { t: 'add', a, b: N(-b.v) };
            return { t: 'sub', a, b };
        case 'mul':
            if (both) return N(a.v * b.v);
            if (isN(a, 0) || isN(b, 0)) return N(0);
            if (isN(a, 1)) return b; if (isN(b, 1)) return a;
            if (isN(a, -1)) return mSimp({ t: 'neg', a: b }); if (isN(b, -1)) return mSimp({ t: 'neg', a });
            if (b.t === 'num' && a.t !== 'num') return mSimp({ t: 'mul', a: b, b: a });            // nombre devant
            if (a.t === 'num' && b.t === 'mul' && b.a.t === 'num' && !b.a.pi) return mSimp({ t: 'mul', a: N(a.v * b.a.v), b: b.b });
            if (a.t === 'num' && b.t === 'div' && b.a.t === 'num') return mSimp({ t: 'div', a: N(a.v * b.a.v), b: b.b });
            if (a.t === 'neg') return mSimp({ t: 'neg', a: { t: 'mul', a: a.a, b } });
            if (b.t === 'neg') return mSimp({ t: 'neg', a: { t: 'mul', a, b: b.a } });
            return { t: 'mul', a, b };
        case 'div':
            if (both && b.v !== 0) return N(a.v / b.v);
            if (isN(a, 0)) return N(0); if (isN(b, 1)) return a;
            if (a.t === 'num' && a.v < 0) return { t: 'neg', a: { t: 'div', a: N(-a.v), b } };
            if (a.t === 'neg') return { t: 'neg', a: { t: 'div', a: a.a, b } };
            return { t: 'div', a, b };
        case 'pow':
            if (both) return N(Math.pow(a.v, b.v));
            if (isN(b, 1)) return a; if (isN(b, 0)) return N(1);
            return { t: 'pow', a, b };
    }
    return n;
}
const hasVar = n => n.t === 'var' || (n.a && hasVar(n.a)) || (n.b && hasVar(n.b));
function mDer(n) {
    const d = mDer;
    switch (n.t) {
        case 'num': return N(0);
        case 'var': return N(1);
        case 'neg': return { t: 'neg', a: d(n.a) };
        case 'add': return { t: 'add', a: d(n.a), b: d(n.b) };
        case 'sub': return { t: 'sub', a: d(n.a), b: d(n.b) };
        case 'mul':
            if (!hasVar(n.a)) return { t: 'mul', a: n.a, b: d(n.b) };
            if (!hasVar(n.b)) return { t: 'mul', a: n.b, b: d(n.a) };
            return { t: 'add', a: { t: 'mul', a: d(n.a), b: n.b }, b: { t: 'mul', a: n.a, b: d(n.b) } };
        case 'div':
            if (!hasVar(n.b)) return { t: 'div', a: d(n.a), b: n.b };
            return { t: 'div', a: { t: 'sub', a: { t: 'mul', a: d(n.a), b: n.b }, b: { t: 'mul', a: n.a, b: d(n.b) } }, b: { t: 'pow', a: n.b, b: N(2) } };
        case 'pow':
            if (!hasVar(n.b)) return { t: 'mul', a: { t: 'mul', a: n.b, b: { t: 'pow', a: n.a, b: mSimp({ t: 'sub', a: n.b, b: N(1) }) } }, b: d(n.a) };
            // a^b = exp(b ln a)
            return d({ t: 'fn', f: 'exp', a: { t: 'mul', a: n.b, b: { t: 'fn', f: 'ln', a: n.a } } });
        case 'fn': {
            const u = n.a, du = d(u);
            const chain = g => (isN(mSimp(du), 1) ? g : { t: 'mul', a: du, b: g });
            switch (n.f) {
                case 'exp': return chain({ t: 'fn', f: 'exp', a: u });
                case 'ln': return { t: 'div', a: du, b: u };
                case 'log': return { t: 'div', a: du, b: { t: 'mul', a: u, b: { t: 'fn', f: 'ln', a: N(10) } } };
                case 'sqrt': return { t: 'div', a: du, b: { t: 'mul', a: N(2), b: { t: 'fn', f: 'sqrt', a: u } } };
                case 'sin': return chain({ t: 'fn', f: 'cos', a: u });
                case 'cos': return { t: 'neg', a: chain({ t: 'fn', f: 'sin', a: u }) };
                case 'tan': return { t: 'div', a: du, b: { t: 'pow', a: { t: 'fn', f: 'cos', a: u }, b: N(2) } };
                case 'abs': return { t: 'mul', a: du, b: { t: 'div', a: u, b: { t: 'fn', f: 'abs', a: u } } };
            }
        }
    }
    throw 'Dérivée impossible.';
}
const PREC = { add: 1, sub: 1, neg: 2, mul: 3, div: 3, pow: 4, fn: 5, num: 6, var: 6 };
function mToTex(n, v = 'x') {
    const p = c => PREC[c.t] || 6;
    const wrap = (c, min) => (p(c) < min ? `\\left(${mToTex(c, v)}\\right)` : mToTex(c, v));
    switch (n.t) {
        case 'num': return n.pi ? '\\pi' : n.e ? 'e' : mTex(n.v);
        case 'var': return v;
        case 'neg': return '-' + wrap(n.a, 3);
        case 'add': return `${mToTex(n.a, v)}+${wrap(n.b, 2)}`;
        case 'sub': return `${mToTex(n.a, v)}-${wrap(n.b, 2)}`;
        case 'mul': {
            const A = wrap(n.a, 3), B = wrap(n.b, 3);
            const implicit = n.a.t === 'num' && !(n.b.t === 'num') && !/^[\d-]|^\\frac/.test(B);
            return implicit ? A + B : `${A}\\times ${B}`;
        }
        case 'div': return `\\frac{${mToTex(n.a, v)}}{${mToTex(n.b, v)}}`;
        case 'pow': return `${n.a.t === 'fn' || p(n.a) < 6 || (n.a.t === 'num' && n.a.v < 0) ? `\\left(${mToTex(n.a, v)}\\right)` : mToTex(n.a, v)}^{${mToTex(n.b, v)}}`;
        case 'fn':
            if (n.f === 'exp') return `e^{${mToTex(n.a, v)}}`;
            if (n.f === 'sqrt') return `\\sqrt{${mToTex(n.a, v)}}`;
            if (n.f === 'abs') return `\\left|${mToTex(n.a, v)}\\right|`;
            return `\\${n.f}\\left(${mToTex(n.a, v)}\\right)`;
    }
    return '';
}

/* ---- Polynômes (coefficients du degré 0 au degré n) et fractions rationnelles ---- */
const pTrim = p => { const q = p.map(c => (Math.abs(c) < 1e-12 ? 0 : c)); while (q.length > 1 && q[q.length - 1] === 0) q.pop(); return q; };
const pAdd = (a, b) => pTrim(Array.from({ length: Math.max(a.length, b.length) }, (_, i) => (a[i] || 0) + (b[i] || 0)));
const pNeg = a => a.map(c => -c);
const pMul = (a, b) => { const r = new Array(a.length + b.length - 1).fill(0); a.forEach((x, i) => b.forEach((y, j) => { r[i + j] += x * y; })); return pTrim(r); };
const pDer = a => pTrim(a.length < 2 ? [0] : a.slice(1).map((c, i) => c * (i + 1)));
const pEval = (a, x) => a.reduceRight((s, c) => s * x + c, 0);
const pDeg = a => (a.length === 1 && a[0] === 0 ? -1 : a.length - 1);
function pTex(a, v = 'x') {
    let s = '';
    for (let k = a.length - 1; k >= 0; k--) {
        const c = a[k]; if (Math.abs(c) < 1e-12) continue;
        const abs = Math.abs(c), sign = c < 0 ? '-' : (s ? '+' : '');
        const coef = k > 0 && Math.abs(abs - 1) < 1e-12 ? '' : mTex(abs);
        s += sign + coef + (k === 0 ? '' : k === 1 ? v : `${v}^{${k}}`);
    }
    return s || '0';
}
// Convertit l'arbre en fraction P/Q de polynômes, ou null
function mRational(n) {
    switch (n.t) {
        case 'num': return n.pi || n.e ? { P: [n.v], Q: [1] } : { P: [n.v], Q: [1] };
        case 'var': return { P: [0, 1], Q: [1] };
        case 'neg': { const a = mRational(n.a); return a && { P: pNeg(a.P), Q: a.Q }; }
        case 'add': case 'sub': {
            const a = mRational(n.a), b = mRational(n.b); if (!a || !b) return null;
            const bp = n.t === 'sub' ? pNeg(b.P) : b.P;
            if (a.Q.length === 1 && b.Q.length === 1) return { P: pAdd(a.P.map(c => c / a.Q[0]), bp.map(c => c / b.Q[0])), Q: [1] };
            if (JSON.stringify(a.Q) === JSON.stringify(b.Q)) return { P: pAdd(a.P, bp), Q: a.Q };
            return { P: pAdd(pMul(a.P, b.Q), pMul(bp, a.Q)), Q: pMul(a.Q, b.Q) };
        }
        case 'mul': { const a = mRational(n.a), b = mRational(n.b); return a && b && { P: pMul(a.P, b.P), Q: pMul(a.Q, b.Q) }; }
        case 'div': { const a = mRational(n.a), b = mRational(n.b); if (!a || !b) return null; return { P: pMul(a.P, b.Q), Q: pMul(a.Q, b.P) }; }
        case 'pow': {
            if (n.b.t !== 'num' && !(n.b.t === 'neg' && n.b.a.t === 'num')) return null;
            const e = mEval(n.b, 0); if (!Number.isInteger(e) || Math.abs(e) > 12) return null;
            const a = mRational(n.a); if (!a) return null;
            let P = [1], Q = [1];
            for (let k = 0; k < Math.abs(e); k++) { P = pMul(P, a.P); Q = pMul(Q, a.Q); }
            return e >= 0 ? { P, Q } : { P: Q, Q: P };
        }
    }
    return null;
}
// Racines réelles d'un polynôme (récursif : entre deux racines de P', P est monotone)
function pRoots(a, lo = -1e4, hi = 1e4) {
    const d = pDeg(a);
    if (d <= 0) return [];
    if (d === 1) return [-a[0] / a[1]];
    if (d === 2) {
        const [c, b, A] = a, D = b * b - 4 * A * c;
        if (D < -1e-12) return [];
        if (Math.abs(D) <= 1e-12) return [-b / (2 * A)];
        const r = [(-b - Math.sqrt(D)) / (2 * A), (-b + Math.sqrt(D)) / (2 * A)];
        return r.sort((u, v) => u - v);
    }
    const crit = pRoots(pDer(a), lo, hi);
    const pts = [lo, ...crit, hi], out = [];
    for (let k = 0; k < pts.length - 1; k++) {
        let u = pts[k], v = pts[k + 1], fu = pEval(a, u), fv = pEval(a, v);
        if (Math.abs(fu) < 1e-10 && k > 0) { if (!out.some(r => Math.abs(r - u) < 1e-7)) out.push(u); continue; }
        if (fu * fv > 0) continue;
        for (let it = 0; it < 200; it++) { const m = (u + v) / 2, fm = pEval(a, m); if (fu * fm <= 0) { v = m; } else { u = m; fu = fm; } }
        const r = (u + v) / 2; if (!out.some(x => Math.abs(x - r) < 1e-7)) out.push(r);
    }
    const last = pts[pts.length - 2];
    if (crit.length && Math.abs(pEval(a, last)) < 1e-10 && !out.some(r => Math.abs(r - last) < 1e-7)) out.push(last);
    return out.map(r => (Math.abs(r - Math.round(r)) < 1e-9 ? Math.round(r) : r)).sort((u, v) => u - v);
}
// Racines exactes d'un trinôme à coefficients entiers : LaTeX
function pRootsTex(a) {
    if (pDeg(a) !== 2 || !a.every(c => Number.isInteger(c))) return null;
    const [c, b, A] = a, D = b * b - 4 * A * c;
    let h = `\\Delta = b^2-4ac = ${mTex(D)}`;
    if (D < 0) return h + '<0 : \\text{pas de racine}';
    if (D === 0) return h + ` : \\text{une racine double } x_0 = ${mNice(-b / (2 * A))}`;
    const s = Math.sqrt(D);
    if (Number.isInteger(s)) return h + `>0 : x_1 = ${mNice((-b - s) / (2 * A))},\\ x_2 = ${mNice((-b + s) / (2 * A))}`;
    let k = 1, m = D; for (let f = 2; f * f <= m; f++) while (m % (f * f) === 0) { m /= f * f; k *= f; }
    const g = mGcd(mGcd(b, k), 2 * A), sg = 2 * A / g < 0 ? -1 : 1;
    const B = -b / g * sg, K = k / g, Q = Math.abs(2 * A / g);
    const rt = `${K === 1 ? '' : K}\\sqrt{${m}}`, num = `${B === 0 ? '' : B}`;
    const one = op => (Q === 1 ? `${num}${op}${rt}` : `\\frac{${num}${op}${rt}}{${Q}}`);
    return h + `>0 : x_1 = ${one('-')},\\ x_2 = ${one('+')}`;
}

/* =============================================================================
   A. TABLEAUX DE SIGNE ET DE VARIATIONS
   ============================================================================= */
const VAR = { ready: false };
const VAR_EXAMPLES = [['x^3-3x+1', -3, 3], ['x^2-4x+3', -2, 6], ['(2x-1)/(x+3)', -10, 10], ['x*e^(-x)', -2, 6], ['ln(x)/x', 0, 10], ['x+1/x', -5, 5], ['(x^2-1)/(x^2+1)', -5, 5], ['x^4-2x^2', -2, 2], ['-2x^2+8x-5', -1, 5]];
function initVariations() {
    if (!VAR.ready) {
        VAR.ready = true;
        $('var-examples').innerHTML = VAR_EXAMPLES.map(([e, a, b]) => `<button class="tracer-chip" onclick="$('var-f').value='${e}';$('var-a').value='${a}';$('var-b').value='${b}';varRun()">${e}</button>`).join('');
        ['var-f', 'var-a', 'var-b'].forEach(id => $(id).addEventListener('keydown', e => { if (e.key === 'Enter') varRun(); }));
    }
    if (!$('var-f').value) { $('var-f').value = 'x^3-3x+1'; $('var-a').value = '-3'; $('var-b').value = '3'; }
    varRun();
}
// Points d'annulation d'une fonction g sur [a ; b] (changement de signe ou contact)
function mZeros(g, a, b, n = 3000) {
    const out = [], h = (b - a) / n;
    let px = a, pv = g(a);
    for (let k = 1; k <= n; k++) {
        const x = a + k * h, v = g(x);
        if (isFinite(pv) && isFinite(v)) {
            if (pv === 0) { if (!out.some(r => Math.abs(r - px) < h)) out.push(px); }
            else if (pv * v < 0) {
                let u = px, w = x, fu = pv;
                for (let it = 0; it < 80; it++) { const m = (u + w) / 2, fm = g(m); if (!isFinite(fm)) break; if (fu * fm <= 0) w = m; else { u = m; fu = fm; } }
                const r = (u + w) / 2;
                // on écarte les « faux zéros » d'une discontinuité (pôle)
                if (Math.abs(g(r)) < 1e-3 * (1 + Math.abs(pv) + Math.abs(v))) out.push(r);
            }
        }
        px = x; pv = v;
    }
    return out.map(r => (Math.abs(r - Math.round(r)) < 1e-7 ? Math.round(r) : Math.abs(r * 2 - Math.round(r * 2)) < 1e-7 ? Math.round(r * 2) / 2 : r));
}
function varRun() {
    const box = $('var-result'), msg = $('var-msg'); msg.textContent = '';
    let tree, der, a = parseFloat(($('var-a').value || '-10').replace(',', '.')), b = parseFloat(($('var-b').value || '10').replace(',', '.'));
    if (!(a < b)) { msg.textContent = 'Il faut a < b pour l\'intervalle.'; return; }
    try { tree = mParse($('var-f').value); der = mSimp(mDer(tree)); }
    catch (e) { msg.textContent = typeof e === 'string' ? e : 'Expression non reconnue.'; box.innerHTML = ''; return; }
    const f = x => mEval(tree, x);
    const rat = mRational(tree);
    let fpTex, fpZeros, poles = [], signInfo = '';
    const fd = x => mEval(der, x);
    if (rat && pDeg(rat.Q) >= 0) {
        // Fraction rationnelle : f' = (P'Q − PQ') / Q², le signe est celui du numérateur
        const { P, Q } = rat;
        if (pDeg(Q) === 0) {
            const Pn = P.map(c => c / Q[0]), D = pDer(Pn);
            fpTex = `f'(x) = ${pTex(D)}`;
            fpZeros = pRoots(D);
            const ex = pRootsTex(D);
            signInfo = pDeg(D) === 2 ? `<p>$f'$ est un trinôme : $${ex || ''}$.</p>` : pDeg(D) === 1 ? `<p>$f'(x)=0 \\iff ${pTex(D)}=0 \\iff x=${mNice(fpZeros[0])}$.</p>` : '';
        } else {
            const Num = pAdd(pMul(pDer(P), Q), pNeg(pMul(P, pDer(Q))));
            const mono = Q.filter(c => c !== 0).length === 1, Q2 = mono ? pTex(pMul(Q, Q)) : `\\left(${pTex(Q)}\\right)^2`;
            fpTex = `f'(x) = \\frac{${pTex(Num)}}{${Q2}}`;
            fpZeros = pRoots(Num).filter(r => Math.abs(pEval(Q, r)) > 1e-9);
            poles = pRoots(Q);
            const ex = pRootsTex(Num);
            signInfo = `<p>Le dénominateur $${Q2}$ est positif : $f'(x)$ a le signe de $${pTex(Num)}$.${ex ? ` On a $${ex}$.` : ''}</p>`;
        }
    } else {
        fpTex = `f'(x) = ${mToTex(der)}`;
        fpZeros = mZeros(fd, a, b);
        // pôles : là où f « explose »
        const n = 4000, h = (b - a) / n;
        for (let k = 1; k < n; k++) {
            const x0 = a + k * h, v0 = Math.abs(f(x0));
            if (v0 > 1e4 && v0 > Math.abs(f(x0 - h)) && v0 > Math.abs(f(x0 + h))) {
                let u = x0 - h, w = x0 + h; for (let it = 0; it < 60; it++) { const m1 = u + (w - u) / 3, m2 = w - (w - u) / 3; if (Math.abs(f(m1)) > Math.abs(f(m2))) w = m2; else u = m1; }
                const r = (u + w) / 2; poles.push(Math.abs(r - Math.round(r)) < 1e-6 ? Math.round(r) : r);
            }
        }
    }
    poles = poles.filter(p => p > a && p < b);
    // Domaine : morceaux de [a ; b] où f est définie
    const pieces = []; { const n = 4000, h = (b - a) / n; let start = null;
        for (let k = 0; k <= n; k++) {
            const x = a + k * h, ok = isFinite(f(x));
            if (ok && start === null) start = x;
            if ((!ok || k === n) && start !== null) {
                let end = ok ? x : x - h;
                if (!ok) { let u = end, w = x; for (let it = 0; it < 60; it++) { const m = (u + w) / 2; if (isFinite(f(m))) u = m; else w = m; } end = u; }
                if (start > a) { let u = start - h, w = start; for (let it = 0; it < 60; it++) { const m = (u + w) / 2; if (isFinite(f(m))) w = m; else u = m; } start = w; }
                const rs = Math.abs(start - Math.round(start)) < 1e-6 ? Math.round(start) : start, re = Math.abs(end - Math.round(end)) < 1e-6 ? Math.round(end) : end;
                if (re - rs > 1e-6) pieces.push([rs, re, start > a + 1e-9 && !isFinite(f(rs)), end < b - 1e-9 && !isFinite(f(re))]);
                start = null;
            }
        } }
    if (!pieces.length) { msg.textContent = 'La fonction n\'est définie nulle part sur cet intervalle.'; box.innerHTML = ''; return; }
    // Colonnes du tableau : bornes, zéros de f', valeurs interdites
    const cols = [];
    const lim = (x, side) => { const e = side < 0 ? -1e-7 : 1e-7, v = f(x + e), v2 = f(x + e * 10); if (Math.abs(v) > 1e5 && Math.abs(v) > Math.abs(v2)) return v > 0 ? Infinity : -Infinity; return v; };
    pieces.forEach(([s, e, openS, openE], k) => {
        const inner = [...fpZeros.filter(r => r > s + 1e-9 && r < e - 1e-9), ...poles.filter(r => r > s + 1e-9 && r < e - 1e-9)].sort((u, v) => u - v);
        const pts = [s, ...inner, e];
        pts.forEach((x, j) => {
            const pole = poles.some(p => Math.abs(p - x) < 1e-9) || (j === 0 && openS) || (j === pts.length - 1 && openE);
            const col = { x, pole, left: null, right: null, val: null };
            if (pole) { col.left = j > 0 ? lim(x, -1) : null; col.right = j < pts.length - 1 ? lim(x, 1) : null; }
            else col.val = f(x);
            if (cols.length && Math.abs(cols[cols.length - 1].x - x) < 1e-9) { const c = cols[cols.length - 1]; c.right = col.right ?? col.val; c.pole = true; }
            else cols.push(col);
        });
        if (k < pieces.length - 1 && pieces[k + 1][0] - e > 1e-6) cols[cols.length - 1].gapAfter = true;   // vrai trou dans le domaine
    });
    // Signe de f' et sens de variation entre deux colonnes
    const segs = [];
    for (let k = 0; k < cols.length - 1; k++) {
        if (cols[k].gapAfter) { segs.push(null); continue; }
        const m = (cols[k].x + cols[k + 1].x) / 2, s = fd(m);
        segs.push(isFinite(s) ? (s > 0 ? '+' : s < 0 ? '-' : '0') : '?');
    }
    // Rendu
    const xs = cols.map(c => c.x);
    const steps = `
        <div class="st-card"><h4>1. La dérivée</h4><p>$${fpTex}$</p>${signInfo}</div>
        <div class="st-card"><h4>2. Annulation de $f'$ sur l'intervalle</h4><p>${fpZeros.filter(r => r > a && r < b).length ? `$f'(x)=0$ pour $x \\in \\left\\{ ${fpZeros.filter(r => r > a && r < b).map(r => mNice(r)).join('\\,;\\,')} \\right\\}$` : `$f'$ ne s'annule pas sur $[${mTex(a)}\\,;\\,${mTex(b)}]$`}${poles.length ? ` ; valeur${poles.length > 1 ? 's' : ''} interdite${poles.length > 1 ? 's' : ''} : $${poles.map(p => mNice(p)).join('\\,;\\,')}$` : ''}.</p></div>
        <div class="st-card"><h4>3. Tableau de variations</h4><div class="var-table-wrap">${varTableSvg(cols, segs, f)}</div>
        <p class="st-note">Les extremums sont arrondis si besoin ; aux bornes, les limites infinies sont détectées numériquement (à justifier dans une copie).</p></div>`;
    // Courbe
    const ys = []; for (let k = 0; k <= 400; k++) { const x = a + (b - a) * k / 400, y = f(x); if (isFinite(y)) ys.push(y); }
    ys.sort((u, v) => u - v);
    let ymin = ys[Math.floor(ys.length * 0.03)] ?? -5, ymax = ys[Math.ceil(ys.length * 0.97) - 1] ?? 5;
    if (ymax - ymin < 1e-6) { ymin -= 1; ymax += 1; }
    const pad = (ymax - ymin) * 0.15; ymin -= pad; ymax += pad;
    const pts = []; for (let k = 0; k <= 600; k++) { const x = a + (b - a) * k / 600; let y = f(x); if (poles.some(p => Math.abs(p - x) < (b - a) / 300)) y = NaN; pts.push([x, y]); }
    const nice = v => { const p = 10 ** Math.floor(Math.log10(v)); return [1, 2, 5, 10].map(k => k * p).find(s => s >= v) || 10 * p; };
    const W = lyW(620);
    const plot = lyPlot({ w: W, h: 300, xmin: a, xmax: b, ymin, ymax, xstep: nice((b - a) / 8), ystep: nice((ymax - ymin) / 6), xlab: 'x', ylab: 'y', series: [{ pts }], vlines: poles.map(p => ({ x: p, color: '#c92a2a' })),
        marks: cols.filter(c => !c.pole && fpZeros.some(r => Math.abs(r - c.x) < 1e-9)).map(c => ({ x: c.x, y: c.val, label: `(${mNice(c.x, false)} ; ${mNice(c.val, false)})` })) });
    box.innerHTML = steps + `<div class="st-card"><h4>Courbe de $f$</h4>${plot}</div>`;
    typeset(box);
    void xs;
}
// Tableau de variations dessiné en SVG (format des copies françaises)
function varTableSvg(cols, segs, f) {
    const L = 92, colW = 74, segW = 64, rowH = [34, 34, 82];
    const W = L + cols.length * colW + segs.length * segW, H = rowH[0] + rowH[1] + rowH[2];
    const X = k => L + k * (colW + segW) + colW / 2;
    const T = (x, y, t, o = {}) => `<text x="${x}" y="${y}" text-anchor="${o.a || 'middle'}" font-size="${o.s || 13}" ${o.b ? 'font-weight="700"' : ''} fill="${o.c || '#2d2d3a'}" ${o.i ? 'font-style="italic"' : ''}>${t}</text>`;
    const txt = v => (!isFinite(v) ? (v > 0 ? '+∞' : '−∞') : mNice(v, false));
    let g = `<rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" fill="#fff" stroke="#2d2d3a"/>`;
    g += `<line x1="${L}" y1="0" x2="${L}" y2="${H}" stroke="#2d2d3a"/><line x1="0" y1="${rowH[0]}" x2="${W}" y2="${rowH[0]}" stroke="#2d2d3a"/><line x1="0" y1="${rowH[0] + rowH[1]}" x2="${W}" y2="${rowH[0] + rowH[1]}" stroke="#2d2d3a"/>`;
    g += T(L / 2, 22, 'x', { i: true, b: true }) + T(L / 2, rowH[0] + 22, "f '(x)", { i: true, b: true }) + T(L / 2, rowH[0] + rowH[1] + rowH[2] / 2 + 5, 'f', { i: true, b: true });
    const y1 = rowH[0] + rowH[1], top = y1 + 18, bot = y1 + rowH[2] - 10;
    // position (haut/bas) de chaque valeur selon les flèches
    const lvl = (k, side) => {
        const before = side === 'L' ? segs[k - 1] : null, after = side === 'R' ? segs[k] : null;
        if (before === '+' || after === '-') return 'top';
        if (before === '-' || after === '+') return 'bot';
        return 'mid';
    };
    const yOf = l => (l === 'top' ? top : l === 'bot' ? bot : (top + bot) / 2);
    const pos = [];
    cols.forEach((c, k) => {
        const x = X(k);
        g += T(x, 22, mNice(c.x, false), { b: true });
        if (c.pole) {
            g += `<line x1="${x - 2}" y1="${rowH[0]}" x2="${x - 2}" y2="${H}" stroke="#2d2d3a"/><line x1="${x + 2}" y1="${rowH[0]}" x2="${x + 2}" y2="${H}" stroke="#2d2d3a"/>`;
            const pl = {}, pr = {};
            if (c.left !== null && k > 0) { const l = lvl(k, 'L'); g += T(x - 6, yOf(l) + 4, txt(c.left), { a: 'end', s: 12 }); pl.y = yOf(l); pl.x = x - 6 - 7 * txt(c.left).length; }
            if (c.right !== null && k < cols.length - 1) { const l = lvl(k, 'R'); g += T(x + 6, yOf(l) + 4, txt(c.right), { a: 'start', s: 12 }); pr.y = yOf(l); pr.x = x + 6 + 7 * txt(c.right).length; }
            pos.push({ L: pl, R: pr });
        } else {
            const sL = k > 0 ? segs[k - 1] : null, sR = k < segs.length ? segs[k] : null;
            const l = sL && sL === sR ? 'mid' : sL === '+' || sR === '-' ? 'top' : sL === '-' || sR === '+' ? 'bot' : 'mid';
            const t = txt(c.val);
            g += T(x, yOf(l) + 4, t, { s: 12 });
            const w = 3.6 * t.length + 4;
            pos.push({ L: { x: x - w, y: yOf(l) }, R: { x: x + w, y: yOf(l) } });
            // zéro de f' : « 0 » sur la ligne du signe
            if (k > 0 && k < cols.length - 1 && sL && sR && sL !== '?' && sR !== '?') g += T(x, rowH[0] + 22, '0', { b: true });
            if (k > 0 && k < cols.length - 1) g += `<line x1="${x}" y1="${rowH[0]}" x2="${x}" y2="${y1}" stroke="#aaa" stroke-dasharray="3 3"/>`;
        }
        if (c.gapAfter) {
            const xg = X(k) + (colW + segW) / 2;
            g += `<rect x="${xg - segW / 2}" y="${rowH[0]}" width="${segW}" height="${H - rowH[0]}" fill="#e9e9ef"/>`;
        }
    });
    segs.forEach((s, k) => {
        if (s === null) return;
        const xm = (X(k) + X(k + 1)) / 2;
        g += T(xm, rowH[0] + 23, s === '-' ? '−' : s, { b: true, s: 16, c: s === '+' ? '#2b8a3e' : s === '-' ? '#c92a2a' : '#555' });
        const A = pos[k].R, B = pos[k + 1].L;
        if (A.x === undefined || B.x === undefined) return;
        const ya = A.y + (s === '+' ? 0 : 0), yb = B.y + (s === '+' ? 10 : -14);
        const xa = A.x + 4, xb = B.x - 4;
        if (s === '+' || s === '-') {
            const ang = Math.atan2(yb - ya, xb - xa);
            g += `<line x1="${xa}" y1="${ya}" x2="${xb}" y2="${yb}" stroke="#8459cf" stroke-width="2"/>`;
            g += `<path d="M${xb} ${yb} L${(xb - 9 * Math.cos(ang - 0.4)).toFixed(1)} ${(yb - 9 * Math.sin(ang - 0.4)).toFixed(1)} L${(xb - 9 * Math.cos(ang + 0.4)).toFixed(1)} ${(yb - 9 * Math.sin(ang + 0.4)).toFixed(1)}Z" fill="#8459cf"/>`;
        }
    });
    return `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" style="width:100%;max-width:${W}px;min-width:${Math.round(W * 0.7)}px;height:auto" class="var-svg" role="img" aria-label="Tableau de variations">${g}</svg>`;
}

/* =============================================================================
   B. BAC À SABLE PYTHON (Pyodide dans un Web Worker : une boucle infinie ne bloque pas la page)
   ============================================================================= */
const PYO_URL = 'https://cdn.jsdelivr.net/pyodide/v0.26.4/full/';
const PY = { worker: null, loaded: false, busy: false, timer: null, ex: null, ready: false, onDone: null };
const PY_WORKER = `
importScripts('${PYO_URL}pyodide.js');
let py = null;
const PRE = [
 'import builtins, json',
 'def __mk_input(vals):',
 '    it = iter(vals)',
 '    def _input(prompt=""):',
 '        print(prompt, end="")',
 '        try:',
 '            v = next(it)',
 '        except StopIteration:',
 '            raise EOFError("Il n\\'y a plus de valeur dans la zone Entrées (une valeur par ligne).") from None',
 '        print(v)',
 '        return v',
 '    return _input',
 'def __eq(a, b):',
 '    if isinstance(b, float) or isinstance(a, float):',
 '        try:',
 '            return abs(a - b) < 1e-6',
 '        except Exception:',
 '            return False',
 '    if isinstance(b, list) and isinstance(a, (list, tuple)):',
 '        return len(a) == len(b) and all(__eq(x, y) for x, y in zip(a, b))',
 '    return a == b and type(a) == type(b) if isinstance(b, bool) else a == b',
 'def __check(ns, tests):',
 '    res = []',
 '    for call, exp in json.loads(tests):',
 '        try:',
 '            got = eval(call, ns)',
 '            res.append([call, bool(__eq(got, exp)), repr(got), repr(exp)])',
 '        except Exception as e:',
 '            res.append([call, False, type(e).__name__ + " : " + str(e), repr(exp)])',
 '    return json.dumps(res)',
].join('\\n');
self.onmessage = async (e) => {
  const { code, inputs, tests } = e.data;
  try {
    if (!py) { py = await loadPyodide({ indexURL: '${PYO_URL}' }); py.runPython(PRE); self.postMessage({ t: 'ready' }); }
    py.setStdout({ batched: s => self.postMessage({ t: 'out', s }) });
    py.setStderr({ batched: s => self.postMessage({ t: 'err', s }) });
    py.globals.set('__inputs', py.toPy(inputs));
    py.runPython('builtins.input = __mk_input(__inputs)');
    const ns = py.globals.get('dict')();
    let error = null;
    try { await py.runPythonAsync(code, { globals: ns }); } catch (err) { error = String(err.message || err); }
    let results = null;
    if (!error && tests) results = JSON.parse(py.globals.get('__check')(ns, JSON.stringify(tests)));
    ns.destroy();
    self.postMessage({ t: 'done', error, results });
  } catch (err) { self.postMessage({ t: 'done', error: String(err.message || err), fatal: !py }); }
};`;

const PY_EXERCISES = [
    { n: '2nde', t: 'Le carré d\'un nombre', e: 'Écris une fonction <code>carre(x)</code> qui renvoie le carré de <code>x</code>.', c: 'def carre(x):\n    # à compléter\n    return ...\n\nprint(carre(5))', tests: [['carre(3)', 9], ['carre(-2)', 4], ['carre(0.5)', 0.25]], s: 'def carre(x):\n    return x ** 2' },
    { n: '2nde', t: 'Pair ou impair', e: 'Écris une fonction <code>est_pair(n)</code> qui renvoie <code>True</code> si l\'entier <code>n</code> est pair, <code>False</code> sinon. Indice : le reste de la division par 2 s\'obtient avec <code>n % 2</code>.', c: 'def est_pair(n):\n    ...\n', tests: [['est_pair(4)', true], ['est_pair(7)', false], ['est_pair(0)', true], ['est_pair(-3)', false]], s: 'def est_pair(n):\n    return n % 2 == 0' },
    { n: '2nde', t: 'Prix TTC', e: 'La TVA est de 20 %. Écris une fonction <code>prix_ttc(ht)</code> qui renvoie le prix toutes taxes comprises.', c: 'def prix_ttc(ht):\n    ...\n', tests: [['prix_ttc(100)', 120.0], ['prix_ttc(12.5)', 15.0], ['prix_ttc(0)', 0.0]], s: 'def prix_ttc(ht):\n    return ht * 1.2' },
    { n: '2nde', t: 'Somme des entiers', e: 'Écris une fonction <code>somme(n)</code> qui calcule $1 + 2 + \\dots + n$ à l\'aide d\'une boucle <code>for</code>.', c: 'def somme(n):\n    s = 0\n    for k in range(1, n + 1):\n        ...\n    return s\n', tests: [['somme(1)', 1], ['somme(10)', 55], ['somme(100)', 5050]], s: 'def somme(n):\n    s = 0\n    for k in range(1, n + 1):\n        s = s + k\n    return s' },
    { n: '2nde', t: 'Le plus grand élément', e: 'Sans utiliser <code>max</code>, écris <code>maximum(L)</code> qui renvoie le plus grand élément d\'une liste non vide.', c: 'def maximum(L):\n    m = L[0]\n    for x in L:\n        ...\n    return m\n', tests: [['maximum([3, 9, 2])', 9], ['maximum([-5, -2, -8])', -2], ['maximum([7])', 7]], s: 'def maximum(L):\n    m = L[0]\n    for x in L:\n        if x > m:\n            m = x\n    return m' },
    { n: '2nde', t: 'Moyenne d\'une liste', e: 'Écris <code>moyenne(L)</code> qui renvoie la moyenne des nombres de la liste <code>L</code> (non vide).', c: 'def moyenne(L):\n    ...\n', tests: [['moyenne([10, 12, 14])', 12], ['moyenne([5])', 5], ['moyenne([0, 20, 15, 5])', 10]], s: 'def moyenne(L):\n    return sum(L) / len(L)' },
    { n: '2nde', t: 'Compter les voyelles', e: 'Écris <code>nb_voyelles(mot)</code> qui compte les voyelles (a, e, i, o, u, y) d\'un mot écrit en minuscules.', c: 'def nb_voyelles(mot):\n    compteur = 0\n    for lettre in mot:\n        ...\n    return compteur\n', tests: [['nb_voyelles("python")', 2], ['nb_voyelles("schoolizy")', 4], ['nb_voyelles("rythme")', 2]], s: 'def nb_voyelles(mot):\n    compteur = 0\n    for lettre in mot:\n        if lettre in "aeiouy":\n            compteur += 1\n    return compteur' },
    { n: '2nde', t: 'Nombre premier', e: 'Écris <code>est_premier(n)</code> qui renvoie <code>True</code> si l\'entier $n \\geqslant 1$ est premier.', c: 'def est_premier(n):\n    if n < 2:\n        return False\n    ...\n', tests: [['est_premier(2)', true], ['est_premier(9)', false], ['est_premier(17)', true], ['est_premier(1)', false], ['est_premier(97)', true], ['est_premier(100)', false]], s: 'def est_premier(n):\n    if n < 2:\n        return False\n    d = 2\n    while d * d <= n:\n        if n % d == 0:\n            return False\n        d += 1\n    return True' },
    { n: '1re', t: 'Racines d\'un trinôme', e: 'Écris <code>racines(a, b, c)</code> qui renvoie la liste (triée) des racines réelles de $ax^2+bx+c$ ($a \\neq 0$). Utilise le discriminant ; <code>from math import sqrt</code>.', c: 'from math import sqrt\n\ndef racines(a, b, c):\n    delta = b**2 - 4*a*c\n    ...\n', tests: [['racines(1, -3, 2)', [1.0, 2.0]], ['racines(1, 2, 1)', [-1.0]], ['racines(1, 0, 1)', []], ['racines(2, 0, -8)', [-2.0, 2.0]]], s: 'from math import sqrt\n\ndef racines(a, b, c):\n    delta = b**2 - 4*a*c\n    if delta < 0:\n        return []\n    if delta == 0:\n        return [-b / (2*a)]\n    x1 = (-b - sqrt(delta)) / (2*a)\n    x2 = (-b + sqrt(delta)) / (2*a)\n    return sorted([x1, x2])' },
    { n: '1re', t: 'Terme d\'une suite', e: 'On définit $u_0 = 2$ et $u_{n+1} = 0{,}5\\,u_n + 3$. Écris <code>terme(n)</code> qui renvoie $u_n$.', c: 'def terme(n):\n    u = 2\n    for k in range(n):\n        ...\n    return u\n', tests: [['terme(0)', 2], ['terme(1)', 4.0], ['terme(2)', 5.0], ['terme(10)', 5.99609375]], s: 'def terme(n):\n    u = 2\n    for k in range(n):\n        u = 0.5 * u + 3\n    return u' },
    { n: '1re', t: 'Algorithme de seuil', e: 'Avec la même suite, écris <code>seuil(S)</code> qui renvoie le plus petit entier $n$ tel que $u_n > S$ (on suppose $S < 6$). Utilise une boucle <code>while</code>.', c: 'def seuil(S):\n    n = 0\n    u = 2\n    while ...:\n        ...\n    return n\n', tests: [['seuil(3)', 1], ['seuil(5)', 3], ['seuil(5.9)', 6]], s: 'def seuil(S):\n    n = 0\n    u = 2\n    while u <= S:\n        u = 0.5 * u + 3\n        n = n + 1\n    return n' },
    { n: '1re', t: 'PGCD (algorithme d\'Euclide)', e: 'Écris <code>pgcd(a, b)</code> en utilisant l\'algorithme d\'Euclide : tant que $b \\neq 0$, on remplace $(a, b)$ par $(b, a \\bmod b)$.', c: 'def pgcd(a, b):\n    while b != 0:\n        ...\n    return a\n', tests: [['pgcd(12, 18)', 6], ['pgcd(17, 5)', 1], ['pgcd(100, 75)', 25]], s: 'def pgcd(a, b):\n    while b != 0:\n        a, b = b, a % b\n    return a' },
    { n: 'Tle', t: 'Factorielle', e: 'Écris <code>factorielle(n)</code> qui renvoie $n! = 1 \\times 2 \\times \\dots \\times n$ (avec $0! = 1$).', c: 'def factorielle(n):\n    ...\n', tests: [['factorielle(0)', 1], ['factorielle(1)', 1], ['factorielle(5)', 120], ['factorielle(10)', 3628800]], s: 'def factorielle(n):\n    p = 1\n    for k in range(2, n + 1):\n        p = p * k\n    return p' },
    { n: 'Tle', t: 'Dichotomie', e: 'Écris <code>racine2(e)</code> qui renvoie une valeur approchée de $\\sqrt{2}$ à $e$ près, par dichotomie sur $[1 ; 2]$ pour la fonction $x \\mapsto x^2 - 2$.', c: 'def racine2(e):\n    a, b = 1, 2\n    while b - a > e:\n        m = (a + b) / 2\n        ...\n    return (a + b) / 2\n', tests: [['round(racine2(0.0001), 3)', 1.414], ['abs(racine2(0.000001) - 2 ** 0.5) < 0.000001', true]], s: 'def racine2(e):\n    a, b = 1, 2\n    while b - a > e:\n        m = (a + b) / 2\n        if m * m < 2:\n            a = m\n        else:\n            b = m\n    return (a + b) / 2' },
    { n: 'Tle', t: 'Loi binomiale', e: 'Écris <code>proba_binom(n, p, k)</code> qui renvoie $P(X = k)$ pour $X$ suivant la loi binomiale $\\mathcal{B}(n, p)$. Tu peux utiliser <code>from math import comb</code>.', c: 'from math import comb\n\ndef proba_binom(n, p, k):\n    ...\n', tests: [['round(proba_binom(10, 0.5, 5), 4)', 0.2461], ['proba_binom(3, 0.5, 0)', 0.125], ['round(proba_binom(20, 0.3, 6), 4)', 0.1916]], s: 'from math import comb\n\ndef proba_binom(n, p, k):\n    return comb(n, k) * p**k * (1 - p)**(n - k)' }
];
const PY_SAMPLES = [
    ['👋 Bonjour', 'prenom = input("Comment t\'appelles-tu ? ")\nprint("Bonjour", prenom, "!")', 'Léa'],
    ['✖️ Table de multiplication', 'n = 7\nfor k in range(1, 11):\n    print(n, "x", k, "=", n * k)', ''],
    ['🎯 Deviner un nombre', 'from random import randint\nsecret = randint(1, 100)\nprint("(Pour l\'exemple, le nombre secret est", secret, ")")\nessais = 0\nwhile True:\n    x = int(input("Ton essai : "))\n    essais += 1\n    if x < secret:\n        print("Plus grand !")\n    elif x > secret:\n        print("Plus petit !")\n    else:\n        print("Bravo, trouvé en", essais, "essais")\n        break', '50\n25\n75\n12\n37\n62\n87\n6\n18\n31\n43\n56\n68\n81\n93\n3\n9\n15\n21\n28\n34\n40\n46\n53\n59\n65\n71\n78\n84\n90\n96\n1\n2\n4\n5\n7\n8\n10\n11\n13\n14\n16\n17\n19\n20\n22\n23\n24\n26\n27\n29\n30\n32\n33\n35\n36\n38\n39\n41\n42\n44\n45\n47\n48\n49\n51\n52\n54\n55\n57\n58\n60\n61\n63\n64\n66\n67\n69\n70\n72\n73\n74\n76\n77\n79\n80\n82\n83\n85\n86\n88\n89\n91\n92\n94\n95\n97\n98\n99\n100'],
    ['🔢 Diviseurs d\'un nombre', 'n = 360\ndiviseurs = [d for d in range(1, n + 1) if n % d == 0]\nprint("Diviseurs de", n, ":", diviseurs)\nprint("Il y en a", len(diviseurs))', ''],
    ['🎲 Simulation de dés', 'from random import randint\nN = 10000\neffectifs = [0] * 7\nfor _ in range(N):\n    effectifs[randint(1, 6)] += 1\nfor face in range(1, 7):\n    print(face, ":", round(effectifs[face] / N, 3))', ''],
    ['🌀 Suite de Syracuse', 'n = 27\netapes = 0\nmaxi = n\nwhile n != 1:\n    n = n // 2 if n % 2 == 0 else 3 * n + 1\n    maxi = max(maxi, n)\n    etapes += 1\nprint("Temps de vol :", etapes, "; altitude maximale :", maxi)', '']
];
const pyStore = { get: k => { try { return localStorage.getItem('py:' + k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem('py:' + k, v); } catch (e) { /* stockage indisponible */ } } };

function initPython() {
    if (!PY.ready) {
        PY.ready = true;
        $('py-ex').innerHTML = '<option value="">✍️ Programme libre</option>' + ['2nde', '1re', 'Tle'].map(n => `<optgroup label="Exercices ${n}">` + PY_EXERCISES.map((e, i) => e.n === n ? `<option value="${i}">${escapeHTML(e.t)}</option>` : '').join('') + '</optgroup>').join('');
        $('py-samples').innerHTML = PY_SAMPLES.map((s, i) => `<button class="tracer-chip" onclick="pySample(${i})">${s[0]}</button>`).join('');
        const ta = $('py-code');
        ta.addEventListener('input', () => { pyLines(); pyStore.set(PY.ex === null ? 'libre' : 'ex' + PY.ex, ta.value); });
        ta.addEventListener('scroll', () => { $('py-lines').scrollTop = ta.scrollTop; });
        ta.addEventListener('keydown', e => {
            if (e.key === 'Tab') { e.preventDefault(); pyInsert('    '); }
            else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); pyRun(); }
            else if (e.key === 'Enter') {
                // indentation automatique (et un niveau de plus après « : »)
                const s = ta.value.slice(0, ta.selectionStart), line = s.slice(s.lastIndexOf('\n') + 1);
                const ind = line.match(/^\s*/)[0] + (/:\s*$/.test(line) ? '    ' : '');
                e.preventDefault(); pyInsert('\n' + ind);
            }
        });
        const saved = pyStore.get('libre');
        ta.value = saved || PY_SAMPLES[1][1];
    }
    pyLines();
}
function pyInsert(txt) {
    const ta = $('py-code'), a = ta.selectionStart, b = ta.selectionEnd;
    ta.value = ta.value.slice(0, a) + txt + ta.value.slice(b);
    ta.selectionStart = ta.selectionEnd = a + txt.length;
    ta.dispatchEvent(new Event('input'));
}
function pyLines() { const n = $('py-code').value.split('\n').length; $('py-lines').textContent = Array.from({ length: n }, (_, i) => i + 1).join('\n'); }
function pySample(i) { pyChoose(''); $('py-ex').value = ''; $('py-code').value = PY_SAMPLES[i][1]; $('py-inputs').value = PY_SAMPLES[i][2]; if (PY_SAMPLES[i][2]) $('py-in-box').open = true; pyLines(); pyStore.set('libre', PY_SAMPLES[i][1]); }
function pyChoose(v) {
    PY.ex = v === '' ? null : +v;
    const box = $('py-enonce'), ex = PY.ex === null ? null : PY_EXERCISES[PY.ex];
    $('py-check').hidden = !ex; $('py-sol').hidden = !ex; $('py-tests').innerHTML = '';
    if (!ex) { box.hidden = true; $('py-code').value = pyStore.get('libre') || ''; pyLines(); return; }
    box.hidden = false;
    box.innerHTML = `<span class="py-niv">${ex.n}</span> <strong>${escapeHTML(ex.t)}</strong><p>${ex.e}</p><p class="ly-help">Clique sur « Vérifier » : ta fonction sera testée sur ${ex.tests.length} exemples.</p>`;
    typeset(box);
    $('py-code').value = pyStore.get('ex' + PY.ex) || ex.c; pyLines();
}
function pyShowSolution() {
    const ex = PY_EXERCISES[PY.ex]; if (!ex) return;
    if (!confirmSoft('Afficher une solution ? Essaie d\'abord par toi-même 😉')) return;
    $('py-code').value = ex.s; pyLines(); pyStore.set('ex' + PY.ex, ex.s);
}
// Confirmation sans boîte de dialogue bloquante : premier clic = avertissement, second clic = action
function confirmSoft(msg) {
    const b = $('py-sol');
    if (b.dataset.armed) { delete b.dataset.armed; b.textContent = '💡 Solution'; return true; }
    b.dataset.armed = '1'; b.textContent = '💡 Clique encore pour voir'; $('py-status').textContent = msg;
    setTimeout(() => { if (b.dataset.armed) { delete b.dataset.armed; b.textContent = '💡 Solution'; } }, 4000);
    return false;
}
function pyWorker() {
    if (PY.worker) return PY.worker;
    const w = new Worker(URL.createObjectURL(new Blob([PY_WORKER], { type: 'text/javascript' })));
    w.onmessage = e => {
        const m = e.data, out = $('py-out');
        if (m.t === 'ready') { PY.loaded = true; $('py-status').textContent = '▶ Exécution…'; }
        else if (m.t === 'out') { out.append(document.createTextNode(m.s + '\n')); out.scrollTop = out.scrollHeight; }
        else if (m.t === 'err') { const sp = document.createElement('span'); sp.className = 'py-err'; sp.textContent = m.s + '\n'; out.append(sp); }
        else if (m.t === 'done') pyDone(m);
    };
    w.onerror = () => pyDone({ error: 'Python n\'a pas pu démarrer (connexion internet nécessaire la première fois).', fatal: true });
    return (PY.worker = w);
}
function pyRun(withTests = false) {
    if (PY.busy) return;
    const ex = PY.ex === null ? null : PY_EXERCISES[PY.ex];
    PY.busy = true; $('py-run').disabled = true; $('py-check').disabled = true; $('py-stop').hidden = false;
    $('py-out').textContent = ''; $('py-tests').innerHTML = '';
    $('py-status').textContent = PY.loaded ? '▶ Exécution…' : '⏳ Chargement de Python (environ 10 Mo, seulement la première fois)…';
    const inputs = $('py-inputs').value.split('\n').filter((l, i, arr) => l !== '' || i < arr.length - 1);
    pyWorker().postMessage({ code: $('py-code').value, inputs, tests: withTests && ex ? ex.tests : null });
    clearTimeout(PY.timer);
    // 10 s de calcul maximum une fois Python chargé (90 s pour le premier chargement)
    const arm = () => { PY.timer = setTimeout(() => { if (!PY.loaded) return arm(); pyStop('⏹ Arrêté au bout de 10 s : boucle infinie ? (vérifie la condition de ton while)'); }, PY.loaded ? 10000 : 90000); };
    arm();
}
function pyStop(msg = '⏹ Programme arrêté.') {
    if (PY.worker) { PY.worker.terminate(); PY.worker = null; PY.loaded = false; }
    const sp = document.createElement('span'); sp.className = 'py-err'; sp.textContent = msg + '\n'; $('py-out').append(sp);
    pyDone({ stopped: true });
}
// Messages d'erreur Python allégés, avec un conseil en français
function pyCleanError(msg) {
    const lines = String(msg).split('\n');
    let i = lines.findIndex(l => l.includes('File "<exec>"') && l.includes('<module>'));
    if (i < 0) i = lines.findIndex(l => l.includes('File "<exec>"'));
    // on garde la ligne du programme de l'élève et le message final (pas les rouages internes)
    const kept = (i >= 0 ? lines.slice(i) : lines.slice(-3)).filter((l, k, arr) => !/in _input|in __|print\(v\)|v = next\(it\)|raise EOFError/.test(l) && !(k > 0 && /^\s/.test(l) && /in _input/.test(arr[k - 1])));
    let txt = kept.join('\n').replace(/File "<exec>", line (\d+)/g, 'Ligne $1').trim();
    const last = lines.filter(Boolean).pop() || '';
    const tips = [
        [/^SyntaxError/, 'Erreur de syntaxe : vérifie les « : » à la fin des if/for/while/def, les parenthèses et les guillemets.'],
        [/^IndentationError/, 'Erreur d\'indentation : les lignes d\'un même bloc doivent avoir le même décalage (4 espaces).'],
        [/^NameError/, 'Un nom n\'est pas défini : faute de frappe, variable utilisée avant d\'être créée, ou import oublié ?'],
        [/^TypeError/, 'Types incompatibles : par exemple un texte + un nombre. input() renvoie du texte : utilise int(...) ou float(...).'],
        [/^ZeroDivisionError/, 'Division par zéro !'],
        [/^IndexError/, 'Indice hors de la liste : les indices vont de 0 à len(L) − 1.'],
        [/^ValueError/, 'Valeur incorrecte : par exemple int("bonjour").'],
        [/^EOFError/, 'Il manque des valeurs pour input() : ajoute-les dans « Entrées », une par ligne.'],
        [/^RecursionError/, 'Trop d\'appels récursifs : la fonction s\'appelle sans fin ?']
    ];
    const tip = tips.find(([re]) => re.test(last));
    return { txt, tip: tip ? tip[1] : '' };
}
function pyDone(m) {
    clearTimeout(PY.timer);
    PY.busy = false; $('py-run').disabled = false; $('py-check').disabled = false; $('py-stop').hidden = true;
    if (m.stopped) { $('py-status').textContent = ''; return; }
    const out = $('py-out');
    if (m.error) {
        const { txt, tip } = pyCleanError(m.error);
        const sp = document.createElement('span'); sp.className = 'py-err'; sp.textContent = txt + '\n' + (tip ? '💡 ' + tip + '\n' : ''); out.append(sp);
        $('py-status').textContent = m.fatal ? '⚠️ Python indisponible' : '❌ Erreur';
        if (m.fatal && PY.worker) { PY.worker.terminate(); PY.worker = null; }
    } else $('py-status').textContent = '✅ Terminé';
    if (m.results) {
        const ok = m.results.filter(r => r[1]).length, all = m.results.length;
        $('py-tests').innerHTML = `<div class="py-score ${ok === all ? 'ok' : ''}">${ok === all ? '🎉 Bravo, tous les tests sont réussis !' : `${ok} test${ok > 1 ? 's' : ''} réussi${ok > 1 ? 's' : ''} sur ${all}`}</div>` +
            m.results.map(([call, good, got, exp]) => `<div class="py-test ${good ? 'ok' : 'ko'}"><code>${escapeHTML(call)}</code> ${good ? '✔' : `✘ obtenu <code>${escapeHTML(got)}</code>, attendu <code>${escapeHTML(exp)}</code>`}</div>`).join('');
        if (ok === all && typeof confetti === 'function') confetti({ particleCount: 80, spread: 70, origin: { y: 0.7 } });
    }
}

/* =============================================================================
   C. GÉOMÉTRIE DYNAMIQUE (collège) : points déplaçables, constructions, mesures
   Unité : 1 carreau = 1 cm. Les objets dépendants sont recalculés à chaque mouvement.
   ============================================================================= */
const GEO = { objs: [], mode: 'move', sel: [], drag: null, snap: true, W: 16, H: 10.5, ready: false, names: 0, preset: 'pyth' };
const GEO_COL = { seg: '#2d2d3a', line: '#1c7ed6', circle: '#2b8a3e', med: '#e8590c', par: '#ae3ec9' };
function geoName() { const n = GEO.names++; return String.fromCharCode(65 + (n % 26)) + (n >= 26 ? Math.floor(n / 26) : ''); }
const geoGet = id => GEO.objs.find(o => o.id === id);
// Position d'un point (libre ou construit)
function geoPos(o) {
    if (!o) return null;
    switch (o.type) {
        case 'pt': return [o.x, o.y];
        case 'mid': { const a = geoPos(geoGet(o.a)), b = geoPos(geoGet(o.b)); return a && b && [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; }
        case 'onseg': { const a = geoPos(geoGet(o.a)), b = geoPos(geoGet(o.b)); const t = o.link ? geoGet(o.link).t : o.t; return a && b && [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]; }
        case 'circum': {
            const [A, B, C] = [o.a, o.b, o.c].map(id => geoPos(geoGet(id))); if (!A || !B || !C) return null;
            const d = 2 * (A[0] * (B[1] - C[1]) + B[0] * (C[1] - A[1]) + C[0] * (A[1] - B[1])); if (Math.abs(d) < 1e-9) return null;
            const s = p => p[0] * p[0] + p[1] * p[1];
            return [(s(A) * (B[1] - C[1]) + s(B) * (C[1] - A[1]) + s(C) * (A[1] - B[1])) / d, (s(A) * (C[0] - B[0]) + s(B) * (A[0] - C[0]) + s(C) * (B[0] - A[0])) / d];
        }
    }
    return null;
}
const geoIsPt = o => ['pt', 'mid', 'onseg', 'circum'].includes(o.type);
const gDist = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
let GEO_ID = 1;
function geoAdd(o) { o.id = GEO_ID++; if (geoIsPt(o) && !o.name) o.name = geoName(); GEO.objs.push(o); return o.id; }

function geoPreset(kind) {
    GEO.objs = []; GEO.names = 0; GEO.sel = []; GEO.preset = kind;
    document.querySelectorAll('.geo-preset').forEach(b => b.classList.toggle('active', b.dataset.p === kind));
    if (kind === 'pyth') {
        const A = geoAdd({ type: 'pt', x: 3, y: 2 }), B = geoAdd({ type: 'pt', x: 11, y: 2 }), C = geoAdd({ type: 'pt', x: 3, y: 8 });
        [[A, B], [B, C], [C, A]].forEach(([a, b]) => geoAdd({ type: 'seg', a, b }));
        GEO.tri = [A, B, C];
    } else if (kind === 'thales') {
        const A = geoAdd({ type: 'pt', x: 2, y: 8.5 }), B = geoAdd({ type: 'pt', x: 7, y: 1.5 }), C = geoAdd({ type: 'pt', x: 14, y: 3 });
        const M = geoAdd({ type: 'onseg', a: A, b: B, t: 0.4, name: 'M' }), Nn = geoAdd({ type: 'onseg', a: A, b: C, link: M, name: 'N' });
        [[A, B], [A, C], [B, C]].forEach(([a, b]) => geoAdd({ type: 'seg', a, b }));
        geoAdd({ type: 'seg', a: M, b: Nn, col: GEO_COL.par });
        GEO.tri = null; GEO.thales = { A, B, C, M, N: Nn };
    } else if (kind === 'circ') {
        const A = geoAdd({ type: 'pt', x: 4, y: 2 }), B = geoAdd({ type: 'pt', x: 12, y: 3 }), C = geoAdd({ type: 'pt', x: 7, y: 8.5 });
        [[A, B], [B, C], [C, A]].forEach(([a, b]) => geoAdd({ type: 'seg', a, b }));
        [[A, B], [B, C], [C, A]].forEach(([a, b]) => geoAdd({ type: 'med', a, b }));
        const O = geoAdd({ type: 'circum', a: A, b: B, c: C, name: 'O' });
        geoAdd({ type: 'circle', c: O, p: A });
        GEO.tri = [A, B, C]; GEO.circ = O;
    } else GEO.tri = null;
    if (kind !== 'thales') GEO.thales = null;
    if (kind !== 'circ') GEO.circ = null;
    GEO.names = Math.max(GEO.names, GEO.objs.filter(geoIsPt).length);
    geoRender();
}
function initGeo() {
    if (!GEO.ready) {
        GEO.ready = true;
        const svg = $('geo-svg');
        svg.style.touchAction = 'none';
        const pos = e => { const p = svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY; const q = p.matrixTransform(svg.getScreenCTM().inverse()); return [q.x / 40, GEO.H - q.y / 40]; };
        const snapped = ([x, y]) => (GEO.snap ? [Math.round(x * 2) / 2, Math.round(y * 2) / 2] : [x, y]).map((v, i) => Math.max(0, Math.min(i ? GEO.H : GEO.W, v)));
        // rayon de prise : au moins 14 px à l'écran (doigt sur téléphone)
        const grab = () => Math.max(0.4, 14 / (40 * svg.getBoundingClientRect().width / 640));
        const hitPt = p => GEO.objs.filter(geoIsPt).find(o => { const q = geoPos(o); return q && gDist(p, q) < grab(); });
        const hitObj = p => GEO.objs.find(o => {
            if (o.type === 'seg' || o.type === 'line' || o.type === 'med') {
                let a = geoPos(geoGet(o.a)), b = geoPos(geoGet(o.b)); if (!a || !b) return false;
                if (o.type === 'med') { const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], d = [-(b[1] - a[1]), b[0] - a[0]]; a = m; b = [m[0] + d[0], m[1] + d[1]]; }
                const L2 = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2; if (!L2) return false;
                let t = ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / L2; if (o.type === 'seg') t = Math.max(0, Math.min(1, t));
                return gDist(p, [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]) < 0.2;
            }
            if (o.type === 'circle') { const c = geoPos(geoGet(o.c)), q = geoPos(geoGet(o.p)); return c && q && Math.abs(gDist(p, c) - gDist(c, q)) < 0.2; }
            return false;
        });
        svg.addEventListener('pointerdown', e => {
            const p = pos(e), hp = hitPt(p);
            if (GEO.mode === 'move') {
                if (hp && (hp.type === 'pt' || hp.type === 'onseg') && !hp.link) { GEO.drag = hp; svg.setPointerCapture(e.pointerId); }
                return;
            }
            if (GEO.mode === 'erase') {
                const victim = hp || hitObj(p);
                if (victim) geoErase(victim.id);
                return geoRender();
            }
            let id = hp ? hp.id : null;
            if (!id) { const [x, y] = snapped(p); id = geoAdd({ type: 'pt', x, y }); }
            if (GEO.mode === 'point') { GEO.sel = []; return geoRender(); }
            if (!GEO.sel.includes(id)) GEO.sel.push(id);
            if (GEO.sel.length === 2) {
                const [a, b] = GEO.sel;
                if (GEO.mode === 'seg') geoAdd({ type: 'seg', a, b });
                if (GEO.mode === 'line') geoAdd({ type: 'line', a, b });
                if (GEO.mode === 'circle') geoAdd({ type: 'circle', c: a, p: b });
                if (GEO.mode === 'mid') geoAdd({ type: 'mid', a, b });
                if (GEO.mode === 'med') geoAdd({ type: 'med', a, b });
                GEO.sel = [];
            }
            geoRender();
        });
        svg.addEventListener('pointermove', e => {
            const p = pos(e);
            $('geo-coords').textContent = `(${mFmt(snapped(p)[0], 1)} ; ${mFmt(snapped(p)[1], 1)})`;
            if (!GEO.drag) { svg.style.cursor = GEO.mode === 'move' && hitPt(p) ? 'grab' : GEO.mode === 'erase' ? 'not-allowed' : 'crosshair'; return; }
            svg.style.cursor = 'grabbing';
            const o = GEO.drag;
            if (o.type === 'pt') { const [x, y] = snapped(p); o.x = x; o.y = y; }
            else { // point sur un segment : on projette
                const a = geoPos(geoGet(o.a)), b = geoPos(geoGet(o.b)), L2 = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2;
                let t = ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / L2; t = Math.max(0.05, Math.min(0.95, t));
                if (GEO.snap) t = Math.round(t * 20) / 20;
                o.t = t;
            }
            geoRender(false);
        });
        const end = () => { if (GEO.drag) { GEO.drag = null; geoRender(); } };
        svg.addEventListener('pointerup', end); svg.addEventListener('pointercancel', end);
        geoPreset('pyth');
    } else geoRender();
}
function geoErase(id) {
    const gone = new Set([id]);
    let changed = true;
    while (changed) { changed = false; GEO.objs.forEach(o => { if (!gone.has(o.id) && [o.a, o.b, o.c, o.p, o.link].some(r => gone.has(r))) { gone.add(o.id); changed = true; } }); }
    GEO.objs = GEO.objs.filter(o => !gone.has(o.id));
    if (GEO.tri && GEO.tri.some(t => gone.has(t))) GEO.tri = null;
    if (GEO.thales && Object.values(GEO.thales).some(t => gone.has(t))) GEO.thales = null;
}
function geoMode(m) {
    GEO.mode = m; GEO.sel = [];
    document.querySelectorAll('.geo-mode').forEach(b => b.classList.toggle('active', b.dataset.m === m));
    const help = { move: 'Fais glisser les points libres (violets) : toute la figure suit.', point: 'Clique pour placer un point.', seg: 'Clique sur deux points (ou deux endroits) pour tracer un segment.', line: 'Clique sur deux points pour tracer une droite.', circle: 'Clique sur le centre, puis sur un point du cercle.', mid: 'Clique sur deux points : leur milieu est construit.', med: 'Clique sur deux points : la médiatrice du segment est tracée.', erase: 'Clique sur un objet pour l\'effacer (et ce qui en dépend).' }[m];
    $('geo-help').textContent = help;
    geoRender();
}
function geoRender(full = true) {
    const svg = $('geo-svg'); if (!svg) return;
    const S = 40, H = GEO.H, P = ([x, y]) => [x * S, (H - y) * S];
    let g = '';
    for (let x = 0; x <= GEO.W; x++) g += `<line x1="${x * S}" y1="0" x2="${x * S}" y2="${H * S}" stroke="${x % 5 ? '#eef0f6' : '#dfe3ee'}"/>`;
    for (let y = 0; y <= H; y += 0.5) if (Number.isInteger(y)) g += `<line x1="0" y1="${(H - y) * S}" x2="${GEO.W * S}" y2="${(H - y) * S}" stroke="${y % 5 ? '#eef0f6' : '#dfe3ee'}"/>`;
    const lines = [], pts = [];
    GEO.objs.forEach(o => {
        if (o.type === 'seg' || o.type === 'line') {
            const a = geoPos(geoGet(o.a)), b = geoPos(geoGet(o.b)); if (!a || !b) return;
            let [x1, y1] = P(a), [x2, y2] = P(b);
            if (o.type === 'line') { const dx = x2 - x1, dy = y2 - y1, k = 50; x1 -= dx * k; y1 -= dy * k; x2 += dx * k; y2 += dy * k; }
            lines.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${o.col || (o.type === 'line' ? GEO_COL.line : GEO_COL.seg)}" stroke-width="2.2"/>`);
            if (o.type === 'seg') {
                const L = gDist(a, b), [mx, my] = P([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]);
                const nx = -(b[1] - a[1]) / (L || 1), ny = (b[0] - a[0]) / (L || 1);
                lines.push(`<text x="${mx + nx * 14}" y="${my - ny * 14 + 4}" class="geo-len" text-anchor="middle">${mFmt(L, 2)}</text>`);
            }
        } else if (o.type === 'med') {
            const a = geoPos(geoGet(o.a)), b = geoPos(geoGet(o.b)); if (!a || !b) return;
            const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], d = [-(b[1] - a[1]), b[0] - a[0]];
            const [x1, y1] = P([m[0] - 50 * d[0], m[1] - 50 * d[1]]), [x2, y2] = P([m[0] + 50 * d[0], m[1] + 50 * d[1]]);
            lines.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${GEO_COL.med}" stroke-width="1.6" stroke-dasharray="7 5"/>`);
            // codage : angle droit et segments égaux
            const [px, py] = P(m), ux = (b[0] - a[0]) / gDist(a, b), uy = (b[1] - a[1]) / gDist(a, b), s = 9;
            lines.push(`<path d="M${px + ux * s * S / 40} ${py - uy * s} l${-uy * s} ${-ux * s} l${-ux * s} ${uy * s}" fill="none" stroke="${GEO_COL.med}" stroke-width="1.3"/>`);
        } else if (o.type === 'circle') {
            const c = geoPos(geoGet(o.c)), p = geoPos(geoGet(o.p)); if (!c || !p) return;
            const [cx, cy] = P(c);
            lines.push(`<circle cx="${cx}" cy="${cy}" r="${gDist(c, p) * S}" fill="none" stroke="${GEO_COL.circle}" stroke-width="2"/>`);
        }
    });
    // angle droit dans le triangle
    if (GEO.tri) {
        const T = GEO.tri.map(id => geoPos(geoGet(id)));
        T.forEach((V, i) => {
            const U = T[(i + 1) % 3], W = T[(i + 2) % 3];
            const ang = Math.acos(Math.max(-1, Math.min(1, ((U[0] - V[0]) * (W[0] - V[0]) + (U[1] - V[1]) * (W[1] - V[1])) / (gDist(U, V) * gDist(W, V)))));
            if (Math.abs(ang - Math.PI / 2) < 0.004) {
                const u = [(U[0] - V[0]) / gDist(U, V) * 0.45, (U[1] - V[1]) / gDist(U, V) * 0.45], w = [(W[0] - V[0]) / gDist(W, V) * 0.45, (W[1] - V[1]) / gDist(W, V) * 0.45];
                const a = P([V[0] + u[0], V[1] + u[1]]), b = P([V[0] + u[0] + w[0], V[1] + u[1] + w[1]]), c = P([V[0] + w[0], V[1] + w[1]]);
                lines.push(`<path d="M${a[0]} ${a[1]} L${b[0]} ${b[1]} L${c[0]} ${c[1]}" fill="none" stroke="#c92a2a" stroke-width="1.6"/>`);
            }
        });
    }
    GEO.objs.filter(geoIsPt).forEach(o => {
        const q = geoPos(o); if (!q) return;
        const [x, y] = P(q), free = o.type === 'pt' || (o.type === 'onseg' && !o.link), sel = GEO.sel.includes(o.id);
        pts.push(`<circle cx="${x}" cy="${y}" r="${free ? 6.5 : 5}" fill="${sel ? '#2b8a3e' : free ? '#8459cf' : '#fff'}" stroke="${free ? '#fff' : '#555'}" stroke-width="2"/>`);
        pts.push(`<text x="${x + 9}" y="${y - 9}" class="geo-name">${o.name}</text>`);
    });
    svg.innerHTML = g + lines.join('') + pts.join('');
    geoInfo(); void full;
}
function geoInfo() {
    const box = $('geo-info'); let h = '';
    const nm = id => geoGet(id).name, d = (i, j) => gDist(geoPos(geoGet(i)), geoPos(geoGet(j)));
    if (GEO.tri) {
        const [A, B, C] = GEO.tri, n = [nm(A), nm(B), nm(C)];
        const sides = [[n[1] + n[2], d(B, C), n[0]], [n[0] + n[2], d(A, C), n[1]], [n[0] + n[1], d(A, B), n[2]]].sort((u, v) => v[1] - u[1]);
        const [big, s1, s2] = sides, L = big[1] ** 2, R = s1[1] ** 2 + s2[1] ** 2;
        const ang = (P, Q, Rr) => { const a = geoPos(geoGet(P)), b = geoPos(geoGet(Q)), c = geoPos(geoGet(Rr)); return Math.acos(Math.max(-1, Math.min(1, ((b[0] - a[0]) * (c[0] - a[0]) + (b[1] - a[1]) * (c[1] - a[1])) / (gDist(a, b) * gDist(a, c))))) * 180 / Math.PI; };
        const angs = [ang(A, B, C), ang(B, A, C), ang(C, A, B)];
        const right = Math.abs(L - R) < 1e-6 * Math.max(1, L);
        h += `<h4>Triangle ${n.join('')}</h4><p class="geo-meas">${sides.map(s => `${s[0]} = ${mFmt(s[1], 2)}`).join(' ; ')}<br>Angles : ${n.map((x, i) => `${x} ≈ ${mFmt(angs[i], 1)}°`).join(' ; ')} <small>(somme : 180°)</small></p>`;
        h += `<div class="geo-pyth ${right ? 'ok' : ''}"><strong>Pythagore</strong> — plus grand côté : [${big[0]}]<br>
            $${big[0]}^2 = ${mTex(L, 2)}$ et $${s1[0]}^2 + ${s2[0]}^2 = ${mTex(s1[1] ** 2, 2)} + ${mTex(s2[1] ** 2, 2)} = ${mTex(R, 2)}$<br>
            ${right ? `✅ Égalité : d'après la <strong>réciproque</strong> du théorème de Pythagore, le triangle est <strong>rectangle en ${big[2]}</strong>.` : `❌ Pas d'égalité : d'après la <strong>contraposée</strong> du théorème de Pythagore, le triangle n'est pas rectangle.`}</div>
            <p class="ly-help">Astuce : avec l'aimant, place les sommets sur des nœuds pour obtenir 3 – 4 – 5, 6 – 8 – 10…</p>`;
    }
    if (GEO.thales) {
        const t = GEO.thales, k1 = d(t.A, t.M) / d(t.A, t.B), k2 = d(t.A, t.N) / d(t.A, t.C), k3 = d(t.M, t.N) / d(t.B, t.C);
        h += `<h4>Théorème de Thalès</h4><p>Les points A, M, B et A, N, C sont alignés et $(MN) \\parallel (BC)$, donc :</p>
            <p class="geo-thales">$\\dfrac{AM}{AB} = \\dfrac{${mTex(d(t.A, t.M), 2)}}{${mTex(d(t.A, t.B), 2)}} \\approx ${mTex(k1, 3)}$ &nbsp; $\\dfrac{AN}{AC} = \\dfrac{${mTex(d(t.A, t.N), 2)}}{${mTex(d(t.A, t.C), 2)}} \\approx ${mTex(k2, 3)}$ &nbsp; $\\dfrac{MN}{BC} = \\dfrac{${mTex(d(t.M, t.N), 2)}}{${mTex(d(t.B, t.C), 2)}} \\approx ${mTex(k3, 3)}$</p>
            <p class="ly-help">Fais glisser M sur [AB] ou déplace A, B, C : les trois rapports restent égaux.</p>`;
    }
    if (GEO.circ && geoPos(geoGet(GEO.circ))) {
        const O = GEO.circ, [A, B, C] = GEO.tri || [];
        if (A) h += `<h4>Cercle circonscrit</h4><p>Les trois médiatrices se coupent en un point O, à égale distance des sommets :<br>OA ≈ ${mFmt(d(O, A), 2)} ; OB ≈ ${mFmt(d(O, B), 2)} ; OC ≈ ${mFmt(d(O, C), 2)}</p><p class="ly-help">Si le triangle est rectangle, O est le milieu de l'hypoténuse !</p>`;
    }
    const segs = GEO.objs.filter(o => o.type === 'seg' && !(GEO.tri && [o.a, o.b].every(v => GEO.tri.includes(v))) && !GEO.thales);
    if (segs.length) h += `<h4>Longueurs</h4><p>${segs.map(o => `${nm(o.a)}${nm(o.b)} = ${mFmt(d(o.a, o.b), 2)}`).join(' ; ')}</p>`;
    if (!h) h = '<p class="ly-help">Construis une figure : les mesures apparaîtront ici.</p>';
    clearTimeout(GEO.tm);
    const apply = () => { box.innerHTML = h; typeset(box); };
    if (GEO.drag) GEO.tm = setTimeout(apply, 120); else apply();
}

/* =============================================================================
   D. SUITES : termes, nuage de points, toile d'araignée, seuil
   ============================================================================= */
const SU = { ready: false, kind: 'rec' };
const SU_EX = [['rec', '0,5u+3', '2'], ['rec', '1,05u', '100'], ['rec', 'u+4', '1'], ['rec', 'sqrt(u+6)', '0'], ['rec', '2u-1', '2'], ['exp', '3n+2', ''], ['exp', '1/n', ''], ['exp', '(-1)^n/n', ''], ['exp', 'n^2-5n', '']];
function initSuites() {
    if (!SU.ready) {
        SU.ready = true;
        $('su-examples').innerHTML = SU_EX.map(([k, f, u0], i) => `<button class="tracer-chip" onclick="suEx(${i})">${k === 'rec' ? `u<sub>n+1</sub> = ${f}${u0 ? ` ; u<sub>0</sub> = ${u0}` : ''}` : `u<sub>n</sub> = ${f}`}</button>`).join('');
        ['su-f', 'su-u0', 'su-n', 'su-s'].forEach(id => $(id).addEventListener('keydown', e => { if (e.key === 'Enter') suRun(); }));
        suKind('rec'); $('su-f').value = '0,5u+3'; $('su-u0').value = '2';
    }
    suRun();
}
function suEx(i) { const [k, f, u0] = SU_EX[i]; suKind(k); $('su-f').value = f; if (u0) $('su-u0').value = u0; suRun(); }
function suKind(k) {
    SU.kind = k;
    document.querySelectorAll('.su-kind').forEach(b => b.classList.toggle('active', b.dataset.k === k));
    $('su-f-label').innerHTML = k === 'rec' ? 'u<sub>n+1</sub> = f(u<sub>n</sub>) =' : 'u<sub>n</sub> =';
    $('su-u0-wrap').hidden = k !== 'rec';
    $('su-f').placeholder = k === 'rec' ? 'ex. 0,5u + 3' : 'ex. 3n + 2';
}
function suRun() {
    const box = $('su-result'), msg = $('su-msg'); msg.textContent = '';
    const N = Math.max(2, Math.min(200, parseInt($('su-n').value, 10) || 15));
    let tree, u = [], start = 0;
    try {
        if (SU.kind === 'rec') {
            tree = mParse($('su-f').value.replace(/u_?\{?n\}?/g, 'u'), 'u');
            const u0 = parseFloat(String($('su-u0').value).replace(',', '.'));
            if (!isFinite(u0)) throw 'Indique la valeur de u0.';
            u = [u0]; for (let k = 1; k <= N; k++) u.push(mEval(tree, u[k - 1]));
        } else {
            tree = mParse($('su-f').value, 'n');
            start = isFinite(mEval(tree, 0)) ? 0 : 1;
            for (let k = start; k <= N; k++) u.push(mEval(tree, k));
        }
    } catch (e) { msg.textContent = typeof e === 'string' ? e : 'Expression non reconnue.'; box.innerHTML = ''; return; }
    const idx = k => k + start, fin = u.filter(isFinite);
    if (!fin.length) { msg.textContent = 'Les termes ne sont pas définis.'; box.innerHTML = ''; return; }
    // Nature de la suite (récurrence affine) et conjectures
    let nature = '';
    if (SU.kind === 'rec') {
        const a = mEval(tree, 1) - mEval(tree, 0), b = mEval(tree, 0), lin = [2, -3, 7.5].every(x => Math.abs(mEval(tree, x) - (a * x + b)) < 1e-9);
        if (lin && Math.abs(a - 1) < 1e-12) nature = `Suite <strong>arithmétique</strong> de raison $r = ${mNice(b)}$ : $u_n = u_0 + n r = ${mNice(u[0])} ${b < 0 ? '-' : '+'} ${mNice(Math.abs(b))}n$.`;
        else if (lin && Math.abs(b) < 1e-12) nature = `Suite <strong>géométrique</strong> de raison $q = ${mNice(a)}$ : $u_n = u_0 \\times q^n = ${mNice(u[0])} \\times ${a < 0 ? `(${mNice(a)})` : mNice(a)}^n$.`;
        else if (lin) { const l = b / (1 - a); nature = `Suite <strong>arithmético-géométrique</strong> $u_{n+1} = a u_n + b$ avec $a = ${mNice(a)}$, $b = ${mNice(b)}$. Point fixe : $\\ell = \\frac{b}{1-a} = ${mNice(l)}$ ; la suite $v_n = u_n - ${l < 0 ? `(${mNice(l)})` : mNice(l)}$ est géométrique de raison $${mNice(a)}$.`; }
    } else {
        const d = u.slice(1).map((v, k) => v - u[k]), r = u.slice(1).map((v, k) => v / u[k]);
        if (d.every(x => Math.abs(x - d[0]) < 1e-9)) nature = `Les écarts $u_{n+1} - u_n$ sont tous égaux à $${mNice(d[0])}$ : suite <strong>arithmétique</strong>.`;
        else if (u.every(v => v !== 0) && r.every(x => Math.abs(x - r[0]) < 1e-9)) nature = `Les quotients $\\frac{u_{n+1}}{u_n}$ sont tous égaux à $${mNice(r[0])}$ : suite <strong>géométrique</strong>.`;
    }
    const diffs = u.slice(1).map((v, k) => v - u[k]);
    const sens = diffs.every(x => x > 1e-12) ? 'croissante' : diffs.every(x => x < -1e-12) ? 'décroissante' : diffs.every(x => Math.abs(x) < 1e-12) ? 'constante' : 'ni croissante ni décroissante';
    const last = u[u.length - 1], prev = u[u.length - 2];
    let lim;
    if (!isFinite(last) || Math.abs(last) > 1e6) lim = `semble tendre vers $${last > 0 ? '+' : '-'}\\infty$`;
    else if (Math.abs(last - prev) < 1e-4 * (1 + Math.abs(last))) lim = `semble converger vers $${mNice(Math.round(last * 1e6) / 1e6)}$`;
    else lim = 'ne semble pas encore stabilisée (augmente le nombre de termes)';
    // Tableau des termes
    const table = `<div class="su-table"><table><tr><th>n</th>${u.map((_, k) => `<td>${idx(k)}</td>`).join('')}</tr><tr><th>u<sub>n</sub></th>${u.map(v => `<td>${mFmt(v, 4)}</td>`).join('')}</tr></table></div>`;
    // Graphiques
    const W = lyW(600), ok = u.map((v, k) => [idx(k), v]).filter(p => isFinite(p[1]) && Math.abs(p[1]) < 1e9);
    const ys = ok.map(p => p[1]); let ymin = Math.min(...ys), ymax = Math.max(...ys); if (ymax - ymin < 1e-9) { ymin -= 1; ymax += 1; }
    const pad = (ymax - ymin) * 0.12; ymin -= pad; ymax += pad;
    const nice = v => { const p = 10 ** Math.floor(Math.log10(v)); return [1, 2, 5, 10].map(k => k * p).find(s => s >= v) || 10 * p; };
    const cloud = lyPlot({ w: W, h: 280, xmin: start - 0.5 < 0 ? -0.5 : start - 0.5, xmax: idx(u.length - 1) + 0.5, ymin, ymax, xstep: nice((u.length) / 10), ystep: nice((ymax - ymin) / 6), xlab: 'n', ylab: 'uₙ', marks: ok.map(([x, y]) => ({ x, y, r: 4, color: '#8459cf' })) });
    let web = '';
    if (SU.kind === 'rec' && ok.length > 1) {
        let lo = Math.min(...ys), hi = Math.max(...ys); if (hi - lo < 1e-9) { lo -= 1; hi += 1; }
        const m = (hi - lo) * 0.25; lo -= m; hi += m;
        const curve = []; for (let k = 0; k <= 300; k++) { const x = lo + (hi - lo) * k / 300; curve.push([x, mEval(tree, x)]); }
        const path = []; let x = u[0]; path.push([x, 0 > lo && 0 < hi ? 0 : lo]);
        for (let k = 0; k < Math.min(u.length - 1, 40); k++) { const y = u[k + 1]; if (!isFinite(y) || Math.abs(y) > 1e9) break; path.push([x, y]); path.push([y, y]); x = y; }
        web = `<div class="st-card"><h4>Toile d'araignée <small>(courbe de f, droite y = x, et construction des termes)</small></h4>${lyPlot({ w: W, h: 320, xmin: lo, xmax: hi, ymin: lo, ymax: hi, xstep: nice((hi - lo) / 8), ystep: nice((hi - lo) / 6), xlab: 'x', ylab: 'y', series: [{ pts: curve, color: '#1c7ed6' }, { pts: [[lo, lo], [hi, hi]], color: '#999', width: 1.5, dash: '6 4' }, { pts: path, color: '#e8590c', width: 1.6 }], marks: (() => { const out = []; let lastLab = -Infinity; u.slice(0, 6).forEach((v, k) => { if (!isFinite(v) || v < lo || v > hi) return; const far = Math.abs(v - lastLab) > (hi - lo) * 0.08 && k < 4; if (far) lastLab = v; out.push({ x: v, y: lo + (hi - lo) * 0.02, r: 3.5, color: '#e8590c', label: far ? `u${'₀₁₂₃'[k]}` : '', dy: -6 }); }); return out; })() })}</div>`;
    }
    // Seuil
    let seuil = '';
    const S = parseFloat(String($('su-s').value).replace(',', '.'));
    if (isFinite(S)) {
        const up = (u[u.length - 1] ?? 0) >= (u[0] ?? 0);
        const k = u.findIndex(v => (up ? v > S : v < S));
        const cond = up ? `u <= ${mFmt(S).replace(',', '.')}` : `u >= ${mFmt(S).replace(',', '.')}`;
        const py = SU.kind === 'rec'
            ? `n = 0\nu = ${String($('su-u0').value).replace(',', '.')}\nwhile ${cond}:\n    u = ${$('su-f').value.replace(/u_?\{?n\}?/g, 'u').replace(/,/g, '.').replace(/\^/g, '**')}\n    n = n + 1\nprint(n)`
            : `n = ${start}\nwhile ${cond.replace(/u/g, `(${$('su-f').value.replace(/,/g, '.').replace(/\^/g, '**')})`)}:\n    n = n + 1\nprint(n)`;
        seuil = `<div class="st-card"><h4>Algorithme de seuil</h4><p>${k >= 0 ? `Le plus petit entier $n$ tel que $u_n ${up ? '>' : '<'} ${mTex(S)}$ est $n = ${idx(k)}$.` : `Pas atteint dans les ${u.length} premiers termes (augmente le nombre de termes, ou le seuil n'est jamais atteint).`}</p><pre class="su-py">${escapeHTML(py)}</pre><button class="btn-passer" onclick="suToPython()">🐍 Ouvrir dans Python</button></div>`;
        SU.py = py;
    }
    box.innerHTML = `<div class="st-card"><h4>Les premiers termes</h4>${table}</div>
        <div class="st-card"><h4>Conjectures</h4>${nature ? `<p>${nature}</p>` : ''}<p>Sur les termes calculés, la suite est <strong>${sens}</strong> et ${lim}.</p><p class="st-note">Une conjecture s'appuie sur des calculs : elle doit ensuite être démontrée (récurrence, étude de signe…).</p></div>
        <div class="st-card"><h4>Nuage de points $(n\\,;\\,u_n)$</h4>${cloud}</div>${web}${seuil}`;
    typeset(box);
}
function suToPython() { initPython(); navigateTo('view-tool-python'); pyChoose(''); $('py-ex').value = ''; $('py-code').value = SU.py; pyLines(); }

/* =============================================================================
   E. TRIGONOMÉTRIE DANS LE TRIANGLE RECTANGLE (3e) : CAH SOH TOA
   Triangle ABC rectangle en A ; on étudie l'angle B : adjacent AB, opposé AC, hypoténuse BC.
   ============================================================================= */
function initTrigoRect() { trRun(); typeset(document.querySelector('.tr-memo')); }
function trRun() {
    const g = id => { const v = parseFloat(String($(id).value).replace(',', '.')); return isFinite(v) && v > 0 ? v : null; };
    let AB = g('tr-ab'), AC = g('tr-ac'), BC = g('tr-bc'), B = g('tr-b');
    const known = [AB, AC, BC, B].filter(v => v !== null).length, msg = $('tr-msg'), box = $('tr-result');
    msg.textContent = '';
    const deg = Math.PI / 180, steps = [];
    const r1 = v => mTex(Math.round(v * 100) / 100, 2);
    if (known !== 2 || (B !== null && known === 2 && [AB, AC, BC].every(v => v === null))) {
        msg.textContent = known < 2 ? 'Remplis exactement deux cases (dont au moins une longueur).' : known > 2 ? 'Remplis seulement deux cases : je calcule les deux autres.' : '';
        trDraw(4, 3, 5, Math.atan(3 / 4) / deg, null); box.innerHTML = ''; return;
    }
    if (B !== null && B >= 90) { msg.textContent = 'L\'angle B doit être aigu (entre 0° et 90°).'; box.innerHTML = ''; return; }
    if (BC !== null && ((AB !== null && AB >= BC) || (AC !== null && AC >= BC))) { msg.textContent = 'L\'hypoténuse BC doit être le plus grand côté.'; box.innerHTML = ''; return; }
    const head = 'Dans le triangle $ABC$ rectangle en $A$ :';
    if (B !== null) {
        const b = B * deg;
        if (BC !== null) {
            AB = BC * Math.cos(b); AC = BC * Math.sin(b);
            steps.push(`$\\cos\\widehat{B} = \\dfrac{AB}{BC}$ donc $AB = BC \\times \\cos\\widehat{B} = ${mTex(BC)} \\times \\cos(${mTex(B)}^\\circ) \\approx ${r1(AB)}$`);
            steps.push(`$\\sin\\widehat{B} = \\dfrac{AC}{BC}$ donc $AC = BC \\times \\sin\\widehat{B} = ${mTex(BC)} \\times \\sin(${mTex(B)}^\\circ) \\approx ${r1(AC)}$`);
        } else if (AB !== null) {
            BC = AB / Math.cos(b); AC = AB * Math.tan(b);
            steps.push(`$\\cos\\widehat{B} = \\dfrac{AB}{BC}$ donc $BC = \\dfrac{AB}{\\cos\\widehat{B}} = \\dfrac{${mTex(AB)}}{\\cos(${mTex(B)}^\\circ)} \\approx ${r1(BC)}$`);
            steps.push(`$\\tan\\widehat{B} = \\dfrac{AC}{AB}$ donc $AC = AB \\times \\tan\\widehat{B} = ${mTex(AB)} \\times \\tan(${mTex(B)}^\\circ) \\approx ${r1(AC)}$`);
        } else {
            BC = AC / Math.sin(b); AB = AC / Math.tan(b);
            steps.push(`$\\sin\\widehat{B} = \\dfrac{AC}{BC}$ donc $BC = \\dfrac{AC}{\\sin\\widehat{B}} = \\dfrac{${mTex(AC)}}{\\sin(${mTex(B)}^\\circ)} \\approx ${r1(BC)}$`);
            steps.push(`$\\tan\\widehat{B} = \\dfrac{AC}{AB}$ donc $AB = \\dfrac{AC}{\\tan\\widehat{B}} = \\dfrac{${mTex(AC)}}{\\tan(${mTex(B)}^\\circ)} \\approx ${r1(AB)}$`);
        }
    } else {
        if (AB !== null && AC !== null) {
            BC = Math.hypot(AB, AC); B = Math.atan(AC / AB) / deg;
            steps.push(`$\\tan\\widehat{B} = \\dfrac{AC}{AB} = \\dfrac{${mTex(AC)}}{${mTex(AB)}}$ donc $\\widehat{B} = \\arctan\\left(\\dfrac{${mTex(AC)}}{${mTex(AB)}}\\right) \\approx ${r1(B)}^\\circ$`);
            steps.push(`Pythagore : $BC^2 = AB^2 + AC^2 = ${mTex(AB ** 2, 3)} + ${mTex(AC ** 2, 3)} = ${mTex(AB ** 2 + AC ** 2, 3)}$ donc $BC \\approx ${r1(BC)}$`);
        } else if (AB !== null) {
            AC = Math.sqrt(BC ** 2 - AB ** 2); B = Math.acos(AB / BC) / deg;
            steps.push(`$\\cos\\widehat{B} = \\dfrac{AB}{BC} = \\dfrac{${mTex(AB)}}{${mTex(BC)}}$ donc $\\widehat{B} = \\arccos\\left(\\dfrac{${mTex(AB)}}{${mTex(BC)}}\\right) \\approx ${r1(B)}^\\circ$`);
            steps.push(`Pythagore : $AC^2 = BC^2 - AB^2 = ${mTex(BC ** 2, 3)} - ${mTex(AB ** 2, 3)} = ${mTex(BC ** 2 - AB ** 2, 3)}$ donc $AC \\approx ${r1(AC)}$`);
        } else {
            AB = Math.sqrt(BC ** 2 - AC ** 2); B = Math.asin(AC / BC) / deg;
            steps.push(`$\\sin\\widehat{B} = \\dfrac{AC}{BC} = \\dfrac{${mTex(AC)}}{${mTex(BC)}}$ donc $\\widehat{B} = \\arcsin\\left(\\dfrac{${mTex(AC)}}{${mTex(BC)}}\\right) \\approx ${r1(B)}^\\circ$`);
            steps.push(`Pythagore : $AB^2 = BC^2 - AC^2 = ${mTex(BC ** 2, 3)} - ${mTex(AC ** 2, 3)} = ${mTex(BC ** 2 - AC ** 2, 3)}$ donc $AB \\approx ${r1(AB)}$`);
        }
    }
    steps.push(`Angle $\\widehat{C} = 90^\\circ - \\widehat{B} \\approx ${r1(90 - B)}^\\circ$ (la somme des angles vaut $180^\\circ$).`);
    trDraw(AB, AC, BC, B, true);
    box.innerHTML = `<div class="st-card"><h4>Calculs</h4><p>${head}</p><ol class="tr-steps">${steps.map(s => `<li>${s}</li>`).join('')}</ol>
        <div class="st-grid tr-kpis"><div class="st-kpi"><span>AB (adjacent)</span><b>≈ ${mFmt(AB, 2)}</b></div><div class="st-kpi"><span>AC (opposé)</span><b>≈ ${mFmt(AC, 2)}</b></div><div class="st-kpi"><span>BC (hypoténuse)</span><b>≈ ${mFmt(BC, 2)}</b></div><div class="st-kpi hl"><span>angle B</span><b>≈ ${mFmt(B, 1)}°</b></div></div>
        <p class="st-note">Calculatrice en mode <strong>degrés</strong> ! Valeurs arrondies au centième.</p></div>`;
    typeset(box);
}
function trDraw(AB, AC, BC, Bdeg) {
    const W = 360, H = 260, m = 46, k = Math.min((W - 2 * m) / AB, (H - 2 * m) / AC);
    const A = [m + 10, H - m], B = [m + 10 + AB * k, H - m], C = [m + 10, H - m - AC * k];
    const t = (x, y, s, c, o = '') => `<text x="${x}" y="${y}" font-size="14" font-weight="700" fill="${c}" text-anchor="middle" ${o}>${s}</text>`;
    let g = `<polygon points="${A} ${B} ${C}" fill="#f8f5ff" stroke="none"/>`;
    g += `<line x1="${A[0]}" y1="${A[1]}" x2="${B[0]}" y2="${B[1]}" stroke="#1c7ed6" stroke-width="4"/><line x1="${A[0]}" y1="${A[1]}" x2="${C[0]}" y2="${C[1]}" stroke="#e8590c" stroke-width="4"/><line x1="${B[0]}" y1="${B[1]}" x2="${C[0]}" y2="${C[1]}" stroke="#8459cf" stroke-width="4"/>`;
    g += `<path d="M${A[0] + 14} ${A[1]} L${A[0] + 14} ${A[1] - 14} L${A[0]} ${A[1] - 14}" fill="none" stroke="#2d2d3a" stroke-width="1.5"/>`;
    const ang = Bdeg * Math.PI / 180, R = 34;
    g += `<path d="M${B[0] - R} ${B[1]} A${R} ${R} 0 0 1 ${B[0] - R * Math.cos(ang)} ${B[1] - R * Math.sin(ang)}" fill="none" stroke="#2b8a3e" stroke-width="2"/>`;
    g += t(B[0] - R - 14, B[1] - 8, `${mFmt(Bdeg, 1)}°`, '#2b8a3e', 'font-size="12"');
    g += t(A[0] - 14, A[1] + 18, 'A', '#2d2d3a') + t(B[0] + 12, B[1] + 18, 'B', '#2d2d3a') + t(C[0] - 14, C[1] - 4, 'C', '#2d2d3a');
    g += t((A[0] + B[0]) / 2, A[1] + 22, `adjacent ≈ ${mFmt(AB, 2)}`, '#1c7ed6', 'font-size="12"');
    g += `<text x="${A[0] - 10}" y="${(A[1] + C[1]) / 2}" font-size="12" font-weight="700" fill="#e8590c" text-anchor="middle" transform="rotate(-90 ${A[0] - 10} ${(A[1] + C[1]) / 2})">opposé ≈ ${mFmt(AC, 2)}</text>`;
    const mx = (B[0] + C[0]) / 2, my = (B[1] + C[1]) / 2, a2 = Math.atan2(C[1] - B[1], C[0] - B[0]) * 180 / Math.PI + 180;
    g += `<text x="${mx + 10}" y="${my - 10}" font-size="12" font-weight="700" fill="#8459cf" text-anchor="middle" transform="rotate(${a2} ${mx + 10} ${my - 10})">hypoténuse ≈ ${mFmt(BC, 2)}</text>`;
    $('tr-fig').innerHTML = `<svg viewBox="0 0 ${W} ${H}" class="ly-svg tr-svg" role="img" aria-label="Triangle rectangle">${g}</svg>`;
}
function trClear() { ['tr-ab', 'tr-ac', 'tr-bc', 'tr-b'].forEach(id => { $(id).value = ''; }); trRun(); }

/* =============================================================================
   F. FRACTIONS VISUELLES (CM → 5e)
   ============================================================================= */
const FR = { op: 'add', view: 'bar' };
function initFractions() { frRun(); }
function frSet(k, v) { FR[k] = v; document.querySelectorAll(`.fr-${k}`).forEach(b => b.classList.toggle('active', b.dataset.v === v)); frRun(); }
const frSimp = (p, q) => { if (q < 0) { p = -p; q = -q; } const g = mGcd(p, q) || 1; return [p / g, q / g]; };
const frT = (p, q) => (q === 1 ? `${p}` : `\\frac{${p}}{${q}}`);
function frDraw(p, q, color = '#8459cf', label = '') {
    // p/q éventuellement > 1 : plusieurs unités
    const units = Math.max(1, Math.ceil(p / q)), W = 300, h = 34;
    let g = '';
    if (FR.view === 'disk') {
        const r = 36, out = [];
        for (let u = 0; u < units; u++) {
            const cx = 42 + u * 84, cy = 42, filled = Math.max(0, Math.min(q, p - u * q));
            let s = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#fff" stroke="#555" stroke-width="1.5"/>`;
            for (let k = 0; k < q; k++) {
                const a0 = -Math.PI / 2 + 2 * Math.PI * k / q, a1 = a0 + 2 * Math.PI / q;
                const P = a => `${(cx + r * Math.cos(a)).toFixed(1)} ${(cy + r * Math.sin(a)).toFixed(1)}`;
                s += q === 1 ? (k < filled ? `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${color}" opacity=".85"/>` : '') : `<path d="M${cx} ${cy} L${P(a0)} A${r} ${r} 0 ${q === 2 ? 0 : 0} 1 ${P(a1)} Z" fill="${k < filled ? color : '#fff'}" ${k < filled ? 'opacity=".85"' : ''} stroke="#555" stroke-width="1"/>`;
            }
            out.push(s);
        }
        return `<div class="fr-fig"><svg viewBox="0 0 ${units * 84 + 6} 88" width="${units * 84 + 6}" height="88" role="img" aria-label="fraction">${out.join('')}</svg>${label}</div>`;
    }
    for (let u = 0; u < units; u++) {
        const y = 4 + u * (h + 8), filled = Math.max(0, Math.min(q, p - u * q));
        for (let k = 0; k < q; k++) g += `<rect x="${4 + k * W / q}" y="${y}" width="${W / q}" height="${h}" fill="${k < filled ? color : '#fff'}" ${k < filled ? 'opacity=".85"' : ''} stroke="#555" stroke-width="1.2"/>`;
    }
    return `<div class="fr-fig"><svg viewBox="0 0 ${W + 8} ${units * (h + 8) + 2}" class="fr-svg" role="img" aria-label="fraction">${g}</svg>${label}</div>`;
}
function frRun() {
    const gi = id => parseInt($(id).value, 10);
    const a = gi('fr-a'), b = gi('fr-b'), c = gi('fr-c'), d = gi('fr-d'), msg = $('fr-msg'), box = $('fr-result');
    msg.textContent = '';
    const two = FR.op !== 'simp';
    $('fr-second').hidden = !two;
    if (![a, b].every(Number.isInteger) || (two && ![c, d].every(Number.isInteger))) { msg.textContent = 'Entre des nombres entiers.'; box.innerHTML = ''; return; }
    if (b <= 0 || (two && d <= 0)) { msg.textContent = 'Le dénominateur doit être un entier positif (non nul).'; box.innerHTML = ''; return; }
    if (a < 0 || (two && c < 0) || b > 24 || (two && d > 24) || a > 4 * b || (two && c > 4 * d)) { msg.textContent = 'Pour le dessin : numérateurs positifs, dénominateurs jusqu\'à 24, fractions jusqu\'à 4.'; box.innerHTML = ''; return; }
    const lab = (p, q) => `<span class="fr-lab">$${frT(p, q)}$</span>`;
    let h = '', steps = [];
    if (FR.op === 'simp') {
        const [p, q] = frSimp(a, b), g = mGcd(a, b);
        h += frDraw(a, b, '#8459cf', lab(a, b)) + frDraw(p, q, '#2b8a3e', lab(p, q));
        steps.push(g > 1 ? `On divise le numérateur et le dénominateur par leur plus grand diviseur commun, $${g}$ : $\\dfrac{${a}}{${b}} = \\dfrac{${a} \\div ${g}}{${b} \\div ${g}} = ${frT(p, q)}$.` : `$${frT(a, b)}$ est déjà <strong>irréductible</strong> : ${a} et ${b} n'ont pas de diviseur commun autre que 1.`);
        steps.push('Les deux dessins colorient la même part de l\'unité : ce sont des fractions <strong>égales</strong>.');
    } else {
        const L = b * d / mGcd(b, d), A = a * L / b, C = c * L / d;
        if (FR.op === 'cmp') {
            const s = A > C ? '>' : A < C ? '<' : '=';
            h += frDraw(a, b, '#8459cf', lab(a, b)) + frDraw(c, d, '#e8590c', lab(c, d));
            if (b === d) steps.push(`Même dénominateur : on compare les numérateurs, ${a} ${s} ${c}.`);
            else steps.push(`On les met au même dénominateur ${L} : ${[[a, b, A], [c, d, C]].filter(([, q]) => q !== L).map(([p, q, P]) => `$${frT(p, q)} = \\dfrac{${P}}{${L}}$`).join(' et ')}.`);
            steps.push(`Donc $${frT(a, b)} ${s} ${frT(c, d)}$.`);
        } else if (FR.op === 'add' || FR.op === 'sub') {
            const sign = FR.op === 'add' ? '+' : '-', P = FR.op === 'add' ? A + C : A - C;
            if (P < 0) { msg.textContent = 'Le résultat serait négatif : échange les deux fractions.'; box.innerHTML = ''; return; }
            const [p, q] = frSimp(P, L);
            h += frDraw(A, L, '#8459cf', lab(A, L)) + frDraw(C, L, '#e8590c', lab(C, L)) + frDraw(P, L, '#2b8a3e', lab(P, L));
            if (b !== d) steps.push(`On met au même dénominateur ${L} : $${frT(a, b)} = \\dfrac{${a} \\times ${L / b}}{${b} \\times ${L / b}} = \\dfrac{${A}}{${L}}$ et $${frT(c, d)} = \\dfrac{${C}}{${L}}$.`);
            steps.push(`On ${FR.op === 'add' ? 'additionne' : 'soustrait'} les numérateurs : $\\dfrac{${A}}{${L}} ${sign} \\dfrac{${C}}{${L}} = \\dfrac{${A} ${sign} ${C}}{${L}} = \\dfrac{${P}}{${L}}$.`);
            if (q !== L) steps.push(`On simplifie : $\\dfrac{${P}}{${L}} = ${frT(p, q)}$.`);
        } else if (FR.op === 'mul') {
            const [p, q] = frSimp(a * c, b * d);
            h += frDraw(a, b, '#8459cf', lab(a, b)) + frDraw(a * c, b * d, '#2b8a3e', lab(a * c, b * d));
            steps.push(`On multiplie les numérateurs entre eux et les dénominateurs entre eux : $${frT(a, b)} \\times ${frT(c, d)} = \\dfrac{${a} \\times ${c}}{${b} \\times ${d}} = \\dfrac{${a * c}}{${b * d}}$${q !== b * d ? ` $= ${frT(p, q)}$` : ''}.`);
            steps.push(`Prendre $${frT(c, d)}$ de $${frT(a, b)}$, c'est colorier $${frT(c, d)}$ de la partie violette.`);
        } else if (FR.op === 'div') {
            if (c === 0) { msg.textContent = 'On ne divise pas par zéro !'; box.innerHTML = ''; return; }
            const [p, q] = frSimp(a * d, b * c);
            h += frDraw(a, b, '#8459cf', lab(a, b)) + (p <= 4 * q && q <= 24 ? frDraw(p, q, '#2b8a3e', lab(p, q)) : '');
            steps.push(`Diviser par une fraction, c'est multiplier par son <strong>inverse</strong> : $${frT(a, b)} \\div ${frT(c, d)} = ${frT(a, b)} \\times ${frT(d, c)} = \\dfrac{${a * d}}{${b * c}}$${q !== b * c ? ` $= ${frT(p, q)}$` : ''}.`);
        }
    }
    box.innerHTML = `<div class="st-card"><div class="fr-figs">${h}</div></div><div class="st-card"><h4>Méthode</h4><ol class="tr-steps">${steps.map(s => `<li>${s}</li>`).join('')}</ol></div>`;
    typeset(box);
}

/* =============================================================================
   G. LOIS DE PROBABILITÉ : binomiale, géométrique, normale
   ============================================================================= */
const LO = { tab: 'bin', ready: false };
function initLois() { if (!LO.ready) { LO.ready = true; loTab('bin'); } else loRun(); }
function loTab(t) {
    LO.tab = t;
    document.querySelectorAll('.lo-tab').forEach(b => b.classList.toggle('active', b.dataset.t === t));
    document.querySelectorAll('.lo-pane').forEach(p => { p.hidden = p.dataset.t !== t; });
    loRun();
}
const loNum = id => parseFloat(String($(id).value).replace(',', '.'));
function lnC(n, k) { let s = 0; for (let i = 1; i <= k; i++) s += Math.log(n - k + i) - Math.log(i); return s; }
const binP = (n, p, k) => (k < 0 || k > n ? 0 : p === 0 ? (k === 0 ? 1 : 0) : p === 1 ? (k === n ? 1 : 0) : Math.exp(lnC(n, k) + k * Math.log(p) + (n - k) * Math.log(1 - p)));
function erf(x) { const s = Math.sign(x); x = Math.abs(x); const t = 1 / (1 + 0.3275911 * x); const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x); return s * y; }
const Phi = z => 0.5 * (1 + erf(z / Math.SQRT2));
function loRun() {
    const box = $('lo-result'), msg = $('lo-msg'); msg.textContent = '';
    const W = lyW(640), f4 = v => mFmt(v, 4);
    if (LO.tab === 'bin' || LO.tab === 'geo') {
        const geo = LO.tab === 'geo';
        const n = Math.round(loNum('lo-n')), p = loNum(geo ? 'lo-pg' : 'lo-p'), q = $(geo ? 'lo-qg' : 'lo-q').value, k1 = Math.round(loNum(geo ? 'lo-kg' : 'lo-k')), k2 = Math.round(loNum(geo ? 'lo-k2g' : 'lo-k2'));
        $(geo ? 'lo-k2g-wrap' : 'lo-k2-wrap').hidden = q !== 'between';
        if (!(p >= 0 && p <= 1) || (geo && p === 0)) { msg.textContent = 'p doit être entre 0 et 1' + (geo ? ' (non nul).' : '.'); box.innerHTML = ''; return; }
        if (!geo && !(n >= 1 && n <= 300)) { msg.textContent = 'n doit être un entier entre 1 et 300.'; box.innerHTML = ''; return; }
        const P = geo ? (k => (k >= 1 ? Math.pow(1 - p, k - 1) * p : 0)) : (k => binP(n, p, k));
        const kmax = geo ? Math.min(80, Math.max(10, Math.ceil(Math.log(0.005) / Math.log(1 - p || 1e-9)))) : n;
        const inSet = k => (q === 'eq' ? k === k1 : q === 'le' ? k <= k1 : q === 'ge' ? k >= k1 : k >= Math.min(k1, k2) && k <= Math.max(k1, k2));
        let prob = 0;
        if (geo) prob = q === 'eq' ? P(k1) : q === 'le' ? (k1 >= 1 ? 1 - Math.pow(1 - p, k1) : 0) : q === 'ge' ? (k1 <= 1 ? 1 : Math.pow(1 - p, k1 - 1)) : (() => { const a = Math.max(1, Math.min(k1, k2)), b = Math.max(k1, k2); return b < a ? 0 : Math.pow(1 - p, a - 1) - Math.pow(1 - p, b); })();
        else for (let k = 0; k <= n; k++) if (inSet(k)) prob += P(k);
        const lo = geo ? 1 : 0, ks = []; for (let k = lo; k <= kmax; k++) ks.push(k);
        const ymax = Math.max(...ks.map(P)) * 1.15 || 1;
        const nice = v => { const pp = 10 ** Math.floor(Math.log10(v)); return [1, 2, 5, 10].map(x => x * pp).find(s => s >= v) || 10 * pp; };
        const plot = lyPlot({ w: W, h: 290, xmin: lo - 0.6, xmax: kmax + 0.6, ymin: 0, ymax, xstep: nice(Math.max(1, (kmax - lo) / 12)), ystep: nice(ymax / 5), xlab: 'k', ylab: 'P(X = k)', bars: ks.map(k => ({ x: k, y: P(k), w: Math.min(0.8, 0.8), color: inSet(k) ? '#8459cf' : '#d9d2ec' })) });
        const E = geo ? 1 / p : n * p, Vv = geo ? (1 - p) / (p * p) : n * p * (1 - p);
        const lab = { eq: `P(X = ${k1})`, le: `P(X \\leqslant ${k1})`, ge: `P(X \\geqslant ${k1})`, between: `P(${Math.min(k1, k2)} \\leqslant X \\leqslant ${Math.max(k1, k2)})` }[q];
        const formula = geo ? `P(X = k) = (1-p)^{k-1}\\,p` : `P(X = k) = \\binom{n}{k}\\,p^k\\,(1-p)^{n-k}`;
        let detail = '';
        if (q === 'eq' && !geo && k1 >= 0 && k1 <= n) detail = `$P(X = ${k1}) = \\binom{${n}}{${k1}} \\times ${mTex(p)}^{${k1}} \\times ${mTex(1 - p)}^{${n - k1}}$`;
        if (geo && q === 'le') detail = `$P(X \\leqslant ${k1}) = 1 - (1-p)^{${k1}} = 1 - ${mTex(1 - p)}^{${k1}}$`;
        box.innerHTML = `<div class="st-grid"><div class="st-kpi hl"><span>$${lab}$</span><b>≈ ${f4(prob)}</b></div><div class="st-kpi"><span>Espérance E(X)</span><b>${mFmt(E, 4)}</b></div><div class="st-kpi"><span>Variance V(X)</span><b>${mFmt(Vv, 4)}</b></div><div class="st-kpi"><span>Écart type σ</span><b>${mFmt(Math.sqrt(Vv), 4)}</b></div></div>
            <div class="st-card"><h4>${geo ? 'Loi géométrique' : 'Loi binomiale'} $${geo ? `\\mathcal{G}(${mTex(p)})` : `\\mathcal{B}(${n}\\,;\\,${mTex(p)})`}$</h4>${plot}<p class="st-note">En violet : les valeurs de $k$ comptées dans la probabilité.</p></div>
            <div class="st-card"><h4>Formules</h4><p>$${formula}$ ${geo ? '(rang du premier succès, $k \\geqslant 1$)' : ''}</p>${detail ? `<p>${detail} $\\approx ${mTex(prob, 4)}$</p>` : ''}<p>$E(X) = ${geo ? '\\frac{1}{p}' : 'np'}$ ; $V(X) = ${geo ? '\\frac{1-p}{p^2}' : 'np(1-p)'}$</p></div>`;
    } else {
        const mu = loNum('lo-mu'), sg = loNum('lo-sigma'), q = $('lo-qn').value, a = loNum('lo-a'), b = loNum('lo-b');
        $('lo-a-wrap').hidden = q === 'le'; $('lo-b-wrap').hidden = q === 'ge';
        if (!(sg > 0) || !isFinite(mu)) { msg.textContent = 'σ doit être strictement positif.'; box.innerHTML = ''; return; }
        const F = x => Phi((x - mu) / sg);
        const lo = q === 'le' ? -Infinity : a, hi = q === 'ge' ? Infinity : b;
        if (!(lo < hi)) { msg.textContent = 'Il faut a < b.'; box.innerHTML = ''; return; }
        const prob = (hi === Infinity ? 1 : F(hi)) - (lo === -Infinity ? 0 : F(lo));
        const dens = x => Math.exp(-((x - mu) ** 2) / (2 * sg * sg)) / (sg * Math.sqrt(2 * Math.PI));
        const xmin = mu - 4 * sg, xmax = mu + 4 * sg, ymax = dens(mu) * 1.15;
        const pts = []; for (let k = 0; k <= 300; k++) { const x = xmin + (xmax - xmin) * k / 300; pts.push([x, dens(x)]); }
        const nice = v => { const pp = 10 ** Math.floor(Math.log10(v)); return [1, 2, 5, 10].map(x => x * pp).find(s => s >= v) || 10 * pp; };
        let svg = lyPlot({ w: W, h: 290, xmin, xmax, ymin: 0, ymax, xstep: nice((xmax - xmin) / 8), ystep: nice(ymax / 5), xlab: 'x', ylab: 'densité', series: [{ pts, color: '#2d2d3a', width: 2.2 }], vlines: [{ x: mu, color: '#aaa', label: 'μ' }] });
        // aire coloriée (mêmes marges que lyPlot)
        const L = 52, Rr = 16, T = 14, B = 42, pw = W - L - Rr, ph = 290 - T - B;
        const X = x => L + (x - xmin) / (xmax - xmin) * pw, Y = y => T + (ymax - y) / ymax * ph;
        const x0 = Math.max(xmin, lo), x1 = Math.min(xmax, hi);
        let d = `M${X(x0).toFixed(1)} ${Y(0).toFixed(1)}`;
        for (let k = 0; k <= 120; k++) { const x = x0 + (x1 - x0) * k / 120; d += ` L${X(x).toFixed(1)} ${Y(dens(x)).toFixed(1)}`; }
        d += ` L${X(x1).toFixed(1)} ${Y(0).toFixed(1)} Z`;
        svg = svg.replace(/(<svg[^>]*>)/, `$1<path d="${d}" fill="#8459cf" opacity=".35"/>`);
        const lab = q === 'le' ? `P(X \\leqslant ${mTex(b)})` : q === 'ge' ? `P(X \\geqslant ${mTex(a)})` : `P(${mTex(a)} \\leqslant X \\leqslant ${mTex(b)})`;
        box.innerHTML = `<div class="st-grid"><div class="st-kpi hl"><span>$${lab}$</span><b>≈ ${f4(prob)}</b></div><div class="st-kpi"><span>Espérance μ</span><b>${mFmt(mu)}</b></div><div class="st-kpi"><span>Écart type σ</span><b>${mFmt(sg)}</b></div><div class="st-kpi"><span>Variable centrée réduite</span><b>Z = (X − μ)/σ</b></div></div>
            <div class="st-card"><h4>Loi normale $\\mathcal{N}(${mTex(mu)}\\,;\\,${mTex(sg)}^2)$</h4>${svg}<p class="st-note">La probabilité est l'<strong>aire</strong> coloriée sous la courbe (l'aire totale vaut 1).</p></div>
            <div class="st-card"><h4>À retenir</h4><p>$P(\\mu - \\sigma \\leqslant X \\leqslant \\mu + \\sigma) \\approx 0{,}683$ ; $P(\\mu - 2\\sigma \\leqslant X \\leqslant \\mu + 2\\sigma) \\approx 0{,}954$ ; $P(\\mu - 3\\sigma \\leqslant X \\leqslant \\mu + 3\\sigma) \\approx 0{,}997$.</p></div>`;
    }
    typeset(box);
}
