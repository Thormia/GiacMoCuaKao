// Điều phối: menu, cảnh truyện, màn chơi, hội thoại, lưu game, sổ kết cục.

const START = 'context_1';
const SAVE_KEY = 'dream1-save2';
const ENDINGS_KEY = 'dream1-endings';
const NOTES_KEY = 'dream1-notes';
const TRUE_KEY = 'dream1-true';
const ENDING_ORDER = ['ending_hope', 'ending_naive', 'ending_king', 'ending_illusion', 'ending_true'];

// Phông nền và nhạc của từng cảnh truyện
const SCENE_LOOK = {
    context_1: ['dream', 'menu'], context_1A: ['dream', 'dream'], context_2: ['island', 'island'],
    context_2A: ['temple', 'temple'], context_2A1: ['temple', 'temple'], context_2A2: ['temple', 'temple'],
    context_2B: ['island', 'island'], context_2B1: ['island', 'island'], context_2B2: ['island', 'temple'],
    context_2B_12: ['temple', 'temple'], context_3: ['blood', 'pools'], context_3A: ['blood', 'ending'],
    context_3B: ['beauty', 'beauty'], context_3B1: ['beauty', 'ending'], context_3B2: ['beauty', 'beauty'],
    context_4: ['beauty', 'beauty'], context_4A: ['dock', 'dock'], context_4B: ['pools', 'ending'],
    ending_hope: ['pools', 'ending'], ending_naive: ['beauty', 'ending'], ending_king: ['pools', 'ending'],
    ending_illusion: ['dock', 'ending'], ending_true: ['island', 'dawn']
};
const STING = new Set(['context_3', 'context_3B1', 'context_4B']);

const $ = id => document.getElementById(id);
const panels = ['start-screen', 'scene-screen', 'gallery-screen', 'pause-menu', 'dead-menu'].map($);
const sceneEl = $('scene'), choicesEl = $('choices'), endingEl = $('ending'), skipHint = $('skip-hint');
const dialogEl = $('dialog'), dlgName = $('dialog-name'), dlgText = $('dialog-text');

let current = null;
let flags = {};
let revealTimer = null, revealing = false;
let dialogQueue = null, dialogDone = null, dialogOpenAt = 0;

// ---------- Lưu ----------
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const store = (k, v) => localStorage.setItem(k, JSON.stringify(v));
function save(node) { store(SAVE_KEY, { node, flags }); }
function hasTrue() { return localStorage.getItem(TRUE_KEY) === '1'; }

function showPanel(el) {
    for (const p of panels) p.hidden = p !== el;
    if (el) { el.classList.remove('fade-in'); void el.offsetWidth; el.classList.add('fade-in'); el.scrollTop = 0; }
    document.body.classList.toggle('playing', !el);
}

function refreshStart() {
    const s = load(SAVE_KEY, null);
    $('continue-button').hidden = !(s && (STORY[s.node] || LEVELS[s.node]) && s.node !== START);
    const n = load(ENDINGS_KEY, []).filter(id => STORY[id]).length;
    const m = load(NOTES_KEY, []).filter(id => NOTES[id]).length;
    $('gallery-button').textContent = `Sổ kết cục (${n}/${ENDING_ORDER.length}) · Ký ức (${m}/${NOTE_ORDER.length})`;
    $('all-done').hidden = n < ENDING_ORDER.length;
}

function toMenu() {
    clearTimeout(revealTimer);
    closeDialog(true);
    ENGINE.backdrop('dream');
    AUDIO.music('menu');
    AUDIO.heartbeat(false);
    refreshStart();
    showPanel($('start-screen'));
}

// ---------- Điều hướng ----------
function goTo(id) {
    current = id;
    if (LEVELS[id]) startLevel(id, 0);
    else showScene(id);
}

function startLevel(id, checkpoint) {
    save(id);
    showPanel(null);
    const card = $('chapter-card');
    card.textContent = LEVELS[id].chapter;
    card.hidden = false;
    card.classList.remove('card-anim'); void card.offsetWidth; card.classList.add('card-anim');
    setTimeout(() => { card.hidden = true; }, 2600);
    ENGINE.start(id, HOOKS, { flags, checkpoint });
    if (!checkpoint) ENGINE.mode = 'dialog';
    setTimeout(() => { if (ENGINE.mode === 'dialog' && !dialogQueue) ENGINE.mode = 'play'; }, checkpoint ? 0 : 1400);
}

const HOOKS = {
    dialog: (lines, done) => openDialog(lines, done),
    complete: next => {
        setTimeout(() => goTo(next), 300);
    },
    dead: reason => {
        $('dead-text').textContent = reason === 'caught'
            ? 'Cô gái bị kéo đi mất. Bạn đứng chết lặng giữa bến tàu.'
            : 'Mọi thứ tối sầm lại...';
        showPanel($('dead-menu'));
        $('retry-button').focus();
    },
    note: id => { const n = load(NOTES_KEY, []); if (!n.includes(id)) { n.push(id); store(NOTES_KEY, n); } },
    hasNote: id => load(NOTES_KEY, []).includes(id),
    flags: f => { flags = f; save(current); },
    pause: () => { ENGINE.mode = 'paused'; showPanel($('pause-menu')); $('resume-button').focus(); }
};

// ---------- Hội thoại ----------
function openDialog(lines, done) {
    dialogQueue = lines.slice();
    dialogDone = done;
    dialogEl.hidden = false;
    nextLine(true);
}
function nextLine(first) {
    if (!first && performance.now() - dialogOpenAt < 180) return;
    if (!dialogQueue || !dialogQueue.length) { closeDialog(); return; }
    const [who, txt] = dialogQueue.shift();
    dlgName.textContent = who;
    dlgName.hidden = !who;
    dialogEl.classList.toggle('narration', !who);
    dialogEl.classList.toggle('note', who.startsWith('✦'));
    dlgText.innerHTML = txt;
    dlgText.classList.remove('fade-in'); void dlgText.offsetWidth; dlgText.classList.add('fade-in');
    dialogOpenAt = performance.now();
    if (who) AUDIO.play('talk');
}
function closeDialog(silent) {
    dialogEl.hidden = true;
    const d = dialogDone;
    dialogQueue = null; dialogDone = null;
    if (d && !silent) d();
}
dialogEl.addEventListener('click', () => nextLine());

// ---------- Cảnh truyện ----------
function splitParagraphs(html) { return html.split(/<\/?br\s*\/?>/i).map(s => s.trim()).filter(Boolean); }

function finishReveal() {
    clearTimeout(revealTimer);
    revealing = false;
    sceneEl.querySelectorAll('p.hidden').forEach(p => p.classList.remove('hidden'));
    skipHint.hidden = true;
    if (STORY[current] && STORY[current].is_ending) { endingEl.hidden = false; endingEl.classList.add('fade-in'); }
    else { choicesEl.hidden = false; choicesEl.classList.add('fade-in'); }
}

function showScene(id, replay = false) {
    const ctx = STORY[id];
    if (!ctx) { console.error('Không có cảnh', id); return; }
    current = id;
    const look = SCENE_LOOK[id] || ['pools', 'ending'];
    ENGINE.backdrop(look[0]);
    AUDIO.music(look[1]);
    AUDIO.heartbeat(id === 'context_3' || id === 'context_4B');
    if (STING.has(id)) setTimeout(() => AUDIO.play('sting'), 600);
    if (id === 'context_2B2') flags.ateFish = true;

    showPanel($('scene-screen'));
    sceneEl.innerHTML = '';
    const paras = splitParagraphs(ctx.description);
    paras.forEach(t => {
        const p = document.createElement('p');
        p.innerHTML = t;
        if (/^["“…]/.test(t) || /^\.{3}$/.test(t)) p.className = 'speech';
        p.classList.add('hidden');
        sceneEl.appendChild(p);
    });
    choicesEl.innerHTML = ''; choicesEl.hidden = true; choicesEl.classList.remove('fade-in');
    endingEl.hidden = true; endingEl.classList.remove('fade-in');

    if (ctx.is_ending) {
        let isNew = false;
        if (!replay) {
            localStorage.removeItem(SAVE_KEY);
            const got = load(ENDINGS_KEY, []);
            if (!got.includes(id)) { got.push(id); store(ENDINGS_KEY, got); isNew = true; }
            if (id === 'ending_true') localStorage.setItem(TRUE_KEY, '1');
        }
        $('ending-title').textContent = ctx.title || 'Kết thúc';
        $('ending-new').hidden = !isNew;
        const n = load(ENDINGS_KEY, []).filter(e => STORY[e]).length;
        const m = load(NOTES_KEY, []).length;
        $('ending-count').textContent = `Đã mở ${n}/${ENDING_ORDER.length} kết cục · ${m}/${NOTE_ORDER.length} mảnh ký ức`;
        $('restart-button').textContent = hasTrue() ? 'Mơ lại lần nữa' : 'Sống lại lần nữa';
        if (id === 'ending_true') setTimeout(() => AUDIO.play('chime'), 400);
    } else {
        save(id);
        ctx.choices.forEach((c, i) => {
            const b = document.createElement('button');
            b.className = 'choice-btn';
            b.innerHTML = `<span class="key">${i + 1}</span><span>${c.text}</span>`;
            b.addEventListener('click', () => { AUDIO.play('click'); goTo(c.id); });
            choicesEl.appendChild(b);
        });
    }

    revealing = true;
    skipHint.hidden = paras.length < 3;
    const items = [...sceneEl.querySelectorAll('p')];
    let i = 0;
    const step = () => {
        if (i >= items.length) { finishReveal(); return; }
        items[i].classList.remove('hidden');
        i++;
        revealTimer = setTimeout(step, Math.min(1400, 350 + items[i - 1].textContent.length * 6));
    };
    step();
}
sceneEl.addEventListener('click', () => { if (revealing) finishReveal(); });

// ---------- Sổ kết cục ----------
let galleryTab = 'endings';
function renderGallery() {
    const list = $('gallery-list');
    list.innerHTML = '';
    document.querySelectorAll('.tab').forEach(t => t.classList.toggle('active', t.dataset.tab === galleryTab));
    if (galleryTab === 'endings') {
        const got = load(ENDINGS_KEY, []);
        ENDING_ORDER.forEach((id, i) => {
            const li = document.createElement('li');
            const open = got.includes(id);
            li.className = open ? 'open' : 'locked';
            li.innerHTML = `<span class="num">${i + 1}</span><span>${open ? STORY[id].title : '? ? ?'}</span>`;
            if (open) {
                li.tabIndex = 0;
                const read = () => { AUDIO.play('click'); showScene(id, true); };
                li.addEventListener('click', read);
                li.addEventListener('keydown', e => { if (e.key === 'Enter') read(); });
            }
            list.appendChild(li);
        });
        $('gallery-note').textContent = got.length ? 'Bấm vào kết cục đã mở để đọc lại.' : 'Bạn chưa mở kết cục nào.';
    } else {
        const got = load(NOTES_KEY, []);
        NOTE_ORDER.forEach((id, i) => {
            const li = document.createElement('li');
            const open = got.includes(id);
            li.className = (open ? 'open' : 'locked') + ' note-item';
            li.innerHTML = open
                ? `<span class="num">${i + 1}</span><span><b>${NOTES[id].title}</b><br><small>${NOTES[id].text}</small></span>`
                : `<span class="num">${i + 1}</span><span>? ? ?</span>`;
            list.appendChild(li);
        });
        $('gallery-note').textContent = 'Mảnh ký ức nằm rải rác trong các màn chơi. Tìm biểu tượng tờ giấy phát sáng và bấm E.';
    }
}

// ---------- Nút ----------
function newGame() {
    AUDIO.init(); AUDIO.play('click');
    flags = {};
    goTo(START);
}
$('start-button').addEventListener('click', newGame);
$('restart-button').addEventListener('click', newGame);
$('continue-button').addEventListener('click', () => {
    AUDIO.init(); AUDIO.play('click');
    const s = load(SAVE_KEY, null);
    flags = s.flags || {};
    goTo(s.node);
});
$('gallery-button').addEventListener('click', () => { AUDIO.init(); AUDIO.play('click'); renderGallery(); showPanel($('gallery-screen')); });
$('ending-gallery').addEventListener('click', () => { AUDIO.play('click'); renderGallery(); showPanel($('gallery-screen')); });
$('gallery-back').addEventListener('click', () => { AUDIO.play('click'); toMenu(); });
document.querySelectorAll('.tab').forEach(t => t.addEventListener('click', () => { galleryTab = t.dataset.tab; AUDIO.play('click'); renderGallery(); }));
$('menu-button').addEventListener('click', () => { AUDIO.play('click'); toMenu(); });
$('resume-button').addEventListener('click', () => { showPanel(null); ENGINE.clearInput(); ENGINE.mode = 'play'; });
$('restart-level').addEventListener('click', () => { AUDIO.play('click'); startLevel(current, 0); });
$('pause-menu-button').addEventListener('click', () => { AUDIO.play('click'); toMenu(); });
$('retry-button').addEventListener('click', () => { AUDIO.play('click'); startLevel(current, ENGINE.checkpoint); });
$('dead-menu-button').addEventListener('click', () => { AUDIO.play('click'); toMenu(); });

function updateSoundBtn() {
    const m = AUDIO.isMuted();
    $('sound-button').textContent = m ? '🔇' : '🔊';
    $('sound-button').title = m ? 'Bật âm thanh (M)' : 'Tắt âm thanh (M)';
}
$('sound-button').addEventListener('click', () => { AUDIO.init(); AUDIO.toggleMute(); updateSoundBtn(); });

document.addEventListener('keydown', e => {
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    if (e.code === 'KeyM') { AUDIO.init(); AUDIO.toggleMute(); updateSoundBtn(); return; }
    if (!dialogEl.hidden) {
        if (['Space', 'Enter', 'KeyE', 'KeyJ', 'KeyX', 'ArrowDown', 'KeyS'].includes(e.code) && !e.repeat) { e.preventDefault(); nextLine(); }
        return;
    }
    if (!$('pause-menu').hidden && e.code === 'Escape') { $('resume-button').click(); return; }
    if ($('scene-screen').hidden) return;
    if (revealing && (e.code === 'Space' || e.code === 'Enter')) { e.preventDefault(); finishReveal(); return; }
    if (!choicesEl.hidden && /^Digit[1-9]$/.test(e.code)) {
        const btn = choicesEl.children[Number(e.code.slice(5)) - 1];
        if (btn) btn.click();
    }
});

// ---------- Cảm ứng ----------
document.querySelectorAll('#touch [data-k]').forEach(b => {
    const k = b.dataset.k;
    const down = e => {
        e.preventDefault();
        if (!dialogEl.hidden) { nextLine(); return; }
        if (k === 'pause') { if (ENGINE.mode === 'play') HOOKS.pause(); return; }
        ENGINE.keyDown(k); b.classList.add('on');
    };
    const up = e => { e.preventDefault(); ENGINE.keyUp(k); b.classList.remove('on'); };
    b.addEventListener('pointerdown', down);
    b.addEventListener('pointerup', up);
    b.addEventListener('pointercancel', up);
    b.addEventListener('pointerleave', up);
});
if (window.matchMedia('(pointer: coarse)').matches) document.body.classList.add('touch');

updateSoundBtn();
toMenu();
