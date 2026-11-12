/* =============================================================================
   OUTILS : traceur, équations, convertisseur, masse molaire, repère
   Chargé après script.js : utilise $(), typeset(), escapeHTML(), fullElements
   (tableau périodique) qui y sont définis.
   ============================================================================= */

// Nombre au format français : 1 234,5 (espace fine insécable, virgule, vrai signe moins)
function frNum(n, maxDec = 4) {
    if (!isFinite(n)) return '—';
    const r = Math.round(n * 10 ** maxDec) / 10 ** maxDec;
    if (r === 0) return '0';
    const [i, d] = Math.abs(r).toString().split('.');
    const int = i.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
    return (r < 0 ? '−' : '') + int + (d ? ',' + d : '');
}

// Canvas net sur écran haute densité : renvoie la taille CSS du canvas
function fitCanvas(canvas, ctx, maxSize) {
    const parentW = canvas.parentElement ? canvas.parentElement.clientWidth : maxSize;
    const css = Math.max(240, Math.min(maxSize, parentW || maxSize));
    const dpr = window.devicePixelRatio || 1;
    if (canvas.width !== Math.round(css * dpr)) {
        canvas.width = Math.round(css * dpr);
        canvas.height = Math.round(css * dpr);
        canvas.style.width = css + 'px';
        canvas.style.height = css + 'px';
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return css;
}

/* =============================================================================
   1. TRACEUR DE COURBES
   Saisie avec MathLive (affichage mathématique) + clavier de touches.
   Le LaTeX est analysé ici (pas d'eval) puis tracé sur le canvas.
   ============================================================================= */
const FX = {
    sin: Math.sin, cos: Math.cos, tan: Math.tan, ln: Math.log, log: Math.log10, exp: Math.exp,
    arctan: Math.atan, arcsin: Math.asin, arccos: Math.acos, abs: Math.abs,
    sinh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh
};

class FxError extends Error {}

function fxTokenize(s) {
    const out = [];
    let i = 0;
    const cmd = () => { const m = s.slice(i).match(/^\\([a-zA-Z]+|.)/); i += m[0].length; return m[1]; };
    const skipSpaces = () => { while (i < s.length && /\s/.test(s[i])) i++; };
    while (i < s.length) {
        const c = s[i];
        if (/\s/.test(c)) { i++; continue; }
        if (c === '\\') {
            const name = cmd();
            if (/^(left|right|bigl|bigr|Bigl|Bigr|big|Big|middle)$/.test(name)) {
                skipSpaces();
                const d = s[i] === '\\' ? cmd() : s[i++];
                if (d === '.') continue;
                if (['|', 'vert', 'lvert', 'rvert'].includes(d)) {
                    out.push({ t: name === 'left' || name.endsWith('l') ? 'absL' : name === 'right' || name.endsWith('r') ? 'absR' : 'bar' });
                    continue;
                }
                out.push({ t: 'op', v: ['(', '[', '{', 'lbrace'].includes(d) ? '(' : ')' });
                continue;
            }
            if ([',', ';', ':', '!', ' ', 'quad', 'qquad'].includes(name)) continue;
            if (['cdot', 'times', 'ast'].includes(name)) { out.push({ t: 'op', v: '*' }); continue; }
            if (name === 'div') { out.push({ t: 'op', v: '/' }); continue; }
            if (name === 'pi') { out.push({ t: 'const', v: Math.PI }); continue; }
            if (name === 'exponentialE') { out.push({ t: 'const', v: Math.E }); continue; }
            if (['frac', 'dfrac', 'tfrac'].includes(name)) {
                out.push({ t: 'frac' });
                const d2 = s.slice(i).match(/^\s*(\d)\s*(\d)/);              // \frac12 = 1/2
                if (d2) { out.push({ t: 'num', v: +d2[1] }, { t: 'num', v: +d2[2] }); i += d2[0].length; }
                continue;
            }
            if (name === 'sqrt') {
                skipSpaces();
                let n = null;
                if (s[i] === '[') {
                    const end = s.indexOf(']', i);
                    const inside = s.slice(i + 1, end).replace(/\\placeholder\{\}/g, '').trim();
                    if (!/^\d+$/.test(inside)) throw new FxError('incomplete');
                    n = parseInt(inside, 10); i = end + 1;
                }
                out.push({ t: 'sqrt', n });
                continue;
            }
            if (name === 'lvert') { out.push({ t: 'absL' }); continue; }
            if (name === 'rvert') { out.push({ t: 'absR' }); continue; }
            if (['vert', 'mid'].includes(name)) { out.push({ t: 'bar' }); continue; }
            if (['mathrm', 'operatorname', 'text', 'mathit', 'mathnormal'].includes(name)) {
                skipSpaces();
                const end = s.indexOf('}', i);
                const txt = s.slice(i + 1, end).trim(); i = end + 1;
                if (txt === 'e') { out.push({ t: 'const', v: Math.E }); continue; }
                if (txt === 'x') { out.push({ t: 'x' }); continue; }
                if (FX[txt]) { out.push({ t: 'fn', v: txt }); continue; }
                throw new FxError(`« ${txt} » n'est pas reconnu.`);
            }
            if (FX[name]) { out.push({ t: 'fn', v: name }); continue; }
            if (name === 'placeholder') throw new FxError('incomplete');
            throw new FxError(`« ${name} » n'est pas reconnu.`);
        }
        const num = s.slice(i).match(/^(\d+(?:(?:\{,\}|,|\.)\d+)?|\.\d+)/);
        if (num) { out.push({ t: 'num', v: parseFloat(num[0].replace('{,}', '.').replace(',', '.')) }); i += num[0].length; continue; }
        if (c === 'x' || c === 'X') { out.push({ t: 'x' }); i++; continue; }
        if (c === 'e') { out.push({ t: 'const', v: Math.E }); i++; continue; }
        if (/[a-zA-Z]/.test(c)) throw new FxError(`La lettre « ${c} » n'est pas une variable : utilise x.`);
        if (c === '|') { out.push({ t: 'bar' }); i++; continue; }
        const v = { '−': '-', '×': '*', '÷': '/', '·': '*', '[': '(', ']': ')' }[c] || c;
        if ('+-*/^(){}'.includes(v)) { out.push({ t: 'op', v }); i++; continue; }
        throw new FxError(`Le symbole « ${c} » n'est pas reconnu.`);
    }
    return out;
}

// Analyse par descente récursive : renvoie une fonction x => y (aucun eval)
function fxCompile(latex) {
    const toks = fxTokenize(String(latex || ''));
    if (!toks.length) throw new FxError('empty');
    let i = 0;
    const peek = () => toks[i], next = () => toks[i++];
    const isOp = (t, c) => t && t.t === 'op' && t.v === c;
    const expect = c => { if (!isOp(next(), c)) throw new FxError('incomplete'); };
    const starts = t => t && (['num', 'x', 'const', 'fn', 'frac', 'sqrt', 'absL'].includes(t.t) || (t.t === 'op' && (t.v === '(' || t.v === '{')));

    function expr() {
        let n = term();
        while (isOp(peek(), '+') || isOp(peek(), '-')) {
            const o = next().v, r = term(), l = n;
            n = o === '+' ? x => l(x) + r(x) : x => l(x) - r(x);
        }
        return n;
    }
    function term() {
        let n = unary();
        for (;;) {
            const t = peek();
            if (isOp(t, '*')) { next(); const r = unary(), l = n; n = x => l(x) * r(x); }
            else if (isOp(t, '/')) { next(); const r = unary(), l = n; n = x => l(x) / r(x); }
            else if (starts(t)) { const r = power(), l = n; n = x => l(x) * r(x); }   // 2x, 3\sin x…
            else break;
        }
        return n;
    }
    function unary() {
        if (isOp(peek(), '-')) { next(); const a = unary(); return x => -a(x); }
        if (isOp(peek(), '+')) { next(); return unary(); }
        return power();
    }
    function exponent() {
        if (isOp(peek(), '{')) { next(); const e = expr(); expect('}'); return e; }
        if (isOp(peek(), '-')) { next(); const a = exponent(); return x => -a(x); }
        return primary();
    }
    function power() {
        const b = primary();
        if (isOp(peek(), '^')) { next(); const e = exponent(); return x => Math.pow(b(x), e(x)); }
        return b;
    }
    function group() {
        if (isOp(peek(), '{')) { next(); const e = expr(); expect('}'); return e; }
        return primary();
    }
    function primary() {
        const t = next();
        if (!t) throw new FxError('incomplete');
        switch (t.t) {
            case 'num': case 'const': { const v = t.v; return () => v; }
            case 'x': return x => x;
            case 'op':
                if (t.v === '(') { const e = expr(); expect(')'); return e; }
                if (t.v === '{') { const e = expr(); expect('}'); return e; }
                throw new FxError('incomplete');
            case 'absL': case 'bar': {
                const e = expr(), c = next();
                if (!c || (c.t !== 'absR' && c.t !== 'bar')) throw new FxError('incomplete');
                return x => Math.abs(e(x));
            }
            case 'frac': { const a = group(), b = group(); return x => a(x) / b(x); }
            case 'sqrt': {
                const a = group(), n = t.n;
                if (!n || n === 2) return x => Math.sqrt(a(x));
                return x => { const v = a(x); return (n % 2 === 1 && v < 0) ? -Math.pow(-v, 1 / n) : Math.pow(v, 1 / n); };
            }
            case 'fn': {
                const f = FX[t.v];
                let p = null;
                if (isOp(peek(), '^')) { next(); p = exponent(); }            // \sin^2(x)
                let arg;
                if (isOp(peek(), '(')) { next(); arg = expr(); expect(')'); }
                else {                                                          // \sin 2x
                    arg = power();
                    while (starts(peek()) && peek().t !== 'fn') { const r = power(), l = arg; arg = x => l(x) * r(x); }
                }
                return p ? x => Math.pow(f(arg(x)), p(x)) : x => f(arg(x));
            }
            default: throw new FxError('incomplete');
        }
    }
    const f = expr();
    if (i < toks.length) throw new FxError('incomplete');
    return f;
}

const graphCanvas = $('graphCanvas');
const gCtx = graphCanvas ? graphCanvas.getContext('2d') : null;
const G = { scale: 40, ox: 0, oy: 0, f: null, hoverX: null, drag: null, ready: false };

const TRACER_KEYS = [
    ['x', 'x', 'var'], ['x²', '#@^{2}'], ['x<sup>n</sup>', '#@^{#?}'], ['√', '\\sqrt{#0}'], ['<sup>n</sup>√', '\\sqrt[#?]{#0}'], ['<sup>a</sup>⁄<sub>b</sub>', '\\frac{#@}{#?}'],
    ['7', '7', 'num'], ['8', '8', 'num'], ['9', '9', 'num'], ['÷', '\\div'], ['( )', '\\left(#0\\right)'], ['π', '\\pi'],
    ['4', '4', 'num'], ['5', '5', 'num'], ['6', '6', 'num'], ['×', '\\times'], ['sin', '\\sin\\left(#0\\right)', 'fn'], ['cos', '\\cos\\left(#0\\right)', 'fn'],
    ['1', '1', 'num'], ['2', '2', 'num'], ['3', '3', 'num'], ['−', '-'], ['tan', '\\tan\\left(#0\\right)', 'fn'], ['ln', '\\ln\\left(#0\\right)', 'fn'],
    ['0', '0', 'num'], [',', '{,}', 'num'], ['e<sup>x</sup>', 'e^{#0}'], ['+', '+'], ['|x|', '\\left|#0\\right|'], ['e', 'e'],
    ['◀', '#prev', 'nav'], ['▶', '#next', 'nav'], ['⌫', '#del', 'nav'], ['Effacer', '#clear', 'clear']
];
const TRACER_EXAMPLES = [
    ['x^2', 'x²'], ['2x+1', '2x + 1'], ['\\frac{1}{x}', '1/x'], ['\\sqrt{x}', '√x'], ['x^3-3x', 'x³ − 3x'],
    ['e^{x}', 'eˣ'], ['\\ln\\left(x\\right)', 'ln x'], ['\\sin\\left(x\\right)', 'sin x']
];

function tracerField() { return $('func-field'); }

function setupTracer() {
    if (G.ready || !graphCanvas) return;
    G.ready = true;
    const mf = tracerField();
    const pad = $('tracer-keypad');
    pad.innerHTML = TRACER_KEYS.map(([label, ins, kind], k) =>
        `<button type="button" class="tk ${kind ? 'tk-' + kind : ''}" data-k="${k}">${label}</button>`).join('');
    // pointerdown + preventDefault : le champ garde le curseur (pas de perte de focus)
    pad.addEventListener('pointerdown', e => {
        const b = e.target.closest('.tk'); if (!b) return;
        e.preventDefault();
        const ins = TRACER_KEYS[+b.dataset.k][1];
        if (!mf || !mf.insert) return;
        if (ins === '#prev') mf.executeCommand('moveToPreviousChar');
        else if (ins === '#next') mf.executeCommand('moveToNextChar');
        else if (ins === '#del') mf.executeCommand('deleteBackward');
        else if (ins === '#clear') mf.value = '';
        else mf.insert(ins, { selectionMode: 'placeholder', focus: true, scrollIntoView: true });
        if (!matchMedia('(pointer: coarse)').matches) mf.focus();
        updateTracer();
    });
    $('tracer-examples').innerHTML = TRACER_EXAMPLES.map(([l, t], k) =>
        `<button type="button" class="tracer-chip" data-k="${k}">${t}</button>`).join('');
    $('tracer-examples').addEventListener('click', e => {
        const b = e.target.closest('.tracer-chip'); if (!b || !mf) return;
        mf.value = TRACER_EXAMPLES[+b.dataset.k][0];
        updateTracer();
    });
    if (mf) {
        mf.addEventListener('input', updateTracer);
        // Sur téléphone : nos touches remplacent le clavier du téléphone
        const quietKeyboard = () => {
            if (!matchMedia('(pointer: coarse)').matches) return;
            const ta = mf.shadowRoot && mf.shadowRoot.querySelector('textarea');
            if (ta) ta.setAttribute('inputmode', 'none');
        };
        customElements.whenDefined('math-field').then(() => { quietKeyboard(); updateTracer(); });
        mf.addEventListener('focusin', quietKeyboard);
    }

    // Déplacer le repère (glisser) et lire les coordonnées (survol)
    graphCanvas.style.touchAction = 'none';
    graphCanvas.addEventListener('pointerdown', e => {
        G.drag = { x: e.clientX, y: e.clientY, ox: G.ox, oy: G.oy };
        graphCanvas.setPointerCapture(e.pointerId);
    });
    graphCanvas.addEventListener('pointermove', e => {
        const r = graphCanvas.getBoundingClientRect();
        if (G.drag) {
            G.ox = G.drag.ox + (e.clientX - G.drag.x);
            G.oy = G.drag.oy + (e.clientY - G.drag.y);
        }
        G.hoverX = e.clientX - r.left;
        requestAnimationFrame(drawGraph);
    });
    const endDrag = () => { G.drag = null; };
    graphCanvas.addEventListener('pointerup', endDrag);
    graphCanvas.addEventListener('pointercancel', endDrag);
    graphCanvas.addEventListener('pointerleave', () => { G.hoverX = null; requestAnimationFrame(drawGraph); });
    graphCanvas.addEventListener('wheel', e => {
        e.preventDefault();
        zoomGraph(e.deltaY < 0 ? 1.15 : 1 / 1.15, e.offsetX, e.offsetY);
    }, { passive: false });
    window.addEventListener('resize', () => { if (graphCanvas.offsetParent) drawGraph(); });
}

function initGraph() {
    setupTracer();
    // La vue vient de s'afficher : on mesure le canvas à l'image suivante
    requestAnimationFrame(() => { updateTracer(); });
}

function updateTracer() {
    const mf = tracerField(), msg = $('func-error');
    const latex = mf && typeof mf.value === 'string' ? mf.value : (mf ? mf.textContent : '');
    try {
        G.f = fxCompile(latex);
        msg.textContent = '';
        msg.className = 'tracer-msg';
    } catch (e) {
        G.f = null;
        msg.className = 'tracer-msg warn';
        msg.textContent = !(e instanceof FxError) ? "Expression non reconnue."
            : e.message === 'empty' ? 'Écris une fonction de x, par exemple x² ou 2x + 1.'
            : e.message === 'incomplete' ? 'Expression incomplète : remplis les cases vides et ferme les parenthèses.'
            : e.message;
    }
    drawGraph();
}

function zoomGraph(k, ax, ay) {
    const size = graphCanvas.clientWidth || 400;
    if (ax === undefined) { ax = size / 2; ay = size / 2; }
    const ns = Math.min(400, Math.max(4, G.scale * k));
    const cx = size / 2 + G.ox, cy = size / 2 + G.oy;
    // le point sous le curseur reste fixe
    const mx = (ax - cx) / G.scale, my = (cy - ay) / G.scale;
    G.scale = ns;
    G.ox = ax - size / 2 - mx * ns;
    G.oy = ay - size / 2 + my * ns;
    drawGraph();
}
function resetGraph() { G.scale = 40; G.ox = 0; G.oy = 0; drawGraph(); }

function niceStep(scale) {
    const steps = [0.05, 0.1, 0.2, 0.25, 0.5, 1, 2, 5, 10, 20, 25, 50, 100, 200, 500];
    return steps.find(s => s * scale >= 42) || 1000;
}

function drawGraph() {
    if (!gCtx || !graphCanvas.offsetParent) return;
    const W = fitCanvas(graphCanvas, gCtx, 520), H = W;
    const ctx = gCtx, s = G.scale;
    const cx = W / 2 + G.ox, cy = H / 2 + G.oy;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#fdfdff'; ctx.fillRect(0, 0, W, H);

    // Quadrillage
    const step = niceStep(s);
    ctx.lineWidth = 1;
    ctx.strokeStyle = '#ececf4';
    ctx.beginPath();
    const kx0 = Math.ceil((0 - cx) / s / step), kx1 = Math.floor((W - cx) / s / step);
    const ky0 = Math.ceil((cy - H) / s / step), ky1 = Math.floor(cy / s / step);
    for (let k = kx0; k <= kx1; k++) { const x = Math.round(cx + k * step * s) + 0.5; ctx.moveTo(x, 0); ctx.lineTo(x, H); }
    for (let k = ky0; k <= ky1; k++) { const y = Math.round(cy - k * step * s) + 0.5; ctx.moveTo(0, y); ctx.lineTo(W, y); }
    ctx.stroke();

    // Axes (collés au bord s'ils sortent de l'écran)
    const ax = Math.min(W - 1, Math.max(0, cx)), ay = Math.min(H - 1, Math.max(0, cy));
    ctx.strokeStyle = '#2d2d3a'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(0, ay); ctx.lineTo(W, ay); ctx.moveTo(ax, 0); ctx.lineTo(ax, H); ctx.stroke();
    ctx.fillStyle = '#2d2d3a';
    ctx.beginPath(); ctx.moveTo(W, ay); ctx.lineTo(W - 9, ay - 5); ctx.lineTo(W - 9, ay + 5); ctx.fill();
    ctx.beginPath(); ctx.moveTo(ax, 0); ctx.lineTo(ax - 5, 9); ctx.lineTo(ax + 5, 9); ctx.fill();

    // Graduations
    ctx.font = '11px system-ui, sans-serif'; ctx.fillStyle = '#6b6b7b';
    const dec = step < 1 ? 2 : 0;
    ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    const lblY = ay + 16 > H ? ay - 16 : ay + 5;
    for (let k = kx0; k <= kx1; k++) {
        if (k === 0) continue;
        const x = cx + k * step * s;
        if (x < 12 || x > W - 14) continue;
        ctx.fillText(frNum(k * step, dec), x, lblY);
        ctx.fillRect(Math.round(x), ay - 3, 1, 6);
    }
    ctx.textAlign = ax + 40 > W ? 'right' : 'left'; ctx.textBaseline = 'middle';
    const lblX = ax + 40 > W ? ax - 6 : ax + 6;
    for (let k = ky0; k <= ky1; k++) {
        if (k === 0) continue;
        const y = cy - k * step * s;
        if (y < 14 || y > H - 10) continue;
        ctx.fillText(frNum(k * step, dec), lblX, y);
        ctx.fillRect(ax - 3, Math.round(y), 6, 1);
    }
    if (cx > 0 && cx < W && cy > 0 && cy < H) { ctx.textAlign = 'right'; ctx.textBaseline = 'top'; ctx.fillText('0', cx - 4, cy + 4); }
    ctx.font = 'italic 13px Georgia, serif'; ctx.fillStyle = '#2d2d3a';
    ctx.textAlign = 'right'; ctx.textBaseline = 'bottom'; ctx.fillText('x', W - 4, ay - 6);
    ctx.textAlign = 'left'; ctx.textBaseline = 'top'; ctx.fillText('y', ax + 8, 2);

    if (!G.f) return;

    // Courbe : un point par pixel, on lève le crayon aux trous et aux sauts (1/x, tan x)
    ctx.strokeStyle = '#8459cf'; ctx.lineWidth = 2.5; ctx.lineJoin = 'round';
    ctx.beginPath();
    let pen = false, prev = null;
    for (let px = 0; px <= W; px += 0.5) {
        const x = (px - cx) / s;
        let y;
        try { y = G.f(x); } catch (e) { y = NaN; }
        if (!isFinite(y)) { pen = false; prev = null; continue; }
        let py = cy - y * s;
        if (prev !== null && Math.abs(py - prev) > H * 1.5) { pen = false; }
        prev = py;
        py = Math.max(-H, Math.min(2 * H, py));
        if (!pen) { ctx.moveTo(px, py); pen = true; } else ctx.lineTo(px, py);
    }
    ctx.stroke();

    // Lecture du point sous la souris
    if (G.hoverX !== null && !G.drag) {
        const x = (G.hoverX - cx) / s;
        let y; try { y = G.f(x); } catch (e) { y = NaN; }
        if (isFinite(y)) {
            const py = cy - y * s;
            if (py > -5 && py < H + 5) {
                ctx.setLineDash([4, 4]); ctx.strokeStyle = '#b9a5e6'; ctx.lineWidth = 1;
                ctx.beginPath(); ctx.moveTo(G.hoverX, ay); ctx.lineTo(G.hoverX, py); ctx.stroke(); ctx.setLineDash([]);
                ctx.fillStyle = '#f5a623'; ctx.beginPath(); ctx.arc(G.hoverX, py, 5, 0, Math.PI * 2); ctx.fill();
                const txt = `(${frNum(x, 2)} ; ${frNum(y, 2)})`;
                ctx.font = 'bold 12px system-ui, sans-serif';
                const tw = ctx.measureText(txt).width + 12;
                let bx = G.hoverX + 10, by = py - 30;
                if (bx + tw > W) bx = G.hoverX - 10 - tw;
                if (by < 4) by = py + 10;
                ctx.fillStyle = 'rgba(255,255,255,0.95)'; ctx.strokeStyle = '#8459cf'; ctx.lineWidth = 1;
                ctx.beginPath(); ctx.roundRect ? ctx.roundRect(bx, by, tw, 22, 6) : ctx.rect(bx, by, tw, 22); ctx.fill(); ctx.stroke();
                ctx.fillStyle = '#2d2d3a'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
                ctx.fillText(txt, bx + 6, by + 11);
            }
        }
    }
}

/* =============================================================================
   2. ÉQUATIONS PAS À PAS : générateur illimité, 4 niveaux
   Une équation est stockée comme  lhs = rhs  avec  side = { x: coef, c: constante }.
   ============================================================================= */
const EQ_LEVELS = {
    1: 'x + a = b',
    2: 'ax + b = c',
    3: 'x des deux côtés',
    4: 'Solutions en fraction'
};
const EQ = { level: 1, state: null, start: null, history: [], op: null, solved: 0, done: false };

const rint = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const rnz = (a, b) => { let v; do { v = rint(a, b); } while (v === 0); return v; };
const eqClean = f => (Math.abs(f - Math.round(f)) < 1e-9 ? Math.round(f) : f);

function eqGenerate(level) {
    let lhs, rhs;
    if (level === 1) {
        const s = rint(-9, 15), a = rnz(-12, 12);
        lhs = { x: 1, c: a }; rhs = { x: 0, c: s + a };
    } else if (level === 2) {
        const s = rint(-8, 10), a = rnz(2, 9) * (Math.random() < 0.3 ? -1 : 1);
        const b = Math.random() < 0.3 ? 0 : rnz(-15, 15);
        lhs = { x: a, c: b }; rhs = { x: 0, c: a * s + b };
    } else if (level === 3) {
        const s = rint(-8, 10);
        let a, c; do { a = rnz(-9, 9); c = rnz(-9, 9); } while (a === c);
        const b = rnz(-15, 15);
        lhs = { x: a, c: b }; rhs = { x: c, c: a * s + b - c * s };
    } else {
        // solution p/q non entière ; d reste entier car (a − c)·(p/q) = p quand a − c = q
        const q = rnz(2, 7) * (Math.random() < 0.5 ? -1 : 1);
        let p; do { p = rnz(-20, 20); } while (p % q === 0);
        const c = rnz(-6, 6), a = c + q, b = rnz(-12, 12);
        if (a === 0) return eqGenerate(4);
        lhs = { x: a, c: b }; rhs = { x: c, c: p + b };
    }
    if (Math.random() < 0.2 && level <= 2) [lhs, rhs] = [rhs, lhs];     // parfois x à droite
    return { lhs, rhs };
}

// Décimal -> fraction LaTeX (dénominateur ≤ 100)
function eqFrac(x) {
    if (Math.abs(x) < 1e-9) return '0';
    if (Math.abs(x - Math.round(x)) < 1e-9) return String(Math.round(x));
    const sign = x < 0 ? '-' : '', ax = Math.abs(x);
    for (let d = 2; d <= 100; d++) {
        const n = ax * d;
        if (Math.abs(n - Math.round(n)) < 1e-7) return `${sign}\\frac{${Math.round(n)}}{${d}}`;
    }
    return String(parseFloat(x.toFixed(3))).replace('.', '{,}');
}

function eqSide(t) {
    let s = '';
    if (Math.abs(t.x) > 1e-9) {
        const neg = t.x < 0, n = eqFrac(Math.abs(t.x));
        let xs;
        if (n === '1') xs = 'x';
        else if (n.startsWith('\\frac')) {
            const m = n.match(/\\frac\{(\d+)\}\{(\d+)\}/);
            xs = m[1] === '1' ? `\\frac{x}{${m[2]}}` : `\\frac{${m[1]}x}{${m[2]}}`;
        } else xs = n + 'x';
        s += (neg ? '-' : '') + xs;
    }
    if (Math.abs(t.c) > 1e-9) {
        const neg = t.c < 0, n = eqFrac(Math.abs(t.c));
        s += s ? (neg ? ' - ' : ' + ') + n : (neg ? '-' : '') + n;
    }
    return s || '0';
}
const eqTex = st => `${eqSide(st.lhs)} = ${eqSide(st.rhs)}`;

// Saisie de l'élève : 7, -2, 2,5, 1/3, x, -x, 3x, 2,5x
function eqParse(str) {
    str = String(str).replace(/\s+/g, '').replace(/−/g, '-').replace(/,/g, '.').toLowerCase();
    if (!str) return null;
    const m = str.match(/^([+-]?)(\d*\.?\d*)(?:\/(\d+(?:\.\d+)?))?(x?)$/);
    if (!m || (!m[2] && !m[4]) || (m[3] && !m[2])) return null;
    let v = m[2] === '' ? 1 : parseFloat(m[2]);
    if (isNaN(v)) return null;
    if (m[3]) { const d = parseFloat(m[3]); if (!d) return null; v /= d; }
    if (m[1] === '-') v = -v;
    return m[4] ? { x: v, c: 0 } : { x: 0, c: v };
}
const eqValTex = v => {
    const t = eqSide(v);
    return /^-/.test(t) ? `\\left(${t}\\right)` : t;
};

function initEquation() {
    renderEqLevels();
    eqNew();
}
function renderEqLevels() {
    const box = $('eq-levels');
    if (!box) return;
    box.innerHTML = Object.entries(EQ_LEVELS).map(([k, l]) =>
        `<button type="button" class="eq-level ${+k === EQ.level ? 'active' : ''}" onclick="setEqLevel(${k})"><b>Niveau ${k}</b><span>${l}</span></button>`).join('');
}
function setEqLevel(k) { EQ.level = k; renderEqLevels(); eqNew(); }

function eqNew() {
    EQ.start = eqGenerate(EQ.level);
    EQ.state = JSON.parse(JSON.stringify(EQ.start));
    EQ.history = []; EQ.op = null; EQ.done = false;
    $('eq-input-val').value = '';
    eqMsg('');
    $('eq-hint').textContent = '';
    renderEquationUI();
}
function nextEquation() { eqNew(); }

function setEqOp(op) {
    EQ.op = op;
    document.querySelectorAll('.eq-op-btn').forEach(b => b.classList.toggle('active', b.dataset.op === op));
    $('eq-selected-op-display').textContent = { '+': '+', '-': '−', '*': '×', '/': '÷' }[op];
    eqMsg('');
    if (!matchMedia('(pointer: coarse)').matches) $('eq-input-val').focus();
}
function eqMsg(t) { $('eq-error-msg').textContent = t; }

function applyEqOp() {
    if (EQ.done) return;
    if (!EQ.op) return eqMsg("Choisis d'abord une opération : +, −, × ou ÷.");
    const raw = $('eq-input-val').value;
    const v = eqParse(raw);
    if (!v) return eqMsg('Saisie non reconnue. Exemples : 7, −3, 2x, 1/2.');
    const isMul = EQ.op === '*' || EQ.op === '/';
    if (isMul && v.x !== 0) return eqMsg('On multiplie ou on divise seulement par un nombre (pas par x).');
    if (isMul && v.c === 0) return eqMsg(EQ.op === '/' ? 'Diviser par 0 est impossible !' : 'Multiplier par 0 efface tout : choisis un autre nombre.');
    const before = JSON.parse(JSON.stringify(EQ.state));
    const st = EQ.state;
    for (const side of [st.lhs, st.rhs]) {
        if (EQ.op === '+') { side.x += v.x; side.c += v.c; }
        if (EQ.op === '-') { side.x -= v.x; side.c -= v.c; }
        if (EQ.op === '*') { side.x *= v.c; side.c *= v.c; }
        if (EQ.op === '/') { side.x /= v.c; side.c /= v.c; }
        side.x = eqClean(side.x); side.c = eqClean(side.c);
    }
    EQ.history.push({ before, op: EQ.op, val: v });
    setTimeout(() => { const t = EQ.done ? $('eq-success-container') : $('eq-action-container'); t.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }, 250);
    EQ.op = null;
    $('eq-input-val').value = '';
    $('eq-selected-op-display').textContent = '…';
    $('eq-hint').textContent = '';
    document.querySelectorAll('.eq-op-btn').forEach(b => b.classList.remove('active'));
    eqMsg('');
    renderEquationUI();
}

function undoEq() {
    const last = EQ.history.pop();
    if (!last) return;
    EQ.state = last.before; EQ.done = false;
    eqMsg('');
    renderEquationUI();
}

// Indice : rassembler les x à gauche, puis isoler, puis diviser
function eqHint() {
    const { lhs, rhs } = EQ.state;
    const xSide = Math.abs(lhs.x) > 1e-9 ? lhs : rhs;
    const other = xSide === lhs ? rhs : lhs;
    const tex = v => `$${eqSide(v)}$`;
    let t;
    if (Math.abs(lhs.x) > 1e-9 && Math.abs(rhs.x) > 1e-9) {
        const r = { x: rhs.x, c: 0 };
        t = rhs.x > 0 ? `Rassemble les x d'un seul côté : soustrais ${tex(r)} aux deux membres.` : `Rassemble les x d'un seul côté : ajoute ${tex({ x: -rhs.x, c: 0 })} aux deux membres.`;
    } else if (Math.abs(xSide.c) > 1e-9) {
        t = xSide.c > 0 ? `Isole le terme en x : soustrais ${tex({ x: 0, c: xSide.c })} aux deux membres.` : `Isole le terme en x : ajoute ${tex({ x: 0, c: -xSide.c })} aux deux membres.`;
    } else {
        t = `Il reste ${tex(xSide)} : divise les deux membres par ${tex({ x: 0, c: xSide.x })}.`;
    }
    void other;
    $('eq-hint').innerHTML = '💡 ' + t;
    typeset($('eq-hint'));
}

function eqOpText(op, v) {
    const val = `$${eqValTex(v)}$`;
    return {
        '+': `On ajoute ${val} aux deux membres.`,
        '-': `On soustrait ${val} aux deux membres.`,
        '*': `On multiplie les deux membres par ${val}.`,
        '/': `On divise les deux membres par ${val}.`
    }[op];
}

function renderEquationUI() {
    const hist = $('eq-history-container');
    const st = EQ.state;
    const colorOp = (op, v) => `{\\color{#8459cf}{\\,${{ '+': '+', '-': '-', '*': '\\times', '/': '\\div' }[op]} ${eqValTex(v)}}}`;
    const wrap = side => { const t = eqSide(side); return /[+-]/.test(t.replace(/^-/, '')) ? `\\left(${t}\\right)` : t; };

    let html = `<div class="eq-history-step eq-start"><div class="eq-step-text">Équation de départ</div><div class="eq-step-math">$$${eqTex(EQ.start)}$$</div></div>`;
    EQ.history.forEach((h, k) => {
        const after = EQ.history[k + 1] ? EQ.history[k + 1].before : st;
        html += `<div class="eq-history-step">
            <div class="eq-step-text">${eqOpText(h.op, h.val)}</div>
            <div class="eq-step-math">$$${wrap(h.before.lhs)}${colorOp(h.op, h.val)} = ${wrap(h.before.rhs)}${colorOp(h.op, h.val)}$$</div>
            <div class="eq-step-result">$$${eqTex(after)}$$</div>
        </div>`;
    });
    hist.innerHTML = html;

    $('eq-current-display').innerHTML = `$$${eqTex(st)}$$`;
    $('eq-progress').innerHTML = `Niveau ${EQ.level} · <b>${EQ.solved}</b> ✓`;
    $('eq-undo').disabled = EQ.history.length === 0;

    const xL = Math.abs(st.lhs.x) > 1e-9, xR = Math.abs(st.rhs.x) > 1e-9;
    const solvedL = Math.abs(st.lhs.x - 1) < 1e-9 && Math.abs(st.lhs.c) < 1e-9 && !xR;
    const solvedR = Math.abs(st.rhs.x - 1) < 1e-9 && Math.abs(st.rhs.c) < 1e-9 && !xL;
    const success = $('eq-success-container'), action = $('eq-action-container');
    if (solvedL || solvedR) {
        const sol = eqFrac(solvedL ? st.rhs.c : st.lhs.c);
        EQ.done = true; EQ.solved++;
        $('eq-progress').innerHTML = `Niveau ${EQ.level} · <b>${EQ.solved}</b> ✓`;
        action.style.display = 'none'; success.style.display = 'block';
        $('eq-success-math-display').innerHTML = `$$x = ${sol}$$`;
        $('eq-solution-text').innerHTML = `Bravo ! La solution de l'équation est $${sol}$ (en ${EQ.history.length} étape${EQ.history.length > 1 ? 's' : ''}).`;
        if (window.launchSuccessConfetti && EQ.solved % 5 === 0) launchSuccessConfetti();
    } else {
        action.style.display = 'block'; success.style.display = 'none';
        if (!xL && !xR) eqMsg("Le x a disparu des deux côtés : cette étape ne permet plus de trouver x. Clique sur « Annuler ».");
    }
    typeset([hist, $('eq-current-display'), success]);
}

/* =============================================================================
   3. CONVERTISSEUR
   Chaque unité : [nom, facteur vers l'unité de base]. Température : formules affines.
   « table » : colonnes du tableau de conversion (une case par chiffre).
   ============================================================================= */
const CONV = {
    length: { label: '📏 Longueur', def: ['km', 'm'], units: [['km', 1e3], ['hm', 100], ['dam', 10], ['m', 1], ['dm', 0.1], ['cm', 0.01], ['mm', 1e-3], ['µm', 1e-6], ['nm', 1e-9], ['mile', 1609.344]],
        table: ['km', 'hm', 'dam', 'm', 'dm', 'cm', 'mm'].map(u => [[u, u]]) },
    area: { label: '⬛ Aire', def: ['m²', 'cm²'], units: [['km²', 1e6], ['hm²', 1e4], ['dam²', 100], ['m²', 1], ['dm²', 1e-2], ['cm²', 1e-4], ['mm²', 1e-6], ['ha', 1e4], ['a', 100], ['ca', 1]],
        table: ['km²', 'hm²', 'dam²', 'm²', 'dm²', 'cm²', 'mm²'].map(u => [u, [['', null], [{ 'hm²': 'ha', 'dam²': 'a', 'm²': 'ca' }[u] || '', u + '|' + ({ 'hm²': 'ha', 'dam²': 'a', 'm²': 'ca' }[u] || '')]]]) },
    volume: { label: '🧊 Volume', def: ['L', 'cm³'], units: [['m³', 1000], ['dm³', 1], ['cm³', 1e-3], ['mm³', 1e-6], ['hL', 100], ['daL', 10], ['L', 1], ['dL', 0.1], ['cL', 0.01], ['mL', 1e-3]],
        table: [['m³', [['', null], ['', null], ['m³', 'm³']]], ['dm³', [['hL', 'hL'], ['daL', 'daL'], ['L', 'dm³|L']]], ['cm³', [['dL', 'dL'], ['cL', 'cL'], ['mL', 'cm³|mL']]], ['mm³', [['', null], ['', null], ['mm³', 'mm³']]]] },
    mass: { label: '⚖️ Masse', def: ['kg', 'g'], units: [['t', 1e6], ['kg', 1e3], ['hg', 100], ['dag', 10], ['g', 1], ['dg', 0.1], ['cg', 0.01], ['mg', 1e-3], ['µg', 1e-6]],
        table: ['kg', 'hg', 'dag', 'g', 'dg', 'cg', 'mg'].map(u => [[u, u]]) },
    time: { label: '⏱️ Temps', def: ['h', 'min'], units: [['an (365 j)', 31536000], ['semaine', 604800], ['j', 86400], ['h', 3600], ['min', 60], ['s', 1], ['ms', 1e-3], ['µs', 1e-6]] },
    speed: { label: '🚀 Vitesse', def: ['km/h', 'm/s'], units: [['km/h', 1 / 3.6], ['m/s', 1], ['km/s', 1000], ['mph', 0.44704], ['nœud', 1852 / 3600]] },
    temp: { label: '🌡️ Température', def: ['°C', 'K'], affine: true, units: [['°C', [1, 273.15]], ['K', [1, 0]], ['°F', [5 / 9, 273.15 - 32 * 5 / 9]]] },
    pressure: { label: '🎈 Pression', def: ['bar', 'hPa'], units: [['Pa', 1], ['hPa', 100], ['kPa', 1e3], ['MPa', 1e6], ['bar', 1e5], ['mbar', 100], ['atm', 101325], ['mmHg', 133.322]] },
    energy: { label: '⚡ Énergie', def: ['kWh', 'J'], units: [['J', 1], ['kJ', 1e3], ['MJ', 1e6], ['Wh', 3600], ['kWh', 3.6e6], ['cal', 4.184], ['kcal', 4184], ['eV', 1.602176634e-19]] },
    cmol: { label: '🧪 Concentration (mol)', def: ['mol/L', 'mmol/L'], units: [['mol/L', 1], ['mmol/L', 1e-3], ['µmol/L', 1e-6], ['mol/m³', 1e-3], ['mol/mL', 1e3]] },
    cmass: { label: '🧂 Concentration (g)', def: ['g/L', 'mg/L'], units: [['g/L', 1], ['mg/L', 1e-3], ['µg/L', 1e-6], ['g/mL', 1e3], ['mg/mL', 1], ['kg/m³', 1]] },
    data: { label: '💾 Données', def: ['Go', 'Mo'], units: [['To', 1e12], ['Go', 1e9], ['Mo', 1e6], ['ko', 1e3], ['o', 1], ['bit', 0.125]] }
};
let convCat = 'length';

function initConverter() {
    const tabs = $('conv-tabs');
    if (tabs && !tabs.dataset.built) {
        tabs.dataset.built = '1';
        tabs.innerHTML = Object.entries(CONV).map(([k, c]) =>
            `<button class="conv-tab" data-cat="${k}" onclick="setConvCategory('${k}')">${c.label}</button>`).join('');
    }
    setConvCategory(convCat);
}

function setConvCategory(cat) {
    convCat = cat;
    document.querySelectorAll('.conv-tab').forEach(t => t.classList.toggle('active', t.dataset.cat === cat));
    const c = CONV[cat];
    for (const n of [1, 2]) {
        const sel = $('conv-unit-' + n);
        sel.innerHTML = c.units.map(([u], k) => `<option value="${k}">${u}</option>`).join('');
        sel.value = String(c.units.findIndex(([u]) => u === c.def[n - 1]));
    }
    $('conv-input-1').value = 1;
    calculateConv(1);
}

function convToBase(c, k, v) { const f = c.units[k][1]; return c.affine ? v * f[0] + f[1] : v * f; }
function convFromBase(c, k, b) { const f = c.units[k][1]; return c.affine ? (b - f[1]) / f[0] : b / f; }

// Arrondi propre (évite 0,30000000004)
function convRound(v) {
    if (v === 0 || !isFinite(v)) return v;
    return parseFloat(v.toPrecision(12));
}
function convDisplay(v) {
    if (v !== 0 && (Math.abs(v) < 1e-6 || Math.abs(v) >= 1e15)) {
        const [m, e] = v.toExponential(4).split('e');
        return `${frNum(parseFloat(m), 4)} × 10<sup>${parseInt(e, 10)}</sup>`;
    }
    return frNum(convRound(v), 10);
}
function factorText(f) {
    const e = Math.log10(f);
    if (Math.abs(e - Math.round(e)) < 1e-9 && Math.abs(e) > 6) return `10<sup>${Math.round(e)}</sup>`;
    return frNum(convRound(f), 10);
}

function calculateConv(src) {
    const c = CONV[convCat];
    const i1 = $('conv-input-1'), i2 = $('conv-input-2');
    const k1 = +$('conv-unit-1').value, k2 = +$('conv-unit-2').value;
    const u1 = c.units[k1][0], u2 = c.units[k2][0];
    const read = el => parseFloat(String(el.value).replace(/\s/g, '').replace(',', '.'));
    const show = v => { const r = convRound(v); return /e/.test(String(r)) ? String(r) : String(r).replace('.', ','); };
    let v1, v2;
    if (src === 2) {
        v2 = read(i2); if (isNaN(v2)) { i1.value = ''; return convExplain(); }
        v1 = convFromBase(c, k1, convToBase(c, k2, v2)); i1.value = show(v1);
    } else {
        v1 = read(i1); if (isNaN(v1)) { i2.value = ''; return convExplain(); }
        v2 = convFromBase(c, k2, convToBase(c, k1, v1)); i2.value = show(v2);
    }
    convExplain(c, k1, k2, u1, u2, v1, v2);
}

function convExplain(c, k1, k2, u1, u2, v1, v2) {
    const box = $('conv-formula'), tbl = $('conv-table');
    if (!c) { box.innerHTML = ''; tbl.innerHTML = ''; return; }
    let html = `<div class="conv-result">${convDisplay(v1)} ${u1} = <b>${convDisplay(v2)} ${u2}</b></div>`;
    if (c.affine) {
        const rules = { temp: 'T (K) = θ (°C) + 273,15 &nbsp;·&nbsp; θ (°F) = 1,8 × θ (°C) + 32' };
        html += `<div class="conv-rule">${rules[convCat]}</div>`;
    } else if (k1 !== k2) {
        const f = c.units[k1][1] / c.units[k2][1];
        html += f >= 1
            ? `<div class="conv-rule">1 ${u1} = ${factorText(f)} ${u2} : pour passer de ${u1} à ${u2}, on <b>multiplie par ${factorText(f)}</b>.</div>`
            : `<div class="conv-rule">1 ${u2} = ${factorText(1 / f)} ${u1} : pour passer de ${u1} à ${u2}, on <b>divise par ${factorText(1 / f)}</b>.</div>`;
    }
    box.innerHTML = html;
    tbl.innerHTML = c.table ? convTable(c, u1, u2, v1, v2) : '';
}

// Tableau de conversion : chaque case contient un chiffre ; la virgule se place
// derrière la colonne de l'unité.
function convTable(c, u1, u2, v1, v2) {
    // Liste plate des sous-colonnes : { group, sub, keys }
    const cols = [];
    c.table.forEach(g => {
        if (Array.isArray(g[1]) && Array.isArray(g[1][0])) {          // groupe avec sous-colonnes (volume)
            g[1].forEach(([lab, keys]) => cols.push({ group: g[0], sub: lab, keys: keys ? keys.split('|').filter(Boolean) : [] }));
        } else {
            g.forEach(([lab, keys]) => cols.push({ group: lab, sub: '', keys: keys ? keys.split('|').filter(Boolean) : [] }));
        }
    });
    const pos = u => cols.findIndex(col => col.keys.includes(u));
    const p1 = pos(u1), p2 = pos(u2);
    if (p1 < 0 || p2 < 0 || !isFinite(v1) || v1 < 0) return '';
    const str = convRound(v1).toString();
    if (/e/.test(str)) return '';
    const [ip, fp = ''] = str.split('.');
    const cells = new Array(cols.length).fill(null);
    let first = Infinity, last = -Infinity;
    const put = (k, d, added) => { if (k < 0 || k >= cols.length) throw 0; cells[k] = { d, added }; first = Math.min(first, k); last = Math.max(last, k); };
    try {
        const intDigits = ip === '0' && fp ? '' : ip;
        [...intDigits].forEach((d, k) => put(p1 - (intDigits.length - 1 - k), d, false));
        [...fp].forEach((d, k) => put(p1 + 1 + k, d, false));
        if (!intDigits && !fp) put(p1, '0', false);
        // zéros ajoutés pour atteindre l'unité d'arrivée
        const f0 = first, l0 = last;
        for (let k = l0 + 1; k <= p2; k++) put(k, '0', true);
        for (let k = p2; k < f0; k++) put(k, '0', true);
    } catch (e) { return ''; }
    // Ligne d'en-tête (groupes) + sous-colonnes
    const groups = [];
    cols.forEach(col => { const g = groups[groups.length - 1]; if (g && g.name === col.group) g.n++; else groups.push({ name: col.group, n: 1 }); });
    const hasSub = cols.some(col => col.sub);
    let h = '<div class="conv-table-wrap"><table class="conv-table"><thead><tr>';
    h += groups.map(g => `<th colspan="${g.n}">${g.name}</th>`).join('') + '</tr>';
    if (hasSub) h += '<tr class="conv-sub">' + cols.map(col => `<th>${col.sub}</th>`).join('') + '</tr>';
    h += '</thead><tbody><tr>';
    h += cols.map((col, k) => {
        const cell = cells[k];
        const cls = [k === p1 ? 'src' : '', k === p2 ? 'dst' : '', cell && cell.added ? 'added' : ''].join(' ');
        return `<td class="${cls}">${cell ? cell.d : ''}${k === p2 && cells[k + 1] ? '<span class="conv-comma">,</span>' : ''}</td>`;
    }).join('');
    h += '</tr></tbody></table></div>';
    h += `<p class="conv-table-legend"><span class="lg src"></span> chiffre des unités en ${u1} &nbsp; <span class="lg dst"></span> en ${u2}${cells.some(x => x && x.added) ? ' &nbsp; <span class="lg-added">0</span> zéros ajoutés' : ''}</p>`;
    return h;
}

/* =============================================================================
   4. MASSE MOLAIRE
   Formule tapée au clavier ou avec les touches : C6H12O6, Ca(OH)2, CuSO4·5H2O
   ============================================================================= */
const MOL_EXAMPLES = ['H2O', 'CO2', '3CO2', 'NaCl', 'C6H12O6', 'Ca(OH)2', 'CuSO4·5H2O', '2H2+O2'];
const MOL_KEYS = ['H', 'C', 'N', 'O', 'Na', 'Mg', 'Al', 'Si', 'P', 'S', 'Cl', 'K', 'Ca', 'Fe', 'Cu', 'Zn', 'Br', 'Ag', 'I', 'Mn'];

function molMasses() {
    if (!molMasses.cache) molMasses.cache = Object.fromEntries((window.fullElements || fullElements).map(e => [e.s, { a: e.a, n: e.n }]));
    return molMasses.cache;
}

function initMol() {
    const kb = $('mol-keys');
    if (kb && !kb.dataset.built) {
        kb.dataset.built = '1';
        kb.innerHTML =
            `<div class="mol-key-row mol-digits">${'1234567890'.split('').map(d => `<button type="button" class="btn-calc num" data-ins="${d}">${d}</button>`).join('')}</div>
             <div class="mol-key-row mol-atoms">${MOL_KEYS.map(s => `<button type="button" class="btn-calc atom ${['C', 'H', 'O', 'N'].includes(s) ? 'main' : ''}" data-ins="${s}">${s}</button>`).join('')}</div>
             <div class="mol-key-row mol-actions">
               <button type="button" class="btn-calc num" data-ins="(">(</button>
               <button type="button" class="btn-calc num" data-ins=")">)</button>
               <button type="button" class="btn-calc num" data-ins="·" title="Hydrate (ex : CuSO₄·5H₂O)">·</button>
               <button type="button" class="btn-calc num" data-ins="+" title="Additionner plusieurs espèces">+</button>
               <button type="button" class="btn-calc action red" data-act="del" title="Effacer le dernier caractère">⌫</button>
               <button type="button" class="btn-calc action" data-act="clear">Tout effacer</button>
             </div>`;
        kb.addEventListener('pointerdown', e => {
            const b = e.target.closest('button'); if (!b) return;
            e.preventDefault();
            const inp = $('mol-input');
            if (b.dataset.ins) {
                const s = inp.selectionStart ?? inp.value.length, en = inp.selectionEnd ?? inp.value.length;
                inp.value = inp.value.slice(0, s) + b.dataset.ins + inp.value.slice(en);
                const p = s + b.dataset.ins.length; inp.setSelectionRange(p, p);
            } else if (b.dataset.act === 'del') {
                const s = inp.selectionStart ?? inp.value.length, en = inp.selectionEnd ?? inp.value.length;
                if (s !== en) { inp.value = inp.value.slice(0, s) + inp.value.slice(en); inp.setSelectionRange(s, s); }
                else if (s > 0) { inp.value = inp.value.slice(0, s - 1) + inp.value.slice(s); inp.setSelectionRange(s - 1, s - 1); }
            } else inp.value = '';
            calculateComplexMass();
        });
        $('mol-examples').innerHTML = MOL_EXAMPLES.map(f => `<button type="button" class="tracer-chip" data-f="${f}">${molPretty(f)}</button>`).join('');
        $('mol-examples').addEventListener('click', e => {
            const b = e.target.closest('[data-f]'); if (!b) return;
            $('mol-input').value = b.dataset.f; calculateComplexMass();
        });
        $('mol-input').addEventListener('input', calculateComplexMass);
    }
    calculateComplexMass();
}

// H2O -> H<sub>2</sub>O ; le nombre devant (coefficient, hydrate) reste en grand
function molPretty(f) {
    return escapeHTML(f).split('+').map(term => term.replace(/[.*]/g, '·').split('·').map(part =>
        part.replace(/^(\d+)/, '$1\u2009').replace(/([A-Za-z)\]])(\d+)/g, '$1<sub>$2</sub>')).join('·')).join(' + ');
}

function molParse(part, masses) {
    const re = /([A-Z][a-z]?)(\d*)|(\()|(\))(\d*)|([a-z]+)|(\S)/g;
    const stack = [{}];
    let m;
    while ((m = re.exec(part)) !== null) {
        if (m[1]) {
            if (!masses[m[1]]) {
                const hint = m[1].length === 2 && masses[m[1][0]] ? ` (pour deux atomes, écris ${m[1][0]}${m[1][1].toUpperCase()})` : '';
                throw `« ${m[1]} » n'est pas un élément${hint}.`;
            }
            const g = stack[stack.length - 1];
            g[m[1]] = (g[m[1]] || 0) + (m[2] ? parseInt(m[2], 10) : 1);
        } else if (m[3]) stack.push({});
        else if (m[4] !== undefined && m[0].startsWith(')')) {
            if (stack.length < 2) throw 'Il y a une parenthèse fermante en trop.';
            const k = m[5] ? parseInt(m[5], 10) : 1, g = stack.pop(), parent = stack[stack.length - 1];
            for (const a in g) parent[a] = (parent[a] || 0) + g[a] * k;
        } else if (m[6]) {
            const w = m[6], ideas = [];
            if ([...w].every(ch => masses[ch.toUpperCase()])) ideas.push(w.toUpperCase());
            const cap = w[0].toUpperCase() + w.slice(1);
            if (w.length <= 2 && masses[cap]) ideas.push(cap);
            throw `Les symboles des éléments commencent par une majuscule${ideas.length ? ` : tu voulais écrire ${ideas.map(x => '« ' + x + ' »').join(' ou ')} ?` : '.'}`;
        } else if (m[7]) throw `Le caractère « ${m[7]} » n'est pas permis.`;
    }
    if (stack.length !== 1) throw "Une parenthèse n'est pas fermée.";
    return stack[0];
}

function calculateComplexMass() {
    const inp = $('mol-input'), out = $('mol-result-box'), pretty = $('mol-display');
    const raw = inp.value.replace(/\s+/g, '');
    pretty.innerHTML = raw ? molPretty(raw) : '<span class="mol-placeholder-txt">Tape ta molécule…</span>';
    if (!raw) { out.innerHTML = `<p class="mol-empty">Écris une formule avec le clavier ou les touches, par exemple <b>C6H12O6</b>, <b>3CO2</b>, <b>Ca(OH)2</b> ou <b>CuSO4·5H2O</b>. Tu peux aussi additionner : <b>2H2+O2</b>.</p>`; return; }
    const masses = molMasses();
    // Chaque terme : coefficient devant (3CO2 -> 3 × M(CO2)), formule, hydrate éventuel (·5H2O)
    const terms = [];
    try {
        raw.split('+').forEach(t => {
            if (!t) throw 'Il manque une formule autour du signe +.';
            const m = t.match(/^(\d+)(.*)$/);
            const coef = m ? parseInt(m[1], 10) : 1, formula = m ? m[2] : t;
            if (!formula) throw 'Formule incomplète.';
            if (coef === 0) throw 'Un coefficient ne peut pas valoir 0.';
            const counts = {};
            formula.replace(/[.*]/g, '·').split('·').forEach(p => {
                const cm = p.match(/^(\d+)(.*)$/);                       // ·5H2O : 5 molécules d'eau
                const mult = cm ? parseInt(cm[1], 10) : 1, body = cm ? cm[2] : p;
                if (!body) throw 'Formule incomplète.';
                const c = molParse(body, masses);
                for (const a in c) counts[a] = (counts[a] || 0) + c[a] * mult;
            });
            const M = Object.keys(counts).reduce((s2, a) => s2 + counts[a] * masses[a].a, 0);
            terms.push({ coef, formula, counts, M });
        });
    } catch (err) {
        out.innerHTML = `<p class="mol-error">${typeof err === 'string' ? escapeHTML(err) : 'Formule non reconnue.'}</p>`;
        return;
    }
    const fm = v => frNum(v, 3).replace(/(,\d)$/, '$10');            // 1,5 -> 1,50
    const P = f => molPretty(f);
    // Atomes au total (coefficients compris) pour le tableau
    const counts = {};
    terms.forEach(t => { for (const a in t.counts) counts[a] = (counts[a] || 0) + t.counts[a] * t.coef; });
    const atoms = Object.keys(counts);
    const total = terms.reduce((s2, t) => s2 + t.coef * t.M, 0);
    const devOf = t => {
        const at = Object.keys(t.counts);
        return { sym: at.map(a => `${t.counts[a] > 1 ? t.counts[a] + ' × ' : ''}M(${a})`).join(' + '),
                 num: at.map(a => `${t.counts[a] > 1 ? t.counts[a] + ' × ' : ''}${fm(masses[a].a)}`).join(' + ') };
    };
    let head, dev;
    if (terms.length === 1 && terms[0].coef === 1) {
        const t = terms[0], d = devOf(t);
        head = `M(${P(t.formula)}) = <b>${frNum(t.M, 2)}</b> g·mol<sup>−1</sup>`;
        dev = `M(${P(t.formula)}) = ${d.sym}<br>= ${d.num}<br>≈ <b>${frNum(t.M, 2)} g/mol</b>`;
    } else if (terms.length === 1) {
        const t = terms[0], d = devOf(t);
        head = `${t.coef} × M(${P(t.formula)}) = <b>${frNum(t.coef * t.M, 2)}</b> g·mol<sup>−1</sup>`;
        dev = `M(${P(t.formula)}) = ${d.sym}<br>= ${d.num} ≈ ${frNum(t.M, 2)} g/mol<br>
               ${t.coef} × M(${P(t.formula)}) = ${t.coef} × ${frNum(t.M, 2)} ≈ <b>${frNum(t.coef * t.M, 2)} g/mol</b>
               <div class="mol-note">C'est aussi la masse de ${t.coef} mol de ${P(t.formula)} : ${frNum(t.coef * t.M, 2)} g.</div>`;
    } else {
        head = `Total = <b>${frNum(total, 2)}</b> g·mol<sup>−1</sup>`;
        dev = terms.map(t => `${t.coef > 1 ? t.coef + ' × ' : ''}M(${P(t.formula)}) = ${t.coef > 1 ? t.coef + ' × ' + frNum(t.M, 2) + ' = ' : ''}${frNum(t.coef * t.M, 2)} g/mol`).join('<br>')
            + `<br>Total = ${terms.map(t => frNum(t.coef * t.M, 2)).join(' + ')} ≈ <b>${frNum(total, 2)} g/mol</b>`;
    }
    out.innerHTML = `
        <div class="mol-total">${head}</div>
        <div class="mol-dev">${dev}</div>
        <div class="mol-table-wrap"><table class="mol-table">
            <thead><tr><th>Élément</th><th>Atomes</th><th>M (g/mol)</th><th>Contribution</th><th>% en masse</th></tr></thead>
            <tbody>${atoms.map(a => {
                const part = counts[a] * masses[a].a, pct = part / total * 100;
                return `<tr><td><b>${a}</b> <small>${escapeHTML(masses[a].n)}</small></td><td>${counts[a]}</td><td>${fm(masses[a].a)}</td><td>${frNum(part, 2)}</td>
                    <td><div class="mol-bar"><span style="width:${pct.toFixed(1)}%"></span></div>${pct.toFixed(1).replace('.', ',')} %</td></tr>`;
            }).join('')}</tbody>
        </table></div>`;
}
function deleteMolChar() { $('mol-input').value = ''; calculateComplexMass(); }
function addMolChar(ch) { $('mol-input').value += ch; calculateComplexMass(); }

/* =============================================================================
   5. REPÈRE : points et vecteurs avec leurs coordonnées
   Les objets sont stockés en coordonnées mathématiques (pas en pixels).
   ============================================================================= */
const repCanvas = $('repereCanvas');
const rCtx = repCanvas ? repCanvas.getContext('2d') : null;
const R = { points: [], vectors: [], mode: 'point', snap: 1, range: 10, size: 400, start: null, drag: null, dragVec: null, hover: null, hoverVec: null, mouse: null, names: 0, ready: false };
const VEC_COLORS = ['#2f6fde', '#d9480f', '#2b8a3e', '#ae3ec9', '#e8590c', '#1098ad'];

function rName() {
    const n = R.names++;
    return String.fromCharCode(65 + (n % 26)) + (n >= 26 ? Math.floor(n / 26) : '');
}
const rPx = (x, y) => { const u = R.size / (2 * R.range); return [R.size / 2 + x * u, R.size / 2 - y * u]; };
const rMath = (px, py) => { const u = R.size / (2 * R.range); return [(px - R.size / 2) / u, (R.size / 2 - py) / u]; };
const rFind = (px, py) => R.points.find(p => { const [x, y] = rPx(p.x, p.y); return Math.hypot(x - px, y - py) < 14; });
function rFindVector(px, py) {
    return R.vectors.find(v => {
        const a = R.points.find(p => p.id === v.from), b = R.points.find(p => p.id === v.to);
        if (!a || !b) return false;
        const [x1, y1] = rPx(a.x, a.y), [x2, y2] = rPx(b.x, b.y);
        const L2 = (x2 - x1) ** 2 + (y2 - y1) ** 2; if (!L2) return false;
        const t = Math.max(0, Math.min(1, ((px - x1) * (x2 - x1) + (py - y1) * (y2 - y1)) / L2));
        return Math.hypot(px - (x1 + t * (x2 - x1)), py - (y1 + t * (y2 - y1))) < 8;
    });
}

function setupRepere() {
    if (R.ready || !repCanvas) return;
    R.ready = true;
    repCanvas.style.touchAction = 'none';
    const pos = e => { const r = repCanvas.getBoundingClientRect(); return [(e.clientX - r.left) * R.size / r.width, (e.clientY - r.top) * R.size / r.height]; };
    const snapped = (px, py) => {
        const [x, y] = rMath(px, py), s = R.snap;
        return [Math.max(-R.range, Math.min(R.range, Math.round(x / s) * s)), Math.max(-R.range, Math.min(R.range, Math.round(y / s) * s))];
    };
    // Saisir un vecteur : on mémorise la position de départ de ses deux points
    const grabVector = (v, px, py, e) => {
        const a = R.points.find(p => p.id === v.from), b = R.points.find(p => p.id === v.to);
        if (!a || !b) return false;
        R.dragVec = { v, a, b, start: snapped(px, py), a0: [a.x, a.y], b0: [b.x, b.y] };
        repCanvas.setPointerCapture(e.pointerId);
        return true;
    };
    repCanvas.addEventListener('pointerdown', e => {
        const [px, py] = pos(e);
        const hit = rFind(px, py);
        if (R.mode === 'delete') {
            if (hit) {
                R.points = R.points.filter(p => p !== hit);
                R.vectors = R.vectors.filter(v => v.from !== hit.id && v.to !== hit.id);
            } else {
                const v = rFindVector(px, py);
                if (v) R.vectors = R.vectors.filter(w => w !== v);
            }
            return rRefresh();
        }
        if (R.mode === 'point') {
            if (hit) { R.drag = hit; repCanvas.setPointerCapture(e.pointerId); return; }   // on peut aussi déplacer
            const vh = rFindVector(px, py);
            if (vh && grabVector(vh, px, py, e)) return;                                   // ou faire glisser un vecteur entier
            const [x, y] = snapped(px, py);
            if (R.points.some(p => p.x === x && p.y === y)) return;
            R.points.push({ id: Date.now() + Math.random(), name: rName(), x, y });
            return rRefresh();
        }
        if (R.mode === 'vector') {
            if (!hit) { R.start = null; updateInstructions(); return drawRepere(); }
            if (!R.start) { R.start = hit; }
            else if (hit !== R.start) {
                if (!R.vectors.some(v => v.from === R.start.id && v.to === hit.id)) {
                    R.vectors.push({ from: R.start.id, to: hit.id, color: VEC_COLORS[R.vectors.length % VEC_COLORS.length] });
                }
                R.start = null;
                rRefresh();
            }
            updateInstructions(); return drawRepere();
        }
        if (R.mode === 'move') {
            if (hit) { R.drag = hit; repCanvas.setPointerCapture(e.pointerId); return; }
            const vh = rFindVector(px, py);
            if (vh) grabVector(vh, px, py, e);
        }
    });
    repCanvas.addEventListener('pointermove', e => {
        const [px, py] = pos(e);
        R.mouse = [px, py];
        const [mx, my] = snapped(px, py);
        $('mouse-coords').textContent = `x = ${frNum(mx)} ; y = ${frNum(my)}`;
        $('mouse-tooltip').textContent = `(${frNum(mx)} ; ${frNum(my)})`;
        R.hover = rFind(px, py);
        R.hoverVec = !R.hover && !R.drag && !R.dragVec && R.mode !== 'vector' ? rFindVector(px, py) || null : null;
        repCanvas.style.cursor = R.drag || R.dragVec ? 'grabbing' : R.hover ? (R.mode === 'delete' ? 'not-allowed' : 'pointer')
            : R.hoverVec ? (R.mode === 'delete' ? 'not-allowed' : 'grab') : 'crosshair';
        if (R.drag) {
            if (!R.points.some(p => p !== R.drag && p.x === mx && p.y === my)) { R.drag.x = mx; R.drag.y = my; }
        }
        if (R.dragVec) {
            // Translation : les deux extrémités bougent ensemble (le vecteur garde ses coordonnées)
            const D = R.dragVec, lim = R.range;
            let dx = mx - D.start[0], dy = my - D.start[1];
            dx = Math.max(-lim - Math.min(D.a0[0], D.b0[0]), Math.min(lim - Math.max(D.a0[0], D.b0[0]), dx));
            dy = Math.max(-lim - Math.min(D.a0[1], D.b0[1]), Math.min(lim - Math.max(D.a0[1], D.b0[1]), dy));
            const na = [D.a0[0] + dx, D.a0[1] + dy], nb = [D.b0[0] + dx, D.b0[1] + dy];
            const clash = R.points.some(p => p !== D.a && p !== D.b && ((p.x === na[0] && p.y === na[1]) || (p.x === nb[0] && p.y === nb[1])));
            if (!clash) { D.a.x = na[0]; D.a.y = na[1]; D.b.x = nb[0]; D.b.y = nb[1]; }
            if (dx || dy) D.moved = true;
        }
        requestAnimationFrame(drawRepere);
    });
    const end = () => {
        const D = R.dragVec;
        // simple clic sur un vecteur en mode Point (sans glisser) : on place un point comme d'habitude
        if (D && !D.moved && R.mode === 'point' && !R.points.some(p => p.x === D.start[0] && p.y === D.start[1])) {
            R.points.push({ id: Date.now() + Math.random(), name: rName(), x: D.start[0], y: D.start[1] });
        }
        if (R.drag || D) { R.drag = null; R.dragVec = null; renderRepereList(); requestAnimationFrame(drawRepere); }
    };
    repCanvas.addEventListener('pointerup', end);
    repCanvas.addEventListener('pointercancel', end);
    repCanvas.addEventListener('pointerleave', () => { R.mouse = null; R.hover = null; R.hoverVec = null; requestAnimationFrame(drawRepere); });
    window.addEventListener('resize', () => { if (repCanvas.offsetParent) drawRepere(); });
}

function initRepere() {
    setupRepere();
    requestAnimationFrame(() => { drawRepere(); renderRepereList(); });
}
function setRepereMode(mode) {
    R.mode = mode; R.start = null;
    document.querySelectorAll('#view-tool-repere .mode-btn').forEach(b => b.classList.toggle('active', b.id === 'btn-mode-' + mode));
    updateInstructions(); drawRepere();
}
function setRepereSnap(v) { R.snap = parseFloat(v); }
function updateInstructions() {
    const t = $('repere-instruction'); if (!t) return;
    const s = R.snap === 1 ? 'nombres entiers' : 'demi-unités';
    t.innerHTML = {
        point: `<strong>Point :</strong> clique sur la grille pour placer un point (aimanté aux ${s}). Tu peux faire glisser un point, ou attraper un vecteur pour le déplacer en entier.`,
        vector: R.start ? `<strong>Vecteur :</strong> clique sur le <strong>point d'arrivée</strong> (départ : ${R.start.name}).` : "<strong>Vecteur :</strong> clique d'abord sur le <strong>point de départ</strong>, puis sur le point d'arrivée.",
        move: '<strong>Déplacer :</strong> fais glisser un point, ou attrape un vecteur pour le déplacer avec ses deux points (ses coordonnées ne changent pas).',
        delete: '<strong>Gomme :</strong> clique sur un point ou un vecteur pour le supprimer.'
    }[R.mode];
}
function clearRepere() { R.points = []; R.vectors = []; R.start = null; R.names = 0; updateInstructions(); rRefresh(); }
function rRefresh() { drawRepere(); renderRepereList(); }

// Flèche au-dessus d'un nom de vecteur dessiné sur le canvas
function vecLabel(ctx, name, coords, x, y, color) {
    ctx.font = 'bold 13px system-ui, sans-serif';
    const wName = ctx.measureText(name).width;
    ctx.font = '12px system-ui, sans-serif';
    const wC = ctx.measureText(coords).width;
    const w = wName + wC + 16, h = 30;
    let bx = Math.max(2, Math.min(R.size - w - 2, x - w / 2)), by = Math.max(2, Math.min(R.size - h - 2, y - h / 2));
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.beginPath(); ctx.roundRect ? ctx.roundRect(bx, by, w, h, 6) : ctx.rect(bx, by, w, h); ctx.fill();
    ctx.fillStyle = color; ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText(name, bx + 6, by + 24);
    // flèche
    ctx.strokeStyle = color; ctx.lineWidth = 1.3;
    const ay = by + 9;
    ctx.beginPath(); ctx.moveTo(bx + 6, ay); ctx.lineTo(bx + 6 + wName, ay);
    ctx.moveTo(bx + 6 + wName - 4, ay - 3); ctx.lineTo(bx + 6 + wName, ay); ctx.lineTo(bx + 6 + wName - 4, ay + 3); ctx.stroke();
    ctx.font = '12px system-ui, sans-serif'; ctx.fillStyle = '#2d2d3a';
    ctx.fillText(coords, bx + 10 + wName, by + 24);
}

function drawRepere() {
    if (!rCtx || !repCanvas.offsetParent) return;
    R.size = fitCanvas(repCanvas, rCtx, 480);
    const ctx = rCtx, W = R.size, u = W / (2 * R.range);
    ctx.clearRect(0, 0, W, W);
    ctx.fillStyle = '#fdfdff'; ctx.fillRect(0, 0, W, W);
    // quadrillage (demi-unités en très clair)
    for (let k = -2 * R.range; k <= 2 * R.range; k++) {
        const p = Math.round(W / 2 + k * u / 2) + 0.5;
        ctx.strokeStyle = k % 2 === 0 ? '#dcdce8' : '#f1f1f6'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, W); ctx.moveTo(0, p); ctx.lineTo(W, p); ctx.stroke();
    }
    // axes + flèches
    ctx.strokeStyle = '#2d2d3a'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(0, W / 2); ctx.lineTo(W, W / 2); ctx.moveTo(W / 2, 0); ctx.lineTo(W / 2, W); ctx.stroke();
    ctx.fillStyle = '#2d2d3a';
    ctx.beginPath(); ctx.moveTo(W, W / 2); ctx.lineTo(W - 9, W / 2 - 5); ctx.lineTo(W - 9, W / 2 + 5); ctx.fill();
    ctx.beginPath(); ctx.moveTo(W / 2, 0); ctx.lineTo(W / 2 - 5, 9); ctx.lineTo(W / 2 + 5, 9); ctx.fill();
    // graduations (tous les 2)
    ctx.font = '10px system-ui, sans-serif'; ctx.fillStyle = '#80808f';
    for (let k = -R.range + 2; k < R.range; k += 2) {
        if (k === 0) continue;
        const p = W / 2 + k * u;
        ctx.textAlign = 'center'; ctx.textBaseline = 'top'; ctx.fillText(frNum(k), p, W / 2 + 4);
        ctx.textAlign = 'right'; ctx.textBaseline = 'middle'; ctx.fillText(frNum(-k), W / 2 - 4, p);
    }
    ctx.textAlign = 'right'; ctx.textBaseline = 'top'; ctx.fillText('O', W / 2 - 4, W / 2 + 4);
    // vecteurs
    R.vectors.forEach(v => {
        const a = R.points.find(p => p.id === v.from), b = R.points.find(p => p.id === v.to);
        if (!a || !b) return;
        const [x1, y1] = rPx(a.x, a.y), [x2, y2] = rPx(b.x, b.y);
        const ang = Math.atan2(y2 - y1, x2 - x1);
        const active = R.hoverVec === v || (R.dragVec && R.dragVec.v === v);
        if (active) { ctx.strokeStyle = v.color; ctx.globalAlpha = 0.18; ctx.lineWidth = 12; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); ctx.globalAlpha = 1; ctx.lineCap = 'butt'; }
        ctx.strokeStyle = v.color; ctx.fillStyle = v.color; ctx.lineWidth = active ? 3.2 : 2.4;
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2 - 9 * Math.cos(ang), y2 - 9 * Math.sin(ang)); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x2, y2);
        ctx.lineTo(x2 - 13 * Math.cos(ang - 0.4), y2 - 13 * Math.sin(ang - 0.4));
        ctx.lineTo(x2 - 13 * Math.cos(ang + 0.4), y2 - 13 * Math.sin(ang + 0.4)); ctx.fill();
        // étiquette décalée perpendiculairement au milieu du vecteur
        const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
        const nx = -Math.sin(ang), ny = Math.cos(ang);
        const side = ny > 0 ? -1 : 1;
        vecLabel(ctx, a.name + b.name, `(${frNum(b.x - a.x)} ; ${frNum(b.y - a.y)})`, mx + side * nx * 22, my + side * ny * 22, v.color);
    });
    // aperçu pendant la création d'un vecteur
    if (R.mode === 'vector' && R.start && R.mouse) {
        const [x1, y1] = rPx(R.start.x, R.start.y);
        ctx.setLineDash([5, 4]); ctx.strokeStyle = '#2b8a3e'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(R.mouse[0], R.mouse[1]); ctx.stroke(); ctx.setLineDash([]);
    }
    // points + coordonnées
    R.points.forEach(p => {
        const [x, y] = rPx(p.x, p.y);
        ctx.beginPath(); ctx.arc(x, y, 5.5, 0, Math.PI * 2);
        ctx.fillStyle = R.start === p ? '#2b8a3e' : R.hover === p ? '#f5a623' : '#8459cf';
        ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
        const txt = `${p.name}(${frNum(p.x)} ; ${frNum(p.y)})`;
        ctx.font = 'bold 12px system-ui, sans-serif';
        const tw = ctx.measureText(txt).width;
        let tx = x + 9, ty = y - 9;
        if (tx + tw > W - 2) tx = x - 9 - tw;
        if (ty < 14) ty = y + 18;
        ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.fillRect(tx - 2, ty - 11, tw + 4, 14);
        ctx.fillStyle = '#2d2d3a'; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
        ctx.fillText(txt, tx, ty);
    });
}

// Panneau : coordonnées des points et calcul des coordonnées des vecteurs
function renderRepereList() {
    const box = $('repere-list'); if (!box) return;
    if (!R.points.length) { box.innerHTML = '<p class="rep-empty">Aucun point pour l\'instant.</p>'; return; }
    const tx = n => frNum(n).replace('−', '-').replace(',', '{,}');
    let h = '<h4>Points</h4><div class="rep-points">' + R.points.map(p =>
        `<span class="rep-pt">$${p.name}(${tx(p.x)}\\,;\\,${tx(p.y)})$</span>`).join('') + '</div>';
    if (R.vectors.length) {
        h += '<h4>Vecteurs</h4>' + R.vectors.map(v => {
            const a = R.points.find(p => p.id === v.from), b = R.points.find(p => p.id === v.to);
            if (!a || !b) return '';
            const dx = b.x - a.x, dy = b.y - a.y, n = a.name + b.name;
            const L2 = Math.round((dx * dx + dy * dy) * 100) / 100;
            const sq = Math.sqrt(L2);
            const norm = Number.isInteger(sq) ? `${tx(sq)}` : `\\sqrt{${tx(L2)}} \\approx ${tx(Math.round(sq * 100) / 100)}`;
            const par = n => (n < 0 ? `\\left(${tx(n)}\\right)` : tx(n));
            return `<div class="rep-vec" style="border-color:${v.color}">
                $$\\overrightarrow{${n}}\\begin{pmatrix} x_{${b.name}} - x_{${a.name}} \\\\ y_{${b.name}} - y_{${a.name}} \\end{pmatrix} \\text{ soit } \\overrightarrow{${n}}\\begin{pmatrix} ${tx(b.x)} - ${par(a.x)} \\\\ ${tx(b.y)} - ${par(a.y)} \\end{pmatrix}$$
                $$\\text{donc } \\overrightarrow{${n}}\\begin{pmatrix} ${tx(dx)} \\\\ ${tx(dy)} \\end{pmatrix}$$
                <div class="rep-norm">$${n} = \\|\\overrightarrow{${n}}\\| = ${norm}$</div>
            </div>`;
        }).join('');
    }
    box.innerHTML = h;
    typeset(box);
}

/* =============================================================================
   6. CERCLE TRIGONOMÉTRIQUE
   - mode « valeurs remarquables » (aimanté, valeurs exactes) ou « libre » (valeurs approchées)
   - saisie d'un angle (17π/6, −3π/4, 150°) avec calcul de la mesure principale
   - angles associés (−α, π − α, π + α, π/2 − α), tangente, flèches du clavier
   ============================================================================= */
const trigoCanvas = $('trigoCanvas');
const tCtx = trigoCanvas ? trigoCanvas.getContext('2d') : null;
const TG = { angle: 0, snap: true, assoc: false, tan: true, drag: false, size: 380, key: '', ready: false };
// Angles remarquables de [0 ; 2π[, en degrés, dans l'ordre
const TG_REM = [0, 30, 45, 60, 90, 120, 135, 150, 180, 210, 225, 240, 270, 300, 315, 330];
const tgGcd = (a, b) => (b ? tgGcd(b, a % b) : Math.abs(a));

// p·π/q en LaTeX (fraction réduite)
function tgPi(p, q) {
    if (p === 0) return '0';
    const g = tgGcd(p, q); p /= g; q /= g;
    const s = p < 0 ? '-' : '', a = Math.abs(p);
    if (q === 1) return s + (a === 1 ? '' : a) + '\\pi';
    return s + '\\frac{' + (a === 1 ? '' : a) + '\\pi}{' + q + '}';
}
// Version texte (canvas) : 5π/6, −π/3…
function tgPiTxt(p, q) {
    if (p === 0) return '0';
    const g = tgGcd(p, q); p /= g; q /= g;
    const s = p < 0 ? '−' : '', a = Math.abs(p);
    return s + (a === 1 ? '' : a) + 'π' + (q === 1 ? '' : '/' + q);
}
const tgNorm = a => ((a % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
// Degré entier si l'angle est un multiple exact d'un degré, sinon null
function tgDeg(a) { const d = tgNorm(a) * 180 / Math.PI; const r = Math.round(d * 1e6) / 1e6; return Math.abs(r - Math.round(r)) < 1e-6 ? Math.round(r) % 360 : null; }

// Valeurs exactes pour les angles remarquables
function tgExact(a) {
    const d = tgDeg(a); if (d === null) return null;
    let ref = d % 180; if (ref > 90) ref = 180 - ref;
    const T = { 0: ['1', '0', '0'], 30: ['\\frac{\\sqrt{3}}{2}', '\\frac{1}{2}', '\\frac{\\sqrt{3}}{3}'], 45: ['\\frac{\\sqrt{2}}{2}', '\\frac{\\sqrt{2}}{2}', '1'], 60: ['\\frac{1}{2}', '\\frac{\\sqrt{3}}{2}', '\\sqrt{3}'], 90: ['0', '1', null] };
    if (!(ref in T)) return null;
    const sg = v => (Math.abs(v) < 1e-9 ? 0 : Math.sign(v));
    const sc = sg(Math.cos(a)), ss = sg(Math.sin(a)), [c, s, t] = T[ref];
    const w = (sign, v) => (v === '0' || sign >= 0 ? v : '-' + v);
    return { d, cos: w(sc, c), sin: w(ss, s), tan: t === null ? null : w(sc * ss, t) };
}

function setupTrigo() {
    if (TG.ready || !trigoCanvas) return;
    TG.ready = true;
    trigoCanvas.style.touchAction = 'none';
    const angleAt = e => {
        const r = trigoCanvas.getBoundingClientRect();
        const x = (e.clientX - r.left) * TG.size / r.width - TG.size / 2, y = TG.size / 2 - (e.clientY - r.top) * TG.size / r.height;
        let a = tgNorm(Math.atan2(y, x));
        // aimant : toujours en mode remarquable, à 3° près en mode libre
        const d = a * 180 / Math.PI;
        let best = null, bd = 1e9;
        TG_REM.concat([360]).forEach(v => { const dd = Math.abs(v - d); if (dd < bd) { bd = dd; best = v; } });
        if (TG.snap || bd < 3) a = (best % 360) * Math.PI / 180;
        return a;
    };
    trigoCanvas.addEventListener('pointerdown', e => { TG.drag = true; trigoCanvas.setPointerCapture(e.pointerId); TG.angle = angleAt(e); tgSteps(''); tgRefresh(); });
    trigoCanvas.addEventListener('pointermove', e => { if (TG.drag) { TG.angle = angleAt(e); tgRefresh(); } });
    const end = () => { TG.drag = false; };
    trigoCanvas.addEventListener('pointerup', end);
    trigoCanvas.addEventListener('pointercancel', end);
    window.addEventListener('resize', () => { if (trigoCanvas.offsetParent) drawTrigo(); });
    // Flèches du clavier : angle remarquable suivant / précédent
    document.addEventListener('keydown', e => {
        if (!trigoCanvas.offsetParent || /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || '')) return;
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft' && e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
        e.preventDefault();
        const d = tgNorm(TG.angle) * 180 / Math.PI, up = e.key === 'ArrowRight' || e.key === 'ArrowUp';
        let next;
        if (up) next = TG_REM.find(v => v > d + 1e-6); else next = [...TG_REM].reverse().find(v => v < d - 1e-6);
        if (next === undefined) next = up ? 360 : TG_REM[TG_REM.length - 1];
        TG.angle = (next % 360) * Math.PI / 180; tgSteps(''); tgRefresh();
    });
    $('tg-input')?.addEventListener('keydown', e => { if (e.key === 'Enter') tgApply(); });
}

function initTrigo() {
    setupTrigo();
    requestAnimationFrame(() => { TG.key = ''; tgRefresh(); });
}
function tgToggle(k, v) { TG[k] = v; if (k === 'assoc') $('tg-assoc-box').hidden = !v; tgRefresh(); }
function tgRefresh() { drawTrigo(); tgPanel(); }

function drawTrigo() {
    if (!tCtx || !trigoCanvas.offsetParent) return;
    const S = TG.size = fitCanvas(trigoCanvas, tCtx, 440);
    const ctx = tCtx, c = S / 2, r = S * 0.34, a = TG.angle;
    const P = t => [c + r * Math.cos(t), c - r * Math.sin(t)];
    ctx.clearRect(0, 0, S, S); ctx.fillStyle = '#fdfdff'; ctx.fillRect(0, 0, S, S);
    // axes
    ctx.strokeStyle = '#b8b8c8'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(8, c); ctx.lineTo(S - 8, c); ctx.moveTo(c, S - 8); ctx.lineTo(c, 8); ctx.stroke();
    ctx.fillStyle = '#b8b8c8';
    ctx.beginPath(); ctx.moveTo(S - 6, c); ctx.lineTo(S - 14, c - 4); ctx.lineTo(S - 14, c + 4); ctx.fill();
    ctx.beginPath(); ctx.moveTo(c, 6); ctx.lineTo(c - 4, 14); ctx.lineTo(c + 4, 14); ctx.fill();
    ctx.font = '11px system-ui, sans-serif'; ctx.fillStyle = '#80808f';
    ctx.textAlign = 'right'; ctx.textBaseline = 'top'; ctx.fillText('O', c - 4, c + 3);
    ctx.textAlign = 'center'; ctx.fillText('1', c + r + 8, c + 3); ctx.fillText('−1', c - r - 9, c + 3);
    ctx.textAlign = 'right'; ctx.textBaseline = 'middle'; ctx.fillText('1', c - 5, c - r - 7); ctx.fillText('−1', c - 5, c + r + 8);
    // cercle
    ctx.strokeStyle = '#2d2d3a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(c, c, r, 0, 2 * Math.PI); ctx.stroke();
    // repères des angles remarquables (mesures principales)
    ctx.font = (S < 330 ? 9.5 : 11) + 'px system-ui, sans-serif';
    TG_REM.forEach(d => {
        const t = d * Math.PI / 180, [x, y] = P(t);
        ctx.fillStyle = '#c9bfe6'; ctx.beginPath(); ctx.arc(x, y, 3, 0, 2 * Math.PI); ctx.fill();
        const pd = d > 180 ? d - 360 : d, g = tgGcd(pd, 180);
        const lab = tgPiTxt(pd / g, 180 / g);
        const lr = r + (S < 330 ? 17 : 22);
        ctx.fillStyle = '#9a93ad'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        if (d === 0 || d === 180) { ctx.textBaseline = 'bottom'; ctx.fillText(lab, c + (r + 14) * Math.cos(t) * (d === 0 ? 1.12 : 1.12), c - 4); }
        else ctx.fillText(lab, c + lr * Math.cos(t), c - lr * Math.sin(t));
    });
    const [mx, my] = P(a), co = Math.cos(a), si = Math.sin(a);
    // arc de l'angle
    ctx.strokeStyle = '#8459cf'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(c, c, r * 0.2, 0, -tgNorm(a), true); ctx.stroke();
    if (tgNorm(a) > 0.25) { ctx.fillStyle = '#8459cf'; ctx.font = 'bold 13px serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('α', c + r * 0.3 * Math.cos(tgNorm(a) / 2), c - r * 0.3 * Math.sin(tgNorm(a) / 2)); }
    // angles associés
    if (TG.assoc) {
        const assoc = [[-a, '−α', '#1098ad'], [Math.PI - a, 'π − α', '#e8590c'], [Math.PI + a, 'π + α', '#2b8a3e'], [Math.PI / 2 - a, 'π/2 − α', '#c2255c']];
        ctx.setLineDash([4, 4]); ctx.lineWidth = 1.2;
        ctx.strokeStyle = '#d0d0dc'; ctx.beginPath(); ctx.moveTo(c - r * 1.08, c + r * 1.08); ctx.lineTo(c + r * 1.08, c - r * 1.08); ctx.stroke();   // droite y = x
        assoc.forEach(([t, , col]) => { const [x, y] = P(t); ctx.strokeStyle = col; ctx.globalAlpha = 0.55; ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(x, y); ctx.stroke(); ctx.globalAlpha = 1; });
        ctx.setLineDash([]);
        assoc.forEach(([t, lab, col]) => {
            const [x, y] = P(t);
            ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, 5, 0, 2 * Math.PI); ctx.fill();
            ctx.font = 'bold 12px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            const lx = c + r * 0.78 * Math.cos(t), ly = c - r * 0.78 * Math.sin(t), w = ctx.measureText(lab).width;
            ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.fillRect(lx - w / 2 - 3, ly - 8, w + 6, 16);
            ctx.fillStyle = col; ctx.fillText(lab, lx, ly);
        });
    }
    // tangente
    if (TG.tan) {
        ctx.strokeStyle = '#b2f2bb'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(c + r, 6); ctx.lineTo(c + r, S - 6); ctx.stroke();
        if (Math.abs(co) > 1e-9) {
            const tn = si / co, ty = c - r * tn, lim = c - 4;
            if (Math.abs(r * tn) < lim) {
                ctx.setLineDash([5, 4]); ctx.strokeStyle = '#6bcb77'; ctx.lineWidth = 1.4;
                ctx.beginPath(); ctx.moveTo(c, c); ctx.lineTo(c + r, ty); ctx.stroke(); ctx.setLineDash([]);
                ctx.strokeStyle = '#2b8a3e'; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.moveTo(c + r, c); ctx.lineTo(c + r, ty); ctx.stroke();
                ctx.fillStyle = '#2b8a3e'; ctx.beginPath(); ctx.arc(c + r, ty, 4, 0, 2 * Math.PI); ctx.fill();
                ctx.font = 'bold 12px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
                const tx = c + r + 13; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(tx, ty, 8, 0, 2 * Math.PI); ctx.fill();
                ctx.strokeStyle = '#2b8a3e'; ctx.lineWidth = 1.2; ctx.stroke(); ctx.fillStyle = '#2b8a3e'; ctx.fillText('T', tx, ty + 0.5);
            } else {
                ctx.font = '11px system-ui, sans-serif'; ctx.fillStyle = '#2b8a3e'; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
                ctx.fillText(tn > 0 ? 'T très haut ↑' : 'T très bas ↓', c + r + 5, tn > 0 ? 8 : S - 22);
            }
        }
    }
    // projections et segments cos / sin
    ctx.setLineDash([5, 3]); ctx.lineWidth = 1.3;
    ctx.strokeStyle = '#e03131'; ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(mx, c); ctx.stroke();
    ctx.strokeStyle = '#1c7ed6'; ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(c, my); ctx.stroke();
    ctx.setLineDash([]);
    ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.strokeStyle = '#e03131'; ctx.beginPath(); ctx.moveTo(c, c); ctx.lineTo(mx, c); ctx.stroke();
    ctx.strokeStyle = '#1c7ed6'; ctx.beginPath(); ctx.moveTo(c, c); ctx.lineTo(c, my); ctx.stroke();
    ctx.lineCap = 'butt';
    // rayon et point M
    ctx.strokeStyle = '#555'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(c, c); ctx.lineTo(mx, my); ctx.stroke();
    ctx.fillStyle = '#8459cf'; ctx.beginPath(); ctx.arc(mx, my, 7.5, 0, 2 * Math.PI); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
    ctx.font = 'bold 13px system-ui, sans-serif'; ctx.fillStyle = '#2d2d3a';
    // « M » à l'intérieur du cercle, pour ne pas masquer les repères d'angles
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('M', mx - 17 * co, my + 17 * si);
    // étiquettes cos et sin sur les axes
    ctx.font = 'bold 11px system-ui, sans-serif';
    if (Math.abs(co) > 0.12) { ctx.fillStyle = '#e03131'; ctx.textAlign = 'center'; ctx.textBaseline = si >= 0 ? 'top' : 'bottom'; ctx.fillText('cos α', (c + mx) / 2, c + (si >= 0 ? 5 : -5)); }
    if (Math.abs(si) > 0.12) { ctx.fillStyle = '#1c7ed6'; ctx.textAlign = 'right'; ctx.textBaseline = 'middle'; ctx.fillText('sin α', c - 5, (c + my) / 2); }
}

// Panneau de valeurs : exactes si l'angle est remarquable, approchées sinon
function tgPanel() {
    const a = TG.angle, ex = tgExact(a);
    let key, rad, deg, cos, sin, tan, principal;
    if (ex) {
        const d = ex.d, g = tgGcd(d, 180), pd = d > 180 ? d - 360 : d, g2 = tgGcd(pd, 180);
        rad = tgPi(d / g, 180 / g); principal = tgPi(pd / g2, 180 / g2);
        deg = String(d); cos = ex.cos; sin = ex.sin; tan = ex.tan === null ? '\\text{non définie}' : ex.tan;
        key = 'e' + d;
    } else {
        const n = tgNorm(a), d = n * 180 / Math.PI, pd = d > 180 ? d - 360 : d, di = tgDeg(a);
        const f = v => frNum(v, 3).replace('−', '-').replace(',', '{,}');
        if (di !== null) {   // degré entier : la mesure en radians reste exacte
            const g = tgGcd(di, 180), pdi = di > 180 ? di - 360 : di, g2 = tgGcd(pdi, 180);
            rad = tgPi(di / g, 180 / g); principal = tgPi(pdi / g2, 180 / g2); deg = String(di);
        } else {
            rad = '\\approx ' + f(n) + ' \\approx ' + f(n / Math.PI) + '\\pi';
            principal = '\\approx ' + f(pd * Math.PI / 180);
            deg = '≈ ' + frNum(d, 1);
        } cos = '\\approx ' + f(Math.cos(a)); sin = '\\approx ' + f(Math.sin(a));
        tan = Math.abs(Math.cos(a)) < 1e-9 ? '\\text{non définie}' : '\\approx ' + f(Math.tan(a));
        key = 'f' + n.toFixed(4);
    }
    if (key === TG.key) return;
    TG.key = key;
    clearTimeout(TG.tm);
    const apply = () => {
    $('val-angle-deg').textContent = deg;
    $('val-angle-rad').innerHTML = `$${rad}$`;
    $('tg-principal').innerHTML = `Mesure principale (dans $]-\\pi\\,;\\,\\pi]$) : $${principal}$`;
    $('val-cos').innerHTML = `$${cos}$`; $('val-sin').innerHTML = `$${sin}$`; $('val-tan').innerHTML = `$${tan}$`;
    $('tg-coords').innerHTML = `$M(\\cos\\alpha\\,;\\,\\sin\\alpha)$ avec $\\cos^2\\alpha+\\sin^2\\alpha=1$`;
    typeset(['val-angle-rad', 'tg-principal', 'val-cos', 'val-sin', 'val-tan', 'tg-coords'].map(id => $(id)));
    };
    // pendant un glissement en mode libre, on évite de relancer MathJax à chaque pixel
    if (TG.drag && !ex) TG.tm = setTimeout(apply, 120); else apply();
}

// Lecture d'un angle saisi : « 17π/6 », « -3pi/4 », « 2π », « 150° », « 150 »
function tgParse(str) {
    let s = String(str || '').replace(/\s+/g, '').replace(/pi/gi, 'π').replace(/[−–]/g, '-').replace(',', '.');
    if (!s) return null;
    let m = s.match(/^([+-]?\d*)π(?:\/(\d+))?$/) || s.match(/^\(([+-]?\d*)π\)\/(\d+)$/);
    if (m) { const p = m[1] === '' || m[1] === '+' ? 1 : m[1] === '-' ? -1 : parseInt(m[1], 10), q = m[2] ? parseInt(m[2], 10) : 1; if (!q) return null; const g = tgGcd(p, q) || 1; return { p: p / g, q: q / g, rad: p * Math.PI / q }; }
    m = s.match(/^([+-]?\d+)\/(\d+)π$/);
    if (m) { const p = parseInt(m[1], 10), q = parseInt(m[2], 10); if (!q) return null; const g = tgGcd(p, q) || 1; return { p: p / g, q: q / g, rad: p * Math.PI / q }; }
    m = s.match(/^([+-]?\d+(?:\.\d+)?)(°|deg)?$/);
    if (m) {
        const v = parseFloat(m[1]);
        if (Number.isInteger(v)) { const g = tgGcd(v, 180) || 1; return { p: v / g, q: 180 / g, rad: v * Math.PI / 180, deg: true }; }
        return { rad: v * Math.PI / 180, deg: true };
    }
    return null;
}
function tgSteps(html) { const b = $('tg-steps'); if (b) { b.innerHTML = html; if (html) typeset(b); } }
function tgInsertPi() { const i = $('tg-input'); if (!i) return; const p = i.selectionStart ?? i.value.length; i.value = i.value.slice(0, p) + 'π' + i.value.slice(i.selectionEnd ?? p); i.focus(); i.setSelectionRange(p + 1, p + 1); }
function tgApply() {
    const v = tgParse($('tg-input').value);
    if (!v) { tgSteps('<p class="tg-err">Je n\'ai pas compris. Exemples : <code>17π/6</code>, <code>-3π/4</code>, <code>2π</code>, <code>150°</code>.</p>'); return; }
    let h = '';
    if (v.p !== undefined) {
        const { p, q } = v;
        let pp = ((p % (2 * q)) + 2 * q) % (2 * q); if (pp > q) pp -= 2 * q;      // mesure principale dans ]−π ; π]
        const k = (p - pp) / (2 * q);
        const given = v.deg ? `${p * 180 / q}^\\circ = ${tgPi(p, q)}` : tgPi(p, q);
        const kTxt = k === 0 ? '' : ` ${k > 0 ? '+' : '-'} ${Math.abs(k) === 1 ? '' : Math.abs(k) + ' \\times '}2\\pi`;
        h += `<p>$${given}${k === 0 ? '' : ` = ${tgPi(pp, q)}${kTxt}`}$</p>`;
        if (k !== 0) h += `<p>On a enlevé ${Math.abs(k) === 1 ? 'un tour' : Math.abs(k) + ' tours'} ($2\\pi$ par tour) : le point $M$ est le même.</p>`;
        h += `<p><strong>Mesure principale :</strong> $${tgPi(pp, q)}$${v.deg ? '' : `, soit $${frNum(pp * 180 / q, 2).replace('−', '-').replace(',', '{,}')}^\\circ$`}.</p>`;
        TG.angle = pp * Math.PI / q;
        if (!tgExact(TG.angle)) h += '<p class="tg-note">Ce n\'est pas un angle remarquable : les valeurs affichées sont approchées.</p>';
    } else {
        TG.angle = v.rad;
        h += `<p>Angle placé : environ $${frNum(tgNorm(v.rad) * 180 / Math.PI, 2).replace(',', '{,}')}^\\circ$ (valeurs approchées).</p>`;
    }
    if (!/π|pi|°|deg/i.test($('tg-input').value) && v.deg) h += '<p class="tg-note">Nombre sans π : je l\'ai lu en degrés. Ajoute π pour des radians.</p>';
    tgSteps(h); tgRefresh();
}
