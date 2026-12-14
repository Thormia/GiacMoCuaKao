// Engine màn ngang: vật lý, thực thể, vẽ cảnh, HUD.

const ENGINE = (() => {
    // Khung nhìn 320x180 (phóng đúng 6 lần trên màn 1920x1080). Thế giới cao 225, nhìn từ y = 45.
    const W = 320, H = 225, VH = 180, VY = 45, T = 16;
    const GH = { '=': 176, '-': 160, '^': 144, '#': 128, '_': 176, 'D': 176, 'B': 176, 'R': 176 };
    const SURF = 186;
    const GRAV = 760, JUMP = 262, RUN = 85, SPRINT = 132, ACC = 900, FRIC = 1000;

    const screen = document.getElementById('screen');
    const sctx = screen.getContext('2d');
    const buf = document.createElement('canvas'); buf.width = W; buf.height = VH;
    const ctx = buf.getContext('2d');
    let scale = 1, ox = 0, oy = 0, dpr = 1;

    function resize() {
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        const vw = window.innerWidth, vh = window.innerHeight;
        screen.width = vw * dpr; screen.height = vh * dpr;
        screen.style.width = vw + 'px'; screen.style.height = vh + 'px';
        let s = Math.min(vw * dpr / W, vh * dpr / VH);
        if (s >= 2) s = Math.floor(s);
        scale = s;
        ox = Math.floor((vw * dpr - W * s) / 2); oy = Math.floor((vh * dpr - VH * s) / 2);
    }
    window.addEventListener('resize', resize);
    resize();

    // ---------- Phím ----------
    const keys = {}, pressed = {};
    const KEYMAP = {
        ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
        Space: 'jump', KeyW: 'jump', ArrowUp: 'jump', KeyZ: 'jump',
        KeyJ: 'attack', KeyX: 'attack', KeyE: 'act', Enter: 'act', ArrowDown: 'act', KeyS: 'act',
        ShiftLeft: 'sprint', ShiftRight: 'sprint', KeyK: 'sprint', Escape: 'pause'
    };
    function keyDown(name) { if (!keys[name]) pressed[name] = true; keys[name] = true; }
    function keyUp(name) { keys[name] = false; }
    window.addEventListener('keydown', e => {
        const k = KEYMAP[e.code];
        if (!k) return;
        if (state && state.mode !== 'off' && ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
        if (e.repeat) { keys[k] = true; return; }
        keyDown(k);
    });
    window.addEventListener('keyup', e => { const k = KEYMAP[e.code]; if (k) keyUp(k); });
    window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; });

    // ---------- Trạng thái ----------
    let state = { mode: 'off' };
    let level = null, P = null, ents = [], cam = 0, time = 0, shake = 0, flash = 0, flashCol = '255,0,0';
    let hooks = {};
    let toast = null;
    let lastBlink = 0, blinkPhase = 0;

    const rand = (a, b) => a + Math.random() * (b - a);
    const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
    const overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

    function build(id, opts) {
        const L = LEVELS[id];
        const map = L.map;
        const lv = Object.assign({}, L, { id, cols: map.length, width: map.length * T, solids: [], pools: [], rocks: [], shallow: [] });
        for (let i = 0; i < map.length; i++) {
            const c = map[i];
            if (c in GH) {
                const prev = lv.solids[lv.solids.length - 1];
                if (prev && prev.y === GH[c] && prev.x + prev.w === i * T && !prev.crate) prev.w += T;
                else lv.solids.push({ x: i * T, y: GH[c], w: T, h: H - GH[c] + 60 });
            }
            if (c === 'B') lv.solids.push({ x: i * T + 1, y: 161, w: 14, h: 15, crate: true });
            if (c === 'R') lv.rocks.push({ x: i * T + 3, y: 168, w: 10, h: 8 });
            if (c === '_') lv.shallow.push(i);
            if (c === '~') {
                const prev = lv.pools[lv.pools.length - 1];
                if (prev && prev.x1 === i * T) prev.x1 += T;
                else lv.pools.push({ x0: i * T, x1: (i + 1) * T, pretty: L.pretty !== undefined && i >= L.pretty });
            }
        }
        lv.colH = i => GH[map[clamp(i, 0, map.length - 1)]];
        ents = [];
        const variant = L.variant;
        for (const e of L.ents) {
            if (e.variant && e.variant !== variant) continue;
            const o = Object.assign({}, e, { x: e.x * T, done: false, t0: 0 });
            if (o.t === 'lunger' || o.t === 'friend') o.pool = lv.pools.find(p => o.x >= p.x0 - 8 && o.x <= p.x1 + 8);
            ents.push(o);
        }
        // nhân ngư tự sinh trong hồ
        lv.pools.forEach((p, k) => {
            const col = p.x0 / T;
            const mid = (p.x0 + p.x1) / 2;
            if (L.lungers && col >= L.lungers[0] && col <= L.lungers[1] && k > 0) ents.push({ t: 'lunger', x: mid, pool: p });
            if (L.heads && col >= L.heads[0] && col <= L.heads[1] && k % 2 === 1) ents.push({ t: 'head', x: mid, pool: p });
            if (p.pretty) ents.push({ t: 'beauty', x: mid + rand(-6, 6), pool: p, lure: !!L.beauties, line: '', lineT: rand(0, 3) });
        });
        for (const e of ents) initEnt(e, opts);
        return lv;
    }

    function initEnt(e, opts) {
        switch (e.t) {
            case 'lunger': Object.assign(e, { st: 'idle', cd: rand(0.5, 2), y: SURF + 20, vx: 0, vy: 0, homeX: e.x, frame: 0 }); break;
            case 'head': Object.assign(e, { up: 0, hx: e.x }); break;
            case 'beauty': Object.assign(e, { st: 'sit', lure: e.lure, timer: 0, y: SURF - 6, vx: 0, vy: 0, homeX: e.x, cd: 0 }); break;
            case 'friend': Object.assign(e, { st: 'water', biter: 3, back: 0, prog: 0, sx: 0 }); break;
            case 'walker': Object.assign(e, { y: 160, pause: 0, dir: -1 }); break;
            case 'npc': e.face = -1; break;
        }
    }

    function groundAt(x) {
        let best = null;
        for (const s of level.solids) if (x >= s.x && x < s.x + s.w && !s.crate) best = best === null ? s.y : Math.min(best, s.y);
        return best;
    }
    function poolAt(x) { return level.pools.find(p => x >= p.x0 && x < p.x1); }

    // ---------- Bắt đầu màn ----------
    function start(id, h, opts = {}) {
        hooks = h;
        level = build(id, opts);
        const cp = opts.checkpoint || 0;
        P = {
            x: cp ? cp : 24, y: 0, w: 8, h: 16, vx: 0, vy: 0, face: 1, onGround: false, hp: level.hp, inv: 0,
            atk: 0, atkCd: 0, anim: 0, stamina: 1, safe: { x: 24, y: 160 }, riding: false, hist: [], stepT: 0, hold: 0
        };
        P.y = (groundAt(P.x + 4) || 176) - P.h;
        P.safe = { x: P.x, y: P.y };
        if (cp) for (const e of ents) if ((e.t === 'trigger' || e.t === 'checkpoint') && e.x <= cp + 4) e.done = true;
        state = { mode: 'play', id, flags: opts.flags || {}, checkpoint: cp, escort: null, chaser: null, rescued: 0, ending: false, endT: 0, bikeSpeed: 0, friendBikeX: 0, crashT: -1 };
        if (level.special === 'escort') {
            state.escort = { x: P.x - 10 };
            state.chaser = { x: P.x - 140, delay: 2.5, y: 160, stop: (LEVELS[id].ents.find(e => e.kind === 'gate').x - 2) * T };
        }
        cam = clamp(P.x - W * 0.4, 0, Math.max(0, level.width - W));
        time = 0; shake = 0; flash = 0; toast = null; timers = [];
        for (const k in keys) keys[k] = false;
        AUDIO.music(level.music);
        AUDIO.heartbeat(level.theme === 'blood');
    }

    function backdrop(theme) {
        state = { mode: 'backdrop', theme };
        level = null;
    }

    function stop() { state = { mode: 'off' }; }

    // ---------- Hội thoại ----------
    function say(lines, then) {
        if (!lines || !lines.length) { if (then) then(); return; }
        const prev = state.mode;
        state.mode = 'dialog';
        hooks.dialog(lines, () => {
            if (state.mode === 'dialog') state.mode = prev === 'dialog' ? 'play' : prev;
            for (const k in keys) keys[k] = false;
            for (const k in pressed) pressed[k] = false;
            if (then) then();
        });
    }

    function showToast(text, dur = 2.5) { toast = { text, t: dur }; }

    // Hẹn giờ theo thời gian trong game (dừng khi tạm dừng)
    let timers = [];
    function after(sec, fn) { timers.push({ at: time + sec, fn }); }
    function runTimers() {
        const due = timers.filter(t => time >= t.at);
        timers = timers.filter(t => time < t.at);
        due.forEach(t => t.fn());
    }

    // ---------- Người chơi ----------
    function hurt(n, fromX, force) {
        if (state.mode !== 'play') return;
        if (P.inv > 0 && !force) return;
        P.hp -= n; P.inv = 1.3;
        P.vx = (P.x + 4 < fromX ? -1 : 1) * 130; P.vy = -170; P.onGround = false;
        shake = 0.35; flash = 0.35; flashCol = '200,0,0';
        AUDIO.play('hurt');
        if (P.hp <= 0) die();
    }

    function die(reason) {
        state.mode = 'dead';
        AUDIO.play('sting');
        after(0.9, () => hooks.dead(reason));
    }

    function complete() {
        if (state.mode === 'done') return;
        state.mode = 'done';
        hooks.complete(level.next);
    }

    function nearestDisguised() {
        let d = Infinity;
        const px = P.x + 4;
        for (const e of ents) if (e.t === 'beauty') d = Math.min(d, Math.abs(e.x - px));
        if (state.escort) d = 0;
        if (state.chaser) d = Math.min(d, Math.abs(state.chaser.x - px));
        return d;
    }

    function updatePlayer(dt) {
        const L = level;
        const left = keys.left, right = keys.right;
        let max = RUN;
        if (P.stamina <= 0) P.winded = true;
        if (P.winded && P.stamina > 0.3) P.winded = false;
        if (L.sprint && keys.sprint && !P.winded && (left || right)) {
            max = SPRINT; P.stamina = Math.max(0, P.stamina - dt * (L.tired ? 0.16 : 0.1));
        } else P.stamina = Math.min(1, P.stamina + dt * (L.tired ? 0.2 : 0.3));
        if (L.tired) max *= 0.8;
        if (state.escort) max *= 0.75;

        if (P.riding) {
            state.bikeSpeed = Math.min(130, state.bikeSpeed + dt * 60);
            P.vx = state.bikeSpeed; P.face = 1;
        } else {
            const dir = (right ? 1 : 0) - (left ? 1 : 0);
            if (dir) { P.vx = clamp(P.vx + dir * ACC * dt, -max, max); P.face = dir; }
            else { const f = FRIC * dt; P.vx = Math.abs(P.vx) <= f ? 0 : P.vx - Math.sign(P.vx) * f; }
            if (Math.abs(P.vx) > max) P.vx = Math.sign(P.vx) * Math.max(max, Math.abs(P.vx) - FRIC * dt);
        }

        // nhảy (có thời gian ân hạn)
        P.coyote = P.onGround ? 0.1 : (P.coyote || 0) - dt;
        P.jbuf = pressed.jump ? 0.12 : (P.jbuf || 0) - dt;
        if (P.jbuf > 0 && P.coyote > 0) {
            P.vy = -JUMP * (state.escort ? 0.86 : 1); P.onGround = false; P.coyote = 0; P.jbuf = 0;
            AUDIO.play('jump');
        }
        if (!keys.jump && P.vy < -100) P.vy += GRAV * dt * 1.2;
        P.vy = Math.min(P.vy + GRAV * dt, 420);

        // di chuyển & va chạm
        P.x += P.vx * dt;
        P.x = clamp(P.x, 0, L.width - P.w);
        for (const s of L.solids) if (overlap(P, s)) {
            if (P.vx > 0) P.x = s.x - P.w; else if (P.vx < 0) P.x = s.x + s.w;
            if (P.riding && s.crate) hurt(1, s.x + 20);
            P.vx = P.riding ? P.vx : 0;
        }
        const wasGround = P.onGround;
        P.y += P.vy * dt;
        P.onGround = false;
        for (const s of L.solids) if (overlap(P, s)) {
            if (P.vy > 0) { P.y = s.y - P.h; P.onGround = true; }
            else if (P.vy < 0) P.y = s.y + s.h;
            P.vy = 0;
        }
        if (P.onGround && !wasGround) AUDIO.play('land');
        if (P.onGround && Math.abs(P.vx) > 20 && !P.riding) {
            P.stepT -= dt;
            if (P.stepT <= 0) { AUDIO.play('step'); P.stepT = Math.abs(P.vx) > 100 ? 0.22 : 0.3; }
        }

        // vị trí an toàn để hồi lại khi rơi xuống hồ
        if (P.onGround) {
            const a = groundAt(P.x), b = groundAt(P.x + P.w);
            if (a !== null && b !== null && !poolAt(P.x - 10) && !poolAt(P.x + P.w + 10)) P.safe = { x: P.x, y: P.y };
        }

        // rơi xuống hồ
        const pool = poolAt(P.x + P.w / 2);
        if (pool && P.y + P.h > SURF + 6) {
            AUDIO.play('splash');
            ripple(P.x + 4);
            if (P.riding) {
                P.x = pool.x1 + 2; P.y = groundAt(P.x + 4) - P.h; P.vy = 0;
                hurt(1, P.x - 10, true);
            } else {
                P.x = P.safe.x; P.y = P.safe.y; P.vx = 0; P.vy = 0;
                hurt(1, P.x + 100, true);
                if (state.mode === 'play') showToast('Bạn bị kéo xuống nước... rồi vùng lên được bờ.');
            }
        }

        // đá trên đường xe
        for (const r of L.rocks) if (!r.hit && overlap(P, r)) {
            r.hit = true; AUDIO.play('bump');
            hurt(1, r.x + 20);
            state.bikeSpeed = 60;
        }

        // tấn công
        P.atk = Math.max(0, P.atk - dt); P.atkCd = Math.max(0, P.atkCd - dt);
        if (L.knife && pressed.attack && P.atkCd <= 0) {
            P.atk = 0.18; P.atkCd = 0.32; AUDIO.play('slash');
            const hb = { x: P.face > 0 ? P.x + P.w - 2 : P.x - 18, y: P.y - 2, w: 20, h: P.h + 4 };
            for (const e of ents) hitEnt(e, hb);
        }
        P.inv = Math.max(0, P.inv - dt);
        P.anim += dt * (Math.abs(P.vx) > 10 ? Math.abs(P.vx) / 9 : 2);

        // lịch sử cho bạn đi theo
        if (Math.abs(P.vx) > 1 || !P.onGround || P.hist.length === 0) {
            P.hist.unshift({ x: P.x, y: P.y, face: P.face, a: P.anim, g: P.onGround });
            if (P.hist.length > 60) P.hist.pop();
        }
    }

    function hitEnt(e, hb) {
        if (e.t === 'lunger' && (e.st === 'leap' || e.st === 'flop')) {
            const box = { x: e.x - 10, y: e.y - 6, w: 20, h: 12 };
            if (overlap(hb, box)) {
                AUDIO.play('hit'); AUDIO.play('screech');
                e.st = 'stun'; e.vx = P.face * 110; e.vy = -120; shake = 0.15;
                ripple(e.x);
            }
        }
        if (e.t === 'beauty' && e.st === 'leap') {
            if (overlap(hb, { x: e.x - 10, y: e.y - 6, w: 20, h: 12 })) {
                AUDIO.play('hit'); AUDIO.play('screech');
                e.st = 'stun'; e.vx = P.face * 110; e.vy = -120; shake = 0.15;
            }
        }
        if (e.t === 'friend' && e.st === 'water' && e.biter > 0) {
            if (overlap(hb, { x: e.x - 10, y: SURF - 14, w: 20, h: 20 })) {
                e.biter--; AUDIO.play('hit'); shake = 0.12; ripple(e.x);
                if (e.biter <= 0) { AUDIO.play('screech'); e.back = 6; showToast(e.name + ' đang được tự do. Giữ E để kéo lên!'); }
            }
        }
    }

    // ---------- Thực thể ----------
    const ripples = [];
    function ripple(x) { ripples.push({ x, t: 0 }); }

    function interactTarget() {
        const px = P.x + 4;
        let best = null, bd = 18;
        for (const e of ents) {
            if (!((e.t === 'npc') || (e.t === 'note' && !hooks.hasNote(e.id)) || (e.t === 'bikes' && !P.riding))) continue;
            const d = Math.abs(e.x + 8 - px);
            if (d < bd) { bd = d; best = e; }
        }
        return best;
    }

    function doInteract(e) {
        if (e.t === 'npc') {
            AUDIO.play('talk');
            e.face = (P.x < e.x) ? -1 : 1;
            let lines = e.lines;
            if (e.variants) {
                const v = level.variant;
                lines = v === 'b' && state.flags.ateFish ? e.variants.b_fish : e.variants[v];
            }
            if (e.talked && e.again) lines = e.again;
            const give = !e.talked && e.give;
            e.talked = true;
            say(lines, () => {
                if (give === 'camera') { state.flags.camera = true; AUDIO.play('pickup'); showToast('Có máy ảnh. Nó sẽ nháy đỏ khi có thứ đội lốt người ở gần.', 4); hooks.flags(state.flags); }
            });
        } else if (e.t === 'note') {
            AUDIO.play('pickup');
            hooks.note(e.id);
            const n = NOTES[e.id];
            say([['✦ ' + n.title, n.text]], () => showToast('Đã nhặt mảnh ký ức: ' + n.title));
        } else if (e.t === 'bikes') {
            say(e.lines, () => { P.riding = true; state.bikeSpeed = 40; state.friendBikeX = P.x + 70; });
        }
    }

    function updateEnts(dt) {
        const px = P.x + 4, py = P.y + 8;
        for (const e of ents) {
            switch (e.t) {
                case 'trigger':
                    if (!e.done && px >= e.x) {
                        e.done = true;
                        if (e.sound) AUDIO.play(e.sound);
                        say(e.lines);
                    }
                    break;
                case 'checkpoint':
                    if (!e.done && px >= e.x) { e.done = true; state.checkpoint = e.x; showToast('Đã đến điểm hồi sinh', 1.6); }
                    break;
                case 'exit':
                    if (!e.done && px >= e.x) {
                        e.done = true;
                        P.vx = 0;
                        say(e.lines, complete);
                    }
                    break;
                case 'npc':
                    if (e.auto && !e.talked && Math.abs(e.x - px) < 30) doInteract(e);
                    if (Math.abs(e.x - px) < 60) e.face = P.x < e.x ? -1 : 1;
                    break;
                case 'bikes':
                    if (!P.riding && px >= e.x + 4) doInteract(e);
                    break;
                case 'lunger': updateLunger(e, dt, px, py); break;
                case 'head': {
                    const near = Math.abs(e.pool.x0 - px) < 70 || Math.abs(e.pool.x1 - px) < 70;
                    e.up = clamp(e.up + (near ? dt * 1.5 : -dt), 0, 1);
                    e.hx += clamp(px - e.hx, -1, 1) * dt * 12;
                    e.hx = clamp(e.hx, e.pool.x0 + 5, e.pool.x1 - 5);
                    if (near && e.up > 0.2 && !e.bub) { e.bub = true; AUDIO.play('bubble'); }
                    if (!near) e.bub = false;
                    break;
                }
                case 'beauty': updateBeauty(e, dt, px); break;
                case 'friend': updateFriend(e, dt, px); break;
                case 'walker': {
                    if (e.pause > 0) { e.pause -= dt; break; }
                    if (Math.abs(e.x - px) > 260) break;
                    e.x += e.dir * 28 * dt;
                    const g = groundAt(e.x + 4); if (g !== null) e.y = g - 16;
                    const box = { x: e.x, y: e.y, w: 8, h: 16 };
                    if (overlap(P, box)) {
                        P.x = e.x - P.w - 1; P.vx = -60; e.pause = 0.6;
                        AUDIO.play('bump'); showToast('Người đi đường chắn lối!', 1.2);
                    }
                    break;
                }
                case 'dreamer':
                    if (!e.done && px > e.x - 110) {
                        e.done = true; P.vx = 0;
                        say([
                            ['', 'Một nhân ngư ngồi trên tảng đá, quay lưng về phía bạn.'],
                            ['', 'Tóc dài, rối và bết lại. Nó đang nhai thứ gì đó.'],
                            ['', 'Nó quay đầu lại.']
                        ], () => { e.pounce = 0; AUDIO.play('screech'); });
                    }
                    if (e.pounce !== undefined && e.pounce < 1) {
                        e.pounce = Math.min(1, e.pounce + dt * 1.6);
                        if (e.pounce >= 1) {
                            AUDIO.play('sting'); flash = 1; flashCol = '160,0,0'; shake = 0.6;
                            state.mode = 'ending'; after(1.6, complete);
                        }
                    }
                    break;
                case 'crash':
                    if (P.riding && state.crashT < 0 && px >= e.x - 70) { state.crashT = 0; }
                    break;
            }
        }
        // xe bạn đi trước
        if (level.special === 'bike' && P.riding) {
            if (state.crashT < 0) state.friendBikeX = Math.max(state.friendBikeX, P.x + 60) + 0 * dt;
            if (state.crashT >= 0) {
                state.crashT += dt;
                if (state.crashT > 0.05 && !state.crashSnd) { state.crashSnd = true; AUDIO.play('bump'); AUDIO.play('splash'); ripple(state.friendBikeX); shake = 0.4; }
                state.bikeSpeed = Math.max(0, state.bikeSpeed - dt * 120);
                if (state.bikeSpeed === 0 && state.mode === 'play') {
                    say([['', 'RẦM!'], ['', 'Xe của Vi Trí lệch bánh, lao thẳng xuống hồ.']], complete);
                }
            }
        }
        // hộ tống & người đuổi
        if (state.escort) {
            const target = P.x - 9 * P.face;
            state.escort.x += (target - state.escort.x) * Math.min(1, dt * 10);
            const c = state.chaser;
            if (c.delay > 0) c.delay -= dt;
            else if (c.x < c.stop) {
                c.x = Math.min(c.stop, c.x + 54 * dt);
                const g = groundAt(c.x + 4); if (g !== null) c.y = g - 16;
                if (c.x + 8 >= Math.min(P.x, state.escort.x) - 2 && state.mode === 'play') {
                    state.mode = 'caught';
                    AUDIO.play('screech');
                    hooks.dialog([['', 'Một bàn tay lạnh ngắt giật phắt cô gái khỏi tay bạn.']], () => die('caught'));
                }
            }
        }
        for (let i = ripples.length - 1; i >= 0; i--) { ripples[i].t += dt; if (ripples[i].t > 1) ripples.splice(i, 1); }
    }

    function updateLunger(e, dt, px, py) {
        const p = e.pool;
        e.frame += dt * 6;
        if (e.st === 'idle') {
            e.cd -= dt;
            e.x += clamp(px - e.x, -1, 1) * dt * 20;
            e.x = clamp(e.x, p.x0 + 4, p.x1 - 4);
            if (e.cd <= 0 && Math.abs(px + P.vx * 0.4 - e.x) < 95 && state.mode === 'play') { e.st = 'warn'; e.t0 = 0.55; AUDIO.play('bubble'); }
        } else if (e.st === 'warn') {
            e.t0 -= dt;
            if (e.t0 <= 0) {
                e.st = 'leap'; e.y = SURF;
                e.vy = -rand(250, 300);
                const air = 2 * -e.vy / (GRAV * 0.9);
                const aim = px + P.vx * air * 0.55;
                e.vx = clamp((aim - e.x) / air, -160, 160);
                AUDIO.play('splash'); AUDIO.play('screech'); ripple(e.x);
            }
        } else if (e.st === 'leap' || e.st === 'stun') {
            e.vy += GRAV * 0.9 * dt; e.x += e.vx * dt; e.y += e.vy * dt;
            if (e.st === 'leap' && overlap(P, { x: e.x - 7, y: e.y - 5, w: 14, h: 10 })) hurt(1, e.x);
            if (e.vy > 0 && e.y >= SURF) {
                const inPool = poolAt(e.x);
                if (inPool) { e.cd = e.st === 'stun' ? 3 : rand(1.3, 2.4); e.st = 'idle'; e.y = SURF + 20; e.pool = inPool; ripple(e.x); AUDIO.play('splash'); }
            }
            const g = groundAt(e.x);
            if (g !== null && e.vy > 0 && e.y >= g - 4 && !poolAt(e.x)) { e.st = 'flop'; e.y = g - 4; e.t0 = 1.6; e.vx = 0; }
            if (e.y > H + 20) { e.st = 'idle'; e.cd = 2; e.x = (p.x0 + p.x1) / 2; e.y = SURF + 20; }
        } else if (e.st === 'flop') {
            e.t0 -= dt;
            if (overlap(P, { x: e.x - 7, y: e.y - 5, w: 14, h: 10 })) hurt(1, e.x);
            if (e.t0 <= 0) { e.st = 'leap'; e.vy = -180; e.vx = clamp(((p.x0 + p.x1) / 2 - e.x) / 0.47, -160, 160); }
        }
    }

    const LURES = ['Bạn ơi, nghỉ chút đi.', 'Mệt lắm phải hông? Xuống đây nè.', 'Nước mát lắm.', 'Bạn của bạn đang ở dưới này nè.', 'Ở lại với tụi mình đi.', 'Sao chạy vậy? Tụi mình đâu có làm gì.', 'Lại đây, cho tụi mình nhìn mắt bạn chút.'];
    function updateBeauty(e, dt, px) {
        const d = Math.abs(e.x - px);
        e.lineT -= dt;
        if (e.lineT <= 0) { e.lineT = rand(3, 5); e.line = d < 140 ? LURES[Math.floor(Math.random() * LURES.length)] : ''; }
        if (e.st === 'sit') {
            e.cd = Math.max(0, e.cd - dt);
            if (e.lure && d < 40 && P.onGround && Math.abs(P.vx) < 40 && state.mode === 'play' && e.cd <= 0) {
                e.timer += dt;
                if (e.timer > 0.9) {
                    e.st = 'leap'; e.y = SURF; e.vy = -230;
                    e.vx = clamp((px - e.x) / 0.6, -140, 140);
                    AUDIO.play('screech'); AUDIO.play('splash'); e.line = ''; ripple(e.x);
                }
            } else e.timer = Math.max(0, e.timer - dt * 2);
        } else {
            e.vy += GRAV * 0.9 * dt; e.x += e.vx * dt; e.y += e.vy * dt;
            if (e.st === 'leap' && overlap(P, { x: e.x - 7, y: e.y - 5, w: 14, h: 10 })) hurt(1, e.x);
            if (e.vy > 0 && e.y >= SURF) {
                e.st = 'sit'; e.x = e.homeX; e.y = SURF - 6; e.cd = 2.5; e.timer = 0; ripple(e.x);
            }
        }
    }

    function updateFriend(e, dt, px) {
        if (e.st === 'safe') return;
        if (e.biter <= 0) {
            e.back -= dt;
            if (e.back <= 0) { e.biter = 3; e.prog = 0; AUDIO.play('splash'); AUDIO.play('screech'); ripple(e.x); }
        }
        const near = Math.abs(e.x - px) < 20 && P.onGround;
        if (near && keys.act) {
            if (e.biter > 0) { if (!e.warned) { showToast('Phải đâm con nhân ngư đang bám ' + e.name + ' trước!', 1.8); e.warned = true; } }
            else {
                e.prog += dt / 1.4;
                if (e.prog >= 1) {
                    e.st = 'safe'; AUDIO.play('pickup');
                    const left = level.solids.filter(s => s.x + s.w <= e.x).pop();
                    const right = level.solids.find(s => s.x >= e.x);
                    const s = Math.abs(left.x + left.w - e.x) < Math.abs(right.x - e.x) ? left : right;
                    e.sx = s === left ? s.x + s.w - 12 : s.x + 4; e.sy = s.y - 16;
                    state.rescued++;
                    showToast(e.name + ' đã lên bờ! (' + state.rescued + '/3)');
                    if (state.rescued >= 3) {
                        after(0.7, () => {
                            if (state.mode !== 'play') return;
                            say([
                                ['', 'Thúy Hằng bò được lên bờ. Bảo Dương và Vi Trí cũng bám được vào bờ đê.'],
                                ['', 'Một bàn tay lạnh ngắt chộp lấy cổ chân bạn.']
                            ], () => { AUDIO.play('sting'); AUDIO.play('splash'); flash = 1; flashCol = '120,0,0'; state.mode = 'ending'; after(1.4, complete); });
                        });
                    }
                }
            }
        } else if (e.biter > 0) e.prog = 0;
        else e.prog = Math.max(0, e.prog - dt * 0.2);
        if (!keys.act) e.warned = false;
        // người bạn đang vùng vẫy gây sát thương khi nhân ngư quẫy
        if (e.biter > 0 && Math.random() < dt * 0.3 && Math.abs(e.x - px) < 18) { /* chỉ là tiếng động */ AUDIO.play('bubble'); }
    }

    // ---------- Vòng lặp ----------
    let last = performance.now(), acc = 0;
    function loop(now) {
        const dt = Math.min(0.1, (now - last) / 1000); last = now;
        acc += dt;
        while (acc >= 1 / 60) { step(1 / 60); acc -= 1 / 60; }
        render();
        requestAnimationFrame(loop);
    }

    function step(dt) {
        time += dt;
        if (state.mode !== 'paused' && state.mode !== 'dialog') runTimers();
        if (pressed.pause && hooks.pause && (state.mode === 'play')) { hooks.pause(); }
        if (state.mode === 'play') {
            updatePlayer(dt);
            if (pressed.act && !P.riding) { const t = interactTarget(); if (t) doInteract(t); }
            updateEnts(dt);
            const lead = P.riding ? 0.25 : 0.4;
            const target = clamp(P.x - W * lead, 0, Math.max(0, level.width - W));
            cam += (target - cam) * Math.min(1, dt * 6);
            // máy ảnh nháy đỏ
            if (state.flags.camera) {
                const d = nearestDisguised();
                if (d < 90) {
                    blinkPhase += dt;
                    if (time - lastBlink > 5) { lastBlink = time; AUDIO.play('blink'); }
                } else blinkPhase = 0;
            }
        } else if (state.mode === 'ending' || state.mode === 'caught') {
            updateEnts(dt);
        }
        if (toast) { toast.t -= dt; if (toast.t <= 0) toast = null; }
        shake = Math.max(0, shake - dt); flash = Math.max(0, flash - dt * 0.9);
        for (const k in pressed) pressed[k] = false;
    }

    // ---------- Vẽ ----------
    const THEMES = {
        dream:  { sky: ['#02060e', '#0c1c2c'], top: '#2a4050', body: '#0c141c', dot: '#16222c', water: ['#1a3a4a', '#02070c'] },
        island: { sky: ['#7ec2ec', '#e6f4f6'], top: '#ead9a2', body: '#cdae74', dot: '#b8985e', water: ['#2a7ab0', '#0a2a40'] },
        temple: { sky: ['#8a8a80', '#d8d0b8'], top: '#a4a49a', body: '#6c6c64', dot: '#5a5a54', water: ['#3a5a5a', '#0a1a1a'] },
        slope:  { sky: ['#9ed4ee', '#f2f0de'], top: '#6aac4a', body: '#7a5a3a', dot: '#6a4a2e', water: ['#3a8a8a', '#0a2a2a'] },
        pools:  { sky: ['#4a5858', '#98a69e'], top: '#5a7a4a', body: '#4a3a2a', dot: '#3a2e22', water: ['#2a4a50', '#010406'] },
        blood:  { sky: ['#3a2020', '#8a5a50'], top: '#5a6a40', body: '#4a3020', dot: '#3a2418', water: ['#5a2626', '#0a0202'] },
        beauty: { sky: ['#30203e', '#d8889e'], top: '#8a7a9a', body: '#3a2a3e', dot: '#2e2032', water: ['#2a4a50', '#010406'] },
        dock:   { sky: ['#241c3a', '#e88c48'], top: '#5c5c64', body: '#34343c', dot: '#2a2a30', water: ['#2a3a5a', '#05080f'] }
    };

    function n1(x) { return Math.sin(x) * 0.5 + Math.sin(x * 2.3 + 1.7) * 0.3 + Math.sin(x * 5.1 + 0.4) * 0.2; }
    function hills(par, base, amp, freq, color, seed) {
        ctx.fillStyle = color;
        const off = cam * par;
        for (let x = 0; x < W; x += 2) {
            const y = base - amp * (n1((x + off) * freq + seed) * 0.5 + 0.5);
            ctx.fillRect(x, Math.floor(y), 2, H - Math.floor(y));
        }
    }
    function hash(i) { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }

    function drawSky(th) {
        const g = ctx.createLinearGradient(0, 0, 0, H);
        g.addColorStop(0, th.sky[0]); g.addColorStop(1, th.sky[1]);
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    }

    function drawBackground(theme) {
        const th = THEMES[theme] || THEMES.pools;
        drawSky(th);
        const t = time;
        switch (theme) {
            case 'dream': {
                ctx.save(); ctx.globalCompositeOperation = 'lighter';
                for (let i = 0; i < 5; i++) {
                    const x = ((i * 97 - cam * 0.2) % (W + 100) + W + 100) % (W + 100) - 50 + Math.sin(t * 0.3 + i) * 10;
                    ctx.fillStyle = `rgba(120,180,220,${0.05 + 0.03 * Math.sin(t + i)})`;
                    ctx.beginPath(); ctx.moveTo(x - 8, 0); ctx.lineTo(x + 8, 0); ctx.lineTo(x + 50, H); ctx.lineTo(x + 10, H); ctx.fill();
                }
                ctx.restore();
                hills(0.15, 150, 50, 0.02, '#06101a', 3);
                // cột đá chìm
                for (let i = 0; i < 12; i++) {
                    const x = Math.floor(i * 90 - cam * 0.4) % 1200;
                    if (x < -30 || x > W) continue;
                    ctx.fillStyle = '#0a1622'; ctx.fillRect(x, 70 + hash(i) * 30, 14, 140);
                }
                for (let i = 0; i < 30; i++) {
                    const x = (hash(i) * W * 2 - cam * 0.3 + t * 3) % W;
                    const y = (hash(i + 9) * H - t * (5 + hash(i) * 10)) % H;
                    ctx.fillStyle = 'rgba(160,210,240,0.4)'; ctx.fillRect((x + W) % W, (y + H) % H, 1, 1);
                }
                break;
            }
            case 'island': {
                ctx.fillStyle = '#fff6c8'; ctx.beginPath(); ctx.arc(260 - cam * 0.02, 72, 14, 0, 7); ctx.fill();
                cloud(0.05, 40, 62); cloud(0.08, 200, 80);
                hills(0.1, 128, 22, 0.015, '#6a9ab0', 1);
                ctx.fillStyle = '#2a7ab0'; ctx.fillRect(0, 128, W, 60);
                for (let i = 0; i < 40; i++) {
                    const x = (hash(i) * W * 3 - cam * 0.3) % W;
                    ctx.fillStyle = 'rgba(255,255,255,' + (0.3 + 0.3 * Math.sin(t * 2 + i)) + ')';
                    ctx.fillRect((x + W) % W, 132 + hash(i + 3) * 40, 3, 1);
                }
                // nhà xa
                for (let i = 0; i < 30; i++) {
                    const x = Math.floor(400 + i * 60 - cam * 0.6);
                    if (x < -50 || x > W + 10) continue;
                    const h = 26 + hash(i) * 18;
                    ctx.fillStyle = ['#d8c8a8', '#c8a888', '#a8b8c0', '#e0d0b0'][i % 4];
                    ctx.fillRect(x, 168 - h, 40, h);
                    ctx.fillStyle = ['#a84a3a', '#7a4a3a', '#3a5a7a', '#8a5a3a'][i % 4];
                    ctx.fillRect(x - 3, 168 - h - 6, 46, 7);
                    ctx.fillStyle = '#3a3030'; ctx.fillRect(x + 8, 168 - h + 8, 7, 7); ctx.fillRect(x + 25, 168 - h + 8, 7, 7);
                }
                // dừa
                for (let i = 0; i < 12; i++) {
                    const x = Math.floor(i * 150 + 80 - cam * 0.8);
                    if (x < -30 || x > W + 30) continue;
                    ctx.fillStyle = '#7a5a3a'; ctx.fillRect(x, 120, 3, 56);
                    ctx.fillStyle = '#3a7a3a';
                    ctx.fillRect(x - 12, 118, 12, 3); ctx.fillRect(x + 3, 118, 12, 3); ctx.fillRect(x - 8, 114, 18, 4); ctx.fillRect(x - 14, 121, 4, 3); ctx.fillRect(x + 13, 121, 4, 3);
                }
                break;
            }
            case 'temple': {
                cloud(0.04, 60, 60); cloud(0.06, 260, 78);
                hills(0.1, 120, 35, 0.012, '#7a8a78', 2);
                hills(0.25, 150, 25, 0.02, '#4a5a48', 5);
                // mái đền xa
                const x = Math.floor(560 - cam * 0.5);
                ctx.fillStyle = '#3a3a3a'; ctx.fillRect(x, 70, 150, 60);
                ctx.fillStyle = '#2a2424';
                ctx.beginPath(); ctx.moveTo(x - 20, 72); ctx.lineTo(x + 75, 40); ctx.lineTo(x + 170, 72); ctx.fill();
                ctx.fillStyle = '#4a4040'; ctx.fillRect(x + 60, 95, 30, 35);
                break;
            }
            case 'slope': {
                cloud(0.05, 100, 64); cloud(0.07, 300, 56);
                hills(0.1, 110, 30, 0.012, '#8ab8a0', 4);
                hills(0.2, 140, 20, 0.02, '#5a9a5a', 7);
                ctx.fillStyle = '#4a8a4a'; ctx.fillRect(0, 140, W, 40);
                for (let i = 0; i < 40; i++) {
                    const x = Math.floor(i * 70 - cam * 0.5) % 2800;
                    if (x < -60 || x > W) continue;
                    ctx.fillStyle = '#5aa0a8'; ctx.fillRect(x, 148 + (i % 3) * 8, 50, 6);
                    if (Math.sin(t * 1.3 + i * 2) > 0.97) { ctx.fillStyle = '#c8d8e0'; ctx.fillRect(x + 20 + i % 10, 143 + (i % 3) * 8, 4, 2); }
                }
                break;
            }
            case 'pools': case 'blood': {
                hills(0.08, 120, 30, 0.015, theme === 'blood' ? '#4a2a28' : '#5a6a66', 6);
                hills(0.2, 150, 30, 0.025, theme === 'blood' ? '#2a1414' : '#2a3a34', 8);
                for (let i = 0; i < 20; i++) {
                    const x = Math.floor(i * 110 - cam * 0.35) % 2200;
                    if (x < -20 || x > W) continue;
                    ctx.fillStyle = theme === 'blood' ? '#1a0a0a' : '#1a2420';
                    ctx.fillRect(x, 100, 4, 70); ctx.fillRect(x - 10, 96, 24, 18); ctx.fillRect(x - 6, 86, 16, 12);
                }
                ctx.fillStyle = 'rgba(200,210,200,0.12)';
                for (let i = 0; i < 4; i++) ctx.fillRect(0, 150 + i * 6 + Math.sin(t * 0.5 + i) * 3, W, 3);
                break;
            }
            case 'beauty': {
                ctx.fillStyle = 'rgba(255,220,230,0.7)'; ctx.beginPath(); ctx.arc(80 - cam * 0.02, 150, 22, 0, 7); ctx.fill();
                hills(0.08, 140, 25, 0.015, '#4a3050', 3);
                hills(0.2, 160, 20, 0.025, '#2a1a30', 9);
                ctx.fillStyle = 'rgba(255,190,220,0.1)';
                for (let i = 0; i < 5; i++) ctx.fillRect(0, 140 + i * 7 + Math.sin(t * 0.4 + i) * 3, W, 3);
                break;
            }
            case 'dock': {
                ctx.fillStyle = '#ffd08a'; ctx.beginPath(); ctx.arc(260 - cam * 0.02, 120, 16, 0, 7); ctx.fill();
                ctx.fillStyle = '#2a3a5a'; ctx.fillRect(0, 130, W, 50);
                // nhà phố
                for (let i = 0; i < 40; i++) {
                    const x = Math.floor(i * 48 - cam * 0.6);
                    if (x < -50 || x > W + 10) continue;
                    const h = 40 + hash(i) * 50;
                    ctx.fillStyle = '#1e1a2a'; ctx.fillRect(x, 170 - h, 44, h);
                    for (let wy = 0; wy < h - 12; wy += 12) for (let wx = 5; wx < 40; wx += 12)
                        if (hash(i * 31 + wy + wx) > 0.55) { ctx.fillStyle = '#e8c86a'; ctx.fillRect(x + wx, 170 - h + 6 + wy, 5, 6); }
                }
                // đèn đường
                for (let i = 0; i < 20; i++) {
                    const x = Math.floor(i * 140 + 40 - cam);
                    if (x < -20 || x > W + 20) continue;
                    ctx.fillStyle = '#1a1a1a'; ctx.fillRect(x, 130, 2, 46);
                    ctx.fillStyle = 'rgba(255,220,140,0.9)'; ctx.fillRect(x - 2, 128, 6, 3);
                    ctx.fillStyle = 'rgba(255,220,140,0.07)'; ctx.beginPath(); ctx.moveTo(x - 1, 131); ctx.lineTo(x - 18, 176); ctx.lineTo(x + 20, 176); ctx.fill();
                }
                break;
            }
        }
    }

    function cloud(par, x0, y) {
        ctx.fillStyle = 'rgba(255,255,255,0.7)';
        for (let k = 0; k < 3; k++) {
            const x = Math.floor(((x0 + k * 260 - cam * par + time * 2) % 700 + 700) % 700 - 100);
            ctx.fillRect(x, y, 40, 6); ctx.fillRect(x + 8, y - 4, 22, 5); ctx.fillRect(x - 6, y + 3, 52, 4);
        }
    }

    function drawGround(th) {
        const map = level.map;
        const c0 = Math.max(0, Math.floor(cam / T) - 1), c1 = Math.min(map.length, Math.ceil((cam + W) / T) + 1);
        for (let i = c0; i < c1; i++) {
            const ch = map[i];
            const x = Math.floor(i * T - cam);
            if (ch === '~') continue;
            const y = GH[ch];
            if (y === undefined) continue;
            if (ch === 'D') {
                ctx.fillStyle = '#8a5a3a'; ctx.fillRect(x, y, T, 5);
                ctx.fillStyle = '#6a4228'; ctx.fillRect(x + (i % 2 ? 0 : 8), y, 1, 5);
                ctx.fillStyle = '#4a2e1c'; if (i % 3 === 0) ctx.fillRect(x + 6, y + 5, 4, H - y);
                continue;
            }
            ctx.fillStyle = th.body; ctx.fillRect(x, y, T, H - y);
            ctx.fillStyle = th.dot;
            for (let k = 0; k < 4; k++) ctx.fillRect(x + Math.floor(hash(i * 7 + k) * 14), y + 6 + Math.floor(hash(i * 13 + k) * (H - y - 8)), 2, 1);
            if (level.theme === 'temple') { ctx.fillStyle = '#5a5a54'; for (let yy = y + 8; yy < H; yy += 8) ctx.fillRect(x, yy, T, 1); ctx.fillRect(x + (Math.floor(y / 8) % 2 ? 0 : 8), y, 1, H - y); }
            ctx.fillStyle = th.top; ctx.fillRect(x, y, T, 3);
            // cạnh hồ: viền tối
            if (map[i - 1] === '~') { ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(x, y, 2, H - y); }
            if (map[i + 1] === '~') { ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(x + T - 2, y, 2, H - y); }
            // vách bậc thang
            const yl = GH[map[i - 1]];
            if (yl !== undefined && yl > y) { ctx.fillStyle = th.top; ctx.fillRect(x, y, 2, yl - y); }
        }
        // thùng
        for (const s of level.solids) if (s.crate) {
            const x = Math.floor(s.x - cam);
            if (x < -20 || x > W) continue;
            if (level.theme === 'dock') { ctx.fillStyle = '#7a5a3a'; ctx.fillRect(x, s.y, s.w, s.h); ctx.fillStyle = '#5a3e26'; ctx.fillRect(x, s.y + 7, s.w, 1); ctx.fillRect(x + 6, s.y, 1, s.h); }
            else { ctx.fillStyle = '#7a7a72'; ctx.fillRect(x, s.y + 2, s.w, s.h - 2); ctx.fillStyle = '#9a9a90'; ctx.fillRect(x + 2, s.y, s.w - 4, 3); }
        }
        // đá trên đường
        for (const r of level.rocks) {
            const x = Math.floor(r.x - cam);
            if (x < -20 || x > W) continue;
            ctx.fillStyle = '#6a6a66'; ctx.fillRect(x, r.y + 2, r.w, r.h - 2); ctx.fillStyle = '#8a8a84'; ctx.fillRect(x + 2, r.y, r.w - 4, 3);
        }
    }

    function drawWaterBack(th) {
        for (const p of level.pools) {
            const x = Math.floor(p.x0 - cam), w = p.x1 - p.x0;
            if (x > W || x + w < 0) continue;
            const g = ctx.createLinearGradient(0, SURF, 0, H);
            const top = p.pretty ? '#3ac8c8' : th.water[0];
            g.addColorStop(0, top); g.addColorStop(1, p.pretty ? '#06303a' : th.water[1]);
            ctx.fillStyle = g; ctx.fillRect(x, SURF, w, H - SURF);
            ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(x, 176, w, SURF - 176);
        }
    }
    function drawWaterFront(th) {
        for (const p of level.pools) {
            const x = Math.floor(p.x0 - cam), w = p.x1 - p.x0;
            if (x > W || x + w < 0) continue;
            ctx.fillStyle = p.pretty ? 'rgba(40,180,190,0.55)' : 'rgba(10,30,36,0.6)';
            if (level.theme === 'blood') ctx.fillStyle = 'rgba(70,10,10,0.6)';
            ctx.fillRect(x, SURF + 2, w, H - SURF - 2);
            ctx.fillStyle = p.pretty ? 'rgba(200,255,255,0.7)' : 'rgba(180,220,230,0.35)';
            for (let k = 0; k < w; k += 4) {
                const yy = SURF + Math.round(Math.sin(time * 3 + (p.x0 + k) * 0.3));
                ctx.fillRect(x + k, yy, 3, 1);
            }
        }
        for (const r of ripples) {
            const x = Math.floor(r.x - cam), s = Math.floor(r.t * 14);
            ctx.fillStyle = `rgba(220,240,255,${1 - r.t})`;
            ctx.fillRect(x - s, SURF - 1, 3, 1); ctx.fillRect(x + s - 2, SURF - 1, 3, 1);
            if (r.t < 0.4) { ctx.fillRect(x - 1, SURF - 4 - s / 2, 1, 2); ctx.fillRect(x + 2, SURF - 6 - s / 3, 1, 2); }
        }
        // nước nông
        for (const i of level.shallow) {
            const x = Math.floor(i * T - cam);
            if (x < -16 || x > W) continue;
            ctx.fillStyle = 'rgba(60,120,150,0.45)'; ctx.fillRect(x, 172, T, 4);
            ctx.fillStyle = 'rgba(160,210,230,0.5)';
            ctx.fillRect(x + ((Math.floor(time * 8) + i * 3) % 16), 172, 3, 1);
        }
    }

    function spr(img, x, y) { ctx.drawImage(img, Math.floor(x - cam), Math.floor(y)); }
    function person(who, x, y, frame, face) {
        const f = SPR.human(SPR.CAST[who])[frame];
        spr(f[face > 0 ? 0 : 1], x, y);
    }
    function walkFrame(anim, moving, ground) {
        if (!ground) return 'jump';
        if (!moving) return 'idle';
        return ['walk1', 'idle', 'walk2', 'idle'][Math.floor(anim) % 4];
    }

    function drawDeco(e) {
        const x = Math.floor(e.x - cam);
        if (x < -80 || x > W + 80) return;
        const gy = groundAt(e.x + 8) || 176;
        switch (e.kind) {
            case 'board':
                ctx.fillStyle = '#5a3a22'; ctx.fillRect(x + 2, gy - 30, 2, 30); ctx.fillRect(x + 22, gy - 30, 2, 30);
                ctx.fillStyle = '#8a6a44'; ctx.fillRect(x, gy - 34, 26, 18);
                ctx.fillStyle = '#e8e0c8'; ctx.fillRect(x + 3, gy - 32, 8, 10); ctx.fillRect(x + 14, gy - 31, 9, 7);
                break;
            case 'stall':
                ctx.fillStyle = '#c84a3a'; for (let k = 0; k < 40; k += 8) ctx.fillRect(x + k, gy - 40, 4, 6);
                ctx.fillStyle = '#f0e0c0'; for (let k = 4; k < 40; k += 8) ctx.fillRect(x + k, gy - 40, 4, 6);
                ctx.fillStyle = '#6a4a2a'; ctx.fillRect(x, gy - 34, 2, 34); ctx.fillRect(x + 38, gy - 34, 2, 34); ctx.fillRect(x, gy - 14, 40, 3);
                ctx.fillStyle = '#e8c84a'; ctx.fillRect(x + 4, gy - 18, 4, 4); ctx.fillStyle = '#5ab0c8'; ctx.fillRect(x + 12, gy - 18, 5, 4); ctx.fillStyle = '#2a2a30'; ctx.fillRect(x + 22, gy - 18, 6, 4);
                break;
            case 'house':
                ctx.fillStyle = e.color; ctx.fillRect(x, gy - 44, 48, 44);
                ctx.fillStyle = '#5a2a22'; ctx.fillRect(x - 4, gy - 52, 56, 9);
                ctx.fillStyle = '#3a2a22'; ctx.fillRect(x + 18, gy - 24, 12, 24);
                ctx.fillStyle = '#2a2a2a'; ctx.fillRect(x + 4, gy - 36, 10, 8); ctx.fillRect(x + 34, gy - 36, 10, 8);
                break;
            case 'noodle':
                ctx.fillStyle = '#e8d8b8'; ctx.fillRect(x, gy - 44, 64, 44);
                ctx.fillStyle = '#c83a2a'; ctx.fillRect(x - 3, gy - 50, 70, 8);
                ctx.fillStyle = '#f8e84a'; ctx.fillRect(x + 14, gy - 48, 36, 4);
                ctx.fillStyle = '#6a4a2a'; ctx.fillRect(x + 6, gy - 14, 22, 3); ctx.fillRect(x + 36, gy - 14, 22, 3);
                ctx.fillStyle = '#f0f0f0'; ctx.fillRect(x + 10, gy - 17, 4, 3); ctx.fillRect(x + 44, gy - 17, 4, 3);
                break;
            case 'signpost':
                ctx.fillStyle = '#5a3a22'; ctx.fillRect(x + 7, gy - 36, 3, 36);
                ctx.fillStyle = '#c8a870'; ctx.fillRect(x - 4, gy - 34, 26, 6); ctx.fillRect(x - 2, gy - 24, 26, 6);
                break;
            case 'torii':
                ctx.fillStyle = '#5a2a22'; ctx.fillRect(x, gy - 50, 4, 50); ctx.fillRect(x + 30, gy - 50, 4, 50);
                ctx.fillStyle = '#3a1a16'; ctx.fillRect(x - 6, gy - 54, 46, 5); ctx.fillRect(x - 2, gy - 44, 38, 3);
                break;
            case 'pillar':
                ctx.fillStyle = '#7a7a72'; ctx.fillRect(x + 2, gy - 56, 12, 56);
                ctx.fillStyle = '#8a8a80'; ctx.fillRect(x, gy - 58, 16, 4); ctx.fillRect(x, gy - 4, 16, 4);
                if (e.skull) for (let k = 0; k < 3; k++) {
                    const yy = gy - 48 + k * 14;
                    ctx.fillStyle = '#d8d0c0'; ctx.fillRect(x + 5, yy, 6, 5); ctx.fillRect(x + 6, yy + 5, 4, 2);
                    ctx.fillStyle = '#2a2a2a'; ctx.fillRect(x + 6, yy + 2, 1, 1); ctx.fillRect(x + 9, yy + 2, 1, 1);
                    ctx.fillStyle = '#5a8a8a'; ctx.fillRect(x + 7, yy + 7, 2, 4); ctx.fillRect(x + 5, yy + 10, 6, 1);
                }
                break;
            case 'stele':
                ctx.fillStyle = '#5a5a54'; ctx.fillRect(x + 1, gy - 30, 14, 30); ctx.fillRect(x + 3, gy - 33, 10, 3);
                ctx.fillStyle = '#44443e'; for (let k = 0; k < 6; k++) ctx.fillRect(x + 4, gy - 26 + k * 4, 8, 1);
                break;
            case 'donation':
                ctx.fillStyle = '#7a2a1a'; ctx.fillRect(x + 2, gy - 14, 14, 14);
                ctx.fillStyle = '#e8c84a'; ctx.fillRect(x + 5, gy - 12, 8, 1); ctx.fillRect(x + 5, gy - 8, 8, 4);
                break;
            case 'shack':
                ctx.fillStyle = '#7a5a3a'; ctx.fillRect(x - 10, gy - 34, 40, 34);
                ctx.fillStyle = '#6a7a5a'; ctx.fillRect(x - 14, gy - 40, 48, 7);
                ctx.fillStyle = '#3a2a1a'; ctx.fillRect(x + 4, gy - 22, 10, 22);
                break;
            case 'nosign':
                ctx.fillStyle = '#4a3a2a'; ctx.fillRect(x + 7, gy - 30, 2, 30);
                ctx.fillStyle = '#d8d0b0'; ctx.fillRect(x - 6, gy - 32, 28, 14);
                ctx.fillStyle = '#a82a2a'; ctx.fillRect(x - 4, gy - 29, 24, 2); ctx.fillRect(x - 4, gy - 25, 18, 2);
                ctx.fillStyle = '#6a5a3a'; ctx.fillRect(x - 6, gy - 20, 10, 2);
                break;
            case 'lanyard':
                ctx.fillStyle = '#c84a4a'; ctx.fillRect(x + 4, gy - 3, 10, 1); ctx.fillRect(x + 4, gy - 3, 1, -4);
                ctx.fillStyle = '#e8e8e8'; ctx.fillRect(x + 6, gy - 7, 6, 5);
                break;
            case 'photo':
                ctx.fillStyle = '#f0f0e8'; ctx.fillRect(x + 4, gy - 6, 9, 7);
                ctx.fillStyle = '#5a6a5a'; ctx.fillRect(x + 5, gy - 5, 7, 4);
                break;
            case 'doll':
                spr(SPR.DOLL, e.x + 2, gy - 9);
                break;
            case 'gate':
                ctx.fillStyle = '#2a2a30'; ctx.fillRect(x, gy - 60, 6, 60); ctx.fillRect(x + 60, gy - 60, 6, 60);
                ctx.fillStyle = '#c8a84a'; ctx.fillRect(x - 4, gy - 66, 74, 8);
                ctx.fillStyle = '#2a2a30'; ctx.fillRect(x + 12, gy - 64, 42, 4);
                break;
        }
    }

    function drawNoteSpark(e) {
        if (hooks.hasNote(e.id)) return;
        const gy = groundAt(e.x + 8) || 176;
        const bob = Math.round(Math.sin(time * 3) * 2);
        spr(SPR.NOTE, e.x + 4, gy - 26 + bob);
        if (Math.sin(time * 5) > 0.6) { ctx.fillStyle = '#fff6b0'; ctx.fillRect(Math.floor(e.x + 12 - cam), gy - 29 + bob, 1, 1); }
    }

    function drawMermaid(x, y, ang, pretty, frame) {
        const img = SPR.mermaid(pretty, Math.floor(frame) % 4)[0];
        ctx.save();
        ctx.translate(Math.floor(x - cam), Math.floor(y));
        ctx.rotate(ang);
        ctx.drawImage(img, -14, -5);
        ctx.restore();
    }

    function drawBike(x, y, riders) {
        const X = Math.floor(x - cam), Y = Math.floor(y);
        const wh = (cx) => { ctx.fillStyle = '#1a1a1a'; ctx.fillRect(cx - 4, Y + 10, 9, 1); ctx.fillRect(cx - 4, Y + 18, 9, 1); ctx.fillRect(cx - 5, Y + 11, 1, 7); ctx.fillRect(cx + 5, Y + 11, 1, 7); ctx.fillStyle = '#8a8a8a'; ctx.fillRect(cx, Y + 14, 1, 1); };
        wh(X); wh(X + 20);
        ctx.fillStyle = '#c83a2a'; ctx.fillRect(X, Y + 13, 20, 2); ctx.fillRect(X + 8, Y + 6, 2, 8); ctx.fillRect(X + 18, Y + 4, 2, 10);
        ctx.fillStyle = '#2a2a2a'; ctx.fillRect(X + 5, Y + 5, 6, 2); ctx.fillRect(X + 17, Y + 3, 5, 2);
        if (riders) riders.forEach((r, k) => person(r, x + 4 + k * 8, y - 6, 'sit', 1));
    }

    function drawEnts() {
        const px = P.x + 4;
        for (const e of ents) if (e.t === 'deco') drawDeco(e);
        for (const e of ents) {
            switch (e.t) {
                case 'note': drawNoteSpark(e); break;
                case 'npc': {
                    const gy = groundAt(e.x + 4) || 176;
                    person(e.who, e.x + 4, gy - 16, 'idle', e.face);
                    break;
                }
                case 'bikes': if (!P.riding) { const gy = groundAt(e.x) || 176; drawBike(e.x - 10, gy - 20); drawBike(e.x + 18, gy - 20); } break;
                case 'lunger':
                    if (e.st === 'warn') {
                        ctx.fillStyle = 'rgba(220,240,255,0.8)';
                        for (let k = 0; k < 3; k++) ctx.fillRect(Math.floor(e.x - cam + Math.sin(time * 20 + k) * 5), SURF - 2 - ((time * 30 + k * 4) % 8), 1, 1);
                        ctx.fillStyle = '#ff3030'; ctx.fillRect(Math.floor(e.x - cam - 2), SURF + 3, 1, 1); ctx.fillRect(Math.floor(e.x - cam + 2), SURF + 3, 1, 1);
                    } else if (e.st !== 'idle') {
                        const ang = e.st === 'flop' ? Math.sin(time * 20) * 0.3 : Math.atan2(e.vy, e.vx);
                        drawMermaid(e.x, e.y, e.vx < 0 && e.st === 'flop' ? Math.PI : ang, false, e.frame);
                    }
                    break;
                case 'head':
                    if (e.up > 0) {
                        const img = SPR.head(false);
                        ctx.drawImage(img, Math.floor(e.hx - cam - 4), Math.floor(SURF - img.height * e.up + 2));
                    }
                    break;
                case 'beauty': {
                    if (e.st === 'sit') {
                        const img = SPR.head(true);
                        const bob = Math.round(Math.sin(time * 2 + e.homeX) * 1);
                        ctx.drawImage(img, Math.floor(e.x - cam - 4), SURF - 7 + bob);
                        ctx.fillStyle = '#f0d0b8'; ctx.fillRect(Math.floor(e.x - cam - 5), SURF + 1 + bob, 10, 2);
                        if (e.timer > 0.3) { ctx.fillStyle = '#ff3030'; ctx.fillRect(Math.floor(e.x - cam - 2), SURF - 4 + bob, 1, 1); ctx.fillRect(Math.floor(e.x - cam), SURF - 4 + bob, 1, 1); }
                    } else drawMermaid(e.x, e.y, Math.atan2(e.vy, e.vx), true, time * 6);
                    break;
                }
                case 'friend': {
                    if (e.st === 'safe') { person(e.who, e.sx, e.sy, 'idle', e.sx < px ? 1 : -1); break; }
                    const f = SPR.human(SPR.CAST[e.who]).jump[0];
                    const yy = SURF - 9 + Math.round(Math.sin(time * 8 + e.x) * 1.5);
                    ctx.drawImage(f, 0, 0, 8, 10, Math.floor(e.x - cam - 4), yy, 8, 10);
                    // tay vùng vẫy
                    ctx.fillStyle = SPR.CAST[e.who].skin || '#f0c8a0';
                    ctx.fillRect(Math.floor(e.x - cam - 6), yy + 2 + (Math.sin(time * 12 + e.x) > 0 ? -2 : 0), 2, 4);
                    ctx.fillRect(Math.floor(e.x - cam + 4), yy + 2 + (Math.sin(time * 12 + e.x) > 0 ? 0 : -2), 2, 4);
                    if (e.biter > 0) drawMermaid(e.x + (e.x < 200 ? -6 : 6), SURF + 1 + Math.sin(time * 9) * 1.5, (e.x < 200 ? 0.3 : Math.PI - 0.3), false, time * 8);
                    if (e.prog > 0) { ctx.fillStyle = '#000'; ctx.fillRect(Math.floor(e.x - cam - 10), SURF - 18, 20, 3); ctx.fillStyle = '#8ae88a'; ctx.fillRect(Math.floor(e.x - cam - 10), SURF - 18, Math.floor(20 * e.prog), 3); }
                    break;
                }
                case 'walker': person(e.who, e.x, e.y, e.pause > 0 ? 'idle' : ['walk1', 'idle', 'walk2', 'idle'][Math.floor(time * 6) % 4], -1); break;
                case 'dreamer': {
                    const gy = 176;
                    ctx.fillStyle = '#1a2a34'; ctx.fillRect(Math.floor(e.x - cam - 14), gy - 12, 30, 12); ctx.fillRect(Math.floor(e.x - cam - 10), gy - 16, 22, 4);
                    if (e.pounce === undefined) {
                        drawMermaid(e.x + 2, gy - 20, -Math.PI / 2 + 0.25, false, time * 2);
                    } else {
                        const k = e.pounce;
                        const mx = e.x + (px - e.x) * k, my = gy - 20 - Math.sin(k * Math.PI) * 40;
                        drawMermaid(mx, my, Math.PI + 0.2, false, time * 10);
                    }
                    break;
                }
            }
        }
        // xe bạn đi trước
        if (level.special === 'bike' && P.riding) {
            const fx = state.friendBikeX;
            if (state.crashT < 0) drawBike(fx, 156, ['tri', 'hang']);
            else {
                const k = Math.min(1, state.crashT * 1.5);
                ctx.save(); ctx.translate(Math.floor(fx - cam + 12), 166 + k * 26); ctx.rotate(k * 1.2);
                ctx.translate(-Math.floor(fx - cam + 12), -166); drawBike(fx, 156, ['tri', 'hang']); ctx.restore();
            }
        }
        // người đuổi
        if (state.chaser) {
            const c = state.chaser;
            person('angry', c.x, c.y, c.delay > 0 || c.x >= c.stop ? 'idle' : ['walk1', 'idle', 'walk2', 'idle'][Math.floor(time * 7) % 4], 1);
        }
    }

    function drawPlayer() {
        if (state.mode === 'dead' && Math.floor(time * 10) % 2) return;
        if (P.inv > 0 && Math.floor(time * 20) % 2 && state.mode === 'play') return;
        if (P.riding) {
            drawBike(P.x - 6, P.y - 4 + (state.crashT >= 0 ? 0 : Math.round(Math.sin(time * 20) * 0.5)), ['me', 'duong']);
            return;
        }
        // bạn đi theo
        if (level.followers) {
            ['tri', 'duong', 'hang'].forEach((who, k) => {
                const h = P.hist[Math.min(P.hist.length - 1, 14 * (3 - k))];
                if (!h) return;
                person(who, h.x, h.y, walkFrame(h.a, true, h.g), h.face);
            });
        }
        if (state.escort) person('mute', state.escort.x, P.y, walkFrame(P.anim, Math.abs(P.vx) > 10, P.onGround), P.face);
        person('me', P.x, P.y, walkFrame(P.anim, Math.abs(P.vx) > 10, P.onGround), P.face);
        if (P.atk > 0) {
            const k = SPR.KNIFE;
            ctx.save();
            const hx = Math.floor(P.x - cam + (P.face > 0 ? 8 : 0)), hy = Math.floor(P.y + 8);
            ctx.translate(hx, hy); ctx.scale(P.face, 1); ctx.rotate((0.18 - P.atk) * 8 - 0.8);
            ctx.drawImage(k, 0, -4);
            ctx.restore();
            ctx.fillStyle = 'rgba(255,255,255,0.5)';
            ctx.fillRect(Math.floor(P.x - cam + (P.face > 0 ? 10 : -14)), Math.floor(P.y + 2), 12, 1);
        }
    }

    function drawHUD() {
        if (!level) return;
        for (let i = 0; i < level.hp; i++) ctx.drawImage(i < P.hp ? SPR.HEART : SPR.HEART_E, 6 + i * 9, 6);
        let x = 8 + level.hp * 9;
        if (state.flags && state.flags.camera) {
            ctx.drawImage(SPR.CAMERA, x + 4, 5);
            const on = blinkPhase > 0 && (blinkPhase % 1.6 < 0.12 || (blinkPhase % 1.6 > 0.24 && blinkPhase % 1.6 < 0.36));
            if (on) { ctx.fillStyle = '#ff2020'; ctx.fillRect(x + 12, 6, 3, 3); ctx.fillStyle = 'rgba(255,0,0,0.25)'; ctx.fillRect(x + 10, 4, 7, 7); }
            x += 18;
        }
        if (level.sprint) {
            ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(6, 15, 40, 3);
            ctx.fillStyle = P.winded ? '#c84a3a' : P.stamina > 0.25 ? '#8ad0e8' : '#e8a04a'; ctx.fillRect(6, 15, Math.floor(40 * P.stamina), 3);
        }
    }

    function drawPrompt() {
        if (state.mode === 'play' && !P.riding) {
            const t = interactTarget();
            if (t) {
                const gx = Math.floor(t.x + 8 - cam), gy = (groundAt(t.x + 8) || 176) - (t.t === 'npc' ? 30 : 36);
                ctx.fillStyle = '#ffcc00'; ctx.fillRect(gx - 4, gy, 9, 9);
                ctx.fillStyle = '#000'; ctx.fillRect(gx - 2, gy + 2, 5, 1); ctx.fillRect(gx - 2, gy + 4, 4, 1); ctx.fillRect(gx - 2, gy + 6, 5, 1); ctx.fillRect(gx - 2, gy + 2, 1, 5);
            }
        }
    }

    function render() {
        const sx = shake > 0 ? Math.round(rand(-2, 2)) : 0, sy = shake > 0 ? Math.round(rand(-2, 2)) : 0;
        if (state.mode === 'off') { sctx.fillStyle = '#000'; sctx.fillRect(0, 0, screen.width, screen.height); return; }
        ctx.save();
        ctx.translate(0, -VY);
        if (state.mode === 'backdrop') {
            cam += 0.15;
            drawBackground(state.theme);
            const th = THEMES[state.theme] || THEMES.pools;
            ctx.fillStyle = th.body; ctx.fillRect(0, 176, W, H - 176); ctx.fillStyle = th.top; ctx.fillRect(0, 176, W, 3);
            ctx.restore();
        } else {
            const th = THEMES[level.theme];
            drawBackground(level.theme);
            drawWaterBack(th);
            drawGround(th);
            drawEnts();
            drawPlayer();
            drawWaterFront(th);
            drawPrompt();
            ctx.restore();
            if (level.theme === 'blood' || level.theme === 'pools' || level.theme === 'dream') {
                const g = ctx.createRadialGradient(W / 2, VH / 2, 50, W / 2, VH / 2, 210);
                g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, level.theme === 'blood' ? 'rgba(60,0,0,0.6)' : 'rgba(0,0,0,0.55)');
                ctx.fillStyle = g; ctx.fillRect(0, 0, W, VH);
            }
            if (P.hp === 1 && state.mode === 'play') {
                ctx.fillStyle = `rgba(160,0,0,${0.12 + 0.1 * Math.sin(time * 6)})`; ctx.fillRect(0, 0, W, VH);
            }
            drawHUD();
        }
        if (flash > 0) { ctx.fillStyle = `rgba(${flashCol},${Math.min(0.8, flash)})`; ctx.fillRect(0, 0, W, VH); }

        sctx.imageSmoothingEnabled = false;
        sctx.fillStyle = '#000'; sctx.fillRect(0, 0, screen.width, screen.height);
        sctx.drawImage(buf, ox + sx * scale, oy + sy * scale, W * scale, VH * scale);

        // chữ sắc nét vẽ ở độ phân giải màn hình
        if (level && state.mode !== 'backdrop') drawScreenText();
    }

    function text(str, x, y, size, color, align = 'center', bg) {
        const fs = Math.max(11, Math.round(size * scale));
        sctx.font = `${fs}px 'Segoe UI', Tahoma, sans-serif`;
        sctx.textAlign = align; sctx.textBaseline = 'middle';
        const X = ox + x * scale, Y = oy + y * scale;
        if (bg) {
            const w = sctx.measureText(str).width + fs;
            sctx.fillStyle = bg;
            sctx.fillRect(align === 'center' ? X - w / 2 : X - fs / 2, Y - fs * 0.8, w, fs * 1.6);
        }
        sctx.fillStyle = color; sctx.fillText(str, X, Y);
    }

    function drawScreenText() {
        for (const e of ents) if (e.t === 'beauty' && e.line && e.st === 'sit') {
            const x = e.x - cam;
            if (x > -60 && x < W + 60) text(e.line, x, SURF - 16 - VY, 6, '#ffe0f0', 'center', 'rgba(40,10,40,0.6)');
        }
        if (toast) text(toast.text, W / 2, 34, 6.5, '#fff', 'center', 'rgba(0,0,0,0.65)');
        if (level.special === 'rescue') text('Đã cứu: ' + state.rescued + '/3', 7, 24, 6, '#ffcc00', 'left');
    }

    requestAnimationFrame(loop);

    return {
        start, stop, backdrop, keyDown, keyUp,
        clearInput() { for (const k in keys) keys[k] = false; for (const k in pressed) pressed[k] = false; },
        get mode() { return state.mode; },
        set mode(m) { state.mode = m; },
        get flags() { return state.flags; },
        get checkpoint() { return state.checkpoint; },
        debug: () => ({ P, state, ents, level }),
        // dùng cho kiểm thử tự động
        _step: dt => step(dt)
    };
})();
