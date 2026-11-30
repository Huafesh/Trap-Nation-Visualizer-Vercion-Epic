// Database & Playlist Management Modernizado (Vanilla JS + Dexie + Drag & Drop + Auto Cover Repair)
let Database = new function () {

    let perPage = 8;
    let page = 0;
    let totalCount = 0;
    let cachedAllSongs = null;

    let db;
    let order = [];
    let currentIndex = 0;
    let currentPlayingId = null;
    let currentDemoIndex = -1;
    let searchQuery = "";

    const STORAGE_KEY_LAST_TRACK = "tn_last_played_track";

    function restoreSeekTime(targetTime) {
        if (!targetTime || targetTime <= 0) return;
        let audio = document.getElementById("audio");
        if (!audio) return;

        let applied = false;
        let applyTime = function () {
            if (applied) return;
            try {
                let dur = audio.duration;
                if (dur && isFinite(dur) && dur > 0) {
                    if (targetTime >= dur - 1.5) {
                        audio.currentTime = 0;
                    } else {
                        audio.currentTime = Math.max(0, Math.min(dur - 0.5, targetTime));
                    }
                } else {
                    audio.currentTime = Math.max(0, targetTime);
                }
                applied = true;
                if (typeof AudioWrap !== "undefined" && AudioWrap.updateProgress) {
                    AudioWrap.updateProgress();
                }
            } catch (e) {
                console.warn("Could not set audio.currentTime:", e);
            }
        };

        if (audio.readyState >= 1) { // HAVE_METADATA
            applyTime();
        } else {
            audio.addEventListener("loadedmetadata", applyTime, { once: true });
            audio.addEventListener("canplay", applyTime, { once: true });
        }
    }

    // Stores para subida manual
    let currentUploadFile = null;
    let currentUploadArt = null;

    // Cache de carátulas generadas procedimentalmente
    let proceduralCoverCache = {};

    // Sistema de Canciones Favoritas
    let onlyFavorites = false;
    let favoritesSet = new Set();
    let favoritesIdSet = new Set();
    let favoritesMeta = {};

    function getTrackSignature(artist, title) {
        let a = (artist || "").trim().toLowerCase();
        let t = (title || "").trim().toLowerCase();
        return `${a}:::${t}`;
    }

    function loadFavorites() {
        try {
            let raw = localStorage.getItem("tn_favorites_v1");
            if (raw) {
                let data = JSON.parse(raw);
                favoritesSet.clear();
                favoritesIdSet.clear();
                favoritesMeta = {};
                if (Array.isArray(data)) {
                    data.forEach(item => {
                        if (typeof item === 'string') {
                            favoritesSet.add(item);
                            favoritesMeta[item] = { signature: item };
                        } else if (item && typeof item === 'object') {
                            let sig = item.signature || getTrackSignature(item.artist, item.title);
                            if (sig && sig !== ":::") {
                                favoritesSet.add(sig);
                                if (item.id !== undefined && item.id !== null) {
                                    favoritesIdSet.add(item.id);
                                }
                                favoritesMeta[sig] = item;
                            }
                        }
                    });
                }
            }
        } catch (e) {
            console.warn("[Favorites] Error cargando favoritos:", e);
        }
    }

    function saveFavorites() {
        try {
            let items = Object.values(favoritesMeta);
            localStorage.setItem("tn_favorites_v1", JSON.stringify(items));
        } catch (e) {
            console.warn("[Favorites] Error guardando favoritos:", e);
        }
    }

    this.setUp = function () {
        loadFavorites();

        // Inicializar Dexie para almacenamiento local de música
        try {
            db = new Dexie("visDB");
            db.version(1).stores({ id3: "++id, artist, title, duration, img, audio" });
            db.open().then(() => {
                this.repairDatabaseCovers();
            }).catch(e => console.warn("Dexie open notice:", e));
        } catch (e) {
            console.error("IndexedDB error:", e);
        }

        // Configurar escuchadores de eventos
        let fileInput = document.getElementById("fileSelector");
        if (fileInput) {
            fileInput.addEventListener("change", handleFileInput, false);
        }

        let folderInput = document.getElementById("folderSelector");
        if (folderInput) {
            folderInput.addEventListener("change", handleFolderInput, false);
        }

        let coverInput = document.getElementById("coverSelector");
        if (coverInput) {
            coverInput.addEventListener("change", handleCoverSelect, false);
        }

        let addBtn = document.getElementById("add2DB");
        if (addBtn) addBtn.addEventListener("click", addSongToDb, false);

        let refreshBtn = document.getElementById("viewDB");
        if (refreshBtn) refreshBtn.addEventListener("click", () => this.refreshView(), false);

        let delDbBtn = document.getElementById("delDB");
        if (delDbBtn) delDbBtn.addEventListener("click", handleDeleteDB, false);

        // Configurar Drag & Drop en el modal y la ventana
        setupDragAndDrop();

        this.updateScopeButtonLabel();

        // Cargar biblioteca o pista de demostración inicial
        if (db) {
            let initialLoaded = false;
            // Watchdog: si Dexie tarda más de 600ms, refrescar vista para que jamás quede en loading
            setTimeout(() => {
                if (!initialLoaded) {
                    this.refreshView();
                }
            }, 600);

            db.id3.count().then(count => {
                initialLoaded = true;
                console.log(`[Database.setUp] Initial count in Dexie: ${count}`);
                totalCount = count;
                applyShuffle();
                this.refreshView();
                this.repairDatabaseCovers();
                this.syncEmbeddedCovers();

                let savedState = null;
                try {
                    let raw = localStorage.getItem(STORAGE_KEY_LAST_TRACK);
                    if (raw) savedState = JSON.parse(raw);
                } catch (e) {}

                if (totalCount > 0) {
                    let restored = false;
                    if (savedState && savedState.type === "db" && savedState.id) {
                        db.id3.get(savedState.id).then(song => {
                            if (song) {
                                this.handlePlay(savedState.id, false).then(() => {
                                    restoreSeekTime(savedState.time);
                                }).catch(() => {
                                    this.loadSongAtIndex(0, false).catch(() => {});
                                });
                            } else {
                                this.loadSongAtIndex(0, false).catch(() => {});
                            }
                        }).catch(() => {
                            this.loadSongAtIndex(0, false).catch(() => {});
                        });
                        restored = true;
                    } else if (savedState && savedState.type === "demo") {
                        let demoIdx = (savedState.demoIndex >= 0) ? savedState.demoIndex : 0;
                        this.playDemoTrack(demoIdx, false);
                        restoreSeekTime(savedState.time);
                        restored = true;
                    }

                    if (!restored) {
                        // Cargar la primera canción pero DEJARLA EN PAUSA por defecto
                        this.loadSongAtIndex(currentIndex, false).catch(e => {
                            console.log("Carga inicial en pausa:", e);
                        });
                    }

                    // En Modo Escritorio, auto-sincronizar metadatos y carátulas reales de las pistas de PC en segundo plano
                    if (typeof window.electronAPI !== "undefined" && window.electronAPI.isDesktop) {
                        setTimeout(() => {
                            this.scanPCMusic(null, true).catch(() => {});
                            this.syncEmbeddedCovers().catch(() => {});
                        }, 1000);
                    }
                } else {
                    // Inicializar con la pista de demostración guardada o la primera
                    let demoIdx = (savedState && savedState.type === "demo" && savedState.demoIndex >= 0) ? savedState.demoIndex : 0;
                    let demoList = DemoTracks.getTracks();
                    if (demoList.length > 0) {
                        let demoTrack = demoList[demoIdx] || demoList[0];
                        GuiWrapper.setTitle(demoTrack.artist, demoTrack.title, demoTrack.img);
                        Background.setSongCover(demoTrack.img);
                        if (typeof Emblem !== 'undefined') {
                            Emblem.setCoverArt(demoTrack.img);
                        }
                        if (!demoTrack.isProcedural && demoTrack.url) {
                            Nodes.loadSongFromUrl(demoTrack.url, demoTrack.artist, demoTrack.title, demoTrack.img, false);
                            if (savedState && savedState.time) {
                                restoreSeekTime(savedState.time);
                            }
                        }
                    }

                    // En Modo Escritorio, auto-escanear C:\Users\...\Music directamente
                    if (typeof window.electronAPI !== "undefined" && window.electronAPI.isDesktop) {
                        setTimeout(() => {
                            this.scanPCMusic(null, true).catch(() => {});
                        }, 600);
                    }
                }
            }).catch(e => {
                initialLoaded = true;
                console.warn("Dexie count notice:", e);
                this.refreshView();
            });
        }
    };

    /**
     * Generador de carátulas procedimentales en alta definición (500x500)
     * Diseñado con estética Trap Nation / Cyberpunk Vinilo Neón
     */
    this.generateProceduralCover = function(title, artist) {
        let cleanTitle = (title || "Track").trim();
        let cleanArtist = (artist || "Trap Nation").trim();
        let key = cleanTitle + "---" + cleanArtist;

        if (proceduralCoverCache[key]) {
            return proceduralCoverCache[key];
        }

        try {
            let canvas = document.createElement("canvas");
            canvas.width = 500;
            canvas.height = 500;
            let ctx = canvas.getContext("2d");
            if (!ctx) return "./img/art_ph.png";

            // Hash determinístico basado en título + artista
            let str = cleanTitle + " " + cleanArtist;
            let hash = 0;
            for (let i = 0; i < str.length; i++) {
                hash = ((hash << 5) - hash) + str.charCodeAt(i);
                hash |= 0;
            }

            // Paletas seleccionadas estilo Trap Nation / EDM
            let palettes = [
                { primary: "#00f3ff", secondary: "#0066ff", bg1: "#060914", bg2: "#0f1c3f", accent: "#38ef7d" },
                { primary: "#ff007f", secondary: "#7928ca", bg1: "#12031a", bg2: "#2d0838", accent: "#ff0055" },
                { primary: "#00ff88", secondary: "#00b4db", bg1: "#03140e", bg2: "#083321", accent: "#00f2fe" },
                { primary: "#ff9900", secondary: "#ff3300", bg1: "#140802", bg2: "#3a1303", accent: "#ffe600" },
                { primary: "#b026ff", secondary: "#00d2ff", bg1: "#0a041f", bg2: "#1c0a46", accent: "#d946ef" },
                { primary: "#ff2255", secondary: "#ffaa00", bg1: "#18040b", bg2: "#3f0a1d", accent: "#f43f5e" },
                { primary: "#00e5ff", secondary: "#10b981", bg1: "#021217", bg2: "#052d38", accent: "#06b6d4" },
                { primary: "#a855f7", secondary: "#ec4899", bg1: "#13051f", bg2: "#2e0d4a", accent: "#8b5cf6" }
            ];
            let p = palettes[Math.abs(hash) % palettes.length];

            // 1. Fondo gradiente oscuro
            let bgGrad = ctx.createRadialGradient(250, 250, 40, 250, 250, 320);
            bgGrad.addColorStop(0, p.bg2);
            bgGrad.addColorStop(1, p.bg1);
            ctx.fillStyle = bgGrad;
            ctx.fillRect(0, 0, 500, 500);

            // 2. Surcos de vinilo concéntricos realistas
            ctx.save();
            ctx.lineWidth = 1;
            for (let r = 75; r < 240; r += 4) {
                ctx.beginPath();
                ctx.arc(250, 250, r, 0, Math.PI * 2);
                let alpha = (Math.sin(r * 0.45 + hash) * 0.5 + 0.5) * 0.08 + 0.02;
                ctx.strokeStyle = `rgba(255, 255, 255, ${alpha})`;
                ctx.stroke();
            }
            ctx.restore();

            // 3. Brillo de reflejo de luz diagonal sobre el disco
            ctx.save();
            let sheenGrad = ctx.createLinearGradient(0, 0, 500, 500);
            sheenGrad.addColorStop(0, "rgba(255, 255, 255, 0.08)");
            sheenGrad.addColorStop(0.5, "rgba(255, 255, 255, 0)");
            sheenGrad.addColorStop(1, "rgba(255, 255, 255, 0.06)");
            ctx.fillStyle = sheenGrad;
            ctx.fillRect(0, 0, 500, 500);
            ctx.restore();

            // 4. Anillo de neón exterior del sello central
            ctx.save();
            ctx.shadowColor = p.primary;
            ctx.shadowBlur = 24;
            ctx.strokeStyle = p.primary;
            ctx.lineWidth = 3.5;
            ctx.beginPath();
            ctx.arc(250, 250, 112, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();

            // 5. Centro del disco (Sello interior)
            let centerGrad = ctx.createRadialGradient(250, 250, 10, 250, 250, 110);
            centerGrad.addColorStop(0, "#121524");
            centerGrad.addColorStop(0.85, "#080a10");
            centerGrad.addColorStop(1, "#030407");
            ctx.fillStyle = centerGrad;
            ctx.beginPath();
            ctx.arc(250, 250, 110, 0, Math.PI * 2);
            ctx.fill();

            // 6. Barras de ecualizador de sonido estilizadas en el centro
            ctx.save();
            let barCount = 13;
            let barWidth = 4.5;
            let barGap = 3.5;
            let totalW = barCount * barWidth + (barCount - 1) * barGap;
            let startX = 250 - totalW / 2;
            for (let b = 0; b < barCount; b++) {
                let distFromCenter = Math.abs(b - (barCount - 1) / 2);
                let heightFactor = Math.cos((distFromCenter / (barCount / 2)) * (Math.PI / 2.2));
                let h = 18 + heightFactor * 42 + (Math.sin(b * 1.3 + hash) * 8);
                let bx = startX + b * (barWidth + barGap);
                let by = 246 - h / 2;

                let barGrad = ctx.createLinearGradient(0, by, 0, by + h);
                barGrad.addColorStop(0, p.accent);
                barGrad.addColorStop(1, p.primary);

                ctx.fillStyle = barGrad;
                ctx.shadowColor = p.primary;
                ctx.shadowBlur = 8;
                ctx.fillRect(bx, by, barWidth, h);
            }
            ctx.restore();

            // 7. Agujero central del vinilo
            ctx.fillStyle = "#000000";
            ctx.beginPath();
            ctx.arc(250, 250, 14, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = "rgba(255,255,255,0.25)";
            ctx.lineWidth = 1.5;
            ctx.stroke();

            // 8. Badge superior Trap Nation / Bass Vault
            ctx.save();
            ctx.fillStyle = "rgba(0, 0, 0, 0.72)";
            ctx.strokeStyle = p.primary;
            ctx.lineWidth = 1.2;
            let badgeW = 196;
            let badgeH = 26;
            let badgeX = 250 - badgeW / 2;
            let badgeY = 30;
            ctx.beginPath();
            if (ctx.roundRect) {
                ctx.roundRect(badgeX, badgeY, badgeW, badgeH, 13);
            } else {
                ctx.rect(badgeX, badgeY, badgeW, badgeH);
            }
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = "#ffffff";
            ctx.font = "bold 10px 'Outfit', sans-serif, Arial";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText("⚡ TRAP NATION VAULT", 250, badgeY + badgeH / 2);
            ctx.restore();

            // 9. Placa de texto inferior con Título y Artista
            ctx.save();
            let cardY = 382;
            let cardH = 88;
            let cardGrad = ctx.createLinearGradient(0, cardY, 0, cardY + cardH);
            cardGrad.addColorStop(0, "rgba(0, 0, 0, 0)");
            cardGrad.addColorStop(0.35, "rgba(5, 7, 13, 0.88)");
            cardGrad.addColorStop(1, "rgba(3, 4, 8, 0.98)");
            ctx.fillStyle = cardGrad;
            ctx.fillRect(0, cardY, 500, cardH);

            // Título de la pista
            let displayTitle = cleanTitle.replace(/\.[^/.]+$/, "");
            if (displayTitle.length > 28) displayTitle = displayTitle.substring(0, 26) + "…";
            ctx.fillStyle = "#ffffff";
            ctx.font = "bold 18px 'Outfit', sans-serif, Arial";
            ctx.textAlign = "center";
            ctx.shadowColor = "rgba(0,0,0,0.9)";
            ctx.shadowBlur = 8;
            ctx.fillText(displayTitle, 250, 420);

            // Artista
            let displayArtist = cleanArtist;
            if (displayArtist.length > 32) displayArtist = displayArtist.substring(0, 30) + "…";
            ctx.fillStyle = p.primary;
            ctx.font = "600 13px 'Outfit', sans-serif, Arial";
            ctx.shadowColor = p.primary;
            ctx.shadowBlur = 6;
            ctx.fillText(displayArtist.toUpperCase(), 250, 446);
            ctx.restore();

            let dataUrl = canvas.toDataURL("image/jpeg", 0.88);
            proceduralCoverCache[key] = dataUrl;
            return dataUrl;
        } catch (err) {
            console.warn("Error generating procedural cover:", err);
            return "./img/art_ph.png";
        }
    };

    this.getFallbackCover = function(title, artist) {
        return this.generateProceduralCover(title, artist);
    };

    /**
     * Intercepta fallos de carga de miniaturas y las repara con carátula procedimental
     */
    this.handleThumbError = function(imgEl) {
        if (!imgEl) return;
        imgEl.onerror = null;
        let songId = imgEl.getAttribute("data-songid");
        let title = imgEl.getAttribute("data-title") || "Trap Track";
        let artist = imgEl.getAttribute("data-artist") || "Trap Nation";
        let fallback = this.generateProceduralCover(title, artist);
        imgEl.src = fallback;
        if (songId && db) {
            db.id3.update(parseInt(songId), { img: fallback }).catch(() => {});
        }
    };

    /**
     * Permite al usuario cambiar interactivamente la carátula de cualquier pista guardada
     */
    this.changeSongCover = function(id) {
        if (!db) return;
        let input = document.createElement("input");
        input.type = "file";
        input.accept = "image/*";
        input.style.display = "none";
        document.body.appendChild(input);

        input.onchange = (e) => {
            let file = e.target.files[0];
            if (!file) {
                input.remove();
                return;
            }
            let reader = new FileReader();
            reader.onload = (evt) => {
                let rawDataUrl = evt.target.result;
                this.compressImage(rawDataUrl, 600, 600, 0.88).then(optimizedDataUrl => {
                    db.id3.update(parseInt(id), { img: optimizedDataUrl }).then(() => {
                        input.remove();
                        if (currentPlayingId === parseInt(id)) {
                            if (typeof Emblem !== 'undefined') Emblem.setCoverArt(optimizedDataUrl);
                            if (typeof Background !== 'undefined') Background.setSongCover(optimizedDataUrl);
                            if (typeof ThemePresets !== 'undefined') ThemePresets.applySongCoverPalette(optimizedDataUrl);
                        }
                        this.refreshView(true);
                    });
                }).catch(() => {
                    db.id3.update(parseInt(id), { img: rawDataUrl }).then(() => {
                        input.remove();
                        this.refreshView(true);
                    });
                });
            };
            reader.readAsDataURL(file);
        };

        input.click();
    };

    /**
     * Optimiza y redimensiona imágenes a un tamaño máximo para mantener IndexedDB ligera
     */
    this.compressImage = function(dataUrl, maxWidth = 600, maxHeight = 600, quality = 0.88) {
        return new Promise((resolve, reject) => {
            let img = new Image();
            img.onload = function() {
                let w = img.width;
                let h = img.height;
                if (w > maxWidth || h > maxHeight) {
                    let ratio = Math.min(maxWidth / w, maxHeight / h);
                    w = Math.round(w * ratio);
                    h = Math.round(h * ratio);
                }
                let c = document.createElement("canvas");
                c.width = w;
                c.height = h;
                let ctx = c.getContext("2d");
                ctx.drawImage(img, 0, 0, w, h);
                resolve(c.toDataURL("image/jpeg", quality));
            };
            img.onerror = reject;
            img.src = dataUrl;
        });
    };

    /**
     * Escanea la base de datos y repara automáticamente canciones con carátulas rotas,
     * URLs blob expiradas o placeholders genéricos.
     */
    this.repairDatabaseCovers = function() {
        if (!db) return Promise.resolve();
        return db.id3.toArray().then(items => {
            if (!items || items.length === 0) return;
            let needsRepairItems = items.filter(item => {
                return !item.img || 
                       item.img.startsWith('blob:') || 
                       item.img === './img/art_ph.png' || 
                       item.img.trim() === '';
            });

            if (needsRepairItems.length === 0) return;

            let promises = needsRepairItems.map(item => this.repairSingleItemCover(item));
            return Promise.all(promises).then(() => {
                this.refreshView();
            });
        }).catch(err => console.warn("repairDatabaseCovers warning:", err));
    };

    /**
     * Repara una sola pista: intenta re-extraer ID3 de audio o genera carátula procedimental
     */
    this.repairSingleItemCover = function(item) {
        return new Promise((resolve) => {
            let fallback = this.generateProceduralCover(item.title, item.artist);
            if (!item.audio || typeof ID3 === 'undefined' || !ID3.loadTags) {
                db.id3.update(item.id, { img: fallback }).then(resolve).catch(resolve);
                return;
            }

            try {
                let tempUrl = URL.createObjectURL(item.audio);
                ID3.loadTags(tempUrl, () => {
                    let tags = ID3.getAllTags(tempUrl);
                    URL.revokeObjectURL(tempUrl);

                    if (tags && tags.picture) {
                        try {
                            let imgData = tags.picture;
                            let format = (imgData.format || "image/jpeg").toLowerCase().trim();
                            if (format === "jpg" || format === "jpeg") format = "image/jpeg";
                            else if (format === "png") format = "image/png";
                            else if (!format.startsWith("image/")) format = "image/" + format;

                            let byteArray = new Uint8Array(imgData.data);
                            let blob = new Blob([byteArray], { type: format });
                            let reader = new FileReader();
                            reader.onload = (evt) => {
                                let dataUrl = evt.target.result;
                                db.id3.update(item.id, { img: dataUrl }).then(resolve).catch(resolve);
                            };
                            reader.onerror = () => {
                                db.id3.update(item.id, { img: fallback }).then(resolve).catch(resolve);
                            };
                            reader.readAsDataURL(blob);
                            return;
                        } catch (e) {
                            console.warn("Cover decode failed:", e);
                        }
                    }

                    // Si no tiene imagen ID3 incrustada, usar procedimental
                    db.id3.update(item.id, { img: fallback }).then(resolve).catch(resolve);
                }, {
                    dataReader: ID3.FileAPIReader(item.audio),
                    tags: ["picture"]
                });
            } catch (err) {
                db.id3.update(item.id, { img: fallback }).then(resolve).catch(resolve);
            }
        });
    };

    let setupDragAndDrop = function() {
        let dropZone = document.getElementById("drop-zone");
        let dropOverlay = document.getElementById("global-drop-overlay");

        ['dragenter', 'dragover'].forEach(eventName => {
            window.addEventListener(eventName, (e) => {
                e.preventDefault();
                e.stopPropagation();
                if (dropOverlay) dropOverlay.classList.add("active");
            }, false);
        });

        ['dragleave', 'drop'].forEach(eventName => {
            window.addEventListener(eventName, (e) => {
                e.preventDefault();
                e.stopPropagation();
                if (e.type === 'drop' || e.target === dropOverlay) {
                    if (dropOverlay) dropOverlay.classList.remove("active");
                }
            }, false);
        });

        window.addEventListener("drop", async (e) => {
            let items = e.dataTransfer.items;
            if (items && items.length > 0) {
                let scannedFiles = await scanDroppedEntries(items);
                if (scannedFiles && scannedFiles.length > 0) {
                    Database.handleDroppedFiles(scannedFiles);
                    return;
                }
            }
            let files = e.dataTransfer.files;
            if (files && files.length > 0) {
                Database.handleDroppedFiles(Array.from(files));
            }
        });

        if (dropZone) {
            dropZone.addEventListener("click", () => {
                let fileInput = document.getElementById("fileSelector");
                if (fileInput) fileInput.click();
            });
        }
    };

    // Escanear recursivamente carpetas arrastradas vía Drag & Drop
    async function scanDroppedEntries(items) {
        try {
            let files = [];
            async function traverseEntry(entry) {
                if (entry.isFile) {
                    await new Promise(res => {
                        entry.file(f => { files.push(f); res(); }, () => res());
                    });
                } else if (entry.isDirectory) {
                    let reader = entry.createReader();
                    let readEntries = () => new Promise(res => {
                        reader.readEntries(async (entries) => {
                            if (!entries || entries.length === 0) {
                                res();
                            } else {
                                for (let sub of entries) {
                                    await traverseEntry(sub);
                                }
                                await readEntries();
                                res();
                            }
                        }, () => res());
                    });
                    await readEntries();
                }
            }
            for (let i = 0; i < items.length; i++) {
                let entry = items[i].webkitGetAsEntry ? items[i].webkitGetAsEntry() : null;
                if (entry) {
                    await traverseEntry(entry);
                } else if (items[i].getAsFile) {
                    let f = items[i].getAsFile();
                    if (f) files.push(f);
                }
            }
            return files;
        } catch (err) {
            console.warn("Scan dropped items notice:", err);
            return null;
        }
    }

    this.handleDroppedFiles = function(files) {
        let fileArr = Array.from(files || []);
        let audioFiles = fileArr.filter(f => {
            let name = (f.name || "").toLowerCase();
            return f.type.startsWith('audio/') || /\.(mp3|wav|ogg|flac|m4a|aac|opus|webm)$/i.test(name);
        });
        let imageFiles = fileArr.filter(f => f.type.startsWith('image/'));
        let videoFiles = fileArr.filter(f => f.type.startsWith('video/') || /\.(mp4|webm|mov|mkv)$/i.test(f.name));

        if (typeof VisualizerModeManager !== "undefined" && VisualizerModeManager.getMode() === "aura" && imageFiles.length > 0) {
            if (typeof AuraSpectrum !== "undefined" && AuraSpectrum.setCustomAuraImage) {
                AuraSpectrum.setCustomAuraImage(imageFiles[0], true);
            }
        } else if (videoFiles.length > 0 && typeof Background !== 'undefined') {
            Background.setCustomMedia(videoFiles[0], true, true);
        } else if (imageFiles.length > 0 && typeof Background !== 'undefined') {
            Background.setCustomMedia(imageFiles[0], false, true);
        }

        if (audioFiles.length === 0) return;

        if (audioFiles.length === 1) {
            processAudioFile(audioFiles[0], true);
        } else {
            importMultipleAudioFiles(audioFiles, false);
        }
    };

    let handleFileInput = function (e) {
        let files = Array.from(e.target.files || []);
        if (files.length === 0) return;
        e.target.value = "";
        if (files.length === 1) {
            processAudioFile(files[0], true);
        } else {
            importMultipleAudioFiles(files, false);
        }
    };

    let handleFolderInput = function (e) {
        let files = Array.from(e.target.files || []);
        if (files.length === 0) return;
        e.target.value = "";
        importMultipleAudioFiles(files, true);
    };

    // Extraer metadatos ID3 y carátula de forma individual con timeout de seguridad
    function readAudioFileMetadata(file) {
        return new Promise((resolve) => {
            let baseName = file.name.replace(/\.[^/.]+$/, "");
            let detectedArtist = "Unknown Artist";
            let detectedTitle = baseName;

            if (baseName.includes(" - ")) {
                let parts = baseName.split(" - ");
                detectedArtist = parts[0].trim();
                detectedTitle = parts.slice(1).join(" - ").trim();
            }

            let fallbackCover = Database.generateProceduralCover(detectedTitle, detectedArtist);

            // En Desktop, usar lector nativo ultra-rápido si file.path está disponible
            if (typeof window.electronAPI !== "undefined" && window.electronAPI.getAudioMetadata && file.path) {
                window.electronAPI.getAudioMetadata(file.path).then(meta => {
                    if (meta) {
                        let finalArtist = (meta.artist || detectedArtist).trim();
                        let finalTitle = (meta.title || detectedTitle).trim();
                        let finalCover = meta.cover || Database.generateProceduralCover(finalTitle, finalArtist);
                        resolve({
                            artist: finalArtist,
                            title: finalTitle,
                            duration: meta.duration || "--:--",
                            img: finalCover,
                            hasEmbeddedCover: !!meta.cover,
                            path: file.path,
                            isLocalPC: true,
                            audio: file
                        });
                        return;
                    }
                    continueWithWebReader();
                }).catch(() => continueWithWebReader());
                return;
            }

            continueWithWebReader();

            function continueWithWebReader() {
                if (typeof ID3 === "undefined" || !ID3.loadTags) {
                    resolve({
                        artist: detectedArtist,
                        title: detectedTitle,
                        duration: "--:--",
                        img: fallbackCover,
                        audio: file,
                        path: file.path || null
                    });
                    return;
                }

            let url = URL.createObjectURL(file);
            let finished = false;

            let timer = setTimeout(() => {
                if (finished) return;
                finished = true;
                try { URL.revokeObjectURL(url); } catch (e) {}
                resolve({
                    artist: detectedArtist,
                    title: detectedTitle,
                    duration: "--:--",
                    img: fallbackCover,
                    audio: file
                });
            }, 850);

            try {
                ID3.loadTags(url, () => {
                    if (finished) return;
                    clearTimeout(timer);
                    finished = true;

                    let tags = ID3.getAllTags(url);
                    let finalArtist = (tags.artist || detectedArtist).trim();
                    let finalTitle = (tags.title || detectedTitle).trim();

                    if (tags.picture) {
                        try {
                            let imgData = tags.picture;
                            let format = (imgData.format || "image/jpeg").toLowerCase().trim();
                            if (format === "jpg" || format === "jpeg") format = "image/jpeg";
                            else if (format === "png") format = "image/png";
                            else if (!format.startsWith("image/")) format = "image/" + format;

                            let byteArray = new Uint8Array(imgData.data);
                            let blob = new Blob([byteArray], { type: format });
                            let reader = new FileReader();
                            reader.onload = function(evt) {
                                try { URL.revokeObjectURL(url); } catch (e) {}
                                Database.compressImage(evt.target.result, 500, 500, 0.85).then(compressed => {
                                    resolve({
                                        artist: finalArtist,
                                        title: finalTitle,
                                        duration: "--:--",
                                        img: compressed,
                                        audio: file
                                    });
                                }).catch(() => {
                                    resolve({
                                        artist: finalArtist,
                                        title: finalTitle,
                                        duration: "--:--",
                                        img: evt.target.result,
                                        audio: file
                                    });
                                });
                            };
                            reader.onerror = function() {
                                try { URL.revokeObjectURL(url); } catch (e) {}
                                resolve({
                                    artist: finalArtist,
                                    title: finalTitle,
                                    duration: "--:--",
                                    img: Database.generateProceduralCover(finalTitle, finalArtist),
                                    audio: file
                                });
                            };
                            reader.readAsDataURL(blob);
                            return;
                        } catch (e) {
                            console.warn("Cover extract error:", e);
                        }
                    }

                    try { URL.revokeObjectURL(url); } catch (e) {}
                    resolve({
                        artist: finalArtist,
                        title: finalTitle,
                        duration: "--:--",
                        img: Database.generateProceduralCover(finalTitle, finalArtist),
                        audio: file
                    });
                }, {
                    dataReader: ID3.FileAPIReader(file),
                    tags: ["artist", "title", "picture"]
                });
            } catch (err) {
                if (finished) return;
                clearTimeout(timer);
                finished = true;
                try { URL.revokeObjectURL(url); } catch (e) {}
                resolve({
                    artist: detectedArtist,
                    title: detectedTitle,
                    duration: "--:--",
                    img: fallbackCover,
                    audio: file
                });
            }
            }
        });
    }

    // Importación masiva con ordenamiento natural riguroso y detección inteligente de duplicados
    async function importMultipleAudioFiles(files, isFolder = false) {
        if (!db) return;

        let fileArr = Array.from(files || []);
        let audioFiles = fileArr.filter(f => {
            let name = (f.name || "").toLowerCase();
            return f.type.startsWith('audio/') || /\.(mp3|wav|ogg|flac|m4a|aac|opus|webm)$/i.test(name);
        });

        if (audioFiles.length === 0) {
            if (typeof GuiWrapper !== "undefined" && GuiWrapper.showToast) {
                GuiWrapper.showToast("No se encontraron pistas de audio compatibles.", "fa-circle-exclamation");
            }
            return;
        }

        // Ordenamiento natural estricto: preserva el orden exacto de la carpeta o de selección
        if (isFolder) {
            audioFiles.sort((a, b) => {
                let pathA = a.webkitRelativePath || a.name;
                let pathB = b.webkitRelativePath || b.name;
                return pathA.localeCompare(pathB, undefined, { numeric: true, sensitivity: 'base' });
            });
        } else {
            audioFiles.sort((a, b) => {
                return a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' });
            });
        }

        // Detección de canciones ya existentes en el Sound Vault
        let existingSongs = await db.id3.toArray();
        let duplicateFiles = [];
        let newFiles = [];

        if (existingSongs.length > 0) {
            audioFiles.forEach(file => {
                let fName = (file.name || "").trim().toLowerCase();
                let fSize = file.size || 0;
                let baseName = fName.replace(/\.[^/.]+$/, "");
                let detectedArtist = "unknown artist";
                let detectedTitle = baseName;
                if (baseName.includes(" - ")) {
                    let parts = baseName.split(" - ");
                    detectedArtist = parts[0].trim();
                    detectedTitle = parts.slice(1).join(" - ").trim();
                }

                let isDup = existingSongs.some(s => {
                    let sName = (s.audio && s.audio.name ? s.audio.name : "").trim().toLowerCase();
                    let sSize = s.audio ? (s.audio.size || 0) : 0;
                    let sTitle = (s.title || "").trim().toLowerCase();
                    let sArtist = (s.artist || "").trim().toLowerCase();

                    if (sName && sName === fName && sSize === fSize) return true;
                    if (sName && sName === fName) return true;
                    if (sTitle && sTitle === detectedTitle && (sArtist === detectedArtist || detectedArtist === "unknown artist" || sArtist === "unknown artist")) {
                        return true;
                    }
                    return false;
                });

                if (isDup) {
                    duplicateFiles.push(file);
                } else {
                    newFiles.push(file);
                }
            });
        } else {
            newFiles = [...audioFiles];
        }

        // Si se encontraron canciones repetidas, consultar al usuario
        if (duplicateFiles.length > 0 && newFiles.length > 0) {
            if (typeof GuiWrapper !== 'undefined' && GuiWrapper.showConfirmDialog) {
                GuiWrapper.showConfirmDialog({
                    title: "PISTAS REPETIDAS DETECTADAS 🎵",
                    badge: "SOUND VAULT • DETECCIÓN DE DUPLICADOS",
                    badgeIcon: "fa-clone",
                    message: `Se detectaron ${duplicateFiles.length} ${duplicateFiles.length === 1 ? 'canción' : 'canciones'} que ya existen en tu biblioteca.`,
                    info: `Tienes ${newFiles.length} ${newFiles.length === 1 ? 'canción nueva' : 'canciones nuevas'} listas para agregar. ¿Deseas omitir las repetidas o importar todas (incluyendo duplicados)?`,
                    confirmText: `Omitir Repetidas (Solo ${newFiles.length} nuevas)`,
                    cancelText: `Importar Todas (${audioFiles.length})`,
                    icon: "fa-compact-disc",
                    onConfirm: () => executeBatchImport(newFiles, isFolder, duplicateFiles.length),
                    onCancel: () => executeBatchImport(audioFiles, isFolder, 0)
                });
                return;
            }
        } else if (duplicateFiles.length > 0 && newFiles.length === 0) {
            if (typeof GuiWrapper !== 'undefined' && GuiWrapper.showConfirmDialog) {
                GuiWrapper.showConfirmDialog({
                    title: "TODAS LAS PISTAS YA EXISTEN 🎵",
                    badge: "SOUND VAULT • DETECCIÓN DE DUPLICADOS",
                    badgeIcon: "fa-clone",
                    message: `Las ${duplicateFiles.length} canciones seleccionadas ya están guardadas en tu biblioteca.`,
                    info: "¿Deseas añadirlas de nuevo como copias duplicadas o prefieres cancelar la importación?",
                    confirmText: "Añadir como Copias",
                    cancelText: "Cancelar",
                    icon: "fa-copy",
                    onConfirm: () => executeBatchImport(audioFiles, isFolder, 0),
                    onCancel: () => {
                        if (typeof GuiWrapper !== 'undefined' && GuiWrapper.showToast) {
                            GuiWrapper.showToast("Importación cancelada (sin duplicados)", "fa-ban");
                        }
                    }
                });
                return;
            }
        }

        // Si no hay duplicados, importar directamente
        executeBatchImport(audioFiles, isFolder, 0);
    }

    async function executeBatchImport(audioFiles, isFolder, skippedCount = 0) {
        let batchCard = document.getElementById("batch-import-card");
        let stagingCard = document.getElementById("staging-upload-card");
        if (stagingCard) stagingCard.style.display = "none";

        let titleEl = document.getElementById("batch-import-title");
        let countEl = document.getElementById("batch-import-count");
        let trackEl = document.getElementById("batch-import-current-track");
        let pctEl = document.getElementById("batch-import-pct");
        let barEl = document.getElementById("batch-import-bar");

        if (batchCard) {
            batchCard.style.display = "block";
            if (titleEl) {
                titleEl.innerHTML = isFolder
                    ? '<i class="fa-solid fa-folder-open fa-bounce"></i> IMPORTANDO CARPETA DE MÚSICA...'
                    : '<i class="fa-solid fa-cloud-arrow-up fa-bounce"></i> IMPORTANDO MÚSICA EN EL SOUND VAULT...';
            }
        }

        if (typeof GuiWrapper !== "undefined" && GuiWrapper.showToast) {
            GuiWrapper.showToast(`Importando ${audioFiles.length} pistas en orden... 🚀`, "fa-cloud-arrow-up");
        }

        let records = [];
        let total = audioFiles.length;

        for (let i = 0; i < total; i++) {
            let file = audioFiles[i];
            let pct = Math.round(((i + 1) / total) * 100);

            if (countEl) countEl.textContent = `${i + 1} / ${total}`;
            if (trackEl) trackEl.textContent = file.name;
            if (pctEl) pctEl.textContent = `${pct}%`;
            if (barEl) barEl.style.width = `${pct}%`;

            let meta = await readAudioFileMetadata(file);
            records.push(meta);

            // Ceder un respiro al bucle de eventos cada 4 canciones para refrescar la barra suavemente a 60 FPS
            if (i % 4 === 0) {
                await new Promise(r => setTimeout(r, 4));
            }
        }

        if (trackEl) trackEl.textContent = "Guardando en Sound Vault...";

        try {
            let previousCount = totalCount;
            await db.id3.bulkAdd(records);
            let newCount = await db.id3.count();
            totalCount = newCount;

            applyShuffle();

            if (previousCount === 0) {
                page = 0;
            } else {
                page = Math.floor(previousCount / perPage);
            }

            Database.refreshView();

            // Si estaba en pistas demo o vacío, reproducir inmediatamente la primera pista importada
            if (previousCount === 0 && totalCount > 0) {
                Database.playSongAtIndex(0).catch(() => {});
            }

            if (batchCard) {
                setTimeout(() => {
                    batchCard.style.display = "none";
                }, 600);
            }

            if (typeof SoundEffects !== "undefined" && SoundEffects.playClick) {
                SoundEffects.playClick();
            }

            if (typeof GuiWrapper !== "undefined" && GuiWrapper.showToast) {
                let successMsg = "";
                if (skippedCount > 0) {
                    successMsg = `¡${records.length} pistas nuevas agregadas! (${skippedCount} repetidas omitidas) 📁✨`;
                } else if (isFolder) {
                    successMsg = `¡Carpeta importada! ${records.length} pistas guardadas en orden 📁🔥`;
                } else {
                    successMsg = `¡${records.length} pistas añadidas y ordenadas en tu Vault! 🔥`;
                }
                GuiWrapper.showToast(successMsg, "fa-circle-check");
            }
        } catch (err) {
            console.error("Bulk add error:", err);
            if (batchCard) batchCard.style.display = "none";
            if (typeof GuiWrapper !== "undefined" && GuiWrapper.showToast) {
                GuiWrapper.showToast("Error al guardar lote en la base de datos", "fa-triangle-exclamation");
            }
        }
    }

    this.importMultipleAudioFiles = importMultipleAudioFiles;

    let handleCoverSelect = function(e) {
        let file = e.target.files[0];
        if (!file) return;
        let reader = new FileReader();
        reader.onload = function(evt) {
            Database.compressImage(evt.target.result, 600, 600, 0.88).then(dataUrl => {
                currentUploadArt = dataUrl;
                let previewImg = document.getElementById("upload-art-img");
                if (previewImg) previewImg.src = currentUploadArt;
                if (typeof Emblem !== 'undefined') Emblem.setCoverArt(currentUploadArt);
                if (typeof Background !== 'undefined') Background.setSongCover(currentUploadArt);
                if (typeof ThemePresets !== 'undefined') ThemePresets.applySongCoverPalette(currentUploadArt);
            }).catch(() => {
                currentUploadArt = evt.target.result;
                let previewImg = document.getElementById("upload-art-img");
                if (previewImg) previewImg.src = currentUploadArt;
                if (typeof Emblem !== 'undefined') Emblem.setCoverArt(currentUploadArt);
                if (typeof Background !== 'undefined') Background.setSongCover(currentUploadArt);
                if (typeof ThemePresets !== 'undefined') ThemePresets.applySongCoverPalette(currentUploadArt);
            });
        };
        reader.readAsDataURL(file);
    };

    let processAudioFile = function(file, playImmediately = true) {
        currentUploadFile = file;
        currentUploadArt = null;

        if (playImmediately) {
            currentPlayingId = null;
            currentDemoIndex = -1;
            Database.updateActiveRowUI();
        }

        let titleInput = document.getElementById("field-title");
        let artistInput = document.getElementById("field-artist");
        let addBtn = document.getElementById("add2DB");
        let previewImg = document.getElementById("upload-art-img");

        // Nombre base sin extensión
        let baseName = file.name.replace(/\.[^/.]+$/, "");
        let detectedArtist = "Unknown Artist";
        let detectedTitle = baseName;

        if (baseName.includes(" - ")) {
            let parts = baseName.split(" - ");
            detectedArtist = parts[0].trim();
            detectedTitle = parts.slice(1).join(" - ").trim();
        }

        if (titleInput) {
            titleInput.value = detectedTitle;
            titleInput.disabled = false;
        }
        if (artistInput) {
            artistInput.value = detectedArtist;
            artistInput.disabled = false;
        }
        if (addBtn) addBtn.disabled = false;

        let stagingCard = document.getElementById("staging-upload-card");
        if (stagingCard) {
            stagingCard.style.display = 'block';
            stagingCard.classList.add("has-pending-file");
        }

        let url = URL.createObjectURL(file);

        // Pre-generar carátula procedimental inmediata
        let defaultProcedural = Database.generateProceduralCover(detectedTitle, detectedArtist);
        currentUploadArt = defaultProcedural;
        if (previewImg) previewImg.src = currentUploadArt;

        let triggerStagedPlayback = function(playArtist, playTitle, playArt) {
            currentPlayingId = null;
            currentDemoIndex = -1;
            Nodes.playSongFromUrl(url, playArtist, playTitle, playArt);
            GuiWrapper.setTitle(playArtist, playTitle, playArt);
            Background.setSongCover(playArt);
            if (typeof Emblem !== 'undefined') Emblem.setCoverArt(playArt);
            if (typeof ThemePresets !== 'undefined') ThemePresets.applySongCoverPalette(playArt);
            Database.updateActiveRowUI();
        };

        // 1. En Desktop, extraer metadatos nativos directamente por ruta de archivo (instantáneo y 100% confiable)
        if (typeof window.electronAPI !== "undefined" && window.electronAPI.getAudioMetadata && file.path) {
            window.electronAPI.getAudioMetadata(file.path).then(meta => {
                if (meta) {
                    if (meta.title && titleInput) titleInput.value = meta.title;
                    if (meta.artist && artistInput) artistInput.value = meta.artist;

                    let finalArtist = meta.artist || (artistInput ? artistInput.value : detectedArtist);
                    let finalTitle  = meta.title  || (titleInput  ? titleInput.value  : detectedTitle);

                    if (meta.cover) {
                        currentUploadArt = meta.cover;
                        if (previewImg) previewImg.src = currentUploadArt;
                        if (playImmediately) {
                            triggerStagedPlayback(finalArtist, finalTitle, currentUploadArt);
                        }
                    } else {
                        currentUploadArt = Database.generateProceduralCover(finalTitle, finalArtist);
                        if (previewImg) previewImg.src = currentUploadArt;
                        if (playImmediately) {
                            triggerStagedPlayback(finalArtist, finalTitle, currentUploadArt);
                        }
                    }
                }
            }).catch(() => {});
        }

        // 2. Intentar leer etiquetas ID3 si la librería está disponible (web fallback)
        if (typeof ID3 !== 'undefined' && ID3.loadTags) {
            try {
                ID3.loadTags(url, () => {
                    let tags = ID3.getAllTags(url);
                    if (tags.title && titleInput) titleInput.value = tags.title;
                    if (tags.artist && artistInput) artistInput.value = tags.artist;

                    let finalArtist = (tags.artist || (artistInput ? artistInput.value : detectedArtist));
                    let finalTitle  = (tags.title  || (titleInput  ? titleInput.value  : detectedTitle));

                    if (tags.picture) {
                        try {
                            let imgData = tags.picture;
                            let format = (imgData.format || "image/jpeg").toLowerCase().trim();
                            if (format === "jpg" || format === "jpeg") format = "image/jpeg";
                            else if (format === "png") format = "image/png";
                            else if (!format.startsWith("image/")) format = "image/" + format;

                            let byteArray = new Uint8Array(imgData.data);
                            let blob = new Blob([byteArray], { type: format });
                            let reader = new FileReader();
                            reader.onload = function(evt) {
                                currentUploadArt = evt.target.result; // Data URL permanente
                                if (previewImg) previewImg.src = currentUploadArt;

                                if (playImmediately) {
                                    triggerStagedPlayback(finalArtist, finalTitle, currentUploadArt);
                                }
                            };
                            reader.readAsDataURL(blob);
                            return;
                        } catch (e) {
                            console.warn("Error decoding cover art:", e);
                        }
                    }

                    // Si no tiene imagen ID3, generar carátula procedimental con los nombres finales
                    currentUploadArt = Database.generateProceduralCover(finalTitle, finalArtist);
                    if (previewImg) previewImg.src = currentUploadArt;

                    if (playImmediately) {
                        triggerStagedPlayback(finalArtist, finalTitle, currentUploadArt);
                    }
                }, {
                    dataReader: ID3.FileAPIReader(file),
                    tags: ["artist", "title", "picture"]
                });
            } catch (err) {
                console.warn("ID3 read warning:", err);
                if (playImmediately) {
                    triggerStagedPlayback(detectedArtist, detectedTitle, currentUploadArt);
                }
            }
        } else {
            // Librería ID3 no disponible
            if (playImmediately) {
                triggerStagedPlayback(detectedArtist, detectedTitle, currentUploadArt);
            }
        }
    };

    this.cancelStaging = function() {
        currentUploadFile = null;
        currentUploadArt = null;
        let stagingCard = document.getElementById("staging-upload-card");
        if (stagingCard) {
            stagingCard.style.display = 'none';
            stagingCard.classList.remove("has-pending-file");
        }
        let titleInput = document.getElementById("field-title");
        let artistInput = document.getElementById("field-artist");
        let addBtn = document.getElementById("add2DB");
        if (titleInput) { titleInput.value = ""; titleInput.disabled = true; }
        if (artistInput) { artistInput.value = ""; artistInput.disabled = true; }
        if (addBtn) addBtn.disabled = true;
    };

    let notifySaveSuccess = function(text = "¡Guardada!") {
        let addBtn = document.getElementById("add2DB");
        if (addBtn) {
            let prevHtml = addBtn.innerHTML;
            addBtn.innerHTML = `<i class="fa-solid fa-check"></i> <span>${text}</span>`;
            addBtn.style.background = "var(--primary-color)";
            addBtn.style.color = "#000";
            setTimeout(() => {
                addBtn.innerHTML = prevHtml;
                addBtn.style.background = "";
                addBtn.style.color = "";
            }, 1500);
        }
    };

    let addSongToDb = function () {
        if (!currentUploadFile || !db) return;

        let artistInput = document.getElementById("field-artist");
        let titleInput = document.getElementById("field-title");
        let audioElm = document.getElementById("audio");

        let artist = artistInput ? artistInput.value.trim() : "Unknown Artist";
        let title = titleInput ? titleInput.value.trim() : currentUploadFile.name;
        let duration = audioElm && audioElm.duration ? Util.secondsToHms(audioElm.duration) : "--:--";
        let image = currentUploadArt || Database.generateProceduralCover(title, artist);
        let hasEmbeddedCover = !!currentUploadArt && !currentUploadArt.startsWith('data:image/svg');

        let closeStaging = function() {
            let stagingCard = document.getElementById("staging-upload-card");
            if (stagingCard) {
                stagingCard.classList.remove("has-pending-file");
                stagingCard.style.display = 'none';
            }
        };

        let saveAsNew = function() {
            closeStaging();
            db.id3.add({
                artist: artist,
                title: title,
                duration: duration,
                img: image,
                hasEmbeddedCover: hasEmbeddedCover,
                path: currentUploadFile.path || null,
                isLocalPC: !!currentUploadFile.path,
                audio: currentUploadFile
            }).then((newId) => {
                totalCount++;
                currentPlayingId = newId;
                currentDemoIndex = -1;

                // Limpiar búsqueda activa para garantizar que la nueva pista sea visible
                let searchInput = document.getElementById("db-search");
                if (searchInput) searchInput.value = "";
                searchQuery = "";
                let clearBtn = document.getElementById("db-search-clear");
                if (clearBtn) clearBtn.style.display = "none";

                applyShuffle();

                db.id3.toArray().then(arr => {
                    let arrIdx = arr.findIndex(item => item.id === newId);
                    if (arrIdx !== -1) {
                        let orderIdx = order.indexOf(arrIdx);
                        if (orderIdx !== -1) currentIndex = orderIdx;
                        page = Math.floor(arrIdx / perPage);
                    } else {
                        let totalPages = Math.max(1, Math.ceil(totalCount / perPage));
                        page = totalPages - 1;
                    }
                    Database.refreshView();
                }).catch(() => {
                    let totalPages = Math.max(1, Math.ceil(totalCount / perPage));
                    page = totalPages - 1;
                    Database.refreshView();
                });

                notifySaveSuccess("¡Guardada!");
                if (typeof GuiWrapper !== 'undefined' && GuiWrapper.showToast) {
                    GuiWrapper.showToast(`Pista «${title}» agregada al Vault 🔥`, "fa-music");
                }
            }).catch(err => alert("Error al guardar canción: " + err));
        };

        let updateExisting = function(existingId) {
            closeStaging();
            db.id3.update(existingId, {
                artist: artist,
                title: title,
                duration: duration,
                img: image,
                audio: currentUploadFile
            }).then(() => {
                currentPlayingId = existingId;
                currentDemoIndex = -1;

                let searchInput = document.getElementById("db-search");
                if (searchInput) searchInput.value = "";
                searchQuery = "";
                let clearBtn = document.getElementById("db-search-clear");
                if (clearBtn) clearBtn.style.display = "none";

                db.id3.toArray().then(arr => {
                    let arrIdx = arr.findIndex(item => item.id === existingId);
                    if (arrIdx !== -1) {
                        let orderIdx = order.indexOf(arrIdx);
                        if (orderIdx !== -1) currentIndex = orderIdx;
                        page = Math.floor(arrIdx / perPage);
                    }
                    Database.refreshView();
                }).catch(() => {
                    Database.refreshView();
                });

                notifySaveSuccess("¡Actualizada!");
                if (typeof GuiWrapper !== 'undefined' && GuiWrapper.showToast) {
                    GuiWrapper.showToast(`Pista «${title}» actualizada con éxito ⚡`, "fa-check");
                }
            }).catch(err => alert("Error al actualizar canción: " + err));
        };

        // Comprobación de duplicados en la base de datos
        db.id3.toArray().then(allSongs => {
            let normTitle = title.trim().toLowerCase();
            let normArtist = artist.trim().toLowerCase();
            let normFileName = currentUploadFile.name.trim().toLowerCase();

            let match = allSongs.find(s => {
                let sTitle = (s.title || "").trim().toLowerCase();
                let sArtist = (s.artist || "").trim().toLowerCase();
                let isTitleMatch = (sTitle === normTitle && (sArtist === normArtist || normArtist === "unknown artist" || sArtist === "unknown artist"));
                let isFileMatch = s.audio && s.audio.name && s.audio.name.toLowerCase() === normFileName && s.audio.size === currentUploadFile.size;
                return isTitleMatch || isFileMatch;
            });

            if (match) {
                if (typeof GuiWrapper !== 'undefined' && GuiWrapper.showConfirmDialog) {
                    GuiWrapper.showConfirmDialog({
                        title: "PISTA REPETIDA DETECTADA 🎵",
                        badge: "SOUND VAULT • DETECCIÓN DE DUPLICADOS",
                        badgeIcon: "fa-clone",
                        message: `La canción «${match.title}» ya se encuentra guardada en tu Sound Vault.`,
                        info: "¿Deseas actualizar el audio y carátula de la pista existente o prefieres añadirla como una nueva copia duplicada?",
                        confirmText: "Actualizar Existente",
                        cancelText: "Añadir como Copia",
                        icon: "fa-compact-disc",
                        onConfirm: () => updateExisting(match.id),
                        onCancel: () => saveAsNew()
                    });
                } else {
                    let replace = confirm(`La canción «${match.title}» ya está en tu lista. ¿Deseas reemplazarla? (Cancelar para añadir copia)`);
                    if (replace) updateExisting(match.id);
                    else saveAsNew();
                }
            } else {
                saveAsNew();
            }
        }).catch(() => {
            saveAsNew();
        });
    };

    let handleDeleteDB = function () {
        if (!db) return;

        if (typeof SoundEffects !== "undefined" && SoundEffects.playPurgeAlert) {
            SoundEffects.playPurgeAlert();
        }

        GuiWrapper.showConfirmDialog({
            title: "¿PURGAR EL SOUND VAULT?",
            badge: "ZONA DE PELIGRO • ACCIÓN DESTRUCTIVA",
            badgeIcon: "fa-triangle-exclamation",
            message: `Estás a punto de vaciar todas las canciones de tu Sound Vault (${totalCount} ${totalCount === 1 ? 'pista' : 'pistas'}). Tu biblioteca se restaurará con los beats oficiales demo.`,
            info: "Tus archivos originales en tu dispositivo están 100% seguros; solo se limpia la memoria interna del visualizador.",
            confirmText: "Sí, Purgar Vault",
            cancelText: "Cancelar",
            icon: "fa-skull",
            onConfirm: () => {
                try { localStorage.removeItem(STORAGE_KEY_LAST_TRACK); } catch (e) {}
                db.delete().then(() => {
                    GuiWrapper.showToast("🔥 Sound Vault purgado con éxito", "fa-trash-can");
                    setTimeout(() => {
                        location.reload();
                    }, 650);
                }).catch(err => {
                    GuiWrapper.showToast("Error al purgar: " + err, "fa-circle-exclamation");
                });
            }
        });
    };

    this.handleSearch = function(q) {
        searchQuery = (q || "").trim().toLowerCase();
        let clearBtn = document.getElementById("db-search-clear");
        if (clearBtn) clearBtn.style.display = searchQuery ? "inline-flex" : "none";
        page = 0;
        this.refreshView();
    };

    this.clearSearch = function() {
        let input = document.getElementById("db-search");
        if (input) input.value = "";
        this.handleSearch("");
    };

    this.updateActiveRowUI = function() {
        let rows = document.querySelectorAll(".song-row");
        let isAudioPlaying = typeof AudioWrap !== 'undefined' ? AudioWrap.isPlaying() : true;
        rows.forEach(r => {
            let songId = r.getAttribute("data-songid");
            let demoIdx = r.getAttribute("data-demo-idx");
            let isCurrent = false;

            if (songId && currentPlayingId !== null) {
                isCurrent = (parseInt(songId) === currentPlayingId);
            } else if (demoIdx !== null && currentDemoIndex !== -1) {
                isCurrent = (parseInt(demoIdx) === currentDemoIndex);
            }

            r.classList.toggle("active-playing", isCurrent);
            let isActuallyPlaying = isCurrent && isAudioPlaying;
            let playBtn = r.querySelector(".row-play-btn, .btn-play-row");
            if (playBtn) {
                playBtn.classList.toggle("is-playing", isActuallyPlaying);
                playBtn.innerHTML = isActuallyPlaying 
                    ? '<div class="sound-wave-bars active"><span></span><span></span><span></span><span></span><span></span></div>' 
                    : '<i class="fa-solid fa-play"></i>';
            }

            let liveBadge = r.querySelector(".badge-bass-live");
            if (isCurrent && !liveBadge) {
                let titleDiv = r.querySelector(".row-title");
                if (titleDiv) {
                    let b = document.createElement("span");
                    b.className = "badge-bass-live";
                    b.innerHTML = '<i class="fa-solid fa-bolt"></i> BASS ACTIVE';
                    titleDiv.appendChild(b);
                }
            } else if (!isCurrent && liveBadge) {
                liveBadge.remove();
            }
        });

        // Sincronizar botón de favoritos del reproductor principal
        this.updateCurrentFavoriteBtnUI();
    };

    // Métodos del Sistema de Favoritos
    this.isFavorite = function (id, artist, title) {
        if (id !== undefined && id !== null && favoritesIdSet.has(id)) {
            return true;
        }
        let sig = getTrackSignature(artist, title);
        if (sig && sig !== ":::" && favoritesSet.has(sig)) {
            return true;
        }
        return false;
    };

    this.isFavoriteById = function (id) {
        if (id !== undefined && id !== null) {
            if (favoritesIdSet.has(id)) return true;
            if (cachedAllSongs) {
                let found = cachedAllSongs.find(s => s.id === id);
                if (found) {
                    return this.isFavorite(found.id, found.artist, found.title);
                }
            }
        }
        return false;
    };

    this.getFavoritesCount = function () {
        return favoritesSet.size;
    };

    this.isCurrentPlayingFavorite = function () {
        if (currentPlayingId !== null) {
            if (favoritesIdSet.has(currentPlayingId)) return true;
            if (cachedAllSongs) {
                let found = cachedAllSongs.find(s => s.id === currentPlayingId);
                if (found && this.isFavorite(found.id, found.artist, found.title)) return true;
            }
        }
        if (currentDemoIndex !== -1) {
            let demos = DemoTracks.getTracks();
            if (demos && demos[currentDemoIndex]) {
                return this.isFavorite(`demo:${currentDemoIndex}`, demos[currentDemoIndex].artist, demos[currentDemoIndex].title);
            }
        }
        let artistEl = document.getElementById("gui-artist");
        let titleEl = document.getElementById("gui-title");
        let artist = artistEl ? artistEl.textContent.trim() : "";
        let title = titleEl ? titleEl.textContent.trim() : "";
        if (title) {
            return this.isFavorite(null, artist, title);
        }
        return false;
    };

    this.toggleFavorite = function (id, e, optionalMeta = null) {
        if (e && e.stopPropagation) e.stopPropagation();

        let track = null;
        if (id !== undefined && id !== null && cachedAllSongs) {
            track = cachedAllSongs.find(s => s.id === id);
        }
        if (!track && optionalMeta) {
            track = optionalMeta;
        }

        if (!track && id !== undefined && String(id).startsWith('demo:')) {
            let dIdx = parseInt(String(id).split(':')[1], 10);
            let demos = DemoTracks.getTracks();
            if (demos && demos[dIdx]) {
                track = {
                    id: id,
                    artist: demos[dIdx].artist,
                    title: demos[dIdx].title,
                    isDemo: true,
                    demoIndex: dIdx
                };
            }
        }

        let artist = (track && track.artist) || "";
        let title = (track && track.title) || "";
        let sig = getTrackSignature(artist, title);

        let isCurrentlyFav = this.isFavorite(id, artist, title);
        let willBeFav = !isCurrentlyFav;

        if (willBeFav) {
            if (sig && sig !== ":::") favoritesSet.add(sig);
            if (id !== undefined && id !== null) favoritesIdSet.add(id);
            favoritesMeta[sig || id] = {
                signature: sig,
                id: id,
                artist: artist,
                title: title,
                isDemo: track ? !!track.isDemo : false,
                demoIndex: track ? track.demoIndex : -1,
                addedAt: Date.now()
            };
            saveFavorites();

            if (typeof GuiWrapper !== 'undefined' && GuiWrapper.showToast) {
                let displayTitle = title ? `«${title}»` : "canción";
                GuiWrapper.showToast(`❤️ Añadido a Favoritos: ${displayTitle}`, "fa-heart");
            }
        } else {
            if (sig && sig !== ":::") favoritesSet.delete(sig);
            if (id !== undefined && id !== null) favoritesIdSet.delete(id);
            delete favoritesMeta[sig];
            if (id) delete favoritesMeta[id];
            saveFavorites();

            if (typeof GuiWrapper !== 'undefined' && GuiWrapper.showToast) {
                GuiWrapper.showToast("🤍 Eliminado de Favoritos", "fa-heart");
            }
        }

        this.updateFavoriteButtonsUI();
        this.updateCurrentFavoriteBtnUI();

        if (onlyFavorites) {
            this.refreshView(false);
        }
    };

    this.toggleCurrentPlayingFavorite = function () {
        if (currentPlayingId !== null) {
            if (cachedAllSongs) {
                let found = cachedAllSongs.find(s => s.id === currentPlayingId);
                if (found) {
                    return this.toggleFavorite(found.id, null, found);
                }
            }
            if (db) {
                db.id3.get(currentPlayingId).then(track => {
                    if (track) {
                        this.toggleFavorite(track.id, null, track);
                    }
                }).catch(() => {});
                return;
            }
        }
        if (currentDemoIndex !== -1) {
            return this.toggleFavorite(`demo:${currentDemoIndex}`, null);
        }
        let artistEl = document.getElementById("gui-artist");
        let titleEl = document.getElementById("gui-title");
        let artist = artistEl ? artistEl.textContent.trim() : "";
        let title = titleEl ? titleEl.textContent.trim() : "";
        if (title) {
            return this.toggleFavorite(null, null, { artist, title });
        }
    };

    this.toggleFavoritesFilter = function () {
        onlyFavorites = !onlyFavorites;
        page = 0;
        this.refreshView(false);
        this.updateFavoriteButtonsUI();
        if (typeof GuiWrapper !== 'undefined' && GuiWrapper.showToast) {
            GuiWrapper.showToast(
                onlyFavorites ? "Filtrando por Canciones Favoritas ❤️" : "Mostrando todas las canciones 🎶",
                onlyFavorites ? "fa-heart" : "fa-music"
            );
        }
    };

    this.isFavoritesFilterActive = function () {
        return onlyFavorites;
    };

    this.updateFavoriteButtonsUI = function () {
        let rows = document.querySelectorAll(".song-row");
        rows.forEach(r => {
            let songId = r.getAttribute("data-songid");
            let demoIdx = r.getAttribute("data-demo-idx");
            let favBtn = r.querySelector(".btn-fav");
            if (!favBtn) return;

            let isFav = false;
            if (songId) {
                isFav = Database.isFavoriteById(parseInt(songId));
            } else if (demoIdx !== null) {
                isFav = Database.isFavorite(`demo:${demoIdx}`);
            }

            favBtn.classList.toggle("active", isFav);
            favBtn.classList.toggle("is-favorite", isFav);
            favBtn.title = isFav ? "Quitar de Favoritos" : "Añadir a Favoritos";
            let icon = favBtn.querySelector("i");
            if (icon) {
                icon.className = `${isFav ? 'fa-solid' : 'fa-regular'} fa-heart`;
            }
        });

        let favBadge = document.getElementById("fav-filter-count");
        if (favBadge) {
            let count = this.getFavoritesCount();
            favBadge.textContent = count;
            favBadge.style.display = count > 0 ? "inline-flex" : "none";
        }

        let favFilterBtn = document.getElementById("btn-vault-favs-filter");
        if (favFilterBtn) {
            favFilterBtn.classList.toggle("active", onlyFavorites);
            let icon = favFilterBtn.querySelector(".fav-filter-icon");
            if (icon) {
                icon.className = `fav-filter-icon ${onlyFavorites ? 'fa-solid' : 'fa-regular'} fa-heart`;
            }
        }
    };

    this.updateCurrentFavoriteBtnUI = function () {
        let btn = document.getElementById("btn-player-fav");
        if (!btn) return;
        let isFav = this.isCurrentPlayingFavorite();
        btn.classList.toggle("active", isFav);
        btn.classList.toggle("is-favorite", isFav);
        btn.title = isFav ? "Quitar de Favoritos (F)" : "Añadir a Favoritos (F)";
        btn.innerHTML = `<i class="${isFav ? 'fa-solid' : 'fa-regular'} fa-heart"></i>`;
    };

    this.refreshView = function (forceReloadFromDb = false) {
        let viewTable = document.getElementById("db-view");
        let pageInfo = document.getElementById("db-page-info");
        let prevBtn = document.getElementById("db-prev");
        let nextBtn = document.getElementById("db-next");
        let countBadge = document.getElementById("library-count-text");

        if (!viewTable) return;

        let renderRows = (allRows) => {
            if (!allRows) allRows = [];
            cachedAllSongs = allRows;
            totalCount = allRows.length;

            if (totalCount === 0 && !searchQuery && !onlyFavorites) {
                renderDemoTracks(viewTable);
                if (pageInfo) pageInfo.innerHTML = "DEMOS";
                if (prevBtn) prevBtn.classList.remove("active");
                if (nextBtn) nextBtn.classList.remove("active");
                if (countBadge) countBadge.innerHTML = "3 DEMOS";
                this.updateFavoriteButtonsUI();
                return;
            }

            // Filtrar si hay modo favoritos activo o búsqueda activa
            let filteredRows = allRows;
            if (onlyFavorites) {
                filteredRows = filteredRows.filter(item => 
                    Database.isFavorite(item.id, item.artist, item.title)
                );
            }
            if (searchQuery) {
                filteredRows = filteredRows.filter(item => 
                    (item.title || "").toLowerCase().includes(searchQuery) ||
                    (item.artist || "").toLowerCase().includes(searchQuery)
                );
            }

            let effectiveCount = filteredRows.length;
            if (countBadge) {
                if (onlyFavorites) {
                    countBadge.innerHTML = `<i class="fa-solid fa-heart" style="color:#ff2a70; margin-right:4px;"></i> ${effectiveCount} FAVORITO${effectiveCount === 1 ? '' : 'S'}`;
                } else {
                    countBadge.innerHTML = searchQuery 
                        ? `${effectiveCount} ENCONTRADO${effectiveCount === 1 ? '' : 'S'}`
                        : `${totalCount} ${totalCount === 1 ? 'PISTA' : 'PISTAS'}`;
                }
            }

            let totalPages = Math.max(1, Math.ceil(effectiveCount / perPage));
            if (page >= totalPages) page = Math.max(0, totalPages - 1);
            if (page < 0) page = 0;

            let skip = page * perPage;
            let pageRows = filteredRows.slice(skip, skip + perPage);

            if (pageRows.length === 0) {
                if (onlyFavorites && !searchQuery) {
                    viewTable.innerHTML = `
                        <tr class="empty-fav-row">
                            <td colspan="5" style="text-align: center; padding: 48px 16px; color: var(--text-secondary);">
                                <div class="empty-fav-heart-wrap">
                                    <i class="fa-regular fa-heart empty-fav-icon"></i>
                                </div>
                                <div style="font-family: 'Outfit', sans-serif; font-size: 16px; font-weight: 800; color: #fff; margin-bottom: 6px; letter-spacing: 0.5px;">NO TIENES CANCIONES FAVORITAS AÚN</div>
                                <div style="font-size: 12.5px; max-width: 380px; margin: 0 auto; line-height: 1.6; color: rgba(255,255,255,0.7);">
                                    Marca tus canciones preferidas haciendo clic en el corazón <i class="fa-solid fa-heart" style="color: #ff2a70;"></i> en la biblioteca o presionando la tecla <kbd class="kbd-hint">F</kbd> mientras escuchas.
                                </div>
                                <button type="button" class="btn-vault-action-pill" style="margin-top: 16px; display: inline-flex; align-items: center; gap: 8px;" onclick="Database.toggleFavoritesFilter()">
                                    <i class="fa-solid fa-list-ul"></i> Ver todas las canciones
                                </button>
                            </td>
                        </tr>
                    `;
                } else {
                    viewTable.innerHTML = `
                        <tr class="empty-search-row">
                            <td colspan="5" style="text-align: center; padding: 36px 10px; color: var(--text-secondary);">
                                <i class="fa-solid fa-compact-disc fa-spin" style="font-size: 32px; color: var(--primary-color); opacity: 0.5; margin-bottom: 12px; display: block;"></i>
                                <div style="font-family: 'Outfit', sans-serif; font-size: 14px; font-weight: 700; color: #fff; margin-bottom: 4px;">NO SE ENCONTRARON PISTAS</div>
                                <div style="font-size: 12px;">Ningún resultado para "<strong>${escapeHtml(searchQuery)}</strong>"</div>
                            </td>
                        </tr>
                    `;
                }
                if (pageInfo) pageInfo.innerHTML = "0 RESULTADOS";
                if (prevBtn) prevBtn.classList.remove("active");
                if (nextBtn) nextBtn.classList.remove("active");
                this.updateFavoriteButtonsUI();
                return;
            }

            let html = "";
            pageRows.forEach((item, idx) => {
                let isPlaying = (currentPlayingId === item.id);
                let isFav = Database.isFavorite(item.id, item.artist, item.title);
                let trackNum = String(skip + idx + 1).padStart(2, '0');
                let coverSrc = item.img;
                if (!coverSrc || coverSrc.startsWith('blob:') || coverSrc === './img/art_ph.png') {
                    coverSrc = Database.generateProceduralCover(item.title, item.artist);
                }

                html += `
                    <tr class="song-row ${isPlaying ? 'active-playing' : ''}" data-songid="${item.id}" onclick="Database.handlePlay(${item.id})">
                        <td class="col-index">
                            <span class="track-index">${trackNum}</span>
                            <button class="row-play-btn ${isPlaying ? 'is-playing' : ''}" onclick="event.stopPropagation(); Database.handlePlay(${item.id})" title="${isPlaying ? 'Pausar' : 'Reproducir'}">
                                ${isPlaying ? '<div class="sound-wave-bars active"><span></span><span></span><span></span><span></span><span></span></div>' : '<i class="fa-solid fa-play"></i>'}
                            </button>
                        </td>
                        <td class="col-art">
                            <div class="song-thumb-container">
                                <div class="vinyl-disc"></div>
                                <div class="song-thumb-wrap" onclick="event.stopPropagation(); Database.changeSongCover(${item.id})" title="Clic para cambiar carátula">
                                    <img src="${coverSrc}" 
                                         alt="${escapeHtml(item.title)}" 
                                         class="song-thumb"
                                         data-songid="${item.id}"
                                         data-title="${escapeHtml(item.title)}"
                                         data-artist="${escapeHtml(item.artist)}"
                                         onerror="Database.handleThumbError(this)">
                                    <div class="thumb-sheen"></div>
                                    <div class="thumb-edit-overlay" title="Cambiar carátula"><i class="fa-solid fa-camera"></i></div>
                                </div>
                            </div>
                        </td>
                        <td class="col-info">
                            <div class="row-title">
                                <span class="editable-text" onclick="event.stopPropagation(); GuiWrapper.toggleTextField(this)" title="Clic para editar título">${escapeHtml(item.title)}</span>
                                ${isPlaying ? '<span class="badge-bass-live"><i class="fa-solid fa-bolt"></i> BASS ACTIVE</span>' : ''}
                            </div>
                            <div class="row-artist">
                                <span class="editable-text" onclick="event.stopPropagation(); GuiWrapper.toggleTextField(this)" title="Clic para editar artista">${escapeHtml(item.artist)}</span>
                            </div>
                        </td>
                        <td class="col-duration">
                            <span class="duration-pill">${item.duration || '--:--'}</span>
                        </td>
                        <td class="col-actions">
                            <button class="btn-row-action btn-fav ${isFav ? 'active is-favorite' : ''}" onclick="event.stopPropagation(); Database.toggleFavorite(${item.id}, event)" title="${isFav ? 'Quitar de Favoritos' : 'Añadir a Favoritos'}">
                                <i class="${isFav ? 'fa-solid' : 'fa-regular'} fa-heart"></i>
                            </button>
                            <button class="btn-row-action btn-del" onclick="event.stopPropagation(); Database.handleRemove(${item.id})" title="Eliminar pista">
                                <i class="fa-solid fa-trash-can"></i>
                            </button>
                        </td>
                    </tr>
                `;
            });

            viewTable.innerHTML = html;

            if (pageInfo) {
                pageInfo.innerHTML = `PÁGINA ${page + 1} DE ${totalPages}`;
            }

            if (prevBtn) prevBtn.classList.toggle("active", page > 0);
            if (nextBtn) nextBtn.classList.toggle("active", page < totalPages - 1);

            // Sincronizar botones de favoritos y contador
            this.updateFavoriteButtonsUI();

            // Auto-resolver de duración en segundo plano
            this.resolveMissingDurations(pageRows);
        };

        // Si ya tenemos las pistas en memoria y no se solicita recarga forzada, renderizar de inmediato (0ms latencia)
        if (cachedAllSongs && !forceReloadFromDb) {
            renderRows(cachedAllSongs);
            return;
        }

        if (!db) return;

        db.id3.toArray().then(allRows => {
            renderRows(allRows);
        }).catch(err => {
            console.warn("refreshView error:", err);
            if (cachedAllSongs) renderRows(cachedAllSongs);
            else if (viewTable && totalCount === 0) renderDemoTracks(viewTable);
        });
    };

    this.updateCurrentSongDuration = function (durationSec) {
        if (!durationSec || isNaN(durationSec) || durationSec <= 0 || currentPlayingId === null || !db) return;
        let formatted = Util.secondsToHms(durationSec);
        db.id3.update(currentPlayingId, { duration: formatted }).catch(() => {});
        let pill = document.querySelector(`.song-row[data-songid="${currentPlayingId}"] .duration-pill`);
        if (pill) {
            pill.textContent = formatted;
            pill.classList.add("duration-resolved");
        }
    };

    let activeDurationProbes = [];

    this.resolveMissingDurations = function (rows) {
        if (!rows || rows.length === 0 || !db) return;

        // Cancelar sondas previas para no saturar memoria
        while (activeDurationProbes.length > 0) {
            let p = activeDurationProbes.pop();
            try {
                p.onloadedmetadata = null;
                p.onerror = null;
                p.src = "";
            } catch (e) {}
        }

        rows.forEach(item => {
            if (item.duration && item.duration !== "--:--" && item.duration !== "00:00") {
                return; // Ya tiene duración calculada
            }

            let url = null;
            let isBlob = false;
            if (item.path && typeof window.electronAPI !== "undefined" && window.electronAPI.isDesktop) {
                let cleanPath = item.path.replace(/\\/g, '/');
                if (!cleanPath.startsWith('/')) cleanPath = '/' + cleanPath;
                url = "local-audio://local-file" + encodeURI(cleanPath);
            } else if (item.audio) {
                try {
                    url = URL.createObjectURL(item.audio);
                    isBlob = true;
                } catch (e) {}
            }

            if (!url) return;

            let probe = new Audio();
            probe.preload = "metadata";
            activeDurationProbes.push(probe);

            let probeTimeout = setTimeout(() => {
                cleanup();
            }, 3000);

            let cleanup = () => {
                clearTimeout(probeTimeout);
                let idx = activeDurationProbes.indexOf(probe);
                if (idx !== -1) activeDurationProbes.splice(idx, 1);
                probe.onloadedmetadata = null;
                probe.onerror = null;
                probe.src = "";
                if (isBlob) URL.revokeObjectURL(url);
            };

            probe.onloadedmetadata = () => {
                if (probe.duration && isFinite(probe.duration) && probe.duration > 0) {
                    let formatted = Util.secondsToHms(probe.duration);
                    item.duration = formatted;
                    if (cachedAllSongs) {
                        let match = cachedAllSongs.find(s => s.id === item.id);
                        if (match) match.duration = formatted;
                    }
                    db.id3.update(item.id, { duration: formatted }).catch(() => {});
                    let pill = document.querySelector(`.song-row[data-songid="${item.id}"] .duration-pill`);
                    if (pill) {
                        pill.textContent = formatted;
                        pill.classList.add("duration-resolved");
                    }
                }
                cleanup();
            };

            probe.onerror = () => {
                cleanup();
            };

            probe.src = url;
        });
    };

    let renderDemoTracks = function(viewTable) {
        let demos = DemoTracks.getTracks();
        let isAudioPlaying = typeof AudioWrap !== 'undefined' ? AudioWrap.isPlaying() : false;
        let html = `
            <tr class="table-subhead">
                <td colspan="5" class="empty-state-notice">
                    <div class="demo-banner-box">
                        <div class="demo-banner-badge"><i class="fa-solid fa-fire"></i> BEATS DEMO OFICIALES</div>
                        <p>Tu biblioteca local está vacía. ¡Arrastra tus audios arriba o escucha estos masters:</p>
                    </div>
                </td>
            </tr>
        `;

        demos.forEach((d, idx) => {
            let isCurrent = (currentDemoIndex === idx);
            let isFav = Database.isFavorite(`demo:${idx}`, d.artist, d.title);
            let trackNum = String(idx + 1).padStart(2, '0');
            html += `
                <tr class="song-row demo-row ${isCurrent ? 'active-playing' : ''}" 
                    data-demo-idx="${idx}"
                    onclick="Database.playDemoTrack(${idx})" 
                    title="Reproducir ${escapeHtml(d.title)}">
                    <td class="col-index">
                        <span class="track-index">${trackNum}</span>
                        <button class="row-play-btn ${isCurrent ? 'is-playing' : ''}" onclick="event.stopPropagation(); Database.playDemoTrack(${idx})" title="Reproducir Demo">
                            ${isCurrent ? '<div class="sound-wave-bars active"><span></span><span></span><span></span><span></span><span></span></div>' : '<i class="fa-solid fa-play"></i>'}
                        </button>
                    </td>
                    <td class="col-art">
                        <div class="song-thumb-container">
                            <div class="vinyl-disc"></div>
                            <div class="song-thumb-wrap">
                                <img src="${d.img}" alt="demo" class="song-thumb">
                                <div class="thumb-sheen"></div>
                            </div>
                        </div>
                    </td>
                    <td class="col-info">
                        <div class="row-title">
                            <span class="song-title-text">${escapeHtml(d.title)}</span>
                            ${isCurrent ? '<span class="badge-bass-live"><i class="fa-solid fa-bolt"></i> BASS ACTIVE</span>' : ''}
                        </div>
                        <div class="row-artist">${escapeHtml(d.artist)}</div>
                    </td>
                    <td class="col-duration">
                        <span class="duration-pill badge-demo">${d.duration}</span>
                    </td>
                    <td class="col-actions">
                        <button class="btn-row-action btn-fav ${isFav ? 'active is-favorite' : ''}" onclick="event.stopPropagation(); Database.toggleFavorite('demo:${idx}', event, { id: 'demo:${idx}', artist: '${escapeHtml(d.artist)}', title: '${escapeHtml(d.title)}', isDemo: true, demoIndex: ${idx} })" title="${isFav ? 'Quitar de Favoritos' : 'Añadir a Favoritos'}">
                            <i class="${isFav ? 'fa-solid' : 'fa-regular'} fa-heart"></i>
                        </button>
                        <span class="demo-tag" title="Pista de demostración"><i class="fa-solid fa-fire"></i> DEMO</span>
                    </td>
                </tr>
            `;
        });

        viewTable.innerHTML = html;
    };

    this.playDemoTrack = function(index, autoPlay = true) {
        let demos = DemoTracks.getTracks();
        let track = demos[index];
        if (!track) return;

        if (currentDemoIndex === index && typeof AudioWrap !== 'undefined') {
            if (autoPlay) {
                AudioWrap.togglePlaying();
            }
            this.updateActiveRowUI();
            return;
        }

        currentDemoIndex = index;
        currentPlayingId = null;

        if (track.isProcedural) {
            if (autoPlay) {
                DemoTracks.startProcedural();
            }
            Background.setSongCover(track.img);
            GuiWrapper.setTitle(track.artist, track.title, track.img);
            if (typeof Emblem !== 'undefined') {
                Emblem.setCoverArt(track.img);
            }
            if (typeof ThemePresets !== 'undefined') {
                ThemePresets.applySongCoverPalette(track.img);
            }
        } else {
            if (autoPlay) {
                Nodes.playSongFromUrl(track.url, track.artist, track.title, track.img);
            } else {
                Nodes.loadSongFromUrl(track.url, track.artist, track.title, track.img, false);
            }
            GuiWrapper.setTitle(track.artist, track.title, track.img);
            Background.setSongCover(track.img);
            if (typeof Emblem !== 'undefined') {
                Emblem.setCoverArt(track.img);
            }
            if (typeof ThemePresets !== 'undefined') {
                ThemePresets.applySongCoverPalette(track.img);
            }
        }

        if (autoPlay) {
            this.saveLastPlayedState(0);
        }
        this.updateActiveRowUI();
        if (!autoPlay && typeof GuiWrapper !== 'undefined' && GuiWrapper.updatePlayBtn) {
            GuiWrapper.updatePlayBtn();
        }
    };

    this.handlePlay = function (id, autoPlay = true) {
        if (!db) return Promise.reject();

        if (currentPlayingId === id && typeof AudioWrap !== 'undefined') {
            if (autoPlay) {
                AudioWrap.togglePlaying();
            }
            this.updateActiveRowUI();
            return Promise.resolve();
        }

        currentPlayingId = id;
        currentDemoIndex = -1;
        this.syncCurrentIndexToId(id);
        if (autoPlay) {
            this.saveLastPlayedState(0);
        }

        return db.id3.get(id).then(result => {
            if (!result) return;
            let url = null;
            if (result.path && typeof window.electronAPI !== "undefined" && window.electronAPI.isDesktop) {
                let cleanPath = result.path.replace(/\\/g, '/');
                if (!cleanPath.startsWith('/')) cleanPath = '/' + cleanPath;
                url = "local-audio://local-file" + encodeURI(cleanPath);
            } else if (result.audio) {
                try { url = URL.createObjectURL(result.audio); } catch (e) {}
            }
            if (!url) return;

            let validImg = result.img;
            if (!validImg || validImg.startsWith('blob:') || validImg === './img/art_ph.png') {
                validImg = Database.getFallbackCover(result.title, result.artist);
                db.id3.update(id, { img: validImg }).catch(() => {});
            }

            // Sincronizar carátula real en segundo plano sin retrasar el reproductor
            if (result.path && typeof window.electronAPI !== "undefined" && window.electronAPI.getAudioCover && !result.hasEmbeddedCover) {
                window.electronAPI.getAudioCover(result.path).then(realCover => {
                    if (realCover && realCover !== validImg) {
                        db.id3.update(id, { img: realCover, hasEmbeddedCover: true }).catch(() => {});
                        if (currentPlayingId === id) {
                            GuiWrapper.setTitle(result.artist, result.title, realCover);
                            Background.setSongCover(realCover);
                            if (typeof Emblem !== 'undefined') Emblem.setCoverArt(realCover);
                            if (typeof ThemePresets !== 'undefined') ThemePresets.applySongCoverPalette(realCover);
                        }
                    }
                }).catch(() => {});
            }

            if (autoPlay) {
                Nodes.playSongFromUrl(url, result.artist, result.title, validImg);
            } else {
                Nodes.loadSongFromUrl(url, result.artist, result.title, validImg, false);
            }

            GuiWrapper.setTitle(result.artist, result.title, validImg);
            Background.setSongCover(validImg);
            if (typeof Emblem !== 'undefined') {
                Emblem.setCoverArt(validImg);
            }
            if (typeof ThemePresets !== 'undefined') {
                ThemePresets.applySongCoverPalette(validImg);
            }
            this.updateActiveRowUI();
            if (!autoPlay && typeof GuiWrapper !== 'undefined' && GuiWrapper.updatePlayBtn) {
                GuiWrapper.updatePlayBtn();
            }
        });
    };

    this.getActivePlaylist = function () {
        if (!cachedAllSongs || cachedAllSongs.length === 0) return [];
        let list = cachedAllSongs;
        if (onlyFavorites) {
            list = list.filter(item => Database.isFavorite(item.id, item.artist, item.title));
        }
        if (searchQuery) {
            list = list.filter(item => 
                (item.title || "").toLowerCase().includes(searchQuery) ||
                (item.artist || "").toLowerCase().includes(searchQuery)
            );
        }
        return list;
    };

    this.syncCurrentIndexToId = function (id) {
        if (id === null || id === undefined) return;
        if (!cachedAllSongs || cachedAllSongs.length === 0) {
            if (db) {
                db.id3.toArray().then(arr => {
                    cachedAllSongs = arr;
                    totalCount = arr.length;
                    if (order.length !== totalCount) applyShuffle();
                    let songIdx = cachedAllSongs.findIndex(s => s.id === id);
                    if (songIdx !== -1) {
                        let orderIdx = order.indexOf(songIdx);
                        currentIndex = (orderIdx !== -1) ? orderIdx : songIdx;
                    }
                }).catch(() => {});
            }
            return;
        }

        if (order.length !== cachedAllSongs.length) {
            totalCount = cachedAllSongs.length;
            applyShuffle();
        }

        let songIdx = cachedAllSongs.findIndex(s => s.id === id);
        if (songIdx !== -1) {
            let orderIdx = order.indexOf(songIdx);
            currentIndex = (orderIdx !== -1) ? orderIdx : songIdx;
        }
    };

    this.syncVaultPageToTrack = function (targetTrackId, previousTrackId) {
        let activeList = this.getActivePlaylist();
        if (!activeList || activeList.length === 0) return;

        let targetIdx = activeList.findIndex(s => s.id === targetTrackId);
        if (targetIdx === -1) return;

        let targetPage = Math.floor(targetIdx / perPage);
        let prevIdx = (previousTrackId !== null && previousTrackId !== undefined) ? activeList.findIndex(s => s.id === previousTrackId) : -1;
        let prevPage = (prevIdx !== -1) ? Math.floor(prevIdx / perPage) : page;

        let vaultModal = document.getElementById("gui-full");
        let isVaultOpen = vaultModal && (vaultModal.classList.contains("show") || vaultModal.classList.contains("active"));

        if (isVaultOpen) {
            if (page === prevPage && page !== targetPage) {
                page = targetPage;
                this.refreshView(false);
            }
        } else {
            page = targetPage;
        }
    };

    this.loadSongAtIndex = function (idx, autoPlay = false) {
        if (totalCount === 0) {
            return Promise.resolve();
        }
        if (!db) return Promise.reject();

        let listPromise = (cachedAllSongs && cachedAllSongs.length > 0) ? Promise.resolve(cachedAllSongs) : db.id3.toArray();
        return listPromise.then(arr => {
            if (arr.length === 0) return;
            if (order.length !== arr.length) {
                totalCount = arr.length;
                applyShuffle();
            }
            let target = arr[order[idx % order.length] % arr.length];
            return this.handlePlay(target.id, autoPlay);
        });
    };

    this.getCurrentPlayingId = function() {
        return currentPlayingId;
    };

    this.getCurrentDemoIndex = function() {
        return currentDemoIndex;
    };

    this.saveLastPlayedState = function (customTime) {
        try {
            let audio = document.getElementById("audio");
            let time = (customTime !== undefined) ? customTime : (audio ? (audio.currentTime || 0) : 0);

            if (currentPlayingId !== null && currentPlayingId !== undefined) {
                let song = cachedAllSongs ? cachedAllSongs.find(s => s.id === currentPlayingId) : null;
                let payload = {
                    type: "db",
                    id: currentPlayingId,
                    artist: song ? song.artist : "",
                    title: song ? song.title : "",
                    time: Math.max(0, time),
                    timestamp: Date.now()
                };
                localStorage.setItem(STORAGE_KEY_LAST_TRACK, JSON.stringify(payload));
            } else if (currentDemoIndex !== -1 && typeof DemoTracks !== "undefined") {
                let demos = DemoTracks.getTracks();
                let demo = demos[currentDemoIndex];
                let payload = {
                    type: "demo",
                    demoIndex: currentDemoIndex,
                    artist: demo ? demo.artist : "",
                    title: demo ? demo.title : "",
                    time: Math.max(0, time),
                    timestamp: Date.now()
                };
                localStorage.setItem(STORAGE_KEY_LAST_TRACK, JSON.stringify(payload));
            }
        } catch (e) {
            console.warn("Could not save last played state:", e);
        }
    };

    this.handleRemove = function (id) {
        if (!db) return;

        db.id3.where("id").equals(id).first().then(track => {
            let trackTitle = track ? track.title : "esta pista";
            GuiWrapper.showConfirmDialog({
                title: "¿ELIMINAR PISTA?",
                badge: "SOUND VAULT • BIBLIOTECA",
                badgeIcon: "fa-trash-can",
                message: `¿Deseas quitar "${escapeHtml(trackTitle)}" de tu biblioteca guardada?`,
                info: "Podrás volver a importarla en cualquier momento arrastrando su audio al visualizador.",
                confirmText: "Eliminar",
                cancelText: "Conservar",
                icon: "fa-trash-can",
                onConfirm: () => {
                    db.id3.where("id").equals(id).delete().then(() => {
                        if (currentPlayingId === id) {
                            try { localStorage.removeItem(STORAGE_KEY_LAST_TRACK); } catch (e) {}
                        }
                        totalCount--;
                        if (page > 0 && page * perPage >= totalCount) {
                            page--;
                        }
                        cachedAllSongs = null;
                        applyShuffle();
                        this.refreshView(true);
                        GuiWrapper.showToast("Pista eliminada", "fa-trash-can");
                    });
                }
            });
        });
    };

    this.updateTitle = function (id, newTitle) {
        if (!db) return;
        db.id3.update(parseInt(id), { title: newTitle }).catch(console.error);
    };

    this.updateArtist = function (id, newArtist) {
        if (!db) return;
        db.id3.update(parseInt(id), { artist: newArtist }).catch(console.error);
    };

    this.prevPage = function () {
        if (page > 0) {
            page--;
            this.refreshView(false);
        }
    };

    this.nextPage = function () {
        let count = (cachedAllSongs && cachedAllSongs.length) || totalCount;
        let totalPages = Math.max(1, Math.ceil(count / perPage));
        if (page < totalPages - 1) {
            page++;
            this.refreshView(false);
        }
    };

    this.playSongAtIndex = function (idx) {
        if (totalCount === 0) {
            this.playDemoTrack(0);
            return Promise.resolve();
        }
        if (!db) return Promise.reject();

        let listPromise = (cachedAllSongs && cachedAllSongs.length > 0) ? Promise.resolve(cachedAllSongs) : db.id3.toArray();
        return listPromise.then(arr => {
            if (arr.length === 0) return;
            if (order.length !== arr.length) {
                totalCount = arr.length;
                applyShuffle();
            }
            let target = arr[order[idx % order.length] % arr.length];
            return this.handlePlay(target.id);
        });
    };

    this.playCurrent = function () {
        if (currentPlayingId !== null) {
            return this.handlePlay(currentPlayingId);
        }
        return this.playSongAtIndex(currentIndex);
    };

    this.playNextSong = function (options = { loop: true }) {
        let shouldLoop = (options && typeof options === 'object' && options.loop !== undefined) ? options.loop : true;

        let activeList = this.getActivePlaylist();

        // 1. Si la biblioteca no tiene canciones, avanzar pistas de demostración
        if (activeList.length === 0) {
            if (totalCount === 0 || !cachedAllSongs || cachedAllSongs.length === 0) {
                let demos = (typeof DemoTracks !== 'undefined' && DemoTracks.getTracks) ? DemoTracks.getTracks() : [];
                if (!demos || demos.length === 0) return Promise.resolve();
                let nextIndex = currentIndex + 1;
                if (nextIndex >= demos.length) {
                    if (!shouldLoop) {
                        if (typeof AudioWrap !== 'undefined' && AudioWrap.pause) AudioWrap.pause();
                        return Promise.resolve();
                    }
                    nextIndex = 0;
                }
                currentIndex = nextIndex;
                this.playDemoTrack(currentIndex);
                return Promise.resolve();
            }
            // Si activeList quedó vacía debido a un filtro (búsqueda sin resultados), fallback a todas las canciones
            activeList = cachedAllSongs;
        }

        if (activeList.length === 0) return Promise.resolve();

        let isShuffled = Util.getCookie("shuffle") === "true";
        let previousTrackId = currentPlayingId;
        let nextSong = null;

        if (isShuffled) {
            // Modo aleatorio
            if (!onlyFavorites && !searchQuery) {
                // Modo aleatorio global en toda la biblioteca
                if (order.length !== cachedAllSongs.length) {
                    totalCount = cachedAllSongs.length;
                    applyShuffle();
                }
                let currentSongIdx = cachedAllSongs.findIndex(s => s.id === currentPlayingId);
                let posInOrder = (currentSongIdx !== -1) ? order.indexOf(currentSongIdx) : currentIndex;
                let nextPos = posInOrder + 1;
                if (nextPos >= order.length) {
                    if (!shouldLoop) {
                        if (typeof AudioWrap !== 'undefined' && AudioWrap.pause) AudioWrap.pause();
                        return Promise.resolve();
                    }
                    nextPos = 0;
                    applyShuffle();
                }
                currentIndex = nextPos;
                let nextSongIdx = order[currentIndex];
                nextSong = cachedAllSongs[nextSongIdx % cachedAllSongs.length];
            } else {
                // Modo aleatorio con filtro activo (Favoritos o Búsqueda)
                let currentIdxInList = activeList.findIndex(s => s.id === currentPlayingId);
                let randomIdx = Math.floor(Math.random() * (activeList.length - 1));
                if (currentIdxInList !== -1 && randomIdx >= currentIdxInList) {
                    randomIdx++;
                }
                nextSong = activeList[randomIdx % activeList.length];
            }
        } else {
            // Modo secuencial en orden exacto
            let currentIdxInList = activeList.findIndex(s => s.id === currentPlayingId);
            let nextIdx = 0;
            if (currentIdxInList !== -1) {
                nextIdx = currentIdxInList + 1;
                if (nextIdx >= activeList.length) {
                    if (!shouldLoop) {
                        if (typeof AudioWrap !== 'undefined' && AudioWrap.pause) AudioWrap.pause();
                        return Promise.resolve();
                    }
                    nextIdx = 0;
                }
            } else {
                nextIdx = (currentIndex + 1) % activeList.length;
            }
            nextSong = activeList[nextIdx];
        }

        if (!nextSong) return Promise.resolve();

        this.syncVaultPageToTrack(nextSong.id, previousTrackId);
        return this.handlePlay(nextSong.id);
    };

    this.playPrevSong = function () {
        let activeList = this.getActivePlaylist();

        if (activeList.length === 0) {
            if (totalCount === 0 || !cachedAllSongs || cachedAllSongs.length === 0) {
                let demos = (typeof DemoTracks !== 'undefined' && DemoTracks.getTracks) ? DemoTracks.getTracks() : [];
                if (!demos || demos.length === 0) return Promise.resolve();
                currentIndex = (currentIndex - 1 + demos.length) % demos.length;
                this.playDemoTrack(currentIndex);
                return Promise.resolve();
            }
            activeList = cachedAllSongs;
        }

        if (activeList.length === 0) return Promise.resolve();

        let isShuffled = Util.getCookie("shuffle") === "true";
        let previousTrackId = currentPlayingId;
        let prevSong = null;

        if (isShuffled) {
            if (!onlyFavorites && !searchQuery) {
                if (order.length !== cachedAllSongs.length) {
                    totalCount = cachedAllSongs.length;
                    applyShuffle();
                }
                let currentSongIdx = cachedAllSongs.findIndex(s => s.id === currentPlayingId);
                let posInOrder = (currentSongIdx !== -1) ? order.indexOf(currentSongIdx) : currentIndex;
                let prevPos = (posInOrder <= 0) ? order.length - 1 : posInOrder - 1;
                currentIndex = prevPos;
                let prevSongIdx = order[currentIndex];
                prevSong = cachedAllSongs[prevSongIdx % cachedAllSongs.length];
            } else {
                let currentIdxInList = activeList.findIndex(s => s.id === currentPlayingId);
                let randomIdx = Math.floor(Math.random() * (activeList.length - 1));
                if (currentIdxInList !== -1 && randomIdx >= currentIdxInList) {
                    randomIdx++;
                }
                prevSong = activeList[randomIdx % activeList.length];
            }
        } else {
            let currentIdxInList = activeList.findIndex(s => s.id === currentPlayingId);
            let prevIdx = 0;
            if (currentIdxInList !== -1) {
                prevIdx = (currentIdxInList <= 0) ? activeList.length - 1 : currentIdxInList - 1;
            } else {
                prevIdx = (currentIndex - 1 + activeList.length) % activeList.length;
            }
            prevSong = activeList[prevIdx];
        }

        if (!prevSong) return Promise.resolve();

        this.syncVaultPageToTrack(prevSong.id, previousTrackId);
        return this.handlePlay(prevSong.id);
    };

    this.toggleShuffle = function () {
        let isShuffled = Util.getCookie("shuffle") === "true";
        isShuffled = !isShuffled;
        Util.setCookie("shuffle", isShuffled);
        applyShuffle();
        if (currentPlayingId !== null) {
            this.syncCurrentIndexToId(currentPlayingId);
        }

        let shuffleBtn = document.getElementById("shuffle");
        if (shuffleBtn) {
            shuffleBtn.classList.toggle("active", isShuffled);
            shuffleBtn.setAttribute("title", isShuffled ? "Modo Aleatorio: Activado (Mezclando canciones)" : "Modo Aleatorio: Desactivado (En orden)");
        }

        if (typeof GuiWrapper !== 'undefined' && GuiWrapper.showToast) {
            GuiWrapper.showToast(isShuffled ? "Modo Aleatorio: Activado 🔀" : "Modo Aleatorio: Desactivado ➡️", "fa-shuffle");
        }
    };

    let applyShuffle = function () {
        let isShuffled = Util.getCookie("shuffle") === "true";
        order = Util.range(totalCount);
        if (isShuffled) {
            Util.shuffle(order);
        }
        let shuffleBtn = document.getElementById("shuffle");
        if (shuffleBtn) {
            shuffleBtn.classList.toggle("active", isShuffled);
            shuffleBtn.setAttribute("title", isShuffled ? "Modo Aleatorio: Activado (Mezclando canciones)" : "Modo Aleatorio: Desactivado (En orden)");
        }
    };

    function escapeHtml(str) {
        if (!str) return '';
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    let currentSelectedScope = (typeof localStorage !== "undefined" && localStorage.getItem("tn_scan_scope")) || "music";

    this.getScanScope = function () {
        return currentSelectedScope;
    };

    this.updateScopeButtonLabel = function () {
        let labelEl = document.getElementById("current-scan-scope-label");
        if (!labelEl) return;
        let labels = {
            'music': 'Música',
            'user': 'Mis Carpetas',
            'all': 'Todo el PC',
            'custom': 'Carpeta'
        };
        labelEl.textContent = labels[currentSelectedScope] || 'Música';
    };

    this.showScanScopeModal = function () {
        let modal = document.getElementById("scan-scope-modal");
        if (!modal) return;
        this.selectScopeCard(currentSelectedScope, false);
        modal.style.display = "flex";
        requestAnimationFrame(() => {
            modal.classList.add("show");
        });
        if (typeof SoundEffects !== "undefined") SoundEffects.playModalOpen();
    };

    this.closeScanScopeModal = function () {
        let modal = document.getElementById("scan-scope-modal");
        if (modal) {
            modal.classList.remove("show");
            setTimeout(() => {
                if (!modal.classList.contains("show")) {
                    modal.style.display = "none";
                }
            }, 250);
            if (typeof SoundEffects !== "undefined") SoundEffects.playModalClose();
        }
    };

    this.selectScopeCard = function (scope, autoAction = true) {
        currentSelectedScope = scope;
        try { localStorage.setItem("tn_scan_scope", scope); } catch (e) {}
        this.updateScopeButtonLabel();

        // Actualizar estado activo en la interfaz
        document.querySelectorAll(".scan-scope-card").forEach(c => {
            c.classList.toggle("active", c.getAttribute("data-scope") === scope);
        });

        if (autoAction) {
            this.closeScanScopeModal();
            if (scope === 'custom') {
                this.pickAndScanFolder();
            } else {
                this.scanPCMusic(null, false, scope);
            }
        }
    };

    this.confirmAndStartScan = function () {
        this.closeScanScopeModal();
        if (currentSelectedScope === 'custom') {
            this.pickAndScanFolder();
        } else {
            this.scanPCMusic(null, false, currentSelectedScope);
        }
    };

    /**
     * Escaneo y sincronización automática de música de PC (Desktop Native)
     * Soporta ámbito: 'music' (carpeta Música), 'user' (Descargas, Escritorio, Música...), 'all' (Todo el PC / Unidades) o carpeta fija
     */
    this.scanPCMusic = async function (folderPath = null, isInitialAutoScan = false, scopeOverride = null) {
        if (typeof window.electronAPI === "undefined" || !window.electronAPI.isDesktop) {
            if (typeof GuiWrapper !== "undefined" && GuiWrapper.showToast) {
                GuiWrapper.showToast("El escaneo automático de PC está disponible en la versión de Escritorio.", "fa-desktop");
            }
            return;
        }

        let scope = scopeOverride || (folderPath ? 'custom' : currentSelectedScope);
        let targetDir = folderPath;

        let scopeLabels = {
            'music': 'Carpeta Música',
            'user': 'Mis Carpetas (Música, Descargas, Escritorio...)',
            'all': 'Todo el Dispositivo (Todo el PC)',
            'custom': targetDir || 'Carpeta Personalizada'
        };
        let scopeName = scopeLabels[scope] || 'tu PC';

        if (typeof GuiWrapper !== "undefined" && GuiWrapper.showToast) {
            GuiWrapper.showToast(`Buscando música en ${scopeName}... 🔍`, "fa-magnifying-glass");
        }

        let batchCard = document.getElementById("batch-import-card");
        let batchTitle = document.getElementById("batch-import-title");
        let batchCount = document.getElementById("batch-import-count");
        let batchCurrent = document.getElementById("batch-import-current-track");
        let batchPct = document.getElementById("batch-import-pct");
        let batchBar = document.getElementById("batch-import-bar");

        if (batchCard && !isInitialAutoScan) {
            batchCard.style.display = "block";
            if (batchTitle) batchTitle.innerHTML = `<i class="fa-solid fa-magnifying-glass fa-bounce"></i> ESCANEANDO: ${scopeName.toUpperCase()}...`;
            if (batchCount) batchCount.textContent = "Buscando pistas...";
            if (batchCurrent) batchCurrent.textContent = "Examinando archivos de audio...";
            if (batchPct) batchPct.textContent = "0%";
            if (batchBar) batchBar.style.width = "30%";
        }

        try {
            let res = await window.electronAPI.scanMusicFolder({ folderPath: targetDir, scope: scope });
            if (!res || !res.success || !res.songs || res.songs.length === 0) {
                if (batchCard) batchCard.style.display = "none";
                if (!isInitialAutoScan && typeof GuiWrapper !== "undefined" && GuiWrapper.showToast) {
                    GuiWrapper.showToast(`No se encontraron pistas de audio en ${scopeName}.`, "fa-circle-info");
                }
                return;
            }

            let foundSongs = res.songs;
            if (batchCount) batchCount.textContent = `${foundSongs.length} pistas encontradas`;
            if (batchBar) batchBar.style.width = "75%";
            if (batchPct) batchPct.textContent = "75%";

            let existing = await db.id3.toArray();
            let existingPathMap = new Map();
            let existingTitleMap = new Map();
            existing.forEach(r => {
                if (r.path) existingPathMap.set(r.path.toLowerCase().replace(/\\/g, '/'), r);
                if (r.title) existingTitleMap.set(r.title.toLowerCase().trim(), r);
                if (r.audio && r.audio.name) {
                    let aName = r.audio.name.toLowerCase().trim();
                    existingTitleMap.set(aName, r);
                    existingTitleMap.set(aName.replace(/\.[^/.]+$/, ""), r);
                }
            });

            let newSongs = [];
            let updatedExisting = 0;

            for (let s of foundSongs) {
                let normPath = (s.fullPath || "").toLowerCase().replace(/\\/g, '/');

                // 1. TÍTULO Y ARTISTA REALES: Priorizar tags ID3 leídos del archivo
                let finalTitle = (s.title && s.title.trim().length > 0) ? s.title.trim() : null;
                let finalArtist = (s.artist && s.artist.trim().length > 0) ? s.artist.trim() : null;

                // Si no hay tag ID3, limpiar nombre del archivo
                if (!finalTitle || !finalArtist) {
                    let cleanName = (s.nameWithoutExt || "")
                        .replace(/\[[^\]]*\]/g, "")
                        .replace(/\((?:Official|Audio|Video|Lyrics|Lyric Video|Remix|Español|MP3|320K|160K)[^)]*\)/gi, "")
                        .replace(/\(MP3_\w+\)/gi, "")
                        .replace(/_\d{6}/g, "")
                        .trim();

                    if (cleanName.includes(" - ")) {
                        let parts = cleanName.split(" - ");
                        if (!finalArtist) finalArtist = parts[0].trim();
                        if (!finalTitle) finalTitle = parts.slice(1).join(" - ").trim();
                    } else if (cleanName.includes("-")) {
                        let parts = cleanName.split("-");
                        if (!finalArtist) finalArtist = parts[0].trim();
                        if (!finalTitle) finalTitle = parts.slice(1).join("-").trim();
                    } else {
                        if (!finalTitle) finalTitle = cleanName;
                        if (!finalArtist) finalArtist = "Artista Desconocido";
                    }
                }

                if (!finalTitle) finalTitle = s.nameWithoutExt || "Pista de Audio";
                if (!finalArtist) finalArtist = "Artista Desconocido";

                // 2. CARÁTULA REAL: si viene del archivo de audio, usarla; si no, generar disco procedimental
                let cover = s.cover;
                let hasEmbeddedCover = !!cover;
                if (!cover) {
                    cover = Database.generateProceduralCover(finalTitle, finalArtist);
                }

                let existingRecord = existingPathMap.get(normPath)
                    || existingTitleMap.get((finalTitle || "").toLowerCase().trim())
                    || existingTitleMap.get((s.nameWithoutExt || "").toLowerCase().trim())
                    || existingTitleMap.get((s.fileName || "").toLowerCase().trim());

                if (existingRecord) {
                    // ACTUALIZAR la pista existente con los metadatos y carátula reales leídos de la PC
                    let patch = {};
                    let needsUpdate = false;
                    if (!existingRecord.path && s.fullPath) {
                        patch.path = s.fullPath;
                        patch.isLocalPC = true;
                        needsUpdate = true;
                    }
                    if (s.title && s.title.trim() && s.title.trim() !== existingRecord.title) {
                        patch.title = s.title.trim();
                        needsUpdate = true;
                    }
                    if (s.artist && s.artist.trim() && (s.artist.trim() !== existingRecord.artist || existingRecord.artist === "Artista Desconocido" || existingRecord.artist === "Unknown Artist")) {
                        patch.artist = s.artist.trim();
                        needsUpdate = true;
                    }
                    if (s.cover && (!existingRecord.hasEmbeddedCover || existingRecord.img !== s.cover || !existingRecord.img || existingRecord.img.includes('art_ph.png'))) {
                        patch.img = s.cover;
                        patch.hasEmbeddedCover = true;
                        needsUpdate = true;
                    }
                    if (s.duration && s.duration !== "--:--" && (!existingRecord.duration || existingRecord.duration === "--:--")) {
                        patch.duration = s.duration;
                        needsUpdate = true;
                    }
                    if (needsUpdate) {
                        await db.id3.update(existingRecord.id, patch);
                        updatedExisting++;
                        if (currentPlayingId === existingRecord.id) {
                            let updatedTitle = patch.title || existingRecord.title;
                            let updatedArtist = patch.artist || existingRecord.artist;
                            let updatedCover = patch.img || existingRecord.img;
                            GuiWrapper.setTitle(updatedArtist, updatedTitle, updatedCover);
                            Background.setSongCover(updatedCover);
                            if (typeof Emblem !== 'undefined') Emblem.setCoverArt(updatedCover);
                            if (typeof ThemePresets !== 'undefined') ThemePresets.applySongCoverPalette(updatedCover);
                        }
                    }
                } else {
                    newSongs.push({
                        artist: finalArtist,
                        title: finalTitle,
                        duration: s.duration || "--:--",
                        img: cover,
                        hasEmbeddedCover,
                        path: s.fullPath,
                        size: s.size,
                        isLocalPC: true
                    });
                }
            }

            console.log(`[Database.scanPCMusic] scope: ${scope}, found: ${foundSongs.length}, updated: ${updatedExisting}, new: ${newSongs.length}`);

            let previousCount = totalCount;
            if (newSongs.length > 0) {
                await db.id3.bulkAdd(newSongs);
                totalCount = await db.id3.count();
                applyShuffle();
            }

            if (updatedExisting > 0 || newSongs.length > 0) {
                cachedAllSongs = null;
                Database.refreshView(true);
            }

            if (previousCount === 0 && totalCount > 0) {
                Database.loadSongAtIndex(0, false).catch(() => {});
            }

            if (batchCard) {
                if (batchBar) batchBar.style.width = "100%";
                if (batchPct) batchPct.textContent = "100%";
                setTimeout(() => {
                    batchCard.style.display = "none";
                }, 800);
            }

            if (typeof GuiWrapper !== "undefined" && GuiWrapper.showToast) {
                if (newSongs.length > 0) {
                    GuiWrapper.showToast(`¡${newSongs.length} pistas nuevas agregadas a la Vault! Total: ${totalCount} ⚡🔥`, "fa-bolt");
                } else if (updatedExisting > 0) {
                    GuiWrapper.showToast(`¡Metadatos y carátulas sincronizadas! (${updatedExisting} pistas) 🎨`, "fa-rotate");
                } else {
                    GuiWrapper.showToast(`¡Tus ${foundSongs.length} pistas en ${scopeName} están al día! 🎉`, "fa-circle-check");
                }
            }
            if (typeof SoundEffects !== "undefined" && SoundEffects.playSuccess) {
                SoundEffects.playSuccess();
            }
        } catch (err) {
            if (batchCard) batchCard.style.display = "none";
            console.error("Error scanning PC music:", err);
            if (typeof GuiWrapper !== "undefined" && GuiWrapper.showToast) {
                GuiWrapper.showToast("Error al escanear música del equipo", "fa-triangle-exclamation");
            }
        }
    };

    /**
     * Sincronizador de carátulas reales embebidas para pistas guardadas en Dexie
     * Procesa en lotes paralelos de 8 sin bloquear la interfaz ni saturar la base de datos
     */
    this.syncEmbeddedCovers = async function () {
        if (!db || typeof window.electronAPI === "undefined" || !window.electronAPI.getAudioCover) return;
        try {
            let tracks = await db.id3.toArray();
            let tracksNeedingCover = tracks.filter(t => !t.hasEmbeddedCover && !t.coverChecked);
            if (tracksNeedingCover.length === 0) return;

            let updated = 0;
            const batchSize = 8;
            for (let i = 0; i < tracksNeedingCover.length; i += batchSize) {
                const chunk = tracksNeedingCover.slice(i, i + batchSize);
                const results = await Promise.all(chunk.map(async (track) => {
                    try {
                        let targetPath = track.path || (track.audio && track.audio.path);
                        if (!targetPath) return { id: track.id, coverChecked: true };

                        let realCover = await window.electronAPI.getAudioCover(targetPath);
                        let realMeta = (window.electronAPI.getAudioMetadata) ? await window.electronAPI.getAudioMetadata(targetPath) : null;

                        if (realCover) {
                            let patch = { img: realCover, hasEmbeddedCover: true };
                            if (!track.path && targetPath) {
                                patch.path = targetPath;
                                patch.isLocalPC = true;
                            }
                            if (realMeta && realMeta.artist && (!track.artist || track.artist === 'Artista Desconocido' || track.artist === 'Unknown Artist')) {
                                patch.artist = realMeta.artist;
                            }
                            return { id: track.id, patch };
                        } else {
                            return { id: track.id, patch: { coverChecked: true } };
                        }
                    } catch (e) {
                        return null;
                    }
                }));

                for (let res of results) {
                    if (res && res.patch) {
                        await db.id3.update(res.id, res.patch).catch(() => {});
                        if (res.patch.hasEmbeddedCover) {
                            updated++;
                            if (currentPlayingId === res.id) {
                                let curCover = res.patch.img;
                                let curArtist = res.patch.artist || null;
                                GuiWrapper.setTitle(curArtist, null, curCover);
                                Background.setSongCover(curCover);
                                if (typeof Emblem !== 'undefined') Emblem.setCoverArt(curCover);
                                if (typeof ThemePresets !== 'undefined') ThemePresets.applySongCoverPalette(curCover);
                            }
                        }
                    }
                }
                // Pausa breve entre lotes para mantener el renderizado fluido a 60/120 FPS
                await new Promise(r => setTimeout(r, 16));
            }

            if (updated > 0) {
                console.log(`[Database] ¡Sincronizadas ${updated} carátulas reales de las canciones! 🎨`);
                cachedAllSongs = null;
                this.refreshView(true);
            }
        } catch (err) {
            console.warn("Cover sync notice:", err);
        }
    };

    this.pickAndScanFolder = async function () {
        if (typeof window.electronAPI !== "undefined" && window.electronAPI && window.electronAPI.selectMusicFolder) {
            let folder = await window.electronAPI.selectMusicFolder();
            if (folder) {
                this.scanPCMusic(folder, false);
            }
        } else {
            let folderInput = document.getElementById("folderSelector");
            if (folderInput) folderInput.click();
        }
    };

};
