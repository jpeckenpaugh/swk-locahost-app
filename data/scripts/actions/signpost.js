'use strict';

/**
 * SIGNPOSTS — readable weathered signposts (Wukong Isle).
 *
 * The map stores each sign's inscription in `attributes.text` on the item.
 * Older or plain signs may only carry a `description`; if neither exists we
 * still say something readable instead of failing silently.
 */

const SIGNPOST = 40107;
const FALLBACK_TEXT = 'The weathered sign is illegible.';

module.exports = {
    type: 'action',
    ids: [SIGNPOST],

    onUse(player, item) {
        let text = null;
        if (item && typeof item.getAttribute === 'function') {
            const own = item.getAttribute('text');
            if (own !== undefined && own !== null && String(own).trim() !== '') {
                text = String(own);
            } else {
                const description = item.getAttribute('description');
                if (description !== undefined && description !== null && String(description).trim() !== '') {
                    text = String(description);
                }
            }
        }
        if (!text) {
            text = FALLBACK_TEXT;
        }
        if (player && typeof player.sendTextMessage === 'function') {
            player.sendTextMessage('The sign reads: ' + text);
        }
        return true;
    }
};
