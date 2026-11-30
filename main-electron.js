// Trap Nation Desktop - Electron Main Process (High Performance Native Pipeline)
const { app, BrowserWindow, Menu, Tray, nativeImage, globalShortcut, ipcMain, shell, dialog, protocol, net, session } = require('electron');
const path = require('path');
const fs = require('fs');
const url = require('url');

// Register custom protocol for local audio streaming with zero memory overhead
protocol.registerSchemesAsPrivileged([
    {
        scheme: 'local-audio',
        privileges: {
            standard: true,
            secure: true,
            supportFetchAPI: true,
            stream: true,
            bypassCSP: true
        }
    }
]);

// Unlock GPU acceleration and disable power throttling in Desktop mode
app.commandLine.appendSwitch('ignore-gpu-blocklist');
app.commandLine.appendSwitch('enable-gpu-rasterization');
app.commandLine.appendSwitch('enable-zero-copy');
app.commandLine.appendSwitch('disable-background-timer-throttling');
app.commandLine.appendSwitch('disable-backgrounding-occluded-windows');
app.commandLine.appendSwitch('disable-renderer-backgrounding');
app.commandLine.appendSwitch('enable-features', 'PlatformAudioEncoder,VaapiVideoEncoder,VaapiVideoDecoder,CanvasOopRasterization');

app.name = 'TrapNationVisualizer';
if (process.platform === 'win32') {
    try {
        app.setAppUserModelId('com.trapnation.desktop');
    } catch (e) {}
}
try {
    const customUserData = path.join(app.getPath('appData'), 'TrapNationVisualizer');
    app.setPath('userData', customUserData);
} catch (e) {}

// Single Instance Lock: prevents duplicate processes from corrupting or locking IndexedDB
const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
    app.quit();
    process.exit(0);
} else {
    app.on('second-instance', () => {
        if (mainWindow) {
            if (mainWindow.isMinimized()) mainWindow.restore();
            mainWindow.show();
            mainWindow.setSkipTaskbar(false);
            mainWindow.focus();
        }
    });
}

let mainWindow = null;
let tray = null;
let isQuitting = false;



function createWindow() {
    mainWindow = new BrowserWindow({
        width: 1280,
        height: 800,
        minWidth: 860,
        minHeight: 600,
        backgroundColor: '#080a10',
        title: 'Trap Nation Visualizer & Player',
        icon: path.join(__dirname, 'Huafesh.ico'),
        webPreferences: {
            nodeIntegration: false,
            contextIsolation: true,
            preload: path.join(__dirname, 'preload.js'),
            backgroundThrottling: false, // Prevents visualizer & render from throttling when minimized
            autoplayPolicy: 'no-user-gesture-required'
        },
        autoHideMenuBar: true,
        show: true
    });

    // Cargar la aplicación principal
    mainWindow.loadFile(path.join(__dirname, 'index.html'));

    // Forward renderer logs and errors
    mainWindow.webContents.on('console-message', (event, level, message, line, sourceId) => {
        console.log(`[Renderer Line ${line}]: ${message}`);
    });

    mainWindow.once('ready-to-show', () => {
        mainWindow.show();
        mainWindow.focus();
    });

    // Soporte para F5 / Ctrl+R (recargar) y F12 / Ctrl+Shift+I (inspeccionar)
    mainWindow.webContents.on('before-input-event', (event, input) => {
        if (input.type === 'keyDown') {
            if (input.key === 'F5' || (input.control && input.key.toLowerCase() === 'r')) {
                mainWindow.reload();
            }
            if (input.key === 'F12' || (input.control && input.shift && input.key.toLowerCase() === 'i')) {
                mainWindow.webContents.toggleDevTools();
            }
        }
    });

    // Al pulsar la 'X' de la ventana: cerrar y salir limpiamente
    mainWindow.on('close', () => {
        isQuitting = true;
    });

    mainWindow.on('closed', () => {
        mainWindow = null;
        if (process.platform !== 'darwin') {
            app.quit();
        }
    });

    // Registrar atajos multimedia globales para controlar canciones incluso jugando o en otra app
    registerGlobalHotkeys();
}

function createTray() {
    try {
        const iconPath = path.join(__dirname, 'Huafesh.ico');
        if (!fs.existsSync(iconPath)) return;
        const icon = nativeImage.createFromPath(iconPath);
        if (icon.isEmpty()) return;
        tray = new Tray(icon);
        tray.setToolTip('Trap Nation Player');

        const contextMenu = Menu.buildFromTemplate([
            {
                label: 'Mostrar Trap Nation',
                click: () => {
                    if (mainWindow) {
                        mainWindow.show();
                        mainWindow.focus();
                    }
                }
            },
        { type: 'separator' },
        {
            label: 'Reproducir / Pausar',
            click: () => {
                if (mainWindow) {
                    mainWindow.webContents.executeJavaScript('AudioWrap.togglePlaying()');
                }
            }
        },
        {
            label: 'Siguiente Pista (Next)',
            click: () => {
                if (mainWindow) {
                    mainWindow.webContents.executeJavaScript('Database.playNextSong()');
                }
            }
        },
        {
            label: 'Pista Anterior (Prev)',
            click: () => {
                if (mainWindow) {
                    mainWindow.webContents.executeJavaScript('Database.playPrevSong()');
                }
            }
        },
        { type: 'separator' },
        {
            label: 'Bass Boost (+6dB / +12dB)',
            click: () => {
                if (mainWindow) {
                    mainWindow.webContents.executeJavaScript('Nodes.cycleBassBoost()');
                }
            }
        },
        { type: 'separator' },
        {
            label: 'Salir',
            click: () => {
                isQuitting = true;
                app.quit();
            }
        }
    ]);

        tray.setContextMenu(contextMenu);
        tray.on('double-click', () => {
            if (mainWindow) {
                mainWindow.show();
                mainWindow.focus();
            }
        });
    } catch (err) {
        console.warn('Tray initialization warning:', err);
    }
}

function registerGlobalHotkeys() {
    try {
        globalShortcut.register('MediaPlayPause', () => {
            if (mainWindow) mainWindow.webContents.executeJavaScript('AudioWrap.togglePlaying()');
        });
        globalShortcut.register('MediaNextTrack', () => {
            if (mainWindow) mainWindow.webContents.executeJavaScript('Database.playNextSong()');
        });
        globalShortcut.register('MediaPreviousTrack', () => {
            if (mainWindow) mainWindow.webContents.executeJavaScript('Database.playPrevSong()');
        });
    } catch (err) {
        console.warn('No se pudieron registrar algunos atajos globales multimedia:', err);
    }
}



// ========================================================
// PC Music Scanning & Native Streaming
// Scans C:\Users\...\Music and custom folders directly!
// ========================================================
let audioMetadataModule = null;
try {
    audioMetadataModule = require('./js/misc/audio_metadata');
} catch (e) {
    console.warn('[Electron] Could not load audio_metadata:', e);
}

const ROOT_IGNORED = new Set([
    'windows', 'winnt', 'system32', 'syswow64',
    'program files', 'program files (x86)', 'archivos de programa',
    'programdata', '$recycle.bin', 'system volume information',
    'recovery', 'boot', 'perflogs', 'msocache', 'config.msi',
    '$windows.~bt', '$windows.~ws'
]);

const ANY_IGNORED = new Set([
    'appdata', 'node_modules', '.git', '.vscode', '.idea'
]);

function getAvailableDrives() {
    let drives = [];
    for (let i = 67; i <= 90; i++) { // C: to Z:
        let d = String.fromCharCode(i) + ':\\';
        try {
            if (fs.existsSync(d)) drives.push(d);
        } catch (e) {}
    }
    return drives.length > 0 ? drives : ['C:\\'];
}

function scanDirectoryForAudio(dirPath, maxDepth = 8, currentDepth = 0, isDriveRoot = false) {
    let results = [];
    if (!fs.existsSync(dirPath) || currentDepth > maxDepth) return results;

    const audioExts = new Set(['.mp3', '.wav', '.flac', '.ogg', '.m4a', '.aac', '.opus', '.webm']);
    try {
        const entries = fs.readdirSync(dirPath, { withFileTypes: true });
        for (const entry of entries) {
            const name = entry.name;
            const lowerName = name.toLowerCase();

            if (entry.isDirectory()) {
                if (lowerName.startsWith('.') || lowerName.startsWith('$')) continue;
                if (isDriveRoot && ROOT_IGNORED.has(lowerName)) continue;
                if (ANY_IGNORED.has(lowerName)) continue;

                const fullSubPath = path.join(dirPath, name);
                try {
                    results.push(...scanDirectoryForAudio(fullSubPath, maxDepth, currentDepth + 1, false));
                } catch (subErr) {}
            } else if (entry.isFile()) {
                const ext = path.extname(name).toLowerCase();
                if (audioExts.has(ext)) {
                    const fullFilePath = path.join(dirPath, name);
                    try {
                        const stat = fs.statSync(fullFilePath);
                        if (stat.size < 50000) continue; // Descartar ruidos o clics diminutos (< 50KB)

                        let meta = { title: null, artist: null, album: null, cover: null, duration: null };
                        if (audioMetadataModule && audioMetadataModule.parseAudioMetadata) {
                            try {
                                meta = audioMetadataModule.parseAudioMetadata(fullFilePath);
                            } catch (mErr) {}
                        }
                        results.push({
                            fullPath: fullFilePath,
                            fileName: name,
                            nameWithoutExt: path.parse(name).name,
                            title: meta.title || null,
                            artist: meta.artist || null,
                            album: meta.album || null,
                            cover: meta.cover || null,
                            duration: meta.duration || null,
                            folderName: path.basename(dirPath),
                            size: stat.size,
                            mtime: stat.mtimeMs,
                            ext
                        });
                    } catch (statErr) {}
                }
            }
        }
    } catch (e) {
        // Ignorar carpetas protegidas
    }
    return results;
}

// Video Export Studio Native IPC Handlers
ipcMain.handle('video-save-dialog', async (event, defaultName) => {
    try {
        const ext = path.extname(defaultName) || '.mp4';
        const result = await dialog.showSaveDialog(mainWindow, {
            title: 'Guardar Video Renderizado (Trap Nation)',
            defaultPath: path.join(app.getPath('videos') || app.getPath('downloads'), defaultName),
            filters: [
                { name: ext.toUpperCase().replace('.', '') + ' Video', extensions: [ext.replace('.', '')] },
                { name: 'Todos los archivos', extensions: ['*'] }
            ]
        });
        if (!result.canceled && result.filePath) {
            return result.filePath;
        }
        return null;
    } catch (e) {
        console.error('Error in video-save-dialog:', e);
        return null;
    }
});

ipcMain.handle('video-save-file', async (event, { filePath, fileName, buffer }) => {
    try {
        let destPath = filePath;
        if (!destPath) {
            const saveDir = app.getPath('videos') || app.getPath('downloads') || app.getPath('desktop');
            destPath = path.join(saveDir, fileName);
        }
        fs.writeFileSync(destPath, Buffer.from(buffer));
        return { success: true, filePath: destPath };
    } catch (e) {
        console.error('Error saving video file:', e);
        return { success: false, error: e.message };
    }
});

ipcMain.handle('video-open-folder', async (event, filePath) => {
    try {
        if (filePath && fs.existsSync(filePath)) {
            shell.showItemInFolder(filePath);
            return true;
        }
        return false;
    } catch (e) {
        console.error('Error opening folder:', e);
        return false;
    }
});

ipcMain.handle('music-get-default-path', () => {
    try {
        return app.getPath('music');
    } catch (e) {
        return path.join(app.getPath('home'), 'Music');
    }
});

ipcMain.handle('music-select-folder', async () => {
    try {
        const result = await dialog.showOpenDialog(mainWindow, {
            title: 'Seleccionar Carpeta con Música',
            defaultPath: app.getPath('music'),
            properties: ['openDirectory']
        });
        if (!result.canceled && result.filePaths.length > 0) {
            return result.filePaths[0];
        }
        return null;
    } catch (e) {
        console.error('Error selecting music folder:', e);
        return null;
    }
});

ipcMain.handle('music-scan-folder', async (event, opts) => {
    try {
        let folderPath = null;
        let scope = 'music'; // 'music', 'user', 'all', 'custom'

        if (typeof opts === 'string') {
            folderPath = opts;
            scope = 'custom';
        } else if (opts && typeof opts === 'object') {
            folderPath = opts.folderPath || null;
            scope = opts.scope || (folderPath ? 'custom' : 'music');
        }

        let songs = [];
        let label = '';

        if (scope === 'all') {
            // Escaneo de todo el dispositivo: primero carpetas de usuario para máxima velocidad
            const userDirs = [
                app.getPath('music'),
                app.getPath('downloads'),
                app.getPath('desktop'),
                app.getPath('documents'),
                app.getPath('videos')
            ].filter((dir, idx, arr) => dir && fs.existsSync(dir) && arr.indexOf(dir) === idx);
            for (const dir of userDirs) {
                songs.push(...scanDirectoryForAudio(dir, 7, 0, false));
            }
            const drives = getAvailableDrives();
            console.log('[Electron Music] Scanning whole device across drives:', drives);
            for (const drive of drives) {
                songs.push(...scanDirectoryForAudio(drive, 9, 0, true));
            }
            label = 'Todo el Dispositivo (' + drives.join(', ') + ')';
        } else if (scope === 'user') {
            // Escaneo de carpetas habituales del usuario (Música, Descargas, Escritorio, Documentos, Videos)
            const userDirs = [
                app.getPath('music'),
                app.getPath('downloads'),
                app.getPath('desktop'),
                app.getPath('documents'),
                app.getPath('videos')
            ].filter((dir, idx, arr) => dir && fs.existsSync(dir) && arr.indexOf(dir) === idx);

            console.log('[Electron Music] Scanning user profile folders:', userDirs);
            for (const dir of userDirs) {
                songs.push(...scanDirectoryForAudio(dir, 7, 0, false));
            }
            label = 'Carpetas de Usuario (Música, Descargas, Escritorio...)';
        } else {
            // Escaneo de carpeta única (Música + Descargas por defecto o carpeta personalizada)
            if (folderPath) {
                console.log('[Electron Music] Scanning custom directory:', folderPath);
                songs = scanDirectoryForAudio(folderPath, 6, 0, false);
                label = folderPath;
            } else {
                const musicDir = app.getPath('music');
                const dlDir = app.getPath('downloads');
                console.log('[Electron Music] Scanning default Music & Downloads:', musicDir, dlDir);
                if (fs.existsSync(musicDir)) songs.push(...scanDirectoryForAudio(musicDir, 6, 0, false));
                if (fs.existsSync(dlDir)) songs.push(...scanDirectoryForAudio(dlDir, 5, 0, false));
                label = 'Música y Descargas';
            }
        }

        // Eliminar duplicados por ruta de archivo si varias carpetas coincidieron
        const seen = new Set();
        const uniqueSongs = [];
        for (const s of songs) {
            const key = s.fullPath.toLowerCase();
            if (!seen.has(key)) {
                seen.add(key);
                uniqueSongs.push(s);
            }
        }

        console.log(`[Electron Music] Found ${uniqueSongs.length} audio tracks in ${label}`);
        return { success: true, folder: label, scope, songs: uniqueSongs };
    } catch (err) {
        console.error('[Electron Music] Scan error:', err);
        return { success: false, error: err.message, songs: [] };
    }
});

ipcMain.handle('music-read-file', async (event, filePath) => {
    try {
        let clean = filePath;
        if (process.platform === 'win32') {
            if (clean.startsWith('/') && clean[2] === ':') clean = clean.slice(1);
        }
        let normalized = path.normalize(clean);
        if (!fs.existsSync(normalized)) {
            return { success: false, error: 'File not found: ' + normalized };
        }
        const buffer = fs.readFileSync(normalized);
        const ext = path.extname(normalized).toLowerCase();
        let mime = 'audio/mpeg';
        if (ext === '.wav') mime = 'audio/wav';
        else if (ext === '.flac') mime = 'audio/flac';
        else if (ext === '.ogg') mime = 'audio/ogg';
        else if (ext === '.m4a') mime = 'audio/mp4';
        return { success: true, buffer, name: path.basename(normalized), mime };
    } catch (err) {
        console.error('[Electron Music] Read error:', err);
        return { success: false, error: err.message };
    }
});

ipcMain.handle('music-get-cover', async (event, filePath) => {
    try {
        if (audioMetadataModule && audioMetadataModule.parseAudioMetadata) {
            const meta = audioMetadataModule.parseAudioMetadata(filePath);
            return meta.cover || null;
        }
        return null;
    } catch (err) {
        return null;
    }
});

ipcMain.handle('music-get-metadata', async (event, filePath) => {
    try {
        if (audioMetadataModule && audioMetadataModule.parseAudioMetadata) {
            return audioMetadataModule.parseAudioMetadata(filePath);
        }
        return null;
    } catch (err) {
        return null;
    }
});

app.whenReady().then(() => {
    // Protocol handler to stream audio files from disk directly to HTML5 Audio and Web Audio API
    // Full HTTP 206 Partial Content support enables instantaneous seeking/scrubbing with zero memory buffering
    const { Readable } = require('stream');
    protocol.handle('local-audio', (request) => {
        try {
            let pathname = '';
            try {
                const parsed = new URL(request.url);
                pathname = parsed.pathname;
                if (parsed.host && parsed.host !== 'local-file' && parsed.host.includes(':')) {
                    pathname = '/' + parsed.host + pathname;
                }
            } catch (e) {
                pathname = request.url.replace(/^local-audio:\/+/i, '/');
            }

            let decodedPath = decodeURIComponent(pathname);
            // Fix leading slash on Windows drive letter: /C:/Users/... -> C:/Users/...
            if (process.platform === 'win32' && decodedPath.startsWith('/') && decodedPath[2] === ':') {
                decodedPath = decodedPath.slice(1);
            }
            // Auto-heal missing colon on Windows drive letter: c/Users/... -> c:/Users/...
            if (process.platform === 'win32' && /^[a-zA-Z]\//.test(decodedPath)) {
                decodedPath = decodedPath[0] + ':/' + decodedPath.slice(2);
            }

            let normalized = path.normalize(decodedPath);
            if (!fs.existsSync(normalized)) {
                console.warn('[local-audio] File does not exist on disk:', normalized);
                return new Response('File not found', { status: 404 });
            }

            const stat = fs.statSync(normalized);
            const fileSize = stat.size;

            const ext = path.extname(normalized).toLowerCase();
            let mime = 'audio/mpeg';
            if (ext === '.wav') mime = 'audio/wav';
            else if (ext === '.flac') mime = 'audio/flac';
            else if (ext === '.ogg') mime = 'audio/ogg';
            else if (ext === '.m4a') mime = 'audio/mp4';
            else if (ext === '.aac') mime = 'audio/aac';
            else if (ext === '.opus') mime = 'audio/opus';

            const rangeHeader = request.headers.get('range');

            if (rangeHeader && fileSize > 0) {
                const parts = rangeHeader.replace(/bytes=/, '').split('-');
                const start = parseInt(parts[0], 10) || 0;
                const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
                const chunkSize = (end - start) + 1;

                const nodeStream = fs.createReadStream(normalized, { start, end });
                const webStream = Readable.toWeb(nodeStream);

                return new Response(webStream, {
                    status: 206,
                    statusText: 'Partial Content',
                    headers: {
                        'Content-Range': `bytes ${start}-${end}/${fileSize}`,
                        'Accept-Ranges': 'bytes',
                        'Content-Length': String(chunkSize),
                        'Content-Type': mime
                    }
                });
            } else {
                const fileBuffer = fs.readFileSync(normalized);
                return new Response(fileBuffer, {
                    status: 200,
                    statusText: 'OK',
                    headers: {
                        'Accept-Ranges': 'bytes',
                        'Content-Length': String(fileBuffer.byteLength),
                        'Content-Type': mime
                    }
                });
            }
        } catch (err) {
            console.error('[local-audio] Streaming error:', err);
            return new Response('Error loading audio: ' + err.message, { status: 500 });
        }
    });

    createWindow();
    createTray();

    app.on('activate', () => {
        if (BrowserWindow.getAllWindows().length === 0) {
            createWindow();
        } else if (mainWindow) {
            mainWindow.show();
        }
    });
});

app.on('before-quit', () => {
    isQuitting = true;
    globalShortcut.unregisterAll();
});

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
        app.quit();
    }
});
