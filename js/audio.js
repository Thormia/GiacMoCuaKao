// Âm thanh tạo bằng Web Audio: nhạc nền theo màn và hiệu ứng.

const AUDIO = (() => {
    let ac = null, master = null, musicBus = null, sfxBus = null, ambBus = null;
    let muted = localStorage.getItem('dream1-muted') === '1';
    let noiseBuf = null;
    let track = null, nextNote = 0, step = 0, schedTimer = null;
    let ambSrc = null, ambGain = null, ambFilter = null;
    let beatTimer = null;

    // Nhạc: âm gốc (Hz), thang âm (bán cung), nhịp (giây mỗi nốt), giai điệu (chỉ số bậc, -1 là nghỉ)
    const TRACKS = {
        menu:   { root: 220, scale: [0, 3, 5, 7, 10], beat: 0.5, mel: [0, -1, 2, -1, 4, 3, -1, 1, 0, -1, -1, 2, 1, -1, -1, -1], bass: [0, 0, -2, -2], wave: 'sine', amb: 'water' },
        dream:  { root: 196, scale: [0, 1, 5, 7, 8], beat: 0.6, mel: [4, -1, 3, -1, 2, -1, -1, 1, -1, 0, -1, -1, -1, -1, 1, -1], bass: [0, 0, 1, 0], wave: 'sine', amb: 'deep', drone: true },
        island: { root: 262, scale: [0, 2, 4, 7, 9], beat: 0.24, mel: [0, 2, 4, 2, 5, 4, 2, -1, 3, 2, 0, 2, 1, -1, 0, -1], bass: [0, 0, 5, 3], wave: 'triangle', amb: 'sea' },
        temple: { root: 175, scale: [0, 1, 5, 7, 10], beat: 0.45, mel: [0, -1, -1, 2, -1, 1, -1, -1, 4, -1, 3, -1, -1, -1, 0, -1], bass: [0, 0, 0, 1], wave: 'sine', amb: 'wind', drone: true },
        slope:  { root: 247, scale: [0, 2, 3, 7, 9], beat: 0.18, mel: [0, 2, 3, 4, 3, 2, 0, -1, 1, 2, 3, -1, 4, 3, 2, 1], bass: [0, 0, 3, 4], wave: 'square', amb: 'wind' },
        pools:  { root: 147, scale: [0, 1, 3, 6, 7], beat: 0.2, mel: [0, -1, 1, 0, -1, 3, -1, 2, 0, -1, 1, 0, 4, -1, 3, -1], bass: [0, 0, 1, 1], wave: 'sawtooth', amb: 'deep', drone: true, beatPulse: true },
        beauty: { root: 330, scale: [0, 4, 7, 11, 14], beat: 0.4, mel: [0, 1, 2, 3, 4, 3, 2, 1, 0, -1, 2, -1, 4, -1, -1, -1], bass: [0, 0, -5, -5], wave: 'sine', amb: 'water', detune: 18 },
        dock:   { root: 165, scale: [0, 3, 5, 6, 7], beat: 0.22, mel: [0, 0, 2, -1, 3, 2, 0, -1, 4, 3, 2, 0, 1, -1, 0, -1], bass: [0, 0, 1, 1], wave: 'triangle', amb: 'city', beatPulse: true },
        ending: { root: 196, scale: [0, 3, 7, 10, 12], beat: 0.7, mel: [4, -1, 2, -1, 1, -1, 0, -1, -1, -1, 3, -1, 2, -1, -1, -1], bass: [0, -2, -4, -5], wave: 'sine', amb: 'deep' },
        dawn:   { root: 262, scale: [0, 2, 4, 7, 9], beat: 0.55, mel: [0, 2, 4, -1, 3, -1, 2, -1, 4, -1, 5, -1, 4, -1, -1, -1], bass: [0, 5, 3, 4], wave: 'sine', amb: 'sea' }
    };

    function init() {
        if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        ac = new AC();
        master = ac.createGain(); master.gain.value = muted ? 0 : 0.7; master.connect(ac.destination);
        musicBus = ac.createGain(); musicBus.gain.value = 0.32; musicBus.connect(master);
        sfxBus = ac.createGain(); sfxBus.gain.value = 0.8; sfxBus.connect(master);
        ambBus = ac.createGain(); ambBus.gain.value = 0.5; ambBus.connect(master);
        const len = ac.sampleRate * 2;
        noiseBuf = ac.createBuffer(1, len, ac.sampleRate);
        const d = noiseBuf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
        schedTimer = setInterval(schedule, 60);
        if (track) { const t = track; track = null; music(t.name); }
    }

    function env(g, t, a, peak, dec) {
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(peak, t + a);
        g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec);
    }
    function tone(freq, t, dur, type, vol, bus, slideTo) {
        const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t);
        if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
        const g = ac.createGain(); env(g, t, 0.01, vol, dur);
        o.connect(g); g.connect(bus || sfxBus); o.start(t); o.stop(t + dur + 0.05);
        return o;
    }
    function noise(t, dur, vol, ftype, freq, q, bus) {
        const s = ac.createBufferSource(); s.buffer = noiseBuf;
        const f = ac.createBiquadFilter(); f.type = ftype; f.frequency.value = freq; f.Q.value = q || 1;
        const g = ac.createGain(); env(g, t, 0.005, vol, dur);
        s.connect(f); f.connect(g); g.connect(bus || sfxBus);
        s.start(t, Math.random()); s.stop(t + dur + 0.05);
        return f;
    }

    // ---------- Nhạc ----------
    function midi(root, semis) { return root * Math.pow(2, semis / 12); }
    function schedule() {
        if (!ac || !track) return;
        const tr = TRACKS[track.name];
        while (nextNote < ac.currentTime + 0.25) {
            const t = nextNote;
            const i = step % tr.mel.length;
            const deg = tr.mel[i];
            if (deg >= 0) {
                const oct = Math.floor(deg / tr.scale.length);
                const semi = tr.scale[deg % tr.scale.length] + oct * 12;
                const o = tone(midi(tr.root, semi), t, tr.beat * 1.6, tr.wave, tr.wave === 'square' || tr.wave === 'sawtooth' ? 0.05 : 0.12, musicBus);
                if (tr.detune) o.detune.setValueAtTime(Math.sin(step) * tr.detune, t);
            }
            if (i % 4 === 0) {
                const b = tr.bass[(i / 4) % tr.bass.length];
                tone(midi(tr.root / 2, b), t, tr.beat * 3.5, 'sine', 0.16, musicBus);
            }
            if (tr.beatPulse && i % 2 === 0) noise(t, 0.05, i % 4 === 0 ? 0.12 : 0.05, 'lowpass', 180, 1, musicBus);
            if (tr.drone && i === 0) {
                [0, 0.7].forEach(dt => tone(midi(tr.root / 4, 0), t + dt, tr.beat * tr.mel.length * 0.9, 'sawtooth', 0.025, musicBus));
            }
            nextNote += tr.beat;
            step++;
        }
    }

    function ambience(kind) {
        if (ambSrc) { const old = ambGain; old.gain.setTargetAtTime(0.0001, ac.currentTime, 0.5); const s = ambSrc; setTimeout(() => s.stop(), 2000); ambSrc = null; }
        if (!kind) return;
        ambSrc = ac.createBufferSource(); ambSrc.buffer = noiseBuf; ambSrc.loop = true;
        ambFilter = ac.createBiquadFilter();
        const cfg = { water: ['lowpass', 500, 0.35], sea: ['lowpass', 900, 0.4], deep: ['lowpass', 220, 0.55], wind: ['bandpass', 600, 0.25], city: ['lowpass', 400, 0.3] }[kind];
        ambFilter.type = cfg[0]; ambFilter.frequency.value = cfg[1];
        const lfo = ac.createOscillator(); lfo.frequency.value = 0.07 + Math.random() * 0.05;
        const lg = ac.createGain(); lg.gain.value = cfg[1] * 0.5;
        lfo.connect(lg); lg.connect(ambFilter.frequency); lfo.start();
        ambGain = ac.createGain(); ambGain.gain.value = 0.0001;
        ambGain.gain.setTargetAtTime(cfg[2], ac.currentTime, 1);
        ambSrc.connect(ambFilter); ambFilter.connect(ambGain); ambGain.connect(ambBus);
        ambSrc.start();
    }

    function music(name) {
        if (track && track.name === name) return;
        track = { name };
        if (!ac) return;
        nextNote = ac.currentTime + 0.3; step = 0;
        ambience(TRACKS[name] && TRACKS[name].amb);
        heartbeat(false);
    }

    // ---------- Hiệu ứng ----------
    const S = {
        jump() { const t = ac.currentTime; tone(260, t, 0.12, 'square', 0.05, sfxBus, 520); },
        land() { const t = ac.currentTime; noise(t, 0.06, 0.12, 'lowpass', 400); },
        step() { const t = ac.currentTime; noise(t, 0.03, 0.05, 'bandpass', 900 + Math.random() * 300, 2); },
        slash() { const t = ac.currentTime; noise(t, 0.12, 0.25, 'highpass', 2500); tone(900, t, 0.08, 'sawtooth', 0.03, sfxBus, 300); },
        hit() { const t = ac.currentTime; noise(t, 0.15, 0.4, 'lowpass', 1200); tone(140, t, 0.15, 'square', 0.08, sfxBus, 60); },
        hurt() { const t = ac.currentTime; tone(400, t, 0.3, 'sawtooth', 0.1, sfxBus, 90); noise(t, 0.2, 0.3, 'lowpass', 800); },
        splash() { const t = ac.currentTime; noise(t, 0.5, 0.45, 'lowpass', 1400); noise(t + 0.05, 0.3, 0.2, 'highpass', 3000); },
        bubble() { const t = ac.currentTime; const f = 400 + Math.random() * 500; tone(f, t, 0.1, 'sine', 0.06, sfxBus, f * 2.2); },
        screech() {
            const t = ac.currentTime;
            [700, 740, 1100].forEach(f => { const o = tone(f, t, 0.5, 'sawtooth', 0.04, sfxBus, f * 0.6); o.detune.setValueAtTime(-50, t); });
            noise(t, 0.4, 0.15, 'bandpass', 2000, 4);
        },
        pickup() { const t = ac.currentTime; [660, 880, 1320].forEach((f, i) => tone(f, t + i * 0.07, 0.25, 'triangle', 0.08)); },
        talk() { const t = ac.currentTime; tone(500 + Math.random() * 200, t, 0.04, 'square', 0.025); },
        click() { const t = ac.currentTime; tone(320, t, 0.1, 'triangle', 0.08, sfxBus, 180); },
        blink() { const t = ac.currentTime; tone(1800, t, 0.05, 'square', 0.03); tone(1800, t + 0.12, 0.05, 'square', 0.03); },
        bump() { const t = ac.currentTime; noise(t, 0.2, 0.4, 'lowpass', 300); tone(90, t, 0.2, 'sine', 0.2, sfxBus, 50); },
        sting() {
            const t = ac.currentTime;
            [110, 116.5, 155.6, 233].forEach(f => tone(f, t, 2.2, 'sawtooth', 0.07));
            noise(t, 1.2, 0.2, 'bandpass', 600, 2);
        },
        chime() { const t = ac.currentTime; [523.3, 659.3, 784, 1046.5].forEach((f, i) => tone(f, t + i * 0.18, 2.4, 'sine', 0.08)); },
        thump(v) { const t = ac.currentTime + 0.01; tone(70, t, 0.22, 'sine', v || 0.5, sfxBus, 38); tone(70, t + 0.22, 0.22, 'sine', (v || 0.5) * 0.6, sfxBus, 38); },
        song() {
            const t = ac.currentTime;
            [0, 3, 7, 5, 3, 2, 0].forEach((s, i) => { const o = tone(midi(523, s), t + i * 0.35, 0.6, 'sine', 0.05); o.detune.setValueAtTime(15, t); });
        }
    };

    function heartbeat(on) {
        clearInterval(beatTimer);
        if (on && ac) beatTimer = setInterval(() => S.thump(0.45), 900);
    }

    return {
        init, music, heartbeat,
        play(name, ...a) { if (ac && S[name]) S[name](...a); },
        isMuted: () => muted,
        toggleMute() {
            muted = !muted;
            localStorage.setItem('dream1-muted', muted ? '1' : '0');
            if (master) master.gain.setTargetAtTime(muted ? 0 : 0.7, ac.currentTime, 0.1);
            return muted;
        }
    };
})();
