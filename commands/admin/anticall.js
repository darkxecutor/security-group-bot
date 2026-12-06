const anticall = require('../../lib/anticall');
const config = require('../../config');

module.exports = async function anticallCommand(sock, chatId, message, args, isAdmin) {
    try {
        // 1. التحقق من صلاحيات المشرف
        if (!isAdmin) {
            return sock.sendMessage(chatId, { 
                text: '⛔ *عذراً، هذا الأمر مخصص لمشرفي المجموعة فقط.*' 
            }, { quoted: message });
        }

        // 2. تنظيف المدخلات (لمنع انهيار البوت إذا كان args فارغاً)
        const sub = (args || '').trim().toLowerCase();

        // 3. التحقق من أمر التفعيل
        if (['on', 'تفعيل', '1'].includes(sub)) {
            if (anticall.isEnabled()) {
                return sock.sendMessage(chatId, { 
                    text: '⚠️ *مضاد المكالمات مفعل بالفعل.*' 
                }, { quoted: message });
            }
            anticall.setEnabled(true);
            return sock.sendMessage(chatId, { 
                text: '✅ *تم تفعيل مضاد المكالمات بنجاح.*\n📞 أي مكالمة للبوت سيتم رفضها تلقائياً.' 
            }, { quoted: message });
        }
        
        // 4. التحقق من أمر التعطيل
        if (['off', 'تعطيل', '0'].includes(sub)) {
            if (!anticall.isEnabled()) {
                return sock.sendMessage(chatId, { 
                    text: '⚠️ *مضاد المكالمات معطل بالفعل.*' 
                }, { quoted: message });
            }
            anticall.setEnabled(false);
            return sock.sendMessage(chatId, { 
                text: '✅ *تم تعطيل مضاد المكالمات.*\n📞 البوت الآن لن يرفض المكالمات.' 
            }, { quoted: message });
        }

        // 5. عرض لوحة الحالة والمساعدة (إذا لم يكتب المستخدم تفعيل أو تعطيل)
        const status = anticall.isEnabled() ? '🟢 *مُفعّل*' : '🔴 *مُعطّل*';
        
        return sock.sendMessage(chatId, {
            text: `╭━━≪📞 *مضاد المكالمات* ≫━━╮\n` +
                  `📊 *الحالة الحالية:* ${status}\n\n` +
                  `💡 *طريقة الاستخدام:*\n` +
                  `▫️ \`.anticall on\` للتفعيل\n` +
                  `▫️ \`.anticall off\` للتعطيل\n` +
                  `╰━━≪ *${config.botName}* ≫━━╯`
        }, { quoted: message });

    } catch (e) {
        console.error('Anticall Command Error:', e);
        return sock.sendMessage(chatId, { 
            text: '❌ *حدث خطأ داخلي أثناء تنفيذ الأمر.*' 
        }, { quoted: message });
    }
};