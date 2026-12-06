const { addWelcome, delWelcome, isWelcomeOn, getWelcome } = require('../../lib/index');
const { resetCounter, WELCOME_MESSAGES } = require('../../lib/welcomeMessages');
const isAdmin = require('../../lib/isAdmin');
const config = require('../../config');

module.exports = async function welcomeCommand(sock, chatId, message, match, senderId) {
    try {
        if (!chatId.endsWith('@g.us')) {
            return sock.sendMessage(chatId, { text: '⚠️ *هذا الأمر يعمل في المجموعات فقط.*' }, { quoted: message });
        }

        // 🛡️ التحقق من الصلاحيات (إصلاح أمني هام)
        const { isSenderAdmin } = await isAdmin(sock, chatId, senderId || message.key.participant);
        if (!isSenderAdmin && !message.key.fromMe) {
            return sock.sendMessage(chatId, { text: '⛔ *عذراً، هذا الأمر للمشرفين فقط.*' }, { quoted: message });
        }

        // إذا لم يكتب أي أمر بعد كلمة "ترحيب"
        if (!match) {
            const cur = await getWelcome(chatId);
            const mode = !cur ? '🔴 معطل'
                         : cur === 'random' ? '🎲 عشوائي (20 رسالة)'
                         : '✏️ رسالة مخصصة';
            
            return sock.sendMessage(chatId, {
                text: `╭━━≪📥 *إعداد الترحيب* ≫━━╮\n` +
                      `📊 *الوضع الحالي:* ${mode}\n\n` +
                      `💡 *الأوامر المتاحة:*\n` +
                      `▫️ \`.ترحيب on\` — تفعيل (رسائل عشوائية)\n` +
                      `▫️ \`.ترحيب off\` — تعطيل\n` +
                      `▫️ \`.ترحيب عشوائي\` — تحويل للوضع العشوائي\n` +
                      `▫️ \`.ترحيب set رسالتك\` — رسالة مخصصة\n\n` +
                      `*المتغيرات المتاحة:*\n` +
                      `{user} : اسم العضو\n` +
                      `{group} : اسم المجموعة\n` +
                      `{description} : وصف المجموعة\n` +
                      `╰━━≪ *${config.botName}* ≫━━╯`
            }, { quoted: message });
        }

        // فصل الأمر عن النص
        const parts = match.trim().split(/\s+/);
        const cmd = parts[0].toLowerCase();
        const custom = parts.slice(1).join(' ');

        // 1. تفعيل الترحيب (عشوائي)
        if (cmd === 'on' || cmd === 'تفعيل') {
            await addWelcome(chatId, true, 'random');
            resetCounter(chatId);
            return sock.sendMessage(chatId, {
                text: '✅ *تم تفعيل الترحيب*\n🎲 سيتم استخدام 20 رسالة عشوائية تتغير مع كل عضو جديد.'
            }, { quoted: message });
        }

        // 2. تعطيل الترحيب
        if (cmd === 'off' || cmd === 'تعطيل') {
            await delWelcome(chatId);
            return sock.sendMessage(chatId, { text: '✅ *تم تعطيل رسائل الترحيب.*' }, { quoted: message });
        }

        // 3. التحويل للوضع العشوائي
        if (cmd === 'عشوائي' || cmd === 'random') {
            await addWelcome(chatId, true, 'random');
            resetCounter(chatId);
            return sock.sendMessage(chatId, {
                text: '🎲 *تم التحويل للوضع العشوائي*\nسيتم اختيار رسالة مختلفة من أصل 20 رسالة مع كل دخول.'
            }, { quoted: message });
        }

        // 4. تخصيص رسالة معينة
        if (cmd === 'set' || cmd === 'تخصيص') {
            if (!custom) {
                return sock.sendMessage(chatId, { 
                    text: '⚠️ *يرجى كتابة الرسالة بعد كلمة set.*\nمثال: `.ترحيب set أهلاً بك يا {user} في {group}`' 
                }, { quoted: message });
            }
            
            // إضافة {user} تلقائياً إذا لم يكتبها المشرف (حتى لا يظهر البوت بدون اسم)
            if (!custom.includes('{user}')) {
                custom += ' {user}';
            }

            await addWelcome(chatId, true, custom);
            return sock.sendMessage(chatId, {
                text: `✅ *تم حفظ رسالة الترحيب المخصصة:*\n\n${custom}\n\n💡 *لاسترجاع الوضع العشوائي:* \`.ترحيب عشوائي\``
            }, { quoted: message });
        }

        // 5. عرض القائمة
        if (cmd === 'قائمة' || cmd === 'list') {
            return sock.sendMessage(chatId, {
                text: `📋 *قائمة الرسائل العشوائية*\n\n` +
                      `العدد المتوفر: ${WELCOME_MESSAGES.length} رسالة\n` +
                      `🎲 تتناوب تلقائياً عند كل دخول جديد.\n\n` +
                      `*مثال للرسالة الأولى:*\n` +
                      `${WELCOME_MESSAGES[0].replace(/{user}/g, '@اسم').replace(/{group}/g, 'المجموعة')}`
            }, { quoted: message });
        }

        return sock.sendMessage(chatId, { 
            text: '❌ *أمر غير صالح.*\nاستخدم: `.ترحيب` لعرض القائمة الكاملة.' 
        }, { quoted: message });

    } catch (e) {
        console.error('Welcome Command Error:', e);
    }
};