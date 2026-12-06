const antidelete = require('../../lib/antidelete');

async function antideleteCommand(sock, chatId, message, args, isAdmin) {
    if (!isAdmin) return sock.sendMessage(chatId, { text: '⛔ للمشرفين فقط.' }, { quoted: message });
    const sub = args.trim().toLowerCase();

    if (sub === 'on' || sub === 'تفعيل') {
        antidelete.setEnabled(chatId, true);
        return sock.sendMessage(chatId, { text: '✅ *مضاد الحذف مفعل.*' }, { quoted: message });
    }
    if (sub === 'off' || sub === 'تعطيل') {
        antidelete.setEnabled(chatId, false);
        return sock.sendMessage(chatId, { text: '✅ *تم التعطيل.*' }, { quoted: message });
    }
    if (sub === 'المحذوفة' || sub === 'recent') {
        const recent = antidelete.getRecent(chatId, 10);
        if (!recent.length) return sock.sendMessage(chatId, { text: '📭 لا توجد رسائل محذوفة.' }, { quoted: message });
        const list = recent.map((r, i) => {
            const name = r.sender?.split('@')[0] || '؟';
            return `${i + 1}. @${name}: ${r.text.slice(0, 100)}`;
        }).join('\n\n');
        return sock.sendMessage(chatId, {
            text: `🗂️ *آخر الرسائل المحذوفة*\n\n${list}`,
            mentions: recent.map(r => r.sender).filter(Boolean)
        }, { quoted: message });
    }

    return sock.sendMessage(chatId, {
        text: `🗂️ *مضاد الحذف*\n\n` +
              `.مضاد الحذف تفعيل\n` +
              `.مضاد الحذف تعطيل\n` +
              `.مضاد الحذف المحذوفة\n\n` +
              `الحالة: ${antidelete.isEnabled(chatId) ? '🟢 مفعل' : '🔴 معطل'}`
    }, { quoted: message });
}

module.exports = antideleteCommand;