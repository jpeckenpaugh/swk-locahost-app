import { pedirPersonajes } from './connection.js';

/**
 * Selector de personaje del mundo local de Wukong.
 *
 * La isla es de un solo jugador: al cargar por primera vez, si el servidor
 * devuelve exactamente un personaje disponible (Sun Wukong), entra solo en el
 * mundo sin pedir clic. Si el jugador sale al menú, el selector sigue ahí para
 * volver a entrar. No se ofrece crear personajes ni pantalla dividida.
 */
export function localPicker(game, overlay, url, world) {
    const panel = document.createElement('section');
    panel.id = 'picker';
    panel.innerHTML = `
        <header><strong>WUKONG</strong><span></span></header>
        <h1>Select Player</h1>
        <div class="roster"></div>
        <div role="alert"></div>`;
    overlay.append(panel);
    const get = selector => panel.querySelector(selector);
    const list = get('.roster'), error = get('[role=alert]');
    const status = get('header span');
    let timer, animation, generation = 0, signature, autoPlayed = false;
    const previews = new Map();

    function stop() {
        generation++;
        clearTimeout(timer);
        clearInterval(animation);
    }

    function play(credentials) {
        stop();
        overlay.style.display = 'none';
        game.start(url, { ...credentials, local: true });
    }

    // Outfit sheets include transparent padding for large creatures and mounts.
    const bounds = new WeakMap();
    function portrait(image) {
        if (!bounds.has(image)) {
            const { width, height } = image;
            const pixels = image.getContext('2d').getImageData(0, 0, width, height).data;
            let left = width, top = height, right = 0, bottom = 0;
            for (let i = 3; i < pixels.length; i += 4) {
                if (pixels[i] < 32) continue;
                const x = (i >> 2) % width, y = Math.floor((i >> 2) / width);
                left = Math.min(left, x);
                right = Math.max(right, x);
                top = Math.min(top, y);
                bottom = Math.max(bottom, y);
            }
            const size = Math.max(right - left, bottom - top, 1) + 3;
            bounds.set(image, [Math.floor((left + right - size) / 2),
                Math.floor((top + bottom - size) / 2), size, size]);
        }
        return bounds.get(image);
    }

    function draw() {
        if (document.hidden || list.hidden) return;
        for (const [canvas, outfit] of previews) {
            const sprite = game.provider.getCreature({ id: 0, outfit, direction: 2,
                moving: canvas.parentElement.matches(':hover,:focus') }, performance.now());
            if (!sprite?.canvas) continue;
            const ctx = canvas.getContext('2d');
            ctx.imageSmoothingEnabled = false;
            ctx.clearRect(0, 0, 64, 64);
            ctx.drawImage(sprite.canvas, ...portrait(sprite.canvas), 4, 4, 56, 56);
        }
    }

    function render(players) {
        const next = JSON.stringify(players);
        if (next === signature) return;
        signature = next;
        previews.clear();
        list.replaceChildren();
        for (const p of players) {
            const row = document.createElement('button');
            row.type = 'button';
            row.disabled = p.online;
            row.innerHTML = '<canvas width="64" height="64"></canvas><span><b></b><small></small></span><em></em>';
            row.querySelector('b').textContent = p.name;
            row.querySelector('small').textContent = p.vocation + ' · Level ' + p.level + (p.god ? ' · Admin' : '');
            row.querySelector('em').textContent = p.online ? 'Playing' : 'Play ›';
            row.onclick = () => play({ character: p.name });
            previews.set(row.firstChild, p.outfit);
            list.append(row);
        }
        draw();
    }

    async function refresh(token) {
        try {
            const players = await pedirPersonajes(url, null, null, true);
            if (generation !== token) return;
            status.textContent = '● ' + world;
            render(players);
            const available = players.filter(p => !p.online);
            if (!autoPlayed && players.length === 1 && available.length === 1) {
                autoPlayed = true;
                play({ character: available[0].name });
                return;
            }
        } catch {
            if (generation !== token) return;
            status.textContent = 'Connecting…';
            list.replaceChildren();
            previews.clear();
            signature = null;
        }
        if (token === generation) timer = setTimeout(() => refresh(token), 3000);
    }

    return {
        show(message = '') {
            stop();
            window.dispatchEvent(new CustomEvent('local-player', { detail: '' }));
            error.textContent = message;
            status.textContent = 'Connecting…';
            list.replaceChildren();
            previews.clear();
            signature = null;
            refresh(generation);
            animation = setInterval(draw, 120);
        }
    };
}
