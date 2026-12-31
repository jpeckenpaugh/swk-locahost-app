'use strict';

const { CLIENT, SERVER } = require('./protocol');

// One local socket owns its sessions. Only the active session streams a view.
class LocalParty {
    constructor(engine, first, queue) {
        this.engine = engine;
        this.world = engine.world;
        this.queue = queue;
        this.members = [first];
        this.active = this.leader = first;
        this.enabled = false;
        this.closed = false;
    }

    close() {
        this.closed = true;
        for (const session of this.members) session.close();
    }

    notice(text) {
        this.queue.push([SERVER.LOCAL_PARTY, 'notice', text]);
    }

    update() {
        if (!this.enabled || this.closed) return;
        const rows = this.members.map(s => {
            const p = s.player;
            return { name: p.name, level: p.level, vocation: p.vocation,
                health: p.health, maxHealth: p.maxHealth, mana: p.mana, maxMana: p.maxMana,
                leader: s === this.leader, active: s === this.active,
                intuition: !!p.intuition, following: p.followTargetId === this.leader.playerId };
        });
        const key = JSON.stringify(rows);
        if (key !== this.last) {
            this.last = key;
            this.queue.push([SERVER.LOCAL_PARTY, 'members', rows]);
        }
    }

    handle(message) {
        if (this.closed) return;
        if (!Array.isArray(message) || message[0] !== CLIENT.LOCAL_PARTY) {
            const result = this.active.handle(message);
            if (result?.action === 'logout' && result.ok) this.close();
            return;
        }
        if (!this.active.entered || this.active.closed) return;
        const [, action, name] = message;
        if (action === 'start') this.enabled = true;
        if (!this.enabled) return;
        const member = this.members.find(s => s.player.name === name);
        if (action === 'list') {
            const available = this.active.repository.database.localRoster().filter(row => !row[3]);
            this.queue.push([SERVER.LOCAL_PARTY, 'list', available]);
        } else if (action === 'add' && typeof name === 'string') {
            this.add(name);
        } else if (action === 'regroup') {
            for (const s of this.members) if (s !== this.leader) this.link(s, true);
        } else if (member) {
            if (action === 'view') this.switchTo(member);
            if (action === 'lead') this.promote(member);
            if (action === 'dismiss') this.dismiss(member);
            if (action === 'follow' && member !== this.leader) {
                member.holdPosition = !!member.player.followTargetId;
                if (member.holdPosition) member.player.followTargetId = null;
                else this.link(member, false);
            }
            if (action === 'intuition') member.player.intuition = !member.player.intuition;
        }
    }

    add(name) {
        if (this.members.length >= 5) return this.notice('Party full.');
        const leader = this.leader.player;
        const group = this.world.partyOf(leader);
        if (group && group.leader !== leader) return this.notice('Leave the other party first.');
        let failure;
        const s = this.engine.createSession(msg => {
            if (msg[0] === SERVER.LOGIN_ERROR) failure = msg[1];
        }, { ip: this.active.ip });
        s.headless = true;
        const result = s.login({ local: true, character: name });
        if (!result.handled || !s.entered || s.closed) {
            s.close();
            return this.notice(failure || 'Player unavailable.');
        }
        if (!this.world.partyInvite(leader, s.player).ok || !this.world.partyJoin(s.player, leader).ok) {
            s.close();
            return this.notice('Unable to join this party.');
        }
        s.send = msg => this.queue.push(msg);
        this.members.push(s);
        s.player.intuition = true;
        this.link(s, true);
    }

    link(s, regroup) {
        const p = s.player, leader = this.leader.player;
        s.holdPosition = false;
        s.autoCamino = null;
        s.follow = null;
        s.localLeader = leader;
        p.followTargetId = leader.id;
        if (!regroup) return;
        const a = p.position, b = leader.position;
        if (a.z === b.z && Math.max(Math.abs(a.x-b.x), Math.abs(a.y-b.y)) <= 1) return;
        if (p.isDead() || leader.isDead() || p.softDeathUntil > this.world.now() || leader.softDeathUntil > this.world.now() ||
            Number(p.storages.get('trae.optOut')) === 1) {
            return this.notice(p.name + ' cannot regroup right now.');
        }
        const origin = { x: a.x, y: a.y, z: a.z };
        if (!this.world.teleportCreatureNear(p, b, 2)) return this.notice('No free tile for ' + p.name);
        p.target = null;
        p.returnPoint = { ...origin, expiresAt: this.world.now() + 600000 };
        this.world.sendMagicEffect(origin, 102);
        this.world.sendMagicEffect(p.position, 102);
    }

    promote(s) {
        if (s === this.leader) return;
        if (this.active.player.intercambio || s.player.intercambio) return this.notice('Finish trading before promotion.');
        const group = this.world.partyOf(s.player);
        if (!group || !this.members.every(m => group.members.includes(m.player))) {
            return this.notice('Party membership changed. Dismiss and re-add companions.');
        }
        this.world.parties.delete(group.leader.id);
        group.leader = s.player;
        for (const p of group.members) p.partyLeaderId = s.playerId;
        this.world.parties.set(s.playerId, group);
        this.world.emit('onPartyChange', group);
        this.leader = s;
        s.localLeader = null;
        s.player.followTargetId = null;
        s.follow = null;
        for (const other of this.members) {
            if (other === s) continue;
            other.player.intuition = true;
            this.link(other, true);
        }
        this.switchTo(s);
    }

    dismiss(s) {
        if (s === this.leader) return this.notice('Promote another player first.');
        if (s === this.active) {
            this.switchTo(this.leader);
            if (s === this.active) return;
        }
        this.members.splice(this.members.indexOf(s), 1);
        s.close();
    }

    switchTo(next) {
        if (next === this.active) return;
        const old = this.active;
        if (old.player.intercambio || next.player.intercambio) return this.notice('Finish trading before switching.');
        old.autoCamino = null;
        if (old !== this.leader && !old.holdPosition) this.link(old, false);
        old.headless = true;
        old.view.removePlayer(old.playerId);
        this.active = next;
        next.headless = false;
        this.queue.length = 0;
        const p = next.player;
        this.queue.push([SERVER.LOCAL_PARTY, 'switch', {
            modo: { ofensivo: 1, defensivo: 3 }[p.fightMode] || 2,
            perseguir: !!p.chaseMode, seguro: !!p.secureMode, intuicion: !!p.intuition
        }]);
        next.view.addPlayer(p.id);
        for (const msg of next.view.loginMessages(p)) next._send(msg);
        next._flushView();
        next.sendParty();
        this.world.enviarListaVip?.(p);
        this.last = null;
    }
}

module.exports = { LocalParty };
