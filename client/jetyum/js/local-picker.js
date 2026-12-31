import { pedirPersonajes } from './connection.js';

export function localPicker(game, overlay, url, world) {
    const panel = document.createElement('section');
    panel.id = 'picker';
    panel.innerHTML = `
        <header><strong>LOKARTA</strong><span></span></header>
        <h1>Select Player</h1>
        <div class="roster"></div>
        <button type="button" class="add">＋ Create Player</button>
        <form hidden>
            <label>Player name<input required minlength="3" maxlength="20" name="character" autocomplete="off"></label>
            <label>Vocation<select name="vocation" required></select></label>
            <label>Appearance<select name="sex"><option value="male">Male</option><option value="female">Female</option></select></label>
            <div><button type="button">Back</button><button type="submit">Create &amp; play</button></div>
        </form>
        <div role="alert"></div>`;
    if (window === window.top) {
        const duo = document.createElement('a');
        duo.href = './duo.html';
        duo.textContent = 'Two players · Split screen';
        panel.append(duo);
    }
    overlay.append(panel);
    const get = selector => panel.querySelector(selector);
    const list = get('.roster'), form = get('form'), add = get('.add'), error = get('[role=alert]');
    const status = get('header span');
    let timer, animation, generation = 0, signature;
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
            add.disabled = false;
            render(players);
        } catch {
            if (generation !== token) return;
            status.textContent = 'Connecting…';
            add.disabled = true;
            list.replaceChildren();
            previews.clear();
            signature = null;
        }
        if (token === generation) timer = setTimeout(() => refresh(token), 3000);
    }

    function create(active) {
        form.hidden = !active;
        list.hidden = add.hidden = active;
        get('h1').textContent = active ? 'Create Player' : 'Select Player';
        error.textContent = '';
        if (active) form.elements.character.focus();
    }
    add.onclick = () => {
        const choices = [...document.querySelectorAll('#vocation option')]
            .filter(option => option.value && option.value !== 'None');
        form.elements.vocation.replaceChildren(...choices.map(option => option.cloneNode(true)));
        create(true);
    };
    get('form button').onclick = () => create(false);
    form.onsubmit = event => {
        event.preventDefault();
        play({ ...Object.fromEntries(new FormData(form)), crear: true });
    };
    return {
        show(message = '') {
            stop();
            window.dispatchEvent(new CustomEvent('local-player', { detail: '' }));
            if (!message) {
                form.reset();
                create(false);
            }
            error.textContent = message;
            status.textContent = 'Connecting…';
            add.disabled = true;
            list.replaceChildren();
            previews.clear();
            signature = null;
            refresh(generation);
            animation = setInterval(draw, 120);
        }
    };
}
