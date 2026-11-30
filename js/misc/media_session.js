// Media Session API Handler (Native OS Media Controls & System Keyboard Keys)
let MediaSessionHandler = new function () {

    let isSupported = ('mediaSession' in navigator);

    this.setUp = function () {
        if (!isSupported) {
            console.log("MediaSession API no soportada en este navegador.");
            return;
        }

        try {
            navigator.mediaSession.setActionHandler('play', () => {
                AudioWrap.togglePlaying();
            });

            navigator.mediaSession.setActionHandler('pause', () => {
                AudioWrap.togglePlaying();
            });

            navigator.mediaSession.setActionHandler('previoustrack', () => {
                Database.playPrevSong();
            });

            navigator.mediaSession.setActionHandler('nexttrack', () => {
                Database.playNextSong();
            });

            navigator.mediaSession.setActionHandler('seekto', (details) => {
                if (details.seekTime !== undefined) {
                    AudioWrap.setProgressSeconds(details.seekTime);
                }
            });

            navigator.mediaSession.setActionHandler('seekforward', (details) => {
                let skip = details.seekOffset || 10;
                AudioWrap.setProgressSeconds(AudioWrap.getProgressSeconds() + skip);
            });

            navigator.mediaSession.setActionHandler('seekbackward', (details) => {
                let skip = details.seekOffset || 10;
                AudioWrap.setProgressSeconds(AudioWrap.getProgressSeconds() - skip);
            });

            console.log("MediaSession API inicializada correctamente para controles nativos del sistema.");
        } catch (err) {
            console.warn("Aviso al configurar MediaSession handlers:", err);
        }
    };

    this.updateMetadata = function (artist, title, coverUrl) {
        if (!isSupported) return;

        let artworkList = [];
        if (coverUrl) {
            artworkList.push({
                src: coverUrl,
                sizes: '512x512',
                type: 'image/jpeg'
            });
        }

        try {
            navigator.mediaSession.metadata = new MediaMetadata({
                title: title || 'Trap Nation',
                artist: artist || 'Trap Nation Masters',
                album: 'Trap Nation Visualizer',
                artwork: artworkList
            });
        } catch (e) {
            console.warn("Error actualizando MediaMetadata:", e);
        }
    };

    this.updatePlaybackState = function (isPlaying) {
        if (!isSupported) return;
        try {
            navigator.mediaSession.playbackState = isPlaying ? 'playing' : 'paused';
        } catch (e) {}
    };

    this.updatePositionState = function (curTime, duration) {
        if (!isSupported || !('setPositionState' in navigator.mediaSession)) return;
        if (!duration || isNaN(duration) || duration <= 0) return;

        try {
            let clampedCur = Math.max(0, Math.min(curTime || 0, duration));
            navigator.mediaSession.setPositionState({
                duration: duration,
                playbackRate: 1.0,
                position: clampedCur
            });
        } catch (e) {}
    };

};
