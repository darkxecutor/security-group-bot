const isAdmin = require('../../lib/isAdmin');
const { isSudo } = require('../../lib/index'); // تأكد من المسار الصحيح لدالة isSudo في مشروعك
const config = require('../../config');

module.exports = async function kickCommand(sock, chatId, senderId, mentionedJids, message) {
    try {
        // 1. التأكد من أن الأمر يُستخدم في مجموعة فقط
        if (!chatId.endsWith('@g.us')) {
            return sock.sendMessage(chatId, { 
                text: '⚠️ *هذا الأمر يعمل داخل المجموعات فقط.*' 
            }, { quoted: message });
        }

        const isOwner = message.key.fromMe;
        const senderIsSudo = await isSudo(senderId).catch(() => false);

        // 2. التحقق من الصلاحيات
        if (!isOwner && !senderIsSudo) {
            const { isSenderAdmin, isBotAdmin } = await isAdmin(sock, chatId, senderId);
            
            if (!isBotAdmin) {
                return sock.sendMessage(chatId, { 
                    text: '⚠️ *يجب ترقية البوت مشرفاً (Admin) أولاً لكي أتمكن من الطرد.*' 
                }, { quoted: message });
            }
            if (!isSenderAdmin) {
                return sock.sendMessage(chatId, { 
                    text: '⛔ *عذراً، هذا الأمر مخصص لمشرفي المجموعة فقط.*' 
                }, { quoted: message });
            }
        }

        // إرسال تفاعل (بداية العملية)
        try { await sock.sendMessage(chatId, { react: { text: '⏳', key: message.key } }); } catch (_) {}

        // 3. استخراج الأعضاء المستهدفين (بالمنشن أو بالرد)
        let users = [];
        if (mentionedJids?.length) {
            users = mentionedJids;
        } else if (message.message?.extendedTextMessage?.contextInfo?.participant) {
            users = [message.message.extendedTextMessage.contextInfo.participant];
        }

        // إزالة التكرار في حال تم منشن نفس الشخص مرتين
        users = [...new Set(users)];

        if (!users.length) {
            return sock.sendMessage(chatId, {
                text: `╭━━≪👢 *أمر الطرد* ≫━━╮\n` +
                      `💡 *طريقة الاستخدام:*\n` +
                      `▫️ بالمنشن: \`.طرد @عضو\`\n` +
                      `▫️ بالرد: قم بالرد على رسالة العضو واكتب \`.طرد\`\n` +
                      `╰━━≪ *${config.botName}* ≫━━╯`
            }, { quoted: message });
        }

        // 4. حماية (منع طرد البوت نفسه أو طرد المرسل)
        const botId = (sock.user?.id || '').split(':')[0];
        const botLid = (sock.user?.lid || '').split(':')[0];
        
        users = users.filter(u => {
            const isBot = u.includes(botId) || (botLid && u.includes(botLid));
            const isSender = u === senderId;
            return !isBot && !isSender;
        });

        if (!users.length) {
            return sock.sendMessage(chatId, { 
                text: '⚠️ *لا يمكنني طرد البوت أو طردك أنت!*' 
            }, { quoted: message });
        }

        // 5. تنفيذ الطرد
        // تأخير لمدة ثانية لتجنب الحظر من واتساب (Rate Limit)
        await new Promise(r => setTimeout(r, 1000));
        
        await sock.groupParticipantsUpdate(chatId, users, 'remove');

        // 6. رسالة النجاح
        const names = users.map(u => `@${u.split('@')[0]}`).join(' , ');
        await sock.sendMessage(chatId, {
            text: `╭━━≪👢 *تم الطرد بنجاح* ≫━━╮\n` +
                  `✅ *الأعضاء:* ${names}\n` +
                  `╰━━≪ *${config.botName}* ≫━━╯`,
            mentions: users
        }, { quoted: message });

        // تفاعل النجاح
        try { await sock.sendMessage(chatId, { react: { text: '✅', key: message.key } }); } catch (_) {}

    } catch (e) {
        console.error('Kick Command Error:', e);
        
        // تفاعل الفشل
        try { await sock.sendMessage(chatId, { react: { text: '❌', key: message.key } }); } catch (_) {}
        
        // تحليل سبب الفشل وإرسال رسالة مناسبة
        let errorMsg = '❌ *فشل الطرد.*';
        if (e.message?.includes('403')) {
            errorMsg += '\nالسبب: لا أمتلك صلاحية طرد هذا الشخص (قد يكون مشرفاً).';
        } else if (e.message?.includes('404')) {
            errorMsg += '\nالسبب: العضو ليس موجوداً في المجموعة بالفعل.';
        } else {
            errorMsg += '\nتأكد من أن البوت مشرف، وأن العضو موجود في المجموعة.';
        }
        
        await sock.sendMessage(chatId, { text: errorMsg }, { quoted: message });
    }
};