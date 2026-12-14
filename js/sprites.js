// Hình pixel vẽ bằng code: nhân vật, nhân ngư, đồ vật.
// Mỗi sprite được dựng một lần vào canvas nhỏ rồi vẽ lại bằng drawImage.

const SPR = (() => {
    const cache = {};

    function fromGrid(rows, pal) {
        const h = rows.length, w = Math.max(...rows.map(r => r.length));
        const c = document.createElement('canvas');
        c.width = w; c.height = h;
        const g = c.getContext('2d');
        rows.forEach((r, y) => {
            for (let x = 0; x < r.length; x++) {
                const col = pal[r[x]];
                if (col) { g.fillStyle = col; g.fillRect(x, y, 1, 1); }
            }
        });
        return c;
    }

    function flip(src) {
        const c = document.createElement('canvas');
        c.width = src.width; c.height = src.height;
        const g = c.getContext('2d');
        g.translate(src.width, 0); g.scale(-1, 1);
        g.drawImage(src, 0, 0);
        return c;
    }

    // ---------- Người ----------
    const BODY = [
        '..hhhh..',
        '.hhhhhh.',
        '.hhssss.',
        '.hhsess.',
        '.hhssss.',
        '..hsss..',
        '...ss...',
        '.bcccc..',
        '.bccccs.',
        '.bccccs.',
        '..cccc..',
        '..pppp..'
    ];
    const LEGS = {
        idle: ['..pp.pp.', '..pp.pp.', '..ss.ss.', '..kk.kk.'],
        walk1: ['..pp.pp.', '.pp...pp', '.ss...ss', '.kk...kk'],
        walk2: ['...ppp..', '...pp...', '...ss...', '...kk...'],
        jump: ['..pp.pp.', '.pp..pp.', '.ss..ss.', 'kk...kk.'],
        sit: ['..ppppp.', '.....pp.', '.....ss.', '.....kk.']
    };

    // kiểu: tóc (bob, long, short, cap, bun), có balo, kính
    function human(o) {
        const key = 'h:' + JSON.stringify(o);
        if (cache[key]) return cache[key];
        const frames = {};
        for (const [fname, legs] of Object.entries(LEGS)) {
            let rows = BODY.concat(legs).map(r => r.split(''));
            if (!o.backpack) rows.forEach(r => { if (r[1] === 'b') r[1] = '.'; });
            if (o.hair === 'long') for (let y = 5; y <= 10; y++) rows[y][1] = 'h';
            if (o.hair === 'short') { rows[3][1] = '.'; rows[4][1] = '.'; rows[4][2] = 's'; rows[5][2] = 's'; }
            if (o.hair === 'cap') {
                rows[0] = '..aaaa..'.split(''); rows[1] = '.aaaaaaa'.split('');
                rows[3][1] = '.'; rows[4][1] = '.'; rows[4][2] = 's';
            }
            if (o.hair === 'bun') { rows[0] = '...hh...'.split(''); rows[1] = '..hhhh..'.split(''); rows[3][1] = '.'; rows[4][1] = '.'; }
            if (o.glasses) { rows[3][4] = 'g'; rows[3][5] = 'g'; rows[3][6] = 'g'; }
            if (o.scales) { rows[2][3] = 'v'; rows[3][3] = 'v'; }
            if (o.skirt) { rows[11] = '.pppppp.'.split(''); if (fname !== 'sit') rows[12] = '.pppppp.'.split(''); }
            const pal = {
                h: o.hairC || '#1b1412', s: o.skin || '#f0c8a0', e: o.eye || '#1a1010',
                c: o.shirt || '#e8e8e8', p: o.pants || '#3a5a9a', k: o.shoes || '#3a2a22',
                b: '#7a4a2a', a: o.capC || '#d04030', g: '#c8e8ff', v: '#4fa89a'
            };
            const img = fromGrid(rows.map(r => r.join('')), pal);
            frames[fname] = [img, flip(img)];
        }
        cache[key] = frames;
        return frames;
    }

    const CAST = {
        me:     { hair: 'bob', backpack: true, shirt: '#f2f2f2', pants: '#2f4f8f' },
        hang:   { hair: 'long', shirt: '#f08aa8', pants: '#e8e0d0', skirt: true, hairC: '#3a2418' },
        duong:  { hair: 'short', shirt: '#4a9a5a', pants: '#2a2a3a' },
        tri:    { hair: 'cap', shirt: '#f0902a', pants: '#4a4a5a', glasses: true, capC: '#2a4a8a' },
        keeper: { hair: 'bun', hairC: '#9a9a9a', shirt: '#6a5a4a', pants: '#3a3028', skin: '#d8b08a', skirt: true },
        oldman: { hair: 'short', hairC: '#c8c8c8', shirt: '#8a7a5a', pants: '#3a3a30', skin: '#c89a70' },
        kid:    { hair: 'short', shirt: '#e8d84a', pants: '#3a6aaa' },
        auntie: { hair: 'bun', shirt: '#5a8ab0', pants: '#2a2a2a', skirt: true, skin: '#c8966a' },
        noodle: { hair: 'short', shirt: '#ffffff', pants: '#4a4a4a', skin: '#d8a880' },
        mute:   { hair: 'long', shirt: '#dcdcf0', pants: '#dcdcf0', skirt: true, skin: '#f4dcd0', hairC: '#20302a' },
        angry:  { hair: 'long', shirt: '#2a2a3a', pants: '#2a2a3a', skirt: true, skin: '#e8d0c0', scales: true, hairC: '#102018' },
        walker1:{ hair: 'short', shirt: '#7a6a9a', pants: '#2a2a2a' },
        walker2:{ hair: 'bob', shirt: '#9a5a4a', pants: '#4a4a3a' }
    };

    // ---------- Nhân ngư ----------
    // Vẽ nằm ngang, đầu bên phải. pretty: nhân ngư đội lốt người đẹp
    function mermaid(pretty, frame) {
        const key = 'm:' + pretty + ':' + frame;
        if (cache[key]) return cache[key];
        const W = 28, H = 11;
        const c = document.createElement('canvas'); c.width = W; c.height = H;
        const g = c.getContext('2d');
        const px = (x, y, col) => { g.fillStyle = col; g.fillRect(x, y, 1, 1); };
        const tailCols = pretty ? ['#5ad0d8', '#8ae8f0', '#b07ae0', '#e8a8f0'] : ['#2a7a7a', '#4ab0a0', '#6a4aa0', '#9a7ad0'];
        // đuôi: thon dần về bên trái, uốn theo frame
        for (let x = 3; x < 17; x++) {
            const t = (x - 3) / 14;
            const half = Math.round(1 + t * 2.4);
            const cy = 5 + Math.round(Math.sin((x * 0.45) + frame * 1.6) * (1 - t) * 1.5);
            for (let y = cy - half; y <= cy + half; y++) {
                px(x, y, tailCols[(x + y) % 2 + (y > cy ? 2 : 0)]);
            }
        }
        // vây
        const fy = 5 + Math.round(Math.sin(frame * 1.6 + 1.3) * 1.5);
        for (let i = 0; i < 4; i++) { px(2 - (i > 1 ? 1 : 0), fy - 1 - i, tailCols[3]); px(2 - (i > 1 ? 1 : 0), fy + 1 + i, tailCols[3]); }
        px(2, fy, tailCols[2]); px(1, fy - 4, tailCols[1]); px(1, fy + 4, tailCols[1]);
        // thân trên
        const skin = pretty ? '#f0d0b8' : '#9ab8a8';
        for (let x = 17; x < 23; x++) for (let y = 3; y < 8; y++) px(x, y, skin);
        // tay vươn ra trước
        for (let x = 22; x < 27; x++) px(x, 7, skin);
        px(27, 7, pretty ? skin : '#e8e8d0'); px(27, 8, pretty ? skin : '#e8e8d0');
        // đầu
        for (let x = 22; x < 27; x++) for (let y = 1; y < 6; y++) px(x, y, skin);
        // tóc dài, bết
        const hair = pretty ? '#2a1a14' : '#10201a';
        for (let x = 18; x < 27; x++) px(x, 0, hair);
        for (let x = 21; x < 25; x++) px(x, 1, hair);
        for (let i = 0; i < 9; i++) px(21 - i, 1 + (i % 3 === 0 ? 1 : 0) + Math.floor(i / 4), hair);
        for (let i = 0; i < 6; i++) px(19 - i, 2 + Math.floor(i / 2), hair);
        // mắt, răng, mang
        px(25, 2, pretty ? '#2a1a14' : '#ff3030');
        if (!pretty) { px(25, 5, '#f0f0e0'); px(26, 5, '#f0f0e0'); px(24, 5, '#7a0000'); px(23, 3, '#4a7a6a'); px(23, 4, '#4a7a6a'); }
        else { px(25, 4, '#c04a5a'); }
        const img = c;
        cache[key] = [img, flip(img)];
        return cache[key];
    }

    // Đầu nhân ngư ngoi lên mặt nước
    function head(pretty) {
        const key = 'hd:' + pretty;
        if (cache[key]) return cache[key];
        const skin = pretty ? '#f0d0b8' : '#9ab8a8';
        const hair = pretty ? '#2a1a14' : '#10201a';
        const rows = pretty ? [
            '..hhhh..', '.hhhhhh.', 'hhssssh.', 'hsesesh.', 'hhssssh.', 'h.sres.h', 'h.ssss.h', 'hssssssh'
        ] : [
            '..hhhh..', '.hhhhhh.', 'hhssssh.', 'hsRsRsh.', 'hhssssh.', 'h.wwww.h', 'h.ssss.h', 'hgssssgh'
        ];
        const pal = { h: hair, s: skin, e: '#2a1a14', r: '#c04a5a', R: '#ff3030', w: '#f0f0e0', g: '#4a7a6a' };
        cache[key] = fromGrid(rows, pal);
        return cache[key];
    }

    const DOLL = fromGrid([
        '.yyyy.',
        'yyffyy',
        'yfefey',
        'yffffy',
        '.rrrr.',
        'rrrrrr',
        'frrrrf',
        '.rrrr.',
        '.f..f.'
    ], { y: '#e8c84a', f: '#f4e0d0', e: '#101010', r: '#b02a3a' });

    const HEART = fromGrid(['.rr.rr.', 'rrrrrrr', 'rrrrrrr', '.rrrrr.', '..rrr..', '...r...'], { r: '#e8304a' });
    const HEART_E = fromGrid(['.rr.rr.', 'r..r..r', 'r.....r', '.r...r.', '..r.r..', '...r...'], { r: '#6a3040' });
    const CAMERA = fromGrid([
        '...kkk....',
        'kkkkkkkkkk',
        'kggkwwkkLk',
        'kggwkkwkkk',
        'kkkwkkwkkk',
        'kkkkwwkkkk',
        'kkkkkkkkkk'
    ], { k: '#2a2a30', g: '#5a5a66', w: '#9ab0c8', L: '#ff2a2a' });
    const NOTE = fromGrid([
        'pppppp.',
        'pllllpp',
        'pppppp.',
        'pllllp.',
        'pppppp.',
        'plllpp.',
        'pppppp.'
    ], { p: '#f0e6c8', l: '#8a7a5a' });
    const KNIFE = fromGrid(['......ww', '....www.', '..www...', 'bbw.....', 'bb......'], { w: '#d8e0e8', b: '#6a4a2a' });

    return { human, CAST, mermaid, head, DOLL, HEART, HEART_E, CAMERA, NOTE, KNIFE };
})();
