// Điều khiển game: hiển thị cảnh, lựa chọn, lưu tiến trình, sổ kết cục.

const START = 'context_1';
const SAVE_KEY = 'dream1-save';
const ENDINGS_KEY = 'dream1-endings';
const TRUE_KEY = 'dream1-true';

// Thứ tự kết cục trong sổ
const ENDING_ORDER = ['ending_hope', 'ending_naive', 'ending_king', 'ending_illusion', 'ending_true'];

// Không khí của từng cảnh (màu nền, âm thanh)
const SCENE_MOOD = {
    context_1: 'calm', context_1A: 'uneasy', context_2: 'calm',
    context_2A: 'uneasy', context_2B: 'calm', context_2A1: 'uneasy', context_2A2: 'uneasy',
    context_2B1: 'calm', context_2B2: 'uneasy', context_2B_12: 'uneasy',
    context_3: 'horror', context_3A: 'horror', context_3B: 'horror',
    context_3B1: 'horror', context_3B2: 'uneasy', context_4: 'uneasy',
    context_4A: 'uneasy', context_4B: 'horror',
    ending_hope: 'ending', ending_naive: 'ending', ending_king: 'ending',
    ending_illusion: 'ending', ending_true: 'dawn'
};
// Cảnh có tiếng hù khi vào
const STING = new Set(['context_3', 'context_3B1', 'context_4B']);

const $ = id => document.getElementById(id);
const startScreen = $('start-screen');
const gameScreen = $('game-screen');
const galleryScreen = $('gallery-screen');
const sceneEl = $('scene');
const choicesEl = $('choices');
const endingEl = $('ending');
const endingTitle = $('ending-title');
const endingNew = $('ending-new');
const restartBtn = $('restart-button');
const continueBtn = $('continue-button');
const galleryBtn = $('gallery-button');
const skipHint = $('skip-hint');
const soundBtn = $('sound-button');

let current = START;
let revealTimer = null;
let revealing = false;

function loadEndings() {
    try { return JSON.parse(localStorage.getItem(ENDINGS_KEY)) || []; } catch { return []; }
}
function saveEnding(id) {
    const got = loadEndings();
    if (got.includes(id)) return false;
    got.push(id);
    localStorage.setItem(ENDINGS_KEY, JSON.stringify(got));
    return true;
}
function hasTrue() { return localStorage.getItem(TRUE_KEY) === '1'; }

function show(screen) {
    for (const s of [startScreen, gameScreen, galleryScreen]) s.hidden = s !== screen;
    screen.classList.remove('fade-in');
    void screen.offsetWidth;
    screen.classList.add('fade-in');
    window.scrollTo(0, 0);
}

function refreshStart() {
    const save = localStorage.getItem(SAVE_KEY);
    continueBtn.hidden = !(save && STORY[save] && save !== START);
    const n = loadEndings().filter(id => STORY[id]).length;
    galleryBtn.textContent = `Sổ kết cục (${n}/${ENDING_ORDER.length})`;
    $('all-done').hidden = n < ENDING_ORDER.length;
}

function splitParagraphs(html) {
    return html.split(/<\/?br\s*\/?>/i).map(s => s.trim()).filter(Boolean);
}

function finishReveal() {
    clearTimeout(revealTimer);
    revealing = false;
    sceneEl.querySelectorAll('p.hidden').forEach(p => p.classList.remove('hidden'));
    skipHint.hidden = true;
    const ctx = STORY[current];
    if (ctx.is_ending) {
        endingEl.hidden = false;
        endingEl.classList.add('fade-in');
    } else {
        choicesEl.hidden = false;
        choicesEl.classList.add('fade-in');
    }
}

function showContext(id, replay = false) {
    const ctx = STORY[id];
    if (!ctx) { console.error('Không tìm thấy cảnh', id); return; }
    current = id;
    FX.setMood(SCENE_MOOD[id] || 'calm');
    if (STING.has(id)) setTimeout(FX.sting, 600);

    // Nội dung
    sceneEl.innerHTML = '';
    const paras = splitParagraphs(ctx.description);
    paras.forEach(t => {
        const p = document.createElement('p');
        p.innerHTML = t;
        if (/^["“…]/.test(t) || /^\.{3}$/.test(t)) p.className = 'speech';
        p.classList.add('hidden');
        sceneEl.appendChild(p);
    });

    // Lựa chọn
    choicesEl.innerHTML = '';
    choicesEl.hidden = true;
    choicesEl.classList.remove('fade-in');
    endingEl.hidden = true;
    endingEl.classList.remove('fade-in');

    if (ctx.is_ending) {
        let isNew = false;
        if (!replay) {
            localStorage.removeItem(SAVE_KEY);
            isNew = saveEnding(id);
            if (id === 'ending_true') localStorage.setItem(TRUE_KEY, '1');
        }
        endingTitle.textContent = ctx.title || 'Kết thúc';
        endingNew.hidden = !isNew;
        const n = loadEndings().filter(e => STORY[e]).length;
        $('ending-count').textContent = `Đã mở ${n}/${ENDING_ORDER.length} kết cục`;
        restartBtn.textContent = hasTrue() ? 'Mơ lại lần nữa' : 'Sống lại lần nữa';
        if (id === 'ending_true') setTimeout(FX.chime, 400);
    } else {
        localStorage.setItem(SAVE_KEY, id);
        ctx.choices.forEach((c, i) => {
            const b = document.createElement('button');
            b.className = 'choice-btn';
            b.innerHTML = `<span class="key">${i + 1}</span><span>${c.text}</span>`;
            b.addEventListener('click', () => choose(c.id));
            choicesEl.appendChild(b);
        });
    }

    // Hiện từng đoạn
    revealing = true;
    skipHint.hidden = paras.length < 3;
    const items = [...sceneEl.querySelectorAll('p')];
    let i = 0;
    const step = () => {
        if (i >= items.length) { finishReveal(); return; }
        items[i].classList.remove('hidden');
        i++;
        const len = items[i - 1].textContent.length;
        revealTimer = setTimeout(step, Math.min(1400, 350 + len * 6));
    };
    step();
}

function choose(id) {
    FX.click();
    show(gameScreen);
    showContext(id);
}

function startNew() {
    FX.initAudio();
    FX.click();
    show(gameScreen);
    showContext(START);
}

function renderGallery() {
    const got = loadEndings();
    const list = $('gallery-list');
    list.innerHTML = '';
    ENDING_ORDER.forEach((id, i) => {
        const li = document.createElement('li');
        const open = got.includes(id);
        li.className = open ? 'open' : 'locked';
        li.innerHTML = `<span class="num">${i + 1}</span><span>${open ? STORY[id].title : '? ? ?'}</span>`;
        if (open) {
            li.tabIndex = 0;
            li.title = 'Đọc lại kết cục này';
            const read = () => { FX.click(); show(gameScreen); showContext(id, true); };
            li.addEventListener('click', read);
            li.addEventListener('keydown', e => { if (e.key === 'Enter') read(); });
        }
        list.appendChild(li);
    });
    $('gallery-note').textContent = got.length
        ? 'Bấm vào kết cục đã mở để đọc lại.'
        : 'Bạn chưa mở kết cục nào.';
}

// ---------- Sự kiện ----------
$('start-button').addEventListener('click', startNew);
continueBtn.addEventListener('click', () => {
    FX.initAudio(); FX.click();
    show(gameScreen);
    showContext(localStorage.getItem(SAVE_KEY));
});
galleryBtn.addEventListener('click', () => { FX.initAudio(); FX.click(); renderGallery(); show(galleryScreen); });
$('gallery-back').addEventListener('click', () => { FX.click(); refreshStart(); show(startScreen); });
restartBtn.addEventListener('click', startNew);
$('ending-gallery').addEventListener('click', () => { FX.click(); renderGallery(); show(galleryScreen); });
$('menu-button').addEventListener('click', () => {
    FX.click(); clearTimeout(revealTimer); FX.setMood('calm'); refreshStart(); show(startScreen);
});
sceneEl.addEventListener('click', () => { if (revealing) finishReveal(); });

function updateSoundBtn() {
    const m = FX.isMuted();
    soundBtn.textContent = m ? '🔇' : '🔊';
    soundBtn.title = m ? 'Bật âm thanh (M)' : 'Tắt âm thanh (M)';
}
soundBtn.addEventListener('click', () => { FX.initAudio(); FX.toggleMute(); updateSoundBtn(); });

document.addEventListener('keydown', e => {
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    if (e.key === 'm' || e.key === 'M') { FX.initAudio(); FX.toggleMute(); updateSoundBtn(); return; }
    if (gameScreen.hidden) return;
    if (revealing && (e.key === ' ' || e.key === 'Enter')) {
        e.preventDefault(); finishReveal(); return;
    }
    if (!choicesEl.hidden && /^[1-9]$/.test(e.key)) {
        const btn = choicesEl.children[Number(e.key) - 1];
        if (btn) btn.click();
    }
    if (!endingEl.hidden && e.key === 'Enter' && document.activeElement === document.body) {
        e.preventDefault(); restartBtn.click();
    }
});

updateSoundBtn();
refreshStart();
show(startScreen);
