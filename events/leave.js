const { isGoodByeOn, getGoodbye } = require('../lib/index');
const config = require('../config');

async function handleLeave(sock, groupId, participants) {
    try {
        if (!(await isGoodByeOn(groupId))) return;
        
        const custom = await getGoodbye(groupId);
        const meta = await sock.groupMetadata(groupId).catch(() => null);
        if (!meta) return;

        for (const p of participants || []) {
            const jid = typeof p === 'string' ? p : p.id;
            if (!jid) continue;

            try {
                const name = jid.split('@')[0];
                const template = custom || `Goodbye @{user} 👋\n\n> ${config.botName}`;
                
                const finalMsg = template
                    .replace(/{user}/g, `@${name}`)
                    .replace(/{group}/g, meta.subject || 'المجموعة')
                    .replace(/{description}/g, meta.desc || 'لا يوجد وصف.');

                await sock.sendMessage(groupId, {
                    text: finalMsg,
                    mentions: [jid]
                });

                await new Promise(r => setTimeout(r, 800));
            } catch (memberErr) {
                console.error(`❌ خطأ أثناء توديع العضو ${jid}:`, memberErr.message);
            }
        }
    } catch (e) { 
        console.error('Leave Event Error:', e); 
    }
}

module.exports = { handleLeave };