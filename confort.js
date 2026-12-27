/* =============================================================================
   CONFORT DE LECTURE : cours et boîte à outils, surtout sur téléphone et tablette
   - cours : sommaire qui reste en haut, progression, objectifs repliables,
     schémas agrandissables, tableaux larges signalés, « et maintenant ? » à la fin
   - boîte à outils : recherche
   Les styles sont dans index.html (bloc « COURS ET OUTILS SUR PETIT ÉCRAN »).
   ============================================================================= */

// Appelée par displayLesson() juste après l'insertion du cours. Renvoie les éléments à passer à MathJax.
function enhanceLesson(box) {
    // Objectifs : une ligne à déplier au lieu d'un demi-écran
    box.querySelectorAll('.formule-box').forEach(b => {
        const label = b.querySelector('.label');
        if (!label || !/objectifs/i.test(label.textContent)) return;
        const d = document.createElement('details'), s = document.createElement('summary');
        d.className = 'lesson-goals';
        d.open = window.innerWidth > 1100;
        s.textContent = label.textContent.trim();
        label.remove();
        d.append(s, ...b.childNodes);
        b.replaceWith(d);
    });

    // Sommaire + progression
    const nav = $('lesson-nav'), list = $('lesson-nav-list'), heads = [...box.querySelectorAll('h2')];
    list.innerHTML = '';
    heads.forEach(h => {
        const b = document.createElement('button');
        b.type = 'button';
        b.innerHTML = h.innerHTML;
        b.onclick = () => h.scrollIntoView({ behavior: 'smooth', block: 'start' });
        list.appendChild(b);
    });
    nav.classList.toggle('no-toc', heads.length < 2);
    updateLessonProgress();

    renderLessonEnd();
    return [box, nav];
}

// À appeler quand les formules sont affichées : c'est là qu'on connaît la vraie largeur des tableaux
function markWideTables(root) {
    root.querySelectorAll('.table-hint').forEach(e => e.remove());
    root.querySelectorAll('table').forEach(t => {
        const wide = t.scrollWidth > t.clientWidth + 4;
        t.classList.toggle('is-wide', wide);
        if (!wide) return;
        const p = document.createElement('p');
        p.className = 'table-hint';
        p.textContent = '↔ Fais glisser le tableau';
        t.after(p);
    });
}

// Une formule plus large que l'écran était coupée sans que ça se voie : on la réduit juste ce qu'il faut
// (jamais sous 70 %). Si ça ne suffit pas, elle défile et une ombre le montre.
function fitMath(root) {
    root.querySelectorAll('mjx-container').forEach(m => {
        if (!m.clientWidth || m.closest('td, th')) return; // caché, ou dans un tableau (qui défile déjà)
        let block = m.parentElement;
        while (block && getComputedStyle(block).display.startsWith('inline')) block = block.parentElement;
        if (!block) return;
        const cs = getComputedStyle(block);
        const room = block.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
        // Largeur naturelle de la formule, sans la limite de l'écran
        const math = m.querySelector('mjx-math');
        const natural = math ? math.getBoundingClientRect().width : 0;
        if (room <= 0 || natural <= room) return;
        const ratio = Math.max(0.7, (room - 2) / natural);
        m.style.fontSize = parseFloat(getComputedStyle(m).fontSize) * ratio + 'px';
        m.classList.toggle('math-wide', natural * ratio > room);
    });
}

function updateLessonProgress() {
    const main = document.querySelector('main'), bar = $('lesson-progress');
    if (!bar || currentView !== 'view-lesson') return;
    const max = main.scrollHeight - main.clientHeight;
    bar.style.width = (max > 0 ? Math.min(100, main.scrollTop / max * 100) : 0) + '%';
    // Section en cours : la dernière dont le titre est passé sous la barre
    const heads = [...$('lesson-container').querySelectorAll('h2')], chips = [...$('lesson-nav-list').children];
    const limit = main.getBoundingClientRect().top + 90;
    let cur = -1;
    heads.forEach((h, i) => { if (h.getBoundingClientRect().top <= limit) cur = i; });
    chips.forEach((c, i) => {
        const on = i === cur;
        if (on && !c.classList.contains('active')) c.parentElement.scrollTo({ left: c.offsetLeft - 60, behavior: 'smooth' });
        c.classList.toggle('active', on);
    });
}

// Fin de cours : s'entraîner sur le même chapitre ou passer au suivant
function renderLessonEnd() {
    const n = Number(state.currentChapter), all = (chaptersCache.get(chaptersKey()) || []).map(c => Number(c.chapter_number)).sort((a, b) => a - b);
    const i = all.indexOf(n), prev = all[i - 1], next = i >= 0 ? all[i + 1] : undefined;
    const link = (num, cls, txt) => num === undefined ? '' : `<button type="button" class="le-link ${cls}" onclick="displayLesson(${num})"><small>${txt}</small><span>${chapterTitle(num)}</span></button>`;
    $('lesson-end').innerHTML = `
        <h3>Et maintenant ?</h3>
        <div class="le-actions">
            <button type="button" onclick="openQuiz(${n})"><span>✍️</span>Quiz</button>
            <button type="button" onclick="openExercises(${n})"><span>🧠</span>Exercices</button>
            <button type="button" onclick="openFlashcards(${n})"><span>🃏</span>Flashcards</button>
            <button type="button" onclick="openFicheRecap(${n})"><span>📝</span>Fiche</button>
        </div>
        <div class="le-links">${link(prev, 'prev', '← Chapitre précédent')}${link(next, 'next', 'Chapitre suivant →')}</div>`;
    typeset($('lesson-end'));
}

// Schéma en grand (petits écrans) : on touche, on fait glisser, on ferme
function openFigure(svg) {
    const z = $('figure-zoom');
    z.querySelector('.fz-body').replaceChildren(svg.cloneNode(true));
    z.hidden = false;
    const b = z.querySelector('.fz-body');
    b.scrollTo((b.scrollWidth - b.clientWidth) / 2, 0);
}
function closeFigure() { $('figure-zoom').hidden = true; }

// Boîte à outils : recherche sans accents ni majuscules, dans le nom et la description
function filterTools(text) {
    const norm = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const words = norm(text).split(/\s+/).filter(Boolean);
    let total = 0;
    document.querySelectorAll('#view-outils .tools-grid').forEach(grid => {
        let shown = 0;
        grid.querySelectorAll('.card').forEach(c => {
            const ok = words.every(w => norm(c.textContent).includes(w));
            c.hidden = !ok;
            if (ok) shown++;
        });
        total += shown;
        grid.hidden = !shown;
        const title = grid.previousElementSibling;
        if (title && title.classList.contains('tools-section')) title.hidden = !shown;
    });
    $('tools-none').hidden = total > 0;
}

document.querySelector('main').addEventListener('scroll', () => requestAnimationFrame(updateLessonProgress), { passive: true });
window.addEventListener('resize', () => { if (currentView === 'view-lesson') markWideTables($('lesson-container')); });
document.addEventListener('click', e => {
    const svg = e.target.closest && e.target.closest('#lesson-container figure svg, #fiche-content figure svg');
    if (svg && window.innerWidth <= 1100) openFigure(svg);
});
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeFigure(); });
