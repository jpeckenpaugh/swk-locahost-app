'use strict';

const { lineaDeVision } = require('../world/areas');

// Minimum seconds between uses. Prefer the least recently used eligible spell.
const rotation = [
    ['utani hur', 40], ['exori flam', 14], ['exori vis', 14], ['exori frigo', 14],
    ['exori tera', 14], ['exori', 12], ['utevo lux', 300]
];

// Prepare ammunition even between fights. The regular ammo system handles each shot.
function prepareAmmo(session, now) {
    const {player:p, world:w, engine:{registry}} = session;
    if (p.level < 5 || now < session.nextAmmoCheck || w.equippedIn(p,'ammo')) return false;
    session.nextAmmoCheck = now + 1000;
    if (w.weaponOf(p)?.attributes?.ammoType) return false;
    for (const words of ['adori vita vis', 'adori gran', 'adori']) {
        const h = registry.spells.get(words);
        if (!h?.conjurar || p.level < h.level || p.mana < h.mana || p.soul < h.soul ||
            now < (p.enfriamientos[h.group] || 0) ||
            (!p.unrestrictedSpells && h.vocations && !h.vocations.includes(p.vocation))) continue;
        const id = h.conjurar.a;
        const rune = registry.runes.get(id);
        if (!rune?.autoFire || w.slotOf(id) !== 'ammo' || p.level < rune.level ||
            w.magicLevelOf(p) < rune.magicLevel || !w.canCarry(p,w.weightOfItem(id,1))) continue;
        registry._lanzarHechizo(h,registry.entities.player(p.id),'',true);
        if (w.equippedIn(p,'ammo')?.typeId !== id) return false;
        session.showIncantation(words);
        session.sendInventory();
        session.nextRotationAt = Math.max(session.nextRotationAt || 0, now + 5000);
        return true;
    }
    return false;
}

function rotateSpells(session, now) {
    const { player: p, world: w, engine: {registry} } = session;
    const t = p.target;
    if (now < session.nextRotationAt || !t?.isMonster?.() || t.isDead() ||
        !(t.monsterType?.flags?.hostile || t.monsterType?.hostile) ||
        w.getCreature(t.id) !== t || t.position.z !== p.position.z ||
        !session._withinPartyRange(t) || w.combatBlocked(p,t)) return false;
    session.nextRotationAt = now + 1000;
    const distance = p.position.distanceTo(t.position);
    if (distance > 7 || !lineaDeVision(w.map,p.position,t.position)) return false;
    const actor = registry.entities.player(p.id);
    const history = session.rotationHistory ??= new Map();
    const reserve = Math.max(20, Math.ceil(p.maxMana * 0.15));
    const eligible = [];
    for (const [words, seconds] of rotation) {
        const h = registry.spells.get(words);
        const last = history.get(words) ?? -Infinity;
        if (!h || now < last + seconds * 1000 || p.level < h.level ||
            (!p.unrestrictedSpells && h.vocations && !h.vocations.includes(p.vocation)) ||
            (h.needTarget && distance > h.range)) continue;
        if (words === 'utani hur' && actor.hasCondition('prisa')) continue;
        if (words === 'utevo lux' && actor.hasCondition('luz')) continue;
        if (words === 'exori' && distance > 1) continue;
        if (now < (p.enfriamientos[h.group] || 0) ||
            p.mana < h.mana + reserve || p.soul < h.soul) continue;
        eligible.push({h,last});
    }
    if (!eligible.length) return false;
    eligible.sort((a,b)=>a.last-b.last);
    const oldest = eligible.filter(c=>c.last === eligible[0].last);
    const {h} = oldest[Math.floor(Math.random()*oldest.length)];
    registry._lanzarHechizo(h,actor,'');
    if (!(p.enfriamientos[h.group] > now)) return false;
    session.showIncantation(h.words);
    history.set(h.words,now);
    session.nextRotationAt = now + 5000 + Math.floor(Math.random()*3001);
    return true;
}

module.exports = { prepareAmmo, rotateSpells };
