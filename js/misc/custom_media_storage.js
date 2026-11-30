// Custom Media Storage via IndexedDB (Blob persistence for Images, GIFs and Videos)
let CustomMediaStorage = new function() {

    const DB_NAME = "TrapNationMediaDB";
    const DB_VERSION = 1;
    const STORE_NAME = "mediaStore";
    let dbInstance = null;

    let activeObjectUrls = {
        custom_background: null,
        custom_emblem: null
    };

    let openDb = function() {
        return new Promise((resolve, reject) => {
            if (dbInstance) return resolve(dbInstance);

            let request = indexedDB.open(DB_NAME, DB_VERSION);

            request.onupgradeneeded = function(event) {
                let db = event.target.result;
                if (!db.objectStoreNames.contains(STORE_NAME)) {
                    db.createObjectStore(STORE_NAME, { keyPath: "key" });
                }
            };

            request.onsuccess = function(event) {
                dbInstance = event.target.result;
                resolve(dbInstance);
            };

            request.onerror = function(event) {
                console.error("[CustomMediaStorage] Error opening IndexedDB:", event.target.error);
                reject(event.target.error);
            };
        });
    };

    this.saveMedia = async function(key, fileOrBlob, metadata = {}) {
        try {
            let db = await openDb();
            return new Promise((resolve, reject) => {
                let transaction = db.transaction([STORE_NAME], "readwrite");
                let store = transaction.objectStore(STORE_NAME);

                let record = {
                    key: key,
                    blob: fileOrBlob,
                    name: metadata.name || fileOrBlob.name || "custom_media",
                    type: metadata.type || fileOrBlob.type || "application/octet-stream",
                    isVideo: !!(metadata.isVideo || (fileOrBlob.type && fileOrBlob.type.startsWith("video/"))),
                    updatedAt: Date.now()
                };

                let putReq = store.put(record);

                putReq.onsuccess = function() {
                    // Actualizar URL en memoria
                    if (activeObjectUrls[key]) {
                        URL.revokeObjectURL(activeObjectUrls[key]);
                    }
                    activeObjectUrls[key] = URL.createObjectURL(fileOrBlob);
                    resolve({
                        record: record,
                        url: activeObjectUrls[key]
                    });
                };

                putReq.onerror = function(e) {
                    console.error("[CustomMediaStorage] Error saving media:", e.target.error);
                    reject(e.target.error);
                };
            });
        } catch (err) {
            console.error("[CustomMediaStorage] Save error:", err);
            throw err;
        }
    };

    this.getMedia = async function(key) {
        try {
            let db = await openDb();
            return new Promise((resolve, reject) => {
                let transaction = db.transaction([STORE_NAME], "readonly");
                let store = transaction.objectStore(STORE_NAME);
                let getReq = store.get(key);

                getReq.onsuccess = function() {
                    let record = getReq.result;
                    if (record && record.blob) {
                        if (!activeObjectUrls[key]) {
                            activeObjectUrls[key] = URL.createObjectURL(record.blob);
                        }
                        resolve({
                            record: record,
                            url: activeObjectUrls[key]
                        });
                    } else {
                        resolve(null);
                    }
                };

                getReq.onerror = function(e) {
                    console.error("[CustomMediaStorage] Error reading media:", e.target.error);
                    reject(e.target.error);
                };
            });
        } catch (err) {
            console.error("[CustomMediaStorage] Get error:", err);
            return null;
        }
    };

    this.deleteMedia = async function(key) {
        try {
            let db = await openDb();
            return new Promise((resolve, reject) => {
                let transaction = db.transaction([STORE_NAME], "readwrite");
                let store = transaction.objectStore(STORE_NAME);
                let delReq = store.delete(key);

                delReq.onsuccess = function() {
                    if (activeObjectUrls[key]) {
                        URL.revokeObjectURL(activeObjectUrls[key]);
                        activeObjectUrls[key] = null;
                    }
                    resolve(true);
                };

                delReq.onerror = function(e) {
                    console.error("[CustomMediaStorage] Error deleting media:", e.target.error);
                    reject(e.target.error);
                };
            });
        } catch (err) {
            console.error("[CustomMediaStorage] Delete error:", err);
            return false;
        }
    };

    this.getActiveUrl = function(key) {
        return activeObjectUrls[key] || null;
    };

    this.revokeActiveUrl = function(key) {
        if (activeObjectUrls[key]) {
            URL.revokeObjectURL(activeObjectUrls[key]);
            activeObjectUrls[key] = null;
        }
    };
};
