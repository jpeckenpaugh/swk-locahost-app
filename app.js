// In-browser Wukong Isle prototype: boot Alpine under unkernel, run the Node
// game server inside the guest, and show the guest client via the service
// worker preview relay (HTTP through vm.fetch, WebSockets through vm.connect).
import { createKernel, checkSupport, fetchOver } from '/vendor/unkernel/web.mjs';
import { websocketOver } from '/wsrelay.js';

const iframe = document.getElementById('game');
const loading = document.getElementById('loading');
const barFill = document.getElementById('bar-fill');
const detailEl = document.getElementById('detail');
const percentEl = document.getElementById('percent');
const errorBox = document.getElementById('error-box');
const errorDetail = document.getElementById('error-detail');
document.getElementById('retry').onclick = () => location.reload();

// ---- loading progress UI ----------------------------------------------------
const BOUNDS = { support: [0, 5], kernel: [5, 45], vm: [45, 65], server: [65, 96], client: [96, 100] };
const stepEls = Object.fromEntries([...document.querySelectorAll('#steps li')].map(li => [li.dataset.step, li]));
let target = 0;
let shown = 0;
let activeStep = null;
let bootLog = [];

function paintProgress() {
    barFill.style.width = shown.toFixed(1) + '%';
    percentEl.textContent = Math.floor(shown) + '%';
}
setInterval(() => {
    if (shown >= target) return;
    shown = Math.min(target, shown + Math.max(0.25, (target - shown) * 0.10));
    paintProgress();
}, 80);

function detail(text) {
    detailEl.textContent = text;
}
function setTarget(value) {
    target = Math.max(target, Math.min(100, value));
}
function startStep(id, text) {
    activeStep = id;
    for (const [key, el] of Object.entries(stepEls)) {
        if (key === id) { el.classList.remove('done', 'error'); el.classList.add('active'); }
        else if (['support', 'kernel', 'vm', 'server', 'client'].indexOf(key) < ['support', 'kernel', 'vm', 'server', 'client'].indexOf(id)) el.classList.add('done');
    }
    setTarget(BOUNDS[id][0]);
    if (text) detail(text);
}
function finishStep(id) {
    if (stepEls[id]) {
        stepEls[id].classList.remove('active', 'error');
        if (!stepEls[id].classList.contains('error')) stepEls[id].classList.add('done');
    }
    setTarget(BOUNDS[id][1]);
}
function failStep(id, message, details) {
    const el = stepEls[id || activeStep];
    if (el) { el.classList.remove('active', 'done'); el.classList.add('error'); }
    detail(message);
    errorDetail.textContent = details || message;
    errorBox.classList.add('visible');
    loading.classList.remove('done');
    loading.style.display = '';
}
function note(line) {
    bootLog.push(line);
    if (bootLog.length > 200) bootLog.shift();
}

// ---- HTTP relay (page side of /vm-sw.js's fetch protocol) -------------------
const SKIP = new Set(['host', 'connection', 'keep-alive', 'transfer-encoding', 'upgrade', 'content-length', 'accept-encoding']);
const CREDITS = 4;
let activeFetches = 0;
const waitingFetches = [];

async function serveRelay(r, port) {
    const abort = new AbortController();
    let cancelled = false;
    let credits = CREDITS;
    let wake = null;
    port.onmessage = (e) => {
        if (e.data?.t === 'more') credits++;
        else if (e.data?.t === 'cancel') { cancelled = true; abort.abort(); }
        const w = wake; wake = null; w?.();
    };
    if (activeFetches >= 8) await new Promise(resolve => waitingFetches.push(resolve));
    activeFetches++;
    try {
        if (cancelled) return;
        if (!vm) { port.postMessage({ t: 'error', status: 503, message: 'The kernel is not running.' }); return; }
        const headers = new Headers();
        for (const [k, v] of r.headers) {
            if (SKIP.has(k.toLowerCase())) continue;
            try { headers.append(k, v); } catch {}
        }
        headers.set('accept-encoding', 'identity');
        const guest = `http://localhost:${r.port}`;
        if (headers.has('origin')) headers.set('origin', guest);
        let res;
        try {
            res = typeof vm.fetch === 'function'
                ? await vm.fetch(guest + r.path, { method: r.method, headers, body: r.body, redirect: 'manual', signal: abort.signal })
                : await fetchOver((p, o) => vm.connect(p, o), guest + r.path, { method: r.method, headers, body: r.body, redirect: 'manual', signal: abort.signal });
        } catch (e) {
            if (!cancelled) port.postMessage({ t: 'error', status: 502, message: `Nothing answered on the guest's port ${r.port} (${e?.message ?? e}).` });
            return;
        }
        port.postMessage({ t: 'head', status: res.status, statusText: res.statusText, headers: [...res.headers] });
        const reader = res.body?.getReader();
        if (reader) {
            for (;;) {
                while (credits <= 0 && !cancelled) await new Promise(w => { wake = w; });
                if (cancelled) { void reader.cancel().catch(() => {}); return; }
                const { done, value } = await reader.read();
                if (done) break;
                if (!value?.byteLength) continue;
                const copy = value.slice();
                credits--;
                port.postMessage({ t: 'chunk', data: copy.buffer }, [copy.buffer]);
            }
        }
        if (!cancelled) port.postMessage({ t: 'end' });
    } catch (e) {
        if (!cancelled) port.postMessage({ t: 'error', status: 502, message: `The guest's response failed: ${e?.message ?? e}` });
    } finally {
        activeFetches--;
        waitingFetches.shift()?.();
        port.close();
    }
}

// ---- WebSocket relay (page side of vm-ws.js's protocol) --------------------
const MAX_SOCKETS = 32;
const WS_CREDITS = 16;
const HANDSHAKE_MS = 30_000;
let chan = null;
const socks = new Map();
const post = (m) => { try { chan?.postMessage(m); } catch {} };
const wake = (s) => { const w = s.wake; s.wake = null; w?.(); };
function drop(s) {
    if (s.dropped) return;
    s.dropped = true;
    wake(s);
    if (s.ws) s.ws.close();
    else s.abort.abort();
}
function onDocWs(d) {
    if (!d || typeof d.id !== 'string') return;
    const s = socks.get(d.id);
    switch (d.t) {
        case 'ws-open': if (!s) void openWs(d); break;
        case 'ws-send':
            if (!s?.ws) break;
            if (typeof d.data === 'string') void s.ws.send(d.data).then(() => post({ t: 'ws-sent', id: d.id, n: new TextEncoder().encode(d.data).length }));
            else if (d.data instanceof ArrayBuffer) { const n = d.data.byteLength; void s.ws.send(new Uint8Array(d.data)).then(() => post({ t: 'ws-sent', id: d.id, n })); }
            break;
        case 'ws-ack': if (s) { s.credits++; wake(s); } break;
        case 'ws-close':
            if (!s) break;
            if (s.ws && d.code !== undefined && !s.dropped) {
                try { s.ws.close(d.code, d.reason ?? ''); } catch { s.ws.close(); }
            } else if (s.ws && !s.dropped) s.ws.close();
            else drop(s);
            break;
    }
}
async function openWs(d) {
    const { id } = d;
    const fail = (message) => post({ t: 'ws-error', id, message });
    if (!Number.isInteger(d.port) || d.port < 1 || d.port > 65535 || typeof d.path !== 'string' || !d.path.startsWith('/')) return fail('a bad WebSocket request');
    if (!vm || typeof vm.connect !== 'function') return fail('the kernel is not running');
    if (socks.size >= MAX_SOCKETS) return fail(`too many WebSockets into the guest (at most ${MAX_SOCKETS} at once)`);
    const s = { abort: new AbortController(), ws: null, credits: WS_CREDITS, wake: null, dropped: false };
    socks.set(id, s);
    post({ t: 'ws-accept', id });
    navigator.locks?.request(`kw-ws-${id}`, () => drop(s)).catch(() => {});
    // Jetyum's local player mode verifies the browser Origin against its web port
    // (8000), while the game socket itself runs on 8081.
    const webOrigin = `http://localhost:${d.port === 8081 ? 8000 : d.port}`;
    let ws;
    try {
        ws = await websocketOver((port, o) => vm.connect(port, o), `ws://localhost:${d.port}${d.path}`, {
            protocols: Array.isArray(d.protocols) ? d.protocols.map(String) : [],
            headers: { origin: webOrigin },
            signal: AbortSignal.any([s.abort.signal, AbortSignal.timeout(HANDSHAKE_MS)])
        });
    } catch (e) {
        socks.delete(id);
        if (!s.dropped) fail(`${e?.message ?? e} (guest port ${d.port})`);
        return;
    }
    if (s.dropped) { ws.close(); socks.delete(id); return; }
    s.ws = ws;
    post({ t: 'ws-opened', id, protocol: ws.protocol });
    const reader = ws.messages.getReader();
    try {
        for (;;) {
            while (s.credits <= 0 && !s.dropped) await new Promise(r => { s.wake = r; });
            if (s.dropped) break;
            const { done, value } = await reader.read();
            if (done) break;
            s.credits--;
            const data = typeof value === 'string' ? value : value.slice().buffer;
            post({ t: 'ws-msg', id, data });
        }
    } catch {}
    const closed = await ws.closed;
    if (socks.get(id) === s) socks.delete(id);
    if (!s.dropped) post({ t: 'ws-closed', id, ...closed });
}

// ---- boot -------------------------------------------------------------------
async function registerRelay() {
    const reg = await navigator.serviceWorker.register('/vm-sw.js', { scope: '/vm/', updateViaCache: 'none' });
    await reg.update().catch(() => {});
    const installing = reg.installing ?? reg.waiting;
    if (installing) {
        await new Promise((resolve, reject) => {
            const check = () => {
                if (installing.state === 'activated') resolve();
                else if (installing.state === 'redundant') reject(new Error('service worker failed to install'));
            };
            installing.addEventListener('statechange', check);
            check();
        });
    } else if (!reg.active) {
        throw new Error('service worker did not activate');
    }
    navigator.serviceWorker.addEventListener('message', (e) => {
        const d = e.data;
        const port = e.ports[0];
        if (!port || d?.t !== 'kw-vm-fetch' || d.vmId !== vmId) return;
        port.postMessage({ t: 'accept' });
        void serveRelay(d, port);
    });
    navigator.serviceWorker.startMessages();
}

let vm = null;
const vmId = Array.from(crypto.getRandomValues(new Uint8Array(6)), b => b.toString(16).padStart(2, '0')).join('');

async function main() {
    startStep('support', 'Checking WebAssembly and JSPI support…');
    const support = await checkSupport();
    if (!support.ok) {
        failStep('support', 'This browser cannot run the in-browser VM.', support.problems.join('\n'));
        return;
    }
    await registerRelay();
    chan = new BroadcastChannel(`kw-vm-${vmId}`);
    chan.onmessage = (e) => onDocWs(e.data);
    navigator.locks?.request(`kw-vm-${vmId}`, () => new Promise(() => {})).catch(() => {});
    finishStep('support');

    startStep('kernel', 'Loading Linux kernel and Wukong Isle image…');
    const { distro: distroName } = await fetch('/distros/manifest.json', { cache: 'no-store' }).then(r => r.json());
    const distroUrl = new URL('/distros/' + distroName, location.href).href;
    // Run the SMP kernel in Web Workers on shared memory (the page is
    // cross-origin isolated, so SharedArrayBuffer is available). Defaults to
    // 4 guest CPUs on desktops; ?cpus=N and ?worker=0 override for testing.
    const params = new URLSearchParams(location.search);
    const requestedCpus = Number.parseInt(params.get('cpus') ?? '', 10);
    const cpus = Number.isInteger(requestedCpus) && requestedCpus > 0 ? Math.min(16, requestedCpus) : 4;
    const worker = params.get('worker') !== '0';
    console.info(`[wukong] VM: ${cpus} CPU${cpus === 1 ? '' : 's'}, worker=${worker}, crossOriginIsolated=${crossOriginIsolated}`);
    note(`vm config: cpus=${cpus} worker=${worker} coi=${crossOriginIsolated}`);
    vm = await createKernel({
        worker,
        cpus,
        distro: distroUrl,
        disks: [{ kind: 'data', template: 'bundled', name: 'wukong-data', version: 'v2' }],
        memoryMiB: 1536,
        onProgress: (p) => {
            if (p.stage === 'download') {
                const mb = (p.loaded / 1048576).toFixed(1);
                const total = p.total ? ' / ' + (p.total / 1048576).toFixed(1) + ' MB' : ' MB';
                detail(`Downloading Linux kernel — ${mb}${total}`);
                setTarget(p.total ? 5 + 30 * (p.loaded / p.total) : 20);
            } else if (p.stage === 'compile') {
                detail('Compiling Linux kernel to WebAssembly…');
                setTarget(38);
            } else if (p.stage === 'compiled') {
                detail(`Kernel compiled in ${Math.max(1, Math.round(p.ms || 0))} ms`);
                setTarget(42);
            } else if (p.stage === 'memory' || p.stage === 'instantiate') {
                detail('Allocating guest memory…');
                setTarget(45);
            } else if (p.stage === 'start') {
                detail('Booting Linux…');
                setTarget(50);
            }
        }
    });
    window.__wukong = { vm, vmId };
    finishStep('kernel');

    startStep('vm', 'Guest Linux is starting…');
    const started = await vm.exec('sh', ['-c', 'cd /home/user/lokarta && mkdir -p saves && WUKONG_DB=saves/wukong.db node tools/seed-wukong.mjs >> /tmp/wukong.log 2>&1 && nohup node engine/serve.js --config local.js >> /tmp/wukong.log 2>&1 & echo $!']);
    note('server pid ' + started.stdout.trim());
    finishStep('vm');

    startStep('server', 'Starting Node and loading the world…');
    const milestones = [
        ['items.xml:', 74, 'Loading item definitions…'],
        ['contenido:', 79, 'Loading scripts and content…'],
        ['mapa: Wukong Isle', 83, 'Building the island world…'],
        ['spawns:', 88, 'Placing creatures and NPCs…'],
        ['npcs.xml:', 91, 'Waking the village NPCs…'],
        ['registrado:', 93, 'Registering content…']
    ];
    const reached = new Set();
    let ready = false;
    // Up to 4 minutes: on slow phones and under emulated AArch64 the world load
    // (items, map, content) can easily take 60-120 s.
    for (let i = 0; i < 600; i++) {
        const out = await vm.exec('sh', ['-c', 'cat /tmp/wukong.log 2>/dev/null']);
        const text = out.stdout || '';
        for (const [needle, pct, message] of milestones) {
            if (!reached.has(needle) && text.includes(needle)) {
                reached.add(needle);
                detail(message);
                setTarget(pct);
            }
        }
        if (text.includes('escuchando en el puerto')) {
            setTarget(96);
            detail('Server is listening…');
            ready = true;
            break;
        }
        await new Promise(r => setTimeout(r, 400));
    }
    if (!ready) {
        const logOut = await vm.exec('sh', ['-c', 'cat /tmp/wukong.log 2>/dev/null | tail -40']);
        note(logOut.stdout);
        failStep('server', 'The Wukong server did not start.', logOut.stdout || bootLog.join('\n'));
        return;
    }
    // Confirm the guest HTTP server answers before revealing the client.
    try {
        const res = await vm.fetch('http://localhost:8000/wukong/motor.json');
        if (!res.ok) throw new Error('HTTP ' + res.status);
    } catch (e) {
        failStep('server', 'The Wukong server is not answering.', String(e?.stack || e));
        return;
    }
    finishStep('server');

    startStep('client', 'Loading the game client…');
    iframe.hidden = false;
    const url = `/vm/${vmId}/8000/wukong/`;
    const loaded = new Promise(resolve => {
        iframe.addEventListener('load', resolve, { once: true });
        setTimeout(resolve, 6000);
    });
    iframe.src = url;
    await loaded;
    finishStep('client');
    detail('Ready');
    target = 100;
    shown = 100;
    paintProgress();
    await new Promise(r => setTimeout(r, 350));
    loading.classList.add('done');
    setTimeout(() => { loading.style.display = 'none'; }, 450);
    setInterval(() => { vm?.sync?.().catch(() => {}); }, 10000);
}

main().catch(err => {
    console.error(err);
    note(String(err?.stack || err));
    failStep(activeStep, 'Unexpected error while starting.', String(err?.stack || err));
});
