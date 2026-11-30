// DemoTracks: Provee pistas de demostración integradas y un sintetizador de beats Trap 808 offline
let DemoTracks = new function() {

    this.tracks = [
        {
            id: 'demo_1',
            title: 'Sub Zero (Trap VIP)',
            artist: 'Ghost Nation',
            duration: '02:45',
            img: './img/demo_subzero.jpg',
            url: './songs/demo_subzero.mp3',
            type: 'local'
        },
        {
            id: 'demo_2',
            title: 'Cyber Drift Phonk',
            artist: 'Night Rider',
            duration: '02:18',
            img: './img/demo_phonk.jpg',
            url: './songs/demo_phonk.mp3',
            type: 'local'
        },
        {
            id: 'demo_synth',
            title: 'Procedural 808 Trap Beat',
            artist: 'Web Audio AI Synth',
            duration: 'Loop ∞',
            img: './img/demo_synth.jpg',
            isProcedural: true,
            type: 'procedural'
        }
    ];

    let proceduralPlaying = false;
    let proceduralInterval = null;
    let step = 0;
    let procBpm = 135;

    this.getTracks = function() {
        return this.tracks;
    };

    this.isProceduralActive = function() {
        return proceduralPlaying;
    };

    this.stopProcedural = function() {
        if (proceduralPlaying) {
            clearInterval(proceduralInterval);
            proceduralPlaying = false;
        }
    };

    // Generador de ritmo Trap 808 sintetizado en vivo usando Web Audio API
    this.startProcedural = function() {
        this.stopProcedural();
        let ctx = Nodes.getContext();
        if (!ctx) return;
        if (ctx.state === 'suspended') ctx.resume();

        proceduralPlaying = true;
        step = 0;
        let stepDuration = (60 / procBpm) / 4; // semicorcheas (16th notes)

        let cover = './img/demo_synth.jpg';
        GuiWrapper.setTitle('Web Audio AI Synth', 'Procedural 808 Trap Beat', cover);
        GuiWrapper.setPlayingState(true);
        if (typeof Background !== 'undefined') Background.setSongCover(cover);
        if (typeof Emblem !== 'undefined') Emblem.setCoverArt(cover);
        if (typeof ThemePresets !== 'undefined') ThemePresets.applySongCoverPalette(cover);

        proceduralInterval = setInterval(() => {
            if (!proceduralPlaying) return;
            let now = ctx.currentTime;

            // 808 Kick & Sub Bass (pasos 0, 6, 10, 12)
            if (step % 16 === 0 || step % 16 === 6 || step % 16 === 10 || step % 16 === 12) {
                play808(ctx, now, (step % 16 === 10) ? 45 : 55);
            }

            // Snare / Clap (pasos 4, 12)
            if (step % 8 === 4) {
                playSnare(ctx, now);
            }

            // Hi-Hat trap con rolls
            let isRoll = (step % 16 >= 14);
            if (step % 2 === 0 || isRoll) {
                playHiHat(ctx, now, isRoll ? 0.35 : 0.6);
            }

            // Melodía oscura / Arpeggio menor (cada 2 pasos)
            if (step % 4 === 0) {
                let notes = [130.81, 155.56, 174.61, 196.00, 233.08]; // C menor pentatónica
                let note = notes[(Math.floor(step / 4) + (step >= 16 ? 2 : 0)) % notes.length];
                playLead(ctx, now, note);
            }

            step = (step + 1) % 32;
        }, stepDuration * 1000);
    };

    function play808(ctx, time, baseFreq) {
        let osc = ctx.createOscillator();
        let gain = ctx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(baseFreq * 2.5, time);
        osc.frequency.exponentialRampToValueAtTime(baseFreq, time + 0.08);

        // Distorsión sutil para armónicos trap
        gain.gain.setValueAtTime(0.9, time);
        gain.gain.exponentialRampToValueAtTime(0.001, time + 0.55);

        osc.connect(gain);
        gain.connect(Nodes.getGainNode());
        gain.connect(Nodes.getAnalyzer());

        osc.start(time);
        osc.stop(time + 0.6);
    }

    function playSnare(ctx, time) {
        // Tono de cuerpo
        let osc = ctx.createOscillator();
        let oscGain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(180, time);
        osc.frequency.exponentialRampToValueAtTime(80, time + 0.1);
        oscGain.gain.setValueAtTime(0.5, time);
        oscGain.gain.exponentialRampToValueAtTime(0.01, time + 0.15);
        osc.connect(oscGain);

        // Ruido blanco
        let bufferSize = ctx.sampleRate * 0.2;
        let noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        let output = noiseBuffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            output[i] = Math.random() * 2 - 1;
        }
        let noise = ctx.createBufferSource();
        noise.buffer = noiseBuffer;
        let noiseFilter = ctx.createBiquadFilter();
        noiseFilter.type = 'highpass';
        noiseFilter.frequency.value = 1000;
        let noiseGain = ctx.createGain();
        noiseGain.gain.setValueAtTime(0.7, time);
        noiseGain.gain.exponentialRampToValueAtTime(0.01, time + 0.22);

        noise.connect(noiseFilter);
        noiseFilter.connect(noiseGain);

        oscGain.connect(Nodes.getGainNode());
        oscGain.connect(Nodes.getAnalyzer());
        noiseGain.connect(Nodes.getGainNode());
        noiseGain.connect(Nodes.getAnalyzer());

        osc.start(time);
        noise.start(time);
        osc.stop(time + 0.2);
        noise.stop(time + 0.25);
    }

    function playHiHat(ctx, time, vol = 0.5) {
        let bufferSize = ctx.sampleRate * 0.05;
        let buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        let data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            data[i] = Math.random() * 2 - 1;
        }
        let noise = ctx.createBufferSource();
        noise.buffer = buffer;
        let filter = ctx.createBiquadFilter();
        filter.type = 'highpass';
        filter.frequency.value = 7500;

        let gain = ctx.createGain();
        gain.gain.setValueAtTime(vol * 0.35, time);
        gain.gain.exponentialRampToValueAtTime(0.001, time + 0.045);

        noise.connect(filter);
        filter.connect(gain);
        gain.connect(Nodes.getGainNode());
        gain.connect(Nodes.getAnalyzer());

        noise.start(time);
        noise.stop(time + 0.05);
    }

    function playLead(ctx, time, freq) {
        let osc = ctx.createOscillator();
        let gain = ctx.createGain();
        let filter = ctx.createBiquadFilter();

        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, time);

        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(1400, time);
        filter.frequency.exponentialRampToValueAtTime(400, time + 0.3);

        gain.gain.setValueAtTime(0.25, time);
        gain.gain.exponentialRampToValueAtTime(0.001, time + 0.35);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(Nodes.getGainNode());
        gain.connect(Nodes.getAnalyzer());

        osc.start(time);
        osc.stop(time + 0.4);
    }

};
