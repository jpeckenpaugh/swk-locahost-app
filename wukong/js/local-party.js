import { CLIENT } from '/shared/js/protocol.mjs';

export function localParty(game) {
    const bar = document.createElement('section');
    bar.id = 'local-party';
    bar.hidden = true;
    bar.innerHTML = `<div class="party-members"></div>
        <div class="party-actions"><button data-action="list">＋ Add player</button>
        <button data-action="regroup">Regroup</button></div>
        <div class="party-menu" hidden></div><output hidden></output>`;
    document.body.prepend(bar);
    const list = bar.querySelector('.party-members');
    const menu = bar.querySelector('.party-menu');
    const toast = bar.querySelector('output');
    const add = bar.querySelector('[data-action=list]');
    const regroup = bar.querySelector('[data-action=regroup]');
    let rows = [], timer;
    const send = (action, name) => {
        menu.hidden = true;
        if (game._salida || !game.connection) return;
        game.clearKeys();
        game.connection.send([CLIENT.LOCAL_PARTY, action, name]);
    };
    const close = () => {
        rows = [];
        bar.hidden = menu.hidden = toast.hidden = true;
        document.body.classList.remove('with-party');
        list.replaceChildren();
    };
    function showMenu(title, options) {
        menu.replaceChildren();
        const heading = document.createElement('strong');
        heading.textContent = title;
        menu.append(heading);
        for (const [label, action, name] of options) {
            const button = document.createElement('button');
            button.textContent = label;
            button.onclick = () => send(action, name);
            menu.append(button);
        }
        menu.hidden = false;
    }
    function controls(p) {
        const items = [[p.intuition ? 'Disable Intuition' : 'Enable Intuition', 'intuition', p.name]];
        if (!p.leader) items.unshift(['Make party leader', 'lead', p.name],
            [p.following ? 'Stop following' : 'Follow leader', 'follow', p.name]);
        if (!p.leader) items.push(['Dismiss player', 'dismiss', p.name]);
        showMenu(p.name + ' · ' + p.vocation + ' · Level ' + p.level, items);
    }
    function render(players) {
        const current = players.find(p => p.active);
        const switched = current?.name !== rows.find(p => p.active)?.name;
        if (current) game.modosCombate.syncIntuition(current.intuition);
        rows = players;
        bar.hidden = false;
        bar.classList.toggle('solo', rows.length < 2);
        document.body.classList.add('with-party');
        add.disabled = rows.length >= 5;
        regroup.disabled = rows.length < 2;
        list.replaceChildren();
        rows.forEach((p, i) => {
            const card = document.createElement('div');
            card.className = 'party-card';
            card.classList.toggle('current', p.active);
            card.innerHTML = `<button class="perspective"><b></b>
                <progress></progress><progress></progress><small></small></button>
                <button class="more">⋮</button>`;
            const view = card.firstElementChild;
            view.querySelector('b').textContent = (p.leader ? '♛ ' : '') + p.name + ' · ' + p.level;
            view.setAttribute('aria-pressed', String(p.active));
            view.title = 'Alt+' + (i+1) + ' · ' + p.vocation + ' · HP ' + p.health + '/' + p.maxHealth +
                ' · MP ' + p.mana + '/' + p.maxMana;
            view.onclick = () => send('view', p.name);
            const [hp, mana] = view.querySelectorAll('progress');
            hp.max = p.maxHealth; hp.value = p.health;
            mana.max = p.maxMana || 1; mana.value = p.mana;
            hp.setAttribute('aria-label', 'Health');
            mana.setAttribute('aria-label', 'Mana');
            view.querySelector('small').textContent = (p.leader ? 'Leader' : p.following ? 'Following' : 'Manual') +
                (p.intuition ? ' · Intuition' : '');
            const more = card.lastElementChild;
            more.setAttribute('aria-label', p.name + ' controls');
            more.onclick = () => controls(p);
            list.append(card);
        });
        if (switched) list.querySelector('.current')?.scrollIntoView({ block:'nearest', inline:'nearest' });
    }
    add.onclick = () => send('list');
    regroup.onclick = () => send('regroup');
    document.addEventListener('pointerdown', e => {
        if (!menu.contains(e.target)) menu.hidden = true;
    });
    window.addEventListener('keydown', e => {
        if (bar.hidden) return;
        if (e.key === 'Escape' && !menu.hidden) {
            menu.hidden = true;
            e.stopImmediatePropagation();
        }
        if (!e.altKey || e.ctrlKey || e.metaKey || !/^Digit[1-5]$/.test(e.code)) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        const player = rows[Number(e.code.slice(-1))-1];
        if (player && !e.repeat) send('view', player.name);
    }, true);
    return {
        close,
        start: () => send('start'),
        receive(action, data) {
            if (action === 'members') render(data);
            if (action === 'list') showMenu(data.length ? 'Add a companion' : 'No available players',
                data.map(([name, level, vocation]) => [name + ' · ' + vocation + ' · Level ' + level, 'add', name]));
            if (action === 'notice') {
                clearTimeout(timer);
                toast.textContent = data;
                toast.hidden = false;
                timer = setTimeout(() => { toast.hidden = true; }, 3500);
            }
        }
    };
}
