const fs = require('fs');
const path = require('path');

function extractEmbeddedCover(filePath) {
    if (!fs.existsSync(filePath)) return null;

    try {
        const ext = path.extname(filePath).toLowerCase();
        const stat = fs.statSync(filePath);
        if (stat.size < 512) return null;

        const fd = fs.openSync(filePath, 'r');

        // 1. MP3 / WAV with ID3v2
        const header = Buffer.alloc(10);
        fs.readSync(fd, header, 0, 10, 0);

        if (header.slice(0, 3).toString('ascii') === 'ID3') {
            const version = header[3];
            const tagSize = ((header[6] & 0x7F) << 21) |
                            ((header[7] & 0x7F) << 14) |
                            ((header[8] & 0x7F) << 7)  |
                            (header[9] & 0x7F);

            const readSize = Math.min(tagSize, 8 * 1024 * 1024);
            const tagBuf = Buffer.alloc(readSize);
            fs.readSync(fd, tagBuf, 0, readSize, 10);
            fs.closeSync(fd);

            let pos = 0;
            while (pos < tagBuf.length - 10) {
                const frameId = tagBuf.slice(pos, pos + 4).toString('ascii');
                if (frameId === 'APIC') {
                    let frameSize;
                    if (version === 4) {
                        frameSize = ((tagBuf[pos + 4] & 0x7F) << 21) |
                                    ((tagBuf[pos + 5] & 0x7F) << 14) |
                                    ((tagBuf[pos + 6] & 0x7F) << 7)  |
                                    (tagBuf[pos + 7] & 0x7F);
                    } else {
                        frameSize = tagBuf.readUInt32BE(pos + 4);
                    }
                    if (frameSize <= 0 || pos + 10 + frameSize > tagBuf.length) break;

                    const frameData = tagBuf.slice(pos + 10, pos + 10 + frameSize);

                    // Direct search for JPEG/PNG/WEBP magic bytes in APIC frame
                    let imgStart = -1;
                    let finalMime = 'image/jpeg';
                    for (let j = 1; j < frameData.length - 4; j++) {
                        if (frameData[j] === 0xFF && frameData[j+1] === 0xD8 && frameData[j+2] === 0xFF) {
                            imgStart = j;
                            finalMime = 'image/jpeg';
                            break;
                        }
                        if (frameData[j] === 0x89 && frameData[j+1] === 0x50 && frameData[j+2] === 0x4E && frameData[j+3] === 0x47) {
                            imgStart = j;
                            finalMime = 'image/png';
                            break;
                        }
                    }

                    if (imgStart !== -1) {
                        const imgData = frameData.slice(imgStart);
                        if (imgData.length > 64) {
                            return `data:${finalMime};base64,${imgData.toString('base64')}`;
                        }
                    }
                } else if (frameId === 'PIC' && version === 2) {
                    const frameSize = (tagBuf[pos + 3] << 16) | (tagBuf[pos + 4] << 8) | tagBuf[pos + 5];
                    if (frameSize > 0 && pos + 6 + frameSize <= tagBuf.length) {
                        const frameData = tagBuf.slice(pos + 6, pos + 6 + frameSize);
                        let p = 1;
                        let fmt = frameData.slice(p, p + 3).toString('ascii').toLowerCase();
                        p += 3;
                        p++; // pic type
                        let descEnd = frameData.indexOf(0, p);
                        if (descEnd !== -1) p = descEnd + 1;
                        const imgData = frameData.slice(p);
                        let finalMime = fmt === 'png' ? 'image/png' : 'image/jpeg';
                        return `data:${finalMime};base64,${imgData.toString('base64')}`;
                    }
                }
                pos++;
            }
        }
        // 2. FLAC check
        else if (header.slice(0, 4).toString('ascii') === 'fLaC') {
            let offset = 4;
            let isLast = false;
            while (!isLast && offset < Math.min(stat.size, 8 * 1024 * 1024)) {
                const bHeader = Buffer.alloc(4);
                fs.readSync(fd, bHeader, 0, 4, offset);
                isLast = (bHeader[0] & 0x80) !== 0;
                const bType = bHeader[0] & 0x7F;
                const bLength = (bHeader[1] << 16) | (bHeader[2] << 8) | bHeader[3];
                offset += 4;

                if (bType === 6) { // METADATA_BLOCK_PICTURE
                    const picBuf = Buffer.alloc(bLength);
                    fs.readSync(fd, picBuf, 0, bLength, offset);
                    fs.closeSync(fd);

                    let p = 4; // skip type
                    const mimeLen = picBuf.readUInt32BE(p); p += 4;
                    const mime = picBuf.slice(p, p + mimeLen).toString('ascii') || 'image/jpeg'; p += mimeLen;
                    const descLen = picBuf.readUInt32BE(p); p += 4;
                    p += descLen; // skip desc
                    p += 16; // skip width, height, depth, colors
                    const dataLen = picBuf.readUInt32BE(p); p += 4;
                    const imgData = picBuf.slice(p, p + dataLen);
                    return `data:${mime};base64,${imgData.toString('base64')}`;
                }
                offset += bLength;
            }
            fs.closeSync(fd);
        }
        // 3. M4A / MP4 check
        else if (ext === '.m4a' || ext === '.mp4' || ext === '.aac') {
            const readSize = Math.min(stat.size, 6 * 1024 * 1024);
            const buf = Buffer.alloc(readSize);
            fs.readSync(fd, buf, 0, readSize, 0);
            fs.closeSync(fd);

            const covrIdx = buf.indexOf('covr');
            if (covrIdx !== -1) {
                const dataIdx = buf.indexOf('data', covrIdx);
                if (dataIdx !== -1 && dataIdx < covrIdx + 30) {
                    const dataLen = buf.readUInt32BE(dataIdx - 4);
                    const typeFlag = buf.readUInt32BE(dataIdx + 4);
                    const mime = (typeFlag === 14) ? 'image/png' : 'image/jpeg';
                    const imgData = buf.slice(dataIdx + 12, dataIdx - 4 + dataLen);
                    if (imgData.length > 64) {
                        return `data:${mime};base64,${imgData.toString('base64')}`;
                    }
                }
            }
        } else {
            fs.closeSync(fd);
        }
    } catch (e) {}

    // 4. Folder image check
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
                    return `data:${mime};base64,${buf.toString('base64')}`;
                }
            }
        }
    } catch (e) {}

    return null;
}

module.exports = { extractEmbeddedCover };
