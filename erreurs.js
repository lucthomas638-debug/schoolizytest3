/* =============================================================================
   « MES ERREURS » : révision espacée des questions de quiz ratées
   -----------------------------------------------------------------------------
   Table Supabase quiz_reviews (une ligne par élève et par question ratée).
   Boîtes de Leitner :
     ratée  -> boîte 1, à revoir tout de suite
     réussie quand elle est due -> boîte 2 (1 jour), 3 (3 jours), 4 (7 jours), 5 = maîtrisée
   Chargé après script.js : utilise sb, currentUser, $, typeset, escapeHTML,
   showToast, navigateTo.
   ============================================================================= */
const ME_DELAY_DAYS = { 2: 1, 3: 3, 4: 7 };
const ME_MAX_SESSION = 20;
const ME_CLASSES = { cp: 'CP', ce1: 'CE1', ce2: 'CE2', cm1: 'CM1', cm2: 'CM2', '6eme': '6e', '5eme': '5e', '4eme': '4e', '3eme': '3e', seconde: 'Seconde', premiere: 'Première', terminale: 'Terminale', l1: 'L1', l2: 'L2', l3: 'L3', m1: 'M1', m2: 'M2' };
const ME_CLASS_ORDER = Object.keys(ME_CLASSES);
const ME_SUBJECTS = { maths: 'Maths', 'physique-chimie': 'Physique-Chimie', 'sciences-et-technologie': 'Sciences et technologie' };
const ME = { rows: [], titles: new Map(), session: null };

const meNow = () => new Date();
const meInDays = d => new Date(Date.now() + d * 86400000).toISOString();
const meSubject = s => ME_SUBJECTS[s] || (s ? s.charAt(0).toUpperCase() + s.slice(1) : '');
const meClass = c => ME_CLASSES[c] || c;
const meIsDue = r => r.box < 5 && new Date(r.due_at) <= meNow();
const mePlural = (n, one, many) => `${n} ${n > 1 ? many : one}`;

// Nouvelle ligne après une réponse (ok = bonne réponse). Renvoie null si rien ne change.
function meNextState(prev, q, ok) {
    const base = {
        user_id: currentUser.id, quiz_id: q.id, class_id: q.class_id, subject_id: q.subject_id,
        chapter_number: q.chapter_number, last_answer_at: meNow().toISOString()
    };
    if (!ok) return { ...base, box: 1, due_at: meNow().toISOString(), wrong_count: (prev ? prev.wrong_count : 0) + 1 };
    if (!prev || prev.box >= 5 || !meIsDue(prev)) return null;          // réussie mais pas encore à revoir : rien à changer
    const box = prev.box + 1;
    return { ...base, box, due_at: box === 5 ? meInDays(3650) : meInDays(ME_DELAY_DAYS[box]), wrong_count: prev.wrong_count };
}

/* ---------- 1. Après chaque quiz : on enregistre les erreurs ---------- */
async function recordQuizMistakes(questions, answers, container) {
    if (!currentUser || typeof sb === 'undefined') return;
    const answered = [];
    questions.forEach((q, i) => { if (answers[i] !== undefined && q && q.id != null && q.class_id) answered.push({ q, ok: answers[i] === q.correct_index }); });
    if (!answered.length) return;
    const { data: existing, error } = await sb.from('quiz_reviews')
        .select('quiz_id, box, due_at, wrong_count').in('quiz_id', answered.map(a => a.q.id));
    if (error) { console.warn('Mes erreurs :', error.message); return; }
    const prev = new Map((existing || []).map(r => [r.quiz_id, r]));
    const rows = new Map();
    let wrong = 0, promoted = 0;
    answered.forEach(({ q, ok }) => {
        const next = meNextState(prev.get(q.id), q, ok);
        if (!next) return;
        rows.set(q.id, next);
        if (!ok) wrong++; else promoted++;
    });
    if (rows.size) {
        const { error: e2 } = await sb.from('quiz_reviews').upsert([...rows.values()], { onConflict: 'user_id,quiz_id' });
        if (e2) { console.warn('Mes erreurs :', e2.message); return; }
    }
    const box = container && container.querySelector('.quiz-result-box');
    if (box && (wrong || promoted)) {
        const note = document.createElement('div');
        note.className = 'me-quiz-note';
        const msg = wrong === 1
            ? '1 question ratée ajoutée à <b>Mes erreurs</b> : elle te sera reposée jusqu\'à ce que tu la retiennes.'
            : wrong > 1
                ? `${wrong} questions ratées ajoutées à <b>Mes erreurs</b> : elles te seront reposées jusqu'à ce que tu les retiennes.`
                : `Bravo, ${mePlural(promoted, 'erreur passe', 'erreurs passent')} à l'étape suivante dans <b>Mes erreurs</b>.`;
        note.innerHTML = `<span>🔁 ${msg}</span>
            <button type="button" class="btn-nav" onclick="openMesErreurs()">Voir mes erreurs</button>`;
        box.appendChild(note);
    }
    refreshErrBadge();
}

/* ---------- 2. Pastille du menu et encart de l'accueil ---------- */
async function refreshErrBadge() {
    const li = $('nav-erreurs'), badge = $('err-badge'), home = $('home-review');
    if (!currentUser) {
        if (li) li.style.display = 'none';
        if (home) home.style.display = 'none';
        return;
    }
    if (li) li.style.display = '';
    const { count, error } = await sb.from('quiz_reviews').select('quiz_id', { count: 'exact', head: true })
        .lt('box', 5).lte('due_at', meNow().toISOString());
    if (error) return;
    const n = count || 0;
    if (badge) { badge.textContent = n > 99 ? '99+' : n; badge.style.display = n ? '' : 'none'; }
    if (home) {
        home.style.display = n ? '' : 'none';
        home.innerHTML = n ? `<div class="home-review-card" onclick="openMesErreurs()" role="button" tabindex="0">
            <span class="hr-ico">🔁</span>
            <div><b>Mes erreurs</b><span>${mePlural(n, 'question à revoir', 'questions à revoir')} aujourd'hui</span></div>
            <span class="hr-go">Réviser ➔</span></div>` : '';
    }
}

/* ---------- 3. Page « Mes erreurs » ---------- */
async function openMesErreurs() {
    navigateTo('view-erreurs');
    const box = $('erreurs-content');
    if (!currentUser) {
        box.innerHTML = `<div class="me-empty"><div class="me-empty-ico">🔒</div>
            <h3>Connecte-toi pour garder tes erreurs</h3>
            <p>Les questions que tu rates aux quiz sont enregistrées dans ton compte, puis reposées au bon moment pour que tu les retiennes.</p>
            <button class="btn-nav" onclick="navigateTo('view-auth')">Se connecter</button></div>`;
        return;
    }
    box.innerHTML = '<p class="me-loading">Chargement…</p>';
    const { data, error } = await sb.from('quiz_reviews')
        .select('quiz_id, class_id, subject_id, chapter_number, box, due_at, wrong_count, quizzes(id, class_id, subject_id, chapter_number, question, options, correct_index, explanation)')
        .order('due_at', { ascending: true });
    if (error) { box.innerHTML = `<p class="me-error">Impossible de charger tes erreurs pour l'instant. Réessaie dans un moment.</p>`; return; }
    ME.rows = (data || []).filter(r => r.quizzes);
    await meLoadTitles();
    renderMesErreurs();
}

async function meLoadTitles() {
    const pairs = [...new Set(ME.rows.map(r => r.class_id + '|' + r.subject_id))].filter(p => ![...ME.titles.keys()].some(k => k.startsWith(p + '|')));
    for (const p of pairs) {
        const [c, s] = p.split('|');
        const { data } = await sb.from('lesson_titles').select('chapter_number, title').eq('class_id', c).eq('subject_id', s);
        (data || []).forEach(t => ME.titles.set(`${c}|${s}|${t.chapter_number}`, (t.title || '').replace(/^\s*\d+\s*[.)]\s*/, '')));
    }
}
const meChapterLabel = r => {
    const t = ME.titles.get(`${r.class_id}|${r.subject_id}|${r.chapter_number}`);
    return `Ch. ${r.chapter_number}${t ? ' · ' + escapeHTML(t) : ''}`;
};

function meWhen(iso) {
    const d = new Date(iso), today = new Date();
    const days = Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - new Date(today.getFullYear(), today.getMonth(), today.getDate())) / 86400000);
    if (days <= 0) return "aujourd'hui";
    if (days === 1) return 'demain';
    return `dans ${days} jours`;
}

function renderMesErreurs() {
    const box = $('erreurs-content');
    const rows = ME.rows;
    if (!rows.length) {
        box.innerHTML = `<div class="me-empty"><div class="me-empty-ico">🎯</div>
            <h3>Aucune erreur enregistrée</h3>
            <p>Fais des quiz : chaque question ratée arrivera ici et te sera reposée au bon moment, jusqu'à ce que tu la maîtrises.</p>
            <button class="btn-nav" onclick="navigateTo('view-home')">Choisir un cours</button></div>${meHowTo(true)}`;
        refreshErrBadge();
        return;
    }
    const due = rows.filter(meIsDue), mastered = rows.filter(r => r.box === 5), waiting = rows.filter(r => r.box < 5 && !meIsDue(r));
    const next = waiting.sort((a, b) => new Date(a.due_at) - new Date(b.due_at))[0];
    const nextCount = next ? waiting.filter(r => meWhen(r.due_at) === meWhen(next.due_at)).length : 0;

    let html = `<div class="me-stats">
        <div class="me-stat due"><b>${due.length}</b><span>à revoir maintenant</span></div>
        <div class="me-stat wait"><b>${waiting.length}</b><span>en cours d'apprentissage</span></div>
        <div class="me-stat ok"><b>${mastered.length}</b><span>maîtrisée${mastered.length > 1 ? 's' : ''}</span></div>
    </div>
    <div class="me-cta">${due.length
        ? `<button class="btn-effectuer me-start" onclick="meStart('due')">Réviser maintenant (${Math.min(due.length, ME_MAX_SESSION)} question${due.length > 1 ? 's' : ''})</button>
           ${due.length > ME_MAX_SESSION ? `<p class="me-sub">Par séries de ${ME_MAX_SESSION} : les suivantes viendront après.</p>` : ''}`
        : `<div class="me-done">🎉 Rien à revoir pour l'instant.${next ? ` Prochaine révision <b>${meWhen(next.due_at)}</b> (${mePlural(nextCount, 'question', 'questions')}).` : ''}</div>`}
    </div>`;

    // Regroupement : matière + classe, puis chapitre
    const groups = new Map();
    rows.forEach(r => {
        const g = `${r.subject_id}|${r.class_id}`;
        if (!groups.has(g)) groups.set(g, new Map());
        const ch = groups.get(g);
        if (!ch.has(r.chapter_number)) ch.set(r.chapter_number, []);
        ch.get(r.chapter_number).push(r);
    });
    const order = [...groups.keys()].sort((a, b) => {
        const [sa, ca] = a.split('|'), [sb2, cb] = b.split('|');
        return sa.localeCompare(sb2) || ME_CLASS_ORDER.indexOf(ca) - ME_CLASS_ORDER.indexOf(cb);
    });
    html += '<h3 class="me-h3">Par chapitre</h3>';
    order.forEach(g => {
        const [s, c] = g.split('|');
        html += `<div class="me-group"><div class="me-group-title">${escapeHTML(meSubject(s))} · ${escapeHTML(meClass(c))}</div>`;
        [...groups.get(g).entries()].sort((a, b) => a[0] - b[0]).forEach(([n, list]) => {
            const d = list.filter(meIsDue).length, m = list.filter(r => r.box === 5).length, w = list.length - d - m;
            const open = list.length - m;
            html += `<div class="me-row">
                <div class="me-row-title">${meChapterLabel(list[0])}</div>
                <div class="me-row-counts">
                    ${d ? `<span class="me-pill due">${d} à revoir</span>` : ''}
                    ${w ? `<span class="me-pill wait">${w} en cours</span>` : ''}
                    ${m ? `<span class="me-pill ok">${m} maîtrisée${m > 1 ? 's' : ''}</span>` : ''}
                </div>
                ${open ? `<button class="btn-passer" onclick="meStart('chapter','${g}|${n}')">S'entraîner</button>` : '<span class="me-row-done">✓</span>'}
            </div>`;
        });
        html += '</div>';
    });
    html += meHowTo(false);
    box.innerHTML = html;
    refreshErrBadge();
}

function meHowTo(open) {
    return `<details class="me-how" ${open ? 'open' : ''}><summary>Comment ça marche ?</summary>
        <div class="me-steps">
            <div class="me-step bad"><b>Question ratée</b><span>elle arrive ici, à revoir tout de suite</span></div>
            <div class="me-step"><b>Réussie</b><span>elle revient dans 1 jour</span></div>
            <div class="me-step"><b>Réussie</b><span>dans 3 jours</span></div>
            <div class="me-step"><b>Réussie</b><span>dans 7 jours</span></div>
            <div class="me-step good"><b>Réussie</b><span>maîtrisée ✓</span></div>
        </div>
        <p>Si tu te trompes à nouveau, la question repart au début. Revoir une notion juste avant de l'oublier, c'est ce qui la fait rester en mémoire.</p>
    </details>`;
}

/* ---------- 4. Séance de révision ---------- */
function meStart(kind, key) {
    let list;
    if (kind === 'due') list = ME.rows.filter(meIsDue).slice(0, ME_MAX_SESSION);
    else {
        const [s, c, n] = key.split('|');
        list = ME.rows.filter(r => r.subject_id === s && r.class_id === c && String(r.chapter_number) === n && r.box < 5);
    }
    if (!list.length) return;
    // on mélange l'ordre des réponses pour ne pas les retenir par leur place
    ME.session = {
        kind, step: 0, ok: 0, ko: 0,
        items: list.map(r => {
            const order = r.quizzes.options.map((_, i) => i).sort(() => Math.random() - 0.5);
            return { row: r, q: r.quizzes, order, answered: null };
        }).sort(() => Math.random() - 0.5)
    };
    meRenderStep();
}

function meRenderStep() {
    const S = ME.session, box = $('erreurs-content');
    const it = S.items[S.step], r = it.row, q = it.q;
    const pct = Math.round(S.step / S.items.length * 100);
    box.innerHTML = `<div class="me-session">
        <div class="me-progress"><span style="width:${pct}%"></span></div>
        <div class="me-session-head">
            <button class="btn-passer" onclick="meQuit()">✕ Arrêter</button>
            <span>Question ${S.step + 1} / ${S.items.length}</span>
        </div>
        <div class="quiz-question-card">
            <div class="quiz-chapter-tag">${escapeHTML(meSubject(r.subject_id))} · ${escapeHTML(meClass(r.class_id))} · ${meChapterLabel(r)}</div>
            ${r.wrong_count > 1 ? `<div class="me-again">Ratée ${r.wrong_count} fois : prends ton temps.</div>` : ''}
            <div class="quiz-question-text">${q.question}</div>
            <div id="me-options">${it.order.map(i => `<div class="quiz-option" data-i="${i}" role="button" tabindex="0">${q.options[i]}</div>`).join('')}</div>
            <div id="me-feedback"></div>
        </div>
    </div>`;
    box.querySelectorAll('#me-options .quiz-option').forEach(el => {
        el.addEventListener('click', () => meAnswer(+el.dataset.i));
        el.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); meAnswer(+el.dataset.i); } });
    });
    typeset(box);
}

async function meAnswer(i) {
    const S = ME.session, it = S.items[S.step];
    if (it.answered !== null) return;
    it.answered = i;
    const q = it.q, ok = i === q.correct_index;
    ok ? S.ok++ : S.ko++;
    document.querySelectorAll('#me-options .quiz-option').forEach(el => {
        const k = +el.dataset.i;
        el.classList.add('locked');
        if (k === q.correct_index) el.classList.add('correct');
        else if (k === i) el.classList.add('wrong');
    });
    const next = meNextState(it.row, q, ok);
    const fb = $('me-feedback');
    const last = S.step === S.items.length - 1;
    const when = next ? (ok ? (next.box === 5 ? 'Maîtrisée ! Elle quitte ta liste de révision.' : `Elle reviendra ${meWhen(next.due_at)}.`) : 'Elle reviendra à ta prochaine révision.') : "Bonne réponse (elle n'était pas encore à revoir, son calendrier ne change pas).";
    fb.innerHTML = `<div class="me-fb ${ok ? 'ok' : 'ko'}">
            <b>${ok ? '✅ Bonne réponse !' : '❌ Pas tout à fait.'}</b> ${when}
            ${q.explanation ? `<div class="me-expl">${q.explanation}</div>` : ''}
        </div>
        <button class="btn-effectuer me-next" onclick="${last ? 'meFinish()' : 'meNext()'}">${last ? 'Voir le bilan' : 'Question suivante ➔'}</button>`;
    typeset(fb);
    fb.querySelector('.me-next').focus({ preventScroll: true });
    fb.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    if (next) {
        const { error } = await sb.from('quiz_reviews').upsert(next, { onConflict: 'user_id,quiz_id' });
        if (error) showToast("Ta réponse n'a pas pu être enregistrée (connexion ?).", 'error');
        else Object.assign(it.row, { box: next.box, due_at: next.due_at, wrong_count: next.wrong_count });
    }
}
function meNext() { ME.session.step++; meRenderStep(); }
function meQuit() { ME.session = null; openMesErreurs(); }

function meFinish() {
    const S = ME.session, box = $('erreurs-content');
    const total = S.items.length;
    const mastered = S.items.filter(it => it.row.box === 5 && it.answered === it.q.correct_index).length;
    if (S.ok === total && total >= 3 && window.launchSuccessConfetti) launchSuccessConfetti();
    box.innerHTML = `<div class="me-session me-summary">
        <div class="me-summary-score">${S.ok} / ${total}</div>
        <p>${S.ok === total ? '🏆 Sans faute !' : S.ok >= total / 2 ? '👍 Bien joué, ça rentre !' : '💪 Ces questions vont revenir : c\'est comme ça qu\'on progresse.'}</p>
        <div class="me-summary-lines">
            ${S.ok ? `<div class="ok">✅ ${mePlural(S.ok, 'bonne réponse', 'bonnes réponses')}${mastered ? ` (dont ${mastered} maîtrisée${mastered > 1 ? 's' : ''})` : ''} : ${S.ok > 1 ? 'ces questions reviendront plus tard, de plus en plus espacées' : 'cette question reviendra plus tard, de plus en plus espacée'}.</div>` : ''}
            ${S.ko ? `<div class="ko">❌ ${mePlural(S.ko, 'erreur', 'erreurs')} : ${S.ko > 1 ? 'ces questions restent' : 'cette question reste'} à revoir.</div>` : ''}
        </div>
        <button class="btn-effectuer" onclick="meQuit()">Retour à mes erreurs</button>
    </div>`;
    ME.session = null;
    refreshErrBadge();
}

/* ---------- 5. Mise à jour à la connexion / déconnexion ---------- */
if (typeof sb !== 'undefined') sb.auth.onAuthStateChange(() => setTimeout(refreshErrBadge, 60));
