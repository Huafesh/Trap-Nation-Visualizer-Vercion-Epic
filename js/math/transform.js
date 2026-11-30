let Transform = new function() {

    this.transform = function(spectrum) {
        if (!spectrum || spectrum.length === 0) return [];

        let isFull = (typeof VisualizerFrequencyManager !== "undefined" && VisualizerFrequencyManager.isFull());
        let keepBins = (typeof Config !== 'undefined' && Config.keepBins) ? Config.keepBins : 40;

        if (!isFull) {
            // Modo Predeterminado: Bajos & 808 (bins 8..48, sub-bass original de Trap Nation)
            let startBin = (typeof Config !== 'undefined' && Config.startBin) ? Config.startBin : 8;
            let subArr = spectrum.slice(startBin, startBin + keepBins);
            return savitskyGolaySmooth(subArr);
        }

        // Modo Toda la Música 🌐:
        // Distribución logarítmica multi-banda que cubre desde 25 Hz hasta 16 kHz
        // en los 40 bins para que las barras y visualizadores muestren bajos, voces, melodías, sintetizadores y agudos
        let totalLen = spectrum.length;
        let sampleRate = 44100;
        if (typeof Nodes !== "undefined" && Nodes.getContext && Nodes.getContext()) {
            sampleRate = Nodes.getContext().sampleRate || 44100;
        }
        let binHz = (sampleRate / 2) / totalLen;

        let newArr = new Array(keepBins);
        let minFreq = 25;
        let maxFreq = Math.min(16000, (sampleRate / 2) * 0.95);

        for (let i = 0; i < keepBins; i++) {
            let t0 = i / keepBins;
            let t1 = (i + 1) / keepBins;

            let fStart = minFreq * Math.pow(maxFreq / minFreq, t0);
            let fEnd = minFreq * Math.pow(maxFreq / minFreq, t1);

            let bStart = Math.max(1, Math.floor(fStart / binHz));
            let bEnd = Math.min(totalLen - 1, Math.ceil(fEnd / binHz));

            let peak = 0;
            let sum = 0;
            let count = 0;

            for (let b = bStart; b <= bEnd; b++) {
                let v = spectrum[b];
                if (v > peak) peak = v;
                sum += v;
                count++;
            }

            let avg = count > 0 ? (sum / count) : 0;
            // Balance entre el pico del instrumento (voz/lead) y el cuerpo sonoro
            let bandVal = peak * 0.72 + avg * 0.28;

            // Compensación psicoacústica progresiva para medios y agudos (ya que decaen naturalmente en dB)
            let compensation = 1.0 + Math.pow(i / (keepBins - 1), 1.20) * 1.60;
            newArr[i] = Math.min(255, Math.round(bandVal * compensation));
        }

        return savitskyGolaySmooth(newArr);
    }

    this.multiplier = function(spectrum) {
        if (!spectrum || spectrum.length === 0) return 0;
        let sum = 0;
        let len = spectrum.length;
        for (let i = 0; i < len; i++) {
            sum += spectrum[i];
        }
        let keepBins = (typeof Config !== 'undefined' && Config.keepBins) ? Config.keepBins : 40;
        let intermediate = sum / keepBins / 256;
        let transformer = 1.2;
        return (1 / (transformer - 1)) * (-Math.pow(intermediate, transformer) + transformer * intermediate);
    }

    // I'm not convinced this is a Savitsky-Golay smooth. I'm not sure what it is actually.
    let savitskyGolaySmooth = function(array) {
        let lastArray = array;
        let newArr = [];
        for (let pass = 0; pass < Config.smoothingPasses; pass++) {
            let sidePoints = Math.floor(Config.smoothingPoints / 2); // our window is centered so this is both nL and nR
            let cn = 1 / (2 * sidePoints + 1); // constant
            for (let i = 0; i < sidePoints; i++) {
                newArr[i] = lastArray[i];
                newArr[lastArray.length - i - 1] = lastArray[lastArray.length - i - 1];
            }
            for (let i = sidePoints; i < lastArray.length - sidePoints; i++) {
                let sum = 0;
                for (let n = -sidePoints; n <= sidePoints; n++) {
                    sum += cn * lastArray[i + n] + n;
                }
                newArr[i] = sum;
            }
            lastArray = newArr;
        }
        return newArr;
    }

}
