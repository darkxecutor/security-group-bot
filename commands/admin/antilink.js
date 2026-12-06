const { getAntilink, setAntilink, removeAntilink, resetWarningCount } = require('../../lib/antilinkHelper');
const config = require('../../config');

async function handleAntilinkCommand(sock, chatId, userMessage, senderId, isSenderAdmin, message) {
    try {
        if (!isSenderAdmin) {
            return sock.sendMessage(chatId,
                { text: '⛔ *هذا الأمر للمشرفين فقط.*' }, { quoted: message });
        }

        // استخراج النص بعد كلمة "منع الروابط" أو "antilink" بشكل آمن
        const cleanText = userMessage.replace(/^(منع\s+الروابط|antilink)\s*/i, '').trim().toLowerCase();
        const args = cleanText.split(/\s+/);
        const action = args[0];

        // إذا لم يكتب المستخدم أي إجراء، تظهر له قائمة المساعدة
        if (!action) {
            return sock.sendMessage(chatId, {
                text: `🛡️ *مضاد الروابط — ${config.botName}*\n\n` +
                      `▫️ *.منع الروابط تفعيل* (أو on)\n` +
                      `▫️ *.منع الروابط تعطيل* (أو off)\n` +
                      `▫️ *.منع الروابط اجراء حذف | طرد | تحذير*\n` +
                      `▫️ *.منع الروابط تحذيرات [عدد]*\n` +
                      `▫️ *.منع الروابط حالة* (لمعرفة الإعدادات الحالية)\n` +
                      `▫️ *.منع الروابط reset @عضو* (لتصفير تحذيرات عضو)`
            }, { quoted: message });
        }

        switch (action) {
            case 'on':
            case 'تفعيل': {
                const cur = getAntilink(chatId);
                if (cur && cur.enabled) {
                    return sock.sendMessage(chatId, { text: '⚠️ *مضاد الروابط مفعل بالفعل.*' }, { quoted: message });
                }
                setAntilink(chatId, 'on', 'delete', 3);
                return sock.sendMessage(chatId, { text: '✅ *تم تفعيل مضاد الروابط بنجاح.*\nالإجراء الافتراضي: حذف الرسالة.' }, { quoted: message });
            }
            case 'off':
            case 'تعطيل': {
                const cur = getAntilink(chatId);
                if (!cur || !cur.enabled) {
                    return sock.sendMessage(chatId, { text: '⚠️ *مضاد الروابط معطل بالفعل.*' }, { quoted: message });
                }
                removeAntilink(chatId);
                return sock.sendMessage(chatId, { text: '✅ *تم تعطيل مضاد الروابط.*' }, { quoted: message });
            }
            case 'اجراء':
            case 'set': {
                let act = args[1];
                if (act === 'حذف') act = 'delete';
                if (act === 'طرد') act = 'kick';
                if (act === 'تحذير') act = 'warn';
                
                if (!['delete', 'kick', 'warn'].includes(act)) {
                    return sock.sendMessage(chatId, { text: '❌ *اختر إجراءً صحيحاً: حذف | طرد | تحذير*' }, { quoted: message });
                }
                
                const cur = getAntilink(chatId) || { warnCount: 3 };
                setAntilink(chatId, 'on', act, cur.warnCount);
                
                let actName = act === 'delete' ? 'حذف' : (act === 'kick' ? 'طرد' : 'تحذير');
                return sock.sendMessage(chatId, { text: `✅ *تم تعيين الإجراء إلى: ${actName}*` }, { quoted: message });
            }
            case 'حالة': {
                const st = getAntilink(chatId);
                const isOn = st?.enabled ? '🟢 مفعل' : '🔴 معطل';
                const act = st?.action === 'delete' ? 'حذف' : (st?.action === 'kick' ? 'طرد' : 'تحذير');
                const wc = st?.warnCount || 3;
                
                return sock.sendMessage(chatId, {
                    text: `🛡️ *حالة مضاد الروابط*\n\n` +
                          `الحالة: ${isOn}\n` +
                          `الإجراء: ${act}\n` +
                          `عدد التحذيرات قبل الطرد: ${wc}`
                }, { quoted: message });
            }
            case 'تحذيرات': {
                const n = parseInt(args[1], 10);
                if (isNaN(n) || n < 1) {
                    return sock.sendMessage(chatId, { text: '❌ *أدخل رقماً صحيحاً أكبر من 0.*' }, { quoted: message });
                }
                const cur = getAntilink(chatId) || { action: 'delete' };
                setAntilink(chatId, 'on', cur.action, n);
                return sock.sendMessage(chatId, { text: `✅ *تم تعيين عدد التحذيرات إلى: ${n}*` }, { quoted: message });
            }
            case 'reset': {
                const mention = message.message?.extendedTextMessage?.contextInfo?.mentionedJid?.[0];
                if (!mention) {
                    return sock.sendMessage(chatId, { text: '❌ *يرجى عمل منشن (Reply) للعضو المراد تصفير تحذيراته.*' }, { quoted: message });
                }
                await resetWarningCount(chatId, mention);
                return sock.sendMessage(chatId, { text: '✅ *تم تصفير تحذيرات العضو بنجاح.*' }, { quoted: message });
            }
            default:
                return sock.sendMessage(chatId, { text: '❌ *أمر غير معروف.* اكتب `.منع الروابط` لعرض القائمة.' }, { quoted: message });
        }
    } catch (e) { 
        console.error('Antilink Command Error:', e); 
    }
}

module.exports = { handleAntilinkCommand };