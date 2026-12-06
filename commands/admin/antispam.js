const antispam = require('../../lib/antispam');
const config = require('../../config');

module.exports = async function antispamCommand(sock, chatId, message, args, isAdmin) {
    try {
        if (!isAdmin) return sock.sendMessage(chatId, { text: '⛔ *للمشرفين فقط.*' }, { quoted: message });

        const parts = (args || '').trim().toLowerCase().split(/\s+/);
        const sub = parts[0];

        if (!sub) {
            return sock.sendMessage(chatId, {
                text: `╭━━≪⚡ *مضاد السبام* ≫━━╮\n` +
                      `▫️ .مضاد السبام تفعيل\n` +
                      `▫️ .مضاد السبام تعطيل\n` +
                      `▫️ .مضاد السبام اعداد [رسائل] [ثواني]\n` +
                      `▫️ .مضاد السبام حالة\n` +
                      `╰━━≪ *${config.botName}* ≫━━╯`
            }, { quoted: message });
        }

        switch (sub) {
            case 'on':
            case 'تفعيل':
                antispam.setEnabled(chatId, true, 5, 10);
                return sock.sendMessage(chatId, {
                    text: '✅ *تم تفعيل مضاد السبام.*\n⚠️ الإعداد الافتراضي: 5 رسائل في 10 ثواني.'
                }, { quoted: message });

            case 'off':
            case 'تعطيل':
                antispam.setEnabled(chatId, false);
                return sock.sendMessage(chatId, { text: '✅ *تم تعطيل مضاد السبام.*' }, { quoted: message });

            case 'اعداد':
            case 'config': {
                const max = parseInt(parts[1], 10);
                const win = parseInt(parts[2], 10);
                if (isNaN(max) || isNaN(win) || max < 2 || win < 2) {
                    return sock.sendMessage(chatId, { text: '❌ *مثال صحيح:* `.مضاد السبام اعداد 5 10`' }, { quoted: message });
                }
                antispam.setEnabled(chatId, true, max, win);
                return sock.sendMessage(chatId, {
                    text: `✅ *تم الحفظ بنجاح*\n📩 الحد: ${max} رسائل\n⏱️ النافذة الزمنية: ${win} ثواني`
                }, { quoted: message });
            }

            case 'حالة':
            case 'status': {
                const c = antispam.getConfig(chatId);
                return sock.sendMessage(chatId, {
                    text: `📊 *حالة مضاد السبام*\n` +
                          `الحالة: ${c.enabled ? '🟢 مفعل' : '🔴 معطل'}\n` +
                          `الحد: ${c.maxMessages} رسائل / ${c.windowSec} ثواني`
                }, { quoted: message });
            }

            default:
                return sock.sendMessage(chatId, { text: '❌ *أمر غير معروف.*' }, { quoted: message });
        }
    } catch (e) {
        console.error('Antispam Command Error:', e);
    }
};