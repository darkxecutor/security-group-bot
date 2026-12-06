const { addGoodbye, delGoodBye, isGoodByeOn } = require('../../lib/index');
const isAdmin = require('../../lib/isAdmin');
const config = require('../../config');

module.exports = async function goodbyeCommand(sock, chatId, message, match, senderId) {
    try {
        if (!chatId.endsWith('@g.us')) {
            return sock.sendMessage(chatId, { text: '⚠️ *هذا الأمر يعمل في المجموعات فقط.*' }, { quoted: message });
        }

        // 🛡️ التحقق من الصلاحيات (إصلاح أمني هام)
        const { isSenderAdmin } = await isAdmin(sock, chatId, senderId || message.key.participant);
        if (!isSenderAdmin && !message.key.fromMe) {
            return sock.sendMessage(chatId, { text: '⛔ *عذراً، هذا الأمر للمشرفين فقط.*' }, { quoted: message });
        }

        // إذا لم يكتب أي شيء بعد الأمر
        if (!match) {
            return sock.sendMessage(chatId, {
                text: `╭━━≪📤 *إعداد رسالة الوداع* ≫━━╮\n` +
                      `✅ \`.وداع on\` (للتفعيل)\n` +
                      `🚫 \`.وداع off\` (للتعطيل)\n` +
                      `🛠️ \`.وداع set رسالتك\` (لتخصيص الرسالة)\n\n` +
                      `💡 *المتغيرات المتاحة:*\n` +
                      `▫️ {user} : اسم العضو\n` +
                      `▫️ {group} : اسم المجموعة\n` +
                      `╰━━≪ *${config.botName}* ≫━━╯`
            }, { quoted: message });
        }

        const parts = match.trim().split(/\s+/);
        const cmd = parts[0].toLowerCase();
        const custom = parts.slice(1).join(' ');

        // 1. أمر التفعيل
        if (cmd === 'on' || cmd === 'تفعيل') {
            if (await isGoodByeOn(chatId)) {
                return sock.sendMessage(chatId, { text: '⚠️ *رسائل الوداع مفعلة بالفعل.*' }, { quoted: message });
            }
            await addGoodbye(chatId, true, 'Goodbye {user} 👋');
            return sock.sendMessage(chatId, { text: '✅ *تم تفعيل رسائل الوداع بنجاح.*' }, { quoted: message });
        }

        // 2. أمر التعطيل
        if (cmd === 'off' || cmd === 'تعطيل') {
            await delGoodBye(chatId);
            return sock.sendMessage(chatId, { text: '✅ *تم تعطيل رسائل الوداع.*' }, { quoted: message });
        }

        // 3. تخصيص الرسالة
        if (cmd === 'set' || cmd === 'تخصيص') {
            if (!custom) {
                return sock.sendMessage(chatId, { text: '⚠️ *يرجى كتابة الرسالة بعد كلمة set.*\nمثال: `.وداع set وداعاً {user}`' }, { quoted: message });
            }
            
            // التحقق من وجود المتغيرات (اختياري، لكنه مفيد)
            if (!custom.includes('{user}')) {
                custom += ' {user}';
            }

            await addGoodbye(chatId, true, custom);
            return sock.sendMessage(chatId, { 
                text: `✅ *تم حفظ رسالة الوداع الجديدة:*\n\n${custom}` 
            }, { quoted: message });
        }

        return sock.sendMessage(chatId, { text: '❌ *أمر غير صالح. اكتب `.وداع` لعرض القائمة.*' }, { quoted: message });

    } catch (e) {
        console.error('Goodbye Command Error:', e);
    }
};