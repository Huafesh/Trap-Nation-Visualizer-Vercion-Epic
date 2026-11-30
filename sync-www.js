const fs = require('fs');
const path = require('path');

const root = __dirname;
const www = path.join(root, 'www');

if (!fs.existsSync(www)) {
    fs.mkdirSync(www, { recursive: true });
}

// Archivos que pertenecen SOLO a www/ (versión Android).
// sync-www.js nunca los sobreescribirá aunque la raíz tenga un archivo con el mismo nombre.
const PROTECTED_WWW_FILES = new Set([
    path.resolve(www, 'index.html'),
    path.resolve(www, 'js', 'misc', 'config-mobile.js'),
    path.resolve(www, 'css', 'mobile-overrides.css'),
]);

const copyList = [
    'index.html',
    'manifest.json',
    'Huafesh.ico',
    'css',
    'js',
    'img',
    'songs'
];

function copyRecursive(src, dest) {
    if (!fs.existsSync(src)) return;
    const stats = fs.statSync(src);
    if (stats.isDirectory()) {
        if (!fs.existsSync(dest)) {
            fs.mkdirSync(dest, { recursive: true });
        }
        for (const child of fs.readdirSync(src)) {
            copyRecursive(path.join(src, child), path.join(dest, child));
        }
    } else {
        // Saltar archivos protegidos de la versión mobile
        const destAbs = path.resolve(dest);
        if (PROTECTED_WWW_FILES.has(destAbs)) {
            console.log(`  [skip] ${path.relative(www, destAbs)} (archivo exclusivo mobile)`);
            return;
        }
        fs.copyFileSync(src, dest);
    }
}

console.log('Sincronizando assets PC → www/ (preservando archivos mobile)...');
for (const item of copyList) {
    const srcPath = path.join(root, item);
    const destPath = path.join(www, item);
    copyRecursive(srcPath, destPath);
}

console.log('✓ www/ lista para Capacitor Android build.');

