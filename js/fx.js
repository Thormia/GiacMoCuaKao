// Nền động (canvas) và âm thanh (Web Audio). Không dùng file ảnh hay nhạc ngoài.

const MOODS = {
    calm:    { top: [18, 52, 78],  bottom: [6, 14, 28],  ray: 0.10, bubbles: 0.6, tint: [0, 0, 0],      drone: 0.00, beat: 0 },
    uneasy:  { top: [14, 40, 52],  bottom: [4, 10, 16],  ray: 0.06, bubbles: 0.8, tint: [0, 0, 0],      drone: 0.35, beat: 0 },
    horror:  { top: [46, 14, 18],  bottom: [6, 2, 4],    ray: 0.03, bubbles: 1.4, tint: [90, 0, 0],     drone: 0.80, beat: 1 },
    ending:  { top: [12, 18, 30],  bottom: [2, 4, 8],    ray: 0.04, bubbles: 0.4, tint: [0, 0, 0],      drone: 0.25, beat: 0 },
    dawn:    { top: [70, 60, 92],  bottom: [14, 16, 34], ray: 0.16, bubbles: 0.3, tint: [0, 0, 0],      drone: 0.00, beat: 0 }
};

const FX = (() => {
    const canvas = document.getElementById('bg');
    const ctx = canvas.getContext('2d');
    let w = 0, h = 0, dpr = 1;
    let target = MOODS.calm;
    const cur = JSON.parse(JSON.stringify(MOODS.calm));
    const bubbles = [];
    let flash = 0;
    let tailT = -1, tailX = 0, tailDir = 1;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    function resize() {
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        w = window.innerWidth; h = window.innerHeight;
        canvas.width = w * dpr; canvas.height = h * dpr;
        canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    window.addEventListener('resize', resize);
    resize();

    function lerp(a, b, t) { return a + (b - a) * t; }
    function mixArr(a, b, t) { for (let i = 0; i < a.length; i++) a[i] = lerp(a[i], b[i], t); }
    function rgb(a, k = 1) { return `rgb(${a[0] * k | 0},${a[1] * k | 0},${a[2] * k | 0})`; }

    function spawnBubble(y) {
        bubbles.push({
            x: Math.random() * w,
            y: y !== undefined ? y : h + 10,
            r: 1 + Math.random() * 4,
            s: 12 + Math.random() * 40,
            ph: Math.random() * Math.PI * 2
        });
    }
    for (let i = 0; i < 40; i++) spawnBubble(Math.random() * h);

    // Bóng đuôi cá lướt qua ở rìa màn hình (chỉ khi không khí căng thẳng)
    function drawTail(t) {
        const p = tailT;
        const x = tailX + tailDir * p * (w * 0.5);
        const y = h * 0.78 + Math.sin(p * 6) * 20;
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(tailDir, 1);
        ctx.globalAlpha = Math.sin(p * Math.PI) * 0.22;
        ctx.fillStyle = '#000';
        ctx.beginPath();
        ctx.moveTo(-180, 0);
        ctx.quadraticCurveTo(-60, -28, 40, -6);
        const flick = Math.sin(t * 0.008) * 18;
        ctx.lineTo(110, -40 + flick);
        ctx.quadraticCurveTo(90, 0, 110, 40 + flick);
        ctx.lineTo(40, 6);
        ctx.quadraticCurveTo(-60, 28, -180, 0);
        ctx.fill();
        ctx.restore();
    }

    let last = performance.now();
    function frame(t) {
        const dt = Math.min(0.05, (t - last) / 1000); last = t;
        const k = Math.min(1, dt * 0.8);
        mixArr(cur.top, target.top, k);
        mixArr(cur.bottom, target.bottom, k);
        mixArr(cur.tint, target.tint, k);
        cur.ray = lerp(cur.ray, target.ray, k);
        cur.bubbles = lerp(cur.bubbles, target.bubbles, k);
        cur.beat = lerp(cur.beat, target.beat, k);

        const g = ctx.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, rgb(cur.top));
        g.addColorStop(1, rgb(cur.bottom));
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);

        // Tia sáng từ mặt nước
        {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            for (let i = 0; i < 6; i++) {
                const sway = reduceMotion ? 0 : Math.sin(t * 0.0002 + i * 1.7) * 60;
                const x = (w / 6) * i + w / 12 + sway;
                const a = cur.ray * (0.5 + 0.5 * Math.sin(t * 0.0004 + i * 2.3));
                const rg = ctx.createLinearGradient(0, 0, 0, h * 0.9);
                rg.addColorStop(0, `rgba(170,220,255,${a})`);
                rg.addColorStop(1, 'rgba(170,220,255,0)');
                ctx.fillStyle = rg;
                ctx.beginPath();
                ctx.moveTo(x - 30, 0);
                ctx.lineTo(x + 30, 0);
                ctx.lineTo(x + 140 + sway, h * 0.9);
                ctx.lineTo(x - 20 + sway, h * 0.9);
                ctx.fill();
            }
            ctx.restore();
        }

        // Bong bóng
        if (!reduceMotion && Math.random() < cur.bubbles * dt * 30) spawnBubble();
        ctx.strokeStyle = 'rgba(200,235,255,0.35)';
        ctx.lineWidth = 1;
        for (let i = bubbles.length - 1; i >= 0; i--) {
            const b = bubbles[i];
            if (!reduceMotion) {
                b.y -= b.s * dt;
                b.x += Math.sin(t * 0.002 + b.ph) * 0.3;
            }
            if (b.y < -10) { bubbles.splice(i, 1); continue; }
            ctx.beginPath();
            ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
            ctx.stroke();
        }

        // Bóng đuôi cá
        if (tailT >= 0) {
            tailT += dt * 0.18;
            if (tailT > 1) tailT = -1; else drawTail(t);
        } else if (!reduceMotion && cur.beat > 0.5 && Math.random() < dt * 0.08) {
            tailT = 0; tailDir = Math.random() < 0.5 ? 1 : -1;
            tailX = tailDir > 0 ? -200 : w + 200;
        }

        // Nhịp tim đỏ ở viền
        const pulse = cur.beat * Math.pow(Math.max(0, Math.sin(t * 0.0065)), 12);
        const vg = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.75);
        vg.addColorStop(0, 'rgba(0,0,0,0)');
        vg.addColorStop(1, `rgba(${cur.tint[0] | 0},0,0,${0.35 + pulse * 0.35})`);
        ctx.fillStyle = vg;
        ctx.fillRect(0, 0, w, h);
        const dark = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.2, w / 2, h / 2, Math.max(w, h) * 0.8);
        dark.addColorStop(0, 'rgba(0,0,0,0)');
        dark.addColorStop(1, 'rgba(0,0,0,0.6)');
        ctx.fillStyle = dark;
        ctx.fillRect(0, 0, w, h);

        if (flash > 0) {
            ctx.fillStyle = `rgba(120,0,0,${flash})`;
            ctx.fillRect(0, 0, w, h);
            flash = Math.max(0, flash - dt * 1.2);
        }
        requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);

    // ---------- Âm thanh ----------
    let ac = null, master = null, droneGain = null, waterGain = null;
    let muted = localStorage.getItem('dream1-muted') === '1';
    let beatTimer = null;

    function initAudio() {
        if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        ac = new AC();
        master = ac.createGain();
        master.gain.value = muted ? 0 : 0.6;
        master.connect(ac.destination);

        // Tiếng nước: nhiễu trắng lọc thấp, dao động chậm
        const len = ac.sampleRate * 2;
        const buf = ac.createBuffer(1, len, ac.sampleRate);
        const d = buf.getChannelData(0);
        let lastv = 0;
        for (let i = 0; i < len; i++) { lastv = (lastv + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = lastv * 3.5; }
        const noise = ac.createBufferSource();
        noise.buffer = buf; noise.loop = true;
        const lp = ac.createBiquadFilter();
        lp.type = 'lowpass'; lp.frequency.value = 500;
        const lfo = ac.createOscillator(); lfo.frequency.value = 0.08;
        const lfoG = ac.createGain(); lfoG.gain.value = 250;
        lfo.connect(lfoG); lfoG.connect(lp.frequency);
        waterGain = ac.createGain(); waterGain.gain.value = 0.5;
        noise.connect(lp); lp.connect(waterGain); waterGain.connect(master);
        noise.start(); lfo.start();

        // Tiếng trầm u ám: hai dao động lệch nhau
        droneGain = ac.createGain(); droneGain.gain.value = 0;
        const dl = ac.createBiquadFilter(); dl.type = 'lowpass'; dl.frequency.value = 300;
        [55, 58.3, 82.4].forEach(f => {
            const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f;
            const og = ac.createGain(); og.gain.value = 0.05;
            o.connect(og); og.connect(dl); o.start();
        });
        dl.connect(droneGain); droneGain.connect(master);
        applyMoodAudio();
        bubbleLoop();
    }

    function applyMoodAudio() {
        if (!ac) return;
        const now = ac.currentTime;
        droneGain.gain.cancelScheduledValues(now);
        droneGain.gain.setTargetAtTime(target.drone, now, 1.5);
        waterGain.gain.setTargetAtTime(target === MOODS.horror ? 0.25 : 0.5, now, 1.5);
        clearInterval(beatTimer);
        if (target.beat) beatTimer = setInterval(heartbeat, 966);
    }

    function thump(time, vol) {
        const o = ac.createOscillator(); o.type = 'sine';
        o.frequency.setValueAtTime(70, time);
        o.frequency.exponentialRampToValueAtTime(38, time + 0.18);
        const g = ac.createGain();
        g.gain.setValueAtTime(0.0001, time);
        g.gain.exponentialRampToValueAtTime(vol, time + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, time + 0.25);
        o.connect(g); g.connect(master);
        o.start(time); o.stop(time + 0.3);
    }
    function heartbeat() {
        if (!ac) return;
        const t = ac.currentTime + 0.02;
        thump(t, 0.5); thump(t + 0.22, 0.32);
    }

    function blip() {
        if (!ac) return;
        const t = ac.currentTime;
        const o = ac.createOscillator(); o.type = 'sine';
        const f = 500 + Math.random() * 700;
        o.frequency.setValueAtTime(f, t);
        o.frequency.exponentialRampToValueAtTime(f * 2.2, t + 0.08);
        const g = ac.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.05, t + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
        o.connect(g); g.connect(master);
        o.start(t); o.stop(t + 0.15);
    }
    function bubbleLoop() {
        if (target !== MOODS.horror && Math.random() < 0.7) blip();
        setTimeout(bubbleLoop, 1500 + Math.random() * 4000);
    }

    function click() {
        if (!ac) return;
        const t = ac.currentTime;
        const o = ac.createOscillator(); o.type = 'triangle';
        o.frequency.setValueAtTime(320, t);
        o.frequency.exponentialRampToValueAtTime(180, t + 0.1);
        const g = ac.createGain();
        g.gain.setValueAtTime(0.08, t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
        o.connect(g); g.connect(master);
        o.start(t); o.stop(t + 0.15);
    }

    function sting() {
        flash = 0.45;
        if (!ac) return;
        const t = ac.currentTime;
        [110, 116.5, 155.6, 233].forEach(f => {
            const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f;
            const g = ac.createGain();
            g.gain.setValueAtTime(0.0001, t);
            g.gain.exponentialRampToValueAtTime(0.08, t + 0.03);
            g.gain.exponentialRampToValueAtTime(0.0001, t + 2.2);
            o.connect(g); g.connect(master);
            o.start(t); o.stop(t + 2.3);
        });
    }

    function chime() {
        if (!ac) return;
        const t = ac.currentTime;
        [523.3, 659.3, 784, 1046.5].forEach((f, i) => {
            const o = ac.createOscillator(); o.type = 'sine'; o.frequency.value = f;
            const g = ac.createGain();
            const s = t + i * 0.18;
            g.gain.setValueAtTime(0.0001, s);
            g.gain.exponentialRampToValueAtTime(0.07, s + 0.02);
            g.gain.exponentialRampToValueAtTime(0.0001, s + 2.5);
            o.connect(g); g.connect(master);
            o.start(s); o.stop(s + 2.6);
        });
    }

    return {
        setMood(name) {
            const m = MOODS[name] || MOODS.calm;
            if (m === target) return;
            target = m;
            applyMoodAudio();
        },
        initAudio,
        click, sting, chime,
        isMuted: () => muted,
        toggleMute() {
            muted = !muted;
            localStorage.setItem('dream1-muted', muted ? '1' : '0');
            if (master) master.gain.setTargetAtTime(muted ? 0 : 0.6, ac.currentTime, 0.1);
            return muted;
        }
    };
})();
