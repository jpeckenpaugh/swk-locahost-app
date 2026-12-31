/**
 * Wukong Isle — Rust/WASM engine bridge.
 *
 * Loaded instead of `/wukong/js/main.js` by `index.html`. It loads
 * `./wukong_engine.wasm`, installs a fake WebSocket that forwards client
 * protocol frames to the single-player WASM engine, then dynamically imports
 * the unchanged client modules.
 *
 * WASM exports used (see docs/SWK_BRIDGE.md):
 *   memory, wukong_init, wukong_command, wukong_advance,
 *   wukong_frame_ptr, wukong_frame_len, wukong_clear_frame,
 *   wukong_save_ptr, wukong_save_len, wukong_load
 * Extra helper exports used for copying bytes into wasm memory:
 *   wukong_alloc(len) -> ptr, wukong_dealloc(ptr, len) [optional no-op]
 */

const WASM_URL = './wukong_engine.wasm';
const SAVE_KEY = 'wukong-rust-save-v4';
const TICK_MS = 50;
const SAVE_EVERY_MS = 3000;
const SEED = 20250101;

const encoder = new TextEncoder();
const decoder = new TextDecoder('utf-8');

let wasm = null;
let handle = 0;
let saveTimer = null;
let tickTimer = null;

const sockets = new Set();
const deliveryQueue = [];
let deliveryScheduled = false;

// ---------------------------------------------------------------------------
// Loading overlay helpers (reuses the client's own #cargando layer)
// ---------------------------------------------------------------------------

function showOverlay(text, isError = false) {
    const capa = document.getElementById('cargando');
    if (!capa) return;
    capa.hidden = false;
    capa.classList.remove('saliendo');
    const texto = document.getElementById('cargando-texto');
    if (texto) {
        texto.textContent = text;
        texto.style.color = isError ? '#e08080' : '';
        texto.style.maxWidth = isError ? '480px' : '';
        texto.style.textAlign = isError ? 'center' : '';
        texto.style.whiteSpace = isError ? 'pre-wrap' : '';
    }
    const barra = document.getElementById('cargando-progreso');
    if (barra) barra.style.width = isError ? '0%' : '45%';
    const rueda = capa.querySelector('.cargando-rueda');
    if (rueda) rueda.style.display = isError ? 'none' : '';
}

function hideOverlay() {
    const capa = document.getElementById('cargando');
    if (!capa) return;
    capa.hidden = true;
    capa.classList.remove('saliendo');
    const texto = document.getElementById('cargando-texto');
    if (texto) {
        texto.textContent = 'Conectando…';
        texto.style.color = '';
        texto.style.maxWidth = '';
        texto.style.textAlign = '';
        texto.style.whiteSpace = '';
    }
    const barra = document.getElementById('cargando-progreso');
    if (barra) barra.style.width = '0%';
    const rueda = capa.querySelector('.cargando-rueda');
    if (rueda) rueda.style.display = '';
}

// ---------------------------------------------------------------------------
// WASM engine plumbing
// ---------------------------------------------------------------------------

function requireExport(name) {
    const fn = wasm && wasm.exports[name];
    if (typeof fn !== 'function') {
        throw new Error('wukong_engine.wasm is missing required export: ' + name);
    }
    return fn;
}

function readMemory(ptr, len) {
    if (!len) return new Uint8Array(0);
    return new Uint8Array(wasm.exports.memory.buffer, ptr, len);
}

/** Copy `bytes` into wasm memory and call `fn(ptr, len)`. */
function withBytes(bytes, fn) {
    const alloc = requireExport('wukong_alloc');
    const len = bytes.length;
    const ptr = alloc(len) >>> 0;
    if (!ptr) throw new Error('wukong_alloc returned 0 for ' + len + ' bytes');
    try {
        new Uint8Array(wasm.exports.memory.buffer).set(bytes, ptr);
        return fn(ptr, len);
    } finally {
        const dealloc = wasm.exports.wukong_dealloc;
        if (typeof dealloc === 'function') {
            try {
                dealloc(ptr, len);
            } catch (e) {
                // Ignore dealloc failures; the engine owns its allocator.
            }
        }
    }
}

function enqueueFrame(text) {
    if (!text || text === '[]') return;
    deliveryQueue.push(text);
    if (!deliveryScheduled) {
        deliveryScheduled = true;
        queueMicrotask(flushDeliveries);
    }
}

function flushDeliveries() {
    deliveryScheduled = false;
    while (deliveryQueue.length > 0) {
        const frame = deliveryQueue.shift();
        for (const socket of [...sockets]) {
            if (socket.readyState !== FakeWebSocket.OPEN) continue;
            socket._dispatchMessage(frame);
        }
    }
}

/** Read the current engine outbox frame, clear it, and queue delivery. */
function drainEngine() {
    if (!handle) return;
    try {
        const ptr = requireExport('wukong_frame_ptr')(handle) >>> 0;
        const len = requireExport('wukong_frame_len')(handle) >>> 0;
        if (!len) {
            requireExport('wukong_clear_frame')(handle);
            return;
        }
        // Decode BEFORE clearing: clear resets the outbox buffer to "[]" and can
        // overwrite the bytes at ptr.
        const text = decoder.decode(readMemory(ptr, len));
        requireExport('wukong_clear_frame')(handle);
        enqueueFrame(text);
    } catch (error) {
        console.error('[wukong-engine] failed to read frame:', error);
    }
}

function sendToEngine(text) {
    if (!handle) return false;
    const bytes = encoder.encode(String(text));
    try {
        const rc = withBytes(bytes, (ptr, len) => requireExport('wukong_command')(handle, ptr, len));
        drainEngine();
        return rc !== 0;
    } catch (error) {
        console.error('[wukong-engine] command failed:', error);
        for (const socket of [...sockets]) {
            if (socket.readyState === FakeWebSocket.OPEN && typeof socket.onerror === 'function') {
                try {
                    socket.onerror({ type: 'error', error, message: String(error) });
                } catch (e) {
                    // Ignore handler errors.
                }
            }
        }
        return false;
    }
}

function advanceEngine(ms) {
    if (!handle) return;
    try {
        requireExport('wukong_advance')(handle, ms >>> 0);
    } catch (error) {
        console.error('[wukong-engine] advance failed:', error);
    }
    drainEngine();
}

// ---------------------------------------------------------------------------
// Persistence (localStorage snapshot)
// ---------------------------------------------------------------------------

function bytesToBase64(bytes) {
    let binary = '';
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
        binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return btoa(binary);
}

function base64ToBytes(text) {
    const binary = atob(text);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
}

function hasPersistenceExports() {
    return !!wasm && typeof wasm.exports.wukong_save_ptr === 'function'
        && typeof wasm.exports.wukong_save_len === 'function'
        && typeof wasm.exports.wukong_load === 'function';
}

function saveSnapshot() {
    if (!handle || !hasPersistenceExports()) return;
    try {
        const ptr = wasm.exports.wukong_save_ptr(handle) >>> 0;
        const len = wasm.exports.wukong_save_len(handle) >>> 0;
        if (!len) return;
        const bytes = readMemory(ptr, len);
        const copy = new Uint8Array(bytes.length);
        copy.set(bytes);
        localStorage.setItem(SAVE_KEY, bytesToBase64(copy));
    } catch (error) {
        // Storage full/unavailable or no snapshot yet: keep playing.
    }
}

function loadSnapshot() {
    let saved = null;
    try {
        saved = localStorage.getItem(SAVE_KEY);
    } catch (e) {
        return false;
    }
    if (!saved || !hasPersistenceExports()) return false;
    try {
        const bytes = base64ToBytes(saved);
        if (!bytes.length) return false;
        const rc = withBytes(bytes, (ptr, len) => wasm.exports.wukong_load(handle, ptr, len));
        return rc !== 0;
    } catch (error) {
        console.warn('[wukong-engine] ignoring invalid save snapshot:', error);
        return false;
    }
}

// ---------------------------------------------------------------------------
// Fake WebSocket
// ---------------------------------------------------------------------------

class FakeWebSocket {
    static CONNECTING = 0;
    static OPEN = 1;
    static CLOSING = 2;
    static CLOSED = 3;

    constructor(url, protocols) {
        this.url = String(url);
        this.protocol = '';
        this.protocols = protocols || [];
        this.extensions = '';
        this.bufferedAmount = 0;
        this.binaryType = 'blob';

        this.CONNECTING = 0;
        this.OPEN = 1;
        this.CLOSING = 2;
        this.CLOSED = 3;

        this.readyState = FakeWebSocket.CONNECTING;

        this.onopen = null;
        this.onmessage = null;
        this.onclose = null;
        this.onerror = null;

        this._listeners = { open: [], message: [], close: [], error: [] };
        this._closeEventScheduled = false;
        this._openScheduled = true;

        sockets.add(this);

        queueMicrotask(() => {
            this._openScheduled = false;
            if (this.readyState !== FakeWebSocket.CONNECTING) return;
            this.readyState = FakeWebSocket.OPEN;
            this._fire('open', { type: 'open', target: this, currentTarget: this });
        });
    }

    addEventListener(type, listener) {
        if (typeof listener !== 'function') return;
        const list = this._listeners[type];
        if (list && !list.includes(listener)) list.push(listener);
    }

    removeEventListener(type, listener) {
        const list = this._listeners[type];
        if (!list) return;
        const index = list.indexOf(listener);
        if (index >= 0) list.splice(index, 1);
    }

    _fire(type, event) {
        const handler = this['on' + type];
        if (typeof handler === 'function') {
            try {
                handler.call(this, event);
            } catch (error) {
                console.error('[wukong-engine] WebSocket on' + type + ' handler failed:', error);
            }
        }
        for (const listener of [...(this._listeners[type] || [])]) {
            try {
                listener.call(this, event);
            } catch (error) {
                console.error('[wukong-engine] WebSocket ' + type + ' listener failed:', error);
            }
        }
    }

    _dispatchMessage(frame) {
        if (this.readyState !== FakeWebSocket.OPEN) return;
        this._fire('message', { type: 'message', data: frame, target: this, currentTarget: this });
    }

    send(data) {
        if (this.readyState === FakeWebSocket.CONNECTING) {
            throw new DOMException('WebSocket is still connecting', 'InvalidStateError');
        }
        if (this.readyState !== FakeWebSocket.OPEN) {
            throw new DOMException('WebSocket is not open', 'InvalidStateError');
        }
        let text;
        if (typeof data === 'string') {
            text = data;
        } else if (data instanceof ArrayBuffer) {
            text = decoder.decode(new Uint8Array(data));
        } else if (ArrayBuffer.isView(data)) {
            text = decoder.decode(new Uint8Array(data.buffer, data.byteOffset, data.byteLength));
        } else {
            text = String(data);
        }
        sendToEngine(text);
    }

    close(code = 1000, reason = '') {
        if (this.readyState === FakeWebSocket.CLOSING || this.readyState === FakeWebSocket.CLOSED) {
            return;
        }
        const wasOpen = this.readyState === FakeWebSocket.OPEN;
        this.readyState = FakeWebSocket.CLOSED;
        sockets.delete(this);
        if (this._closeEventScheduled) return;
        this._closeEventScheduled = true;
        queueMicrotask(() => {
            this._fire('close', {
                type: 'close',
                code,
                reason: String(reason || ''),
                wasClean: wasOpen,
                target: this,
                currentTarget: this
            });
        });
    }
}

// ---------------------------------------------------------------------------
// Boot
// ---------------------------------------------------------------------------

async function instantiateWasm() {
    const response = await fetch(WASM_URL, { cache: 'no-store' });
    if (!response.ok) {
        throw new Error('could not fetch ' + WASM_URL + ' (HTTP ' + response.status + ')');
    }
    if (typeof WebAssembly.instantiateStreaming === 'function') {
        try {
            const result = await WebAssembly.instantiateStreaming(response.clone(), {});
            return result.instance || result;
        } catch (error) {
            // Wrong MIME type or streaming unsupported: fall back to arrayBuffer.
        }
    }
    const bytes = await response.arrayBuffer();
    const result = await WebAssembly.instantiate(bytes, {});
    return result.instance || result;
}

async function boot() {
    showOverlay('Cargando motor…', false);

    // ?reset=1 discards the saved snapshot before the engine is initialized.
    try {
        if (new URLSearchParams(location.search).get('reset') === '1') {
            localStorage.removeItem(SAVE_KEY);
        }
    } catch (e) {
        // Storage unavailable.
    }

    const instance = await instantiateWasm();
    wasm = instance;
    if (!wasm.exports.memory) {
        throw new Error('wukong_engine.wasm does not export memory');
    }
    requireExport('wukong_alloc');
    requireExport('wukong_init');
    requireExport('wukong_command');
    requireExport('wukong_advance');
    requireExport('wukong_frame_ptr');
    requireExport('wukong_frame_len');
    requireExport('wukong_clear_frame');
    if (!hasPersistenceExports()) {
        console.warn('[wukong-engine] save/load exports missing; persistence disabled');
    }

    let seed = SEED;
    try {
        const paramSeed = Number(new URLSearchParams(location.search).get('seed'));
        if (Number.isFinite(paramSeed) && paramSeed > 0) seed = paramSeed >>> 0;
    } catch (e) {
        // Use default seed.
    }

    handle = requireExport('wukong_init')(seed >>> 0) >>> 0;
    if (!handle) {
        throw new Error('wukong_init returned a null handle');
    }

    loadSnapshot();

    // Replace the browser WebSocket with the in-process engine transport.
    globalThis.WebSocket = FakeWebSocket;
    if (typeof window !== 'undefined') window.WebSocket = FakeWebSocket;

    tickTimer = setInterval(() => {
        advanceEngine(TICK_MS);
    }, TICK_MS);

    saveTimer = setInterval(saveSnapshot, SAVE_EVERY_MS);

    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') saveSnapshot();
    });
    window.addEventListener('pagehide', saveSnapshot);
    window.addEventListener('beforeunload', saveSnapshot);

    hideOverlay();

    // Now that the engine and fake WebSocket are ready, load the unchanged client.
    await import('/wukong/js/main.js');
}

try {
    await boot();
} catch (error) {
    console.error('[wukong-engine] failed to start:', error);
    if (tickTimer) clearInterval(tickTimer);
    if (saveTimer) clearInterval(saveTimer);
    showOverlay(
        'No se pudo cargar el motor Wukong (wukong_engine.wasm).\n' +
        (error && error.message ? error.message : String(error)),
        true
    );
}
