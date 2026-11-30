# Trap Nation Visualizer 👻 (Modern Edition)

Un visualizador de música reactivo de alto rendimiento, moderno y estético, inspirado en la icónica marca **Trap Nation** y su red de canales (*House Nation, Chill Nation, Bass Nation, Rap Nation*).

---

## ✨ Nuevas Características Modernizadas

- 🎨 **Diseño Dark Glassmorphism 2026:**
  - Barra de reproducción flotante (*floating pill dock*) con desenfoque de fondo y resplandor dinámico.
  - Tipografía moderna (*Outfit* e *Inter* de Google Fonts) e iconos vectoriales FontAwesome 6.
  - Totalmente adaptable y fluido en **dispositivos móviles, tablets y escritorios**.

- 🎵 **Canciones Demo & Sintetizador Trap 808 Integrado:**
  - Incluye pistas de demostración listas para escuchar al abrir la web sin necesidad de subir música inmediatamente.
  - Sintetizador procedimental Web Audio que genera beats de Trap con sub-graves 808, hi-hat rolls y melodías en tiempo real sin conexión a internet.

- ⚡ **Suite Épica de Efectos de Fondo (Flow & VFX):**
  - Modos de movimiento: Bass Zoom, Parallax 3D, Cinemático, Respiración, Warp Speed 🚀 y Cyber Rave ⚡.
  - Efectos reactivos al beat: Beat Flash, Aberración Cromática (RGB Glitch), Onda de Choque en drops y Aura Neón.
  - Capas atmosféricas: Lluvia Neón 🌧️ y Polvo Cósmico ✨ en Canvas 60 FPS.

- 🌈 **Presets de Canales Nation:**
  - 🟡 **Trap Nation:** Amarillo eléctrico / Fuego naranja.
  - 🔵 **House Nation:** Azul eléctrico / Cian neón.
  - 🟢 **Chill Nation:** Verde esmeralda / Menta.
  - 🟣 **Bass Nation:** Magenta / Púrpura neón.
  - 🔴 **Rap Nation:** Rojo carmesí intenso.
  - 🌈 **Rainbow Flow:** Ciclo cromático dinámico reactivo al beat.

- 💥 **Bass Shake & Bloom:**
  - Sacudida y rebote reactivo de pantalla en los golpes y caídas intensas de bajos.
  - Espectro circular fluido renderizado en Canvas 2D con soporte para pantallas HiDPI/Retina.
  - Sistema de partículas 3D WebGL con Three.js que acelera con el ritmo de la música.

- 🔊 **Bass Booster 808 por Hardware (Web Audio API):**
  - Potenciador de sub-graves por hardware (`BiquadFilterNode` low-shelf a 110 Hz) integrado directamente en el motor de audio.
  - Modos: **OFF (Plano)**, **PUNCH (+6 dB)** y **TRAP 808 MONSTER (+12 dB)**.
  - Amplifica la pegada acústica y hace que las barras del espectro y el círculo vibren con el doble de fuerza.

- 🎬 **Estudio de Exportación de Video 4K 60FPS (Ultra Fluido / Renderizado Offline):**
  - Renderizado determinista fotograma a fotograma sin pérdida de frames ni lag, garantizando 60.000 FPS constantes con sincronización perfecta de audio.
  - Resoluciones seleccionables: **4K Ultra HD (3840×2160)**, **2K QHD (2560×1440)**, **1080p FHD** y **720p HD**.
  - Orientaciones: **16:9 Panorámico** (YouTube / PC) y **9:16 Vertical** (TikTok / Instagram Reels / YouTube Shorts).
  - Formatos: **MP4** (H.264 + AAC) y **WebM** (VP9 + Opus) con aceleración por hardware (WebCodecs API) y masterización acústica con Bass Booster 808 y EQ.
  - Panel en vivo con previsualización en miniatura, porcentaje, fotogramas procesados y tiempo restante estimado (ETA).
  - Guardado directo en PC vía Electron IPC y descarga directa en navegador.

- 🪟 **Mini-Reproductor Flotante PiP (Picture-in-Picture):**
  - Muestra el visualizador reactivo de Trap Nation flotando en una ventana siempre visible en cualquier esquina de tu pantalla de Windows mientras trabajas, juegas o programas.

- 🎧 **Controles Multimedia Nativos del Sistema (MediaSession API):**
  - Conexión directa con la ventana flotante de volumen de Windows 10/11, teclas de medios del teclado físico (Play/Pause, Next, Prev), controles de auriculares Bluetooth y barra de progreso sincronizada.

- 📂 **Biblioteca Sound Vault & Drag and Drop:**
  - Arrastra y suelta tus archivos `.mp3`, `.wav`, `.ogg`, `.flac` o imágenes directamente en cualquier lugar de la pantalla.
  - Almacenamiento local persistente mediante IndexedDB (Dexie) con discos de vinilo interactivos y ecualizador animado en vivo.

---

## ⌨️ Atajos de Teclado (Hotkeys)

| Tecla | Acción |
| :--- | :--- |
| <kbd>Espacio</kbd> / <kbd>MediaPlayPause</kbd> | Reproducir / Pausar |
| <kbd>P</kbd> | Alternar **Bass Booster 808** (*OFF → +6 dB → +12 dB*) |
| <kbd>T</kbd> | Cambiar Tema (*Trap, House, Chill, Bass, Rap, Rainbow*) |
| <kbd>R</kbd> | Alternar Repetición en Bucle |
| <kbd>MediaTrackNext</kbd> | Pista Siguiente |
| <kbd>MediaTrackPrevious</kbd> | Pista Anterior |
| <kbd>M</kbd> | Alternar Modo de Visualizador (*Flow 🔥 / Sad 🌧️ / Triángulo 🔺 / Phonk ⚡*) |
| <kbd>U</kbd> | Alternar Silencio / Quitar Silencio (*Mute / Unmute*) |
| <kbd>G</kbd> | Alternar Resplandor (*Glow*) del Espectro |
| <kbd>S</kbd> | Alternar Sacudida de Pantalla (*Bass Shake*) |
| <kbd>F</kbd> | Cambiar Fondo HD Aleatorio (incluye cover de canción) |
| <kbd>←</kbd> / <kbd>→</kbd> | Retroceder / Adelantar 5 segundos |
| <kbd>↑</kbd> / <kbd>↓</kbd> | Subir / Bajar Volumen |
| <kbd>Esc</kbd> | Cerrar Modales |

---

## 🚀 Cómo Ejecutar el Proyecto en Otra Computadora

### Requisitos previos
- [Node.js](https://nodejs.org/) (v18 o superior, incluye `npm`) para ejecutar o compilar la versión de escritorio (**Electron**).
- [Git](https://git-scm.com/) (opcional, si vas a clonar el repositorio).

---

### Opción 1: Ejecutar en Modo Escritorio con Electron (Recomendado)

1. **Clona o descarga el repositorio** y entra a la carpeta del proyecto:
   ```bash
   git clone https://github.com/Huafesh/Trap-Nation-Visualizer-Vercion-Epic.git
   cd Trap-Nation-Visualizer-Vercion-Epic
   ```
2. **Instala las dependencias** (incluye Electron y `electron-builder`):
   ```bash
   npm install
   ```
3. **Inicia la aplicación de escritorio (Electron):**
   ```bash
   npm start
   ```
   > En Windows también puedes hacer doble clic en `start.bat` o `Iniciar-Trap-Nation-Desktop.bat` (una vez ejecutado `npm install`).

---

### Opción 2: Generar el Ejecutable (`.exe`) para Otra Computadora (sin Node.js)

Si quieres llevar el programa a otra PC con Windows sin necesidad de instalar Node.js ni ejecutar comandos:

1. En tu PC con las dependencias instaladas (`npm install`), genera el instalador o la versión portable:
   ```bash
   # Generar instalador .exe para Windows (carpeta dist/)
   npm run dist

   # O generar carpeta portable lista para copiar y abrir (dist/win-unpacked/Trap Nation.exe)
   npm run pack
   ```
2. Copia el instalador generado en `dist/` (o la carpeta `dist/win-unpacked/`) a la otra computadora y abre **`Trap Nation.exe`**.

---

### Opción 3: Como Aplicación Web en Navegador
Puedes abrir [index.html](index.html) en tu navegador (Chrome, Edge, Brave o Firefox) mediante un servidor local (por ejemplo, `npx serve .` o Live Server de VS Code).