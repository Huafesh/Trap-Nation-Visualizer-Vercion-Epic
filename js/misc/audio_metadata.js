const fs = require('fs');
const path = require('path');

function decodeText(buf, encoding) {
    if (!buf || buf.length === 0) return '';
    try {
        if (encoding === 1) {
            if (buf.length >= 2 && buf[0] === 0xFE && buf[1] === 0xFF) {
                const swapped = Buffer.alloc(buf.length - 2);
                for (let i = 2; i < buf.length - 1; i += 2) {
                    swapped[i - 2] = buf[i + 1];
                    swapped[i - 1] = buf[i];
                }
                return swapped.toString('utf16le').replace(/\0.*$/, '').trim();
            } else if (buf.length >= 2 && buf[0] === 0xFF && buf[1] === 0xFE) {
                return buf.slice(2).toString('utf16le').replace(/\0.*$/, '').trim();
            } else {
                return buf.toString('utf16le').replace(/\0.*$/, '').trim();
            }
        } else if (encoding === 2) {
            const swapped = Buffer.alloc(buf.length);
            for (let i = 0; i < buf.length - 1; i += 2) {
                swapped[i] = buf[i + 1];
                swapped[i + 1] = buf[i];
            }
            return swapped.toString('utf16le').replace(/\0.*$/, '').trim();
        } else if (encoding === 3) {
            return buf.toString('utf8').replace(/\0.*$/, '').trim();
        } else {
            let raw = buf.toString('utf8').replace(/\0.*$/, '').trim();
            if (raw.includes('\uFFFD')) {
                return buf.toString('latin1').replace(/\0.*$/, '').trim();
            }
            return raw || buf.toString('latin1').replace(/\0.*$/, '').trim();
        }
    } catch (e) {
        return '';
    }
}

function parseAudioMetadata(filePath) {
    let result = {
        title: null,
        artist: null,
        album: null,
        cover: null,
        duration: null
    };

    if (!fs.existsSync(filePath)) return result;

    try {
        const stat = fs.statSync(filePath);
        if (stat.size < 256) return result;

        const fd = fs.openSync(filePath, 'r');
        const header = Buffer.alloc(10);
        fs.readSync(fd, header, 0, 10, 0);

        // 1. ID3v2 Parser (MP3, WAV, AIFF)
        if (header.slice(0, 3).toString('ascii') === 'ID3') {
            const version = header[3];
            const tagSize = ((header[6] & 0x7F) << 21) |
                            ((header[7] & 0x7F) << 14) |
                            ((header[8] & 0x7F) << 7)  |
                            (header[9] & 0x7F);

            const readSize = Math.min(tagSize, 8 * 1024 * 1024);
            const tagBuf = Buffer.alloc(readSize);
            fs.readSync(fd, tagBuf, 0, readSize, 10);

            let pos = 0;
            while (pos < tagBuf.length - 10) {
                const frameId = tagBuf.slice(pos, pos + 4).toString('ascii');
                if (!/^[A-Z0-9]{3,4}$/.test(frameId)) {
                    pos++;
                    continue;
                }

                let frameSize = 0;
                if (version === 4) {
                    frameSize = ((tagBuf[pos + 4] & 0x7F) << 21) |
                                ((tagBuf[pos + 5] & 0x7F) << 14) |
                                ((tagBuf[pos + 6] & 0x7F) << 7)  |
                                (tagBuf[pos + 7] & 0x7F);
                } else if (version === 3) {
                    frameSize = tagBuf.readUInt32BE(pos + 4);
                } else if (version === 2) {
                    // ID3v2.2 uses 3-char IDs and 3-byte size
                    frameSize = (tagBuf[pos + 3] << 16) | (tagBuf[pos + 4] << 8) | tagBuf[pos + 5];
                }

                const headerLen = (version === 2) ? 6 : 10;
                if (frameSize <= 0 || pos + headerLen + frameSize > tagBuf.length) {
                    pos += 4;
                    continue;
                }

                const frameData = tagBuf.slice(pos + headerLen, pos + headerLen + frameSize);

                if (frameId === 'TIT2' || frameId === 'TT2') {
                    result.title = decodeText(frameData.slice(1), frameData[0]);
                } else if (frameId === 'TPE1' || frameId === 'TP1' || frameId === 'TPE2') {
                    if (!result.artist) result.artist = decodeText(frameData.slice(1), frameData[0]);
                } else if (frameId === 'TALB' || frameId === 'TAL') {
                    result.album = decodeText(frameData.slice(1), frameData[0]);
                } else if (frameId === 'TLEN' || frameId === 'TLE') {
                    let raw = decodeText(frameData.slice(1), frameData[0]);
                    let ms = parseInt(raw, 10);
                    if (!isNaN(ms) && ms > 0) {
                        let sec = Math.round(ms / 1000);
                        let m = Math.floor(sec / 60);
                        let s = String(sec % 60).padStart(2, '0');
                        result.duration = `${m}:${s}`;
                    }
                } else if (frameId === 'APIC' || frameId === 'PIC') {
                    if (!result.cover) {
                        let imgStart = -1;
                        let finalMime = 'image/jpeg';
                        for (let j = 1; j < frameData.length - 4; j++) {
                            if (frameData[j] === 0xFF && frameData[j + 1] === 0xD8 && frameData[j + 2] === 0xFF) {
                                imgStart = j;
                                finalMime = 'image/jpeg';
                                break;
                            }
                            if (frameData[j] === 0x89 && frameData[j + 1] === 0x50 && frameData[j + 2] === 0x4E && frameData[j + 3] === 0x47) {
                                imgStart = j;
                                finalMime = 'image/png';
                                break;
                            }
                        }
                        if (imgStart !== -1) {
                            const imgData = frameData.slice(imgStart);
                            if (imgData.length > 64) {
                                result.cover = `data:${finalMime};base64,${imgData.toString('base64')}`;
                            }
                        }
                    }
                }

                pos += headerLen + frameSize;
            }
        }

        // 2. Fallback to ID3v1 at the end of the file if title or artist are missing
        if ((!result.title || !result.artist) && stat.size > 128) {
            const v1Buf = Buffer.alloc(128);
            fs.readSync(fd, v1Buf, 0, 128, stat.size - 128);
            if (v1Buf.slice(0, 3).toString('ascii') === 'TAG') {
                if (!result.title) result.title = v1Buf.slice(3, 33).toString('latin1').replace(/\0.*$/, '').trim();
                if (!result.artist) result.artist = v1Buf.slice(33, 63).toString('latin1').replace(/\0.*$/, '').trim();
                if (!result.album) result.album = v1Buf.slice(63, 93).toString('latin1').replace(/\0.*$/, '').trim();
            }
        }

        // 3. FLAC Parser
        if (header.slice(0, 4).toString('ascii') === 'fLaC') {
            let offset = 4;
            let isLast = false;
            while (!isLast && offset < Math.min(stat.size, 8 * 1024 * 1024)) {
                const bHeader = Buffer.alloc(4);
                fs.readSync(fd, bHeader, 0, 4, offset);
                isLast = (bHeader[0] & 0x80) !== 0;
                const bType = bHeader[0] & 0x7F;
                const bLength = (bHeader[1] << 16) | (bHeader[2] << 8) | bHeader[3];
                offset += 4;

                if (bType === 4) { // VORBIS_COMMENT
                    const commentBuf = Buffer.alloc(bLength);
                    fs.readSync(fd, commentBuf, 0, bLength, offset);
                    let p = 0;
                    const vendorLen = commentBuf.readUInt32LE(p); p += 4 + vendorLen;
                    const numComments = commentBuf.readUInt32LE(p); p += 4;
                    for (let c = 0; c < numComments; c++) {
                        if (p >= commentBuf.length - 4) break;
                        const cLen = commentBuf.readUInt32LE(p); p += 4;
                        if (p + cLen > commentBuf.length) break;
                        const str = commentBuf.slice(p, p + cLen).toString('utf8');
                        p += cLen;
                        const eqIdx = str.indexOf('=');
                        if (eqIdx !== -1) {
                            const key = str.slice(0, eqIdx).toUpperCase();
                            const val = str.slice(eqIdx + 1).trim();
                            if (key === 'TITLE' && !result.title) result.title = val;
                            else if (key === 'ARTIST' && !result.artist) result.artist = val;
                            else if (key === 'ALBUM' && !result.album) result.album = val;
                        }
                    }
                } else if (bType === 6) { // METADATA_BLOCK_PICTURE
                    const picBuf = Buffer.alloc(bLength);
                    fs.readSync(fd, picBuf, 0, bLength, offset);
                    let p = 4; // skip type
                    const mimeLen = picBuf.readUInt32BE(p); p += 4;
                    const mime = picBuf.slice(p, p + mimeLen).toString('ascii') || 'image/jpeg'; p += mimeLen;
                    const descLen = picBuf.readUInt32BE(p); p += 4 + descLen;
                    p += 16; // skip w, h, d, c
                    const dataLen = picBuf.readUInt32BE(p); p += 4;
                    const imgData = picBuf.slice(p, p + dataLen);
                    result.cover = `data:${mime};base64,${imgData.toString('base64')}`;
                }

                offset += bLength;
            }
        }

        fs.closeSync(fd);
    } catch (e) {}

    // 4. Folder image fallback if no embedded cover
    if (!result.cover) {
        try {
            const dir = path.dirname(filePath);
            const nameWithoutExt = path.parse(filePath).name;
            const candidates = [
                nameWithoutExt + '.jpg', nameWithoutExt + '.png', nameWithoutExt + '.jpeg',
                'cover.jpg', 'cover.png', 'folder.jpg', 'album.jpg', 'albumart.jpg', 'front.jpg'
            ];
            for (const c of candidates) {
                const full = path.join(dir, c);
                if (fs.existsSync(full)) {
                    const buf = fs.readFileSync(full);
                    if (buf.length > 64 && buf.length < 15 * 1024 * 1024) {
                        const ext = path.extname(full).toLowerCase();
                        const mime = ext === '.png' ? 'image/png' : 'image/jpeg';
                        result.cover = `data:${mime};base64,${buf.toString('base64')}`;
                        break;
                    }
                }
            }
        } catch (e) {}
    }

    return result;
}

module.exports = { parseAudioMetadata };
