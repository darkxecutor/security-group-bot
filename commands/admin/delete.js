const isAdmin = require('../../lib/isAdmin');
const store = require('../../lib/store');
const config = require('../../config');

module.exports = async function deleteCommand(sock, chatId, message, senderId) {
    try {
        // 1. التحقق من الصلاحيات (للمجموعات فقط)
        if (chatId.endsWith('@g.us')) {
            const { isSenderAdmin, isBotAdmin } = await isAdmin(sock, chatId, senderId);
            if (!isBotAdmin) {
                return sock.sendMessage(chatId, { text: '⚠️ *يجب أن أكون مشرفاً (Admin) لحذف الرسائل.*' }, { quoted: message });
            }
            if (!isSenderAdmin && !message.key.fromMe) {
                return sock.sendMessage(chatId, { text: '⛔ *عذراً، هذا الأمر للمشرفين فقط.*' }, { quoted: message });
            }
        }

        // 2. استخراج النص والعدد
        const text = message.message?.conversation || message.message?.extendedTextMessage?.text || '';
        const parts = text.trim().split(/\s+/);
        let count = null;
        
        if (parts.length > 1) {
            const n = parseInt(parts[1], 10);
            if (!isNaN(n) && n > 0) count = Math.min(n, 50); // الحد الأقصى 50 رسالة لتجنب البطء
        }

        const ctx = message.message?.extendedTextMessage?.contextInfo || {};
        const replied = ctx.participant;
        const mentioned = ctx.mentionedJid?.[0];

        // إذا لم يحدد عدد ولم يرد على أحد ولم يمنشن
        if (!count && !replied && !mentioned) {
            return sock.sendMessage(chatId, {
                text: `╭━━≪🗑️ *أمر الحذف* ≫━━╮\n` +
                      `▫️ \`.حذف 5\` (لحذف آخر 5 رسائل)\n` +
                      `▫️ \`.حذف 3 @عضو\` (لحذف رسائل عضو معين)\n` +
                      `▫️ (قم بالرد على رسالة واكتب \`.حذف\`)\n` +
                      `╰━━≪ *${config.botName}* ≫━━╯`
            }, { quoted: message });
        }
        
        if (!count) count = 1;

        // 3. البحث عن الرسائل في الذاكرة
        const msgs = Array.isArray(store.messages[chatId]) ? store.messages[chatId] : [];
        const target = replied || mentioned || null;
        const toDelete = [];

        for (let i = msgs.length - 1; i >= 0 && toDelete.length < count; i--) {
            const m = msgs[i];
            if (!m.key?.id || m.key.id === message.key.id) continue;
            if (m.message?.protocolMessage) continue;
            
            // إذا كان هناك هدف محدد، احذف رسائله فقط
            if (target && (m.key.participant || m.key.remoteJid) !== target) continue;
            
            toDelete.push(m);
        }

        if (toDelete.length === 0) {
            return sock.sendMessage(chatId, { text: '⚠️ *لم يتم العثور على رسائل قابلة للحذف في الذاكرة.*' }, { quoted: message });
        }

        // 4. تنفيذ الحذف
        let deleted = 0;
        for (const m of toDelete) {
            try {
                await sock.sendMessage(chatId, {
                    delete: {
                        remoteJid: chatId,
                        fromMe: false,
                        id: m.key.id,
                        participant: m.key.participant || chatId
                    }
                });
                deleted++;
                // تأخير بسيط جداً لمنع الحظر من واتساب
                await new Promise(r => setTimeout(r, 300)); 
            } catch (err) {
                // تجاهل الخطأ إذا كانت الرسالة قديمة جداً
            }
        }

        if (deleted > 0) {
            try { await sock.sendMessage(chatId, { react: { text: '✅', key: message.key } }); } catch (_) {}
        } else {
            await sock.sendMessage(chatId, { text: '❌ *تعذر حذف الرسائل. قد تكون قديمة جداً (مرت أكثر من ساعة).*' }, { quoted: message });
        }

    } catch (e) {
        console.error('Delete Command Error:', e);
    }
};