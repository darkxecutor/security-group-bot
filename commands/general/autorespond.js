const autorespond = require('../../lib/autorespond');
const config = require('../../config');

module.exports = async function autorespondCommand(sock, chatId, message, args, isAdmin) {
    try {
        // 1. التحقق من الصلاحيات
        if (!isAdmin) {
            return sock.sendMessage(chatId, { text: '⛔ *عذراً، هذا الأمر للمشرفين فقط.*' }, { quoted: message });
        }

        const cleanArgs = (args || '').trim();
        const parts = cleanArgs.split(/\s+/);
        const sub = parts[0]?.toLowerCase();

        // 2. لوحة المساعدة (عندما يكتب الأمر بدون أي إعدادات)
        if (!sub) {
            return sock.sendMessage(chatId, {
                text: `╭━━≪🤖 *الردود التلقائية* ≫━━╮\n` +
                      `▫️ \`.ردود تفعيل\` (أو on)\n` +
                      `▫️ \`.ردود تعطيل\` (أو off)\n` +
                      `▫️ \`.ردود اضافة [كلمة] | [رد]\`\n` +
                      `▫️ \`.ردود حذف [كلمة]\`\n` +
                      `▫️ \`.ردود قائمة\`\n` +
                      `▫️ \`.ردود حالة\`\n` +
                      `╰━━≪ *${config.botName}* ≫━━╯`
            }, { quoted: message });
        }

        // 3. معالجة الأوامر
        switch (sub) {
            case 'on':
            case 'تفعيل':
                autorespond.setEnabled(chatId, true);
                return sock.sendMessage(chatId, { 
                    text: '✅ *تم تفعيل الردود التلقائية.*' 
                }, { quoted: message });

            case 'off':
            case 'تعطيل':
                autorespond.setEnabled(chatId, false);
                return sock.sendMessage(chatId, { 
                    text: '✅ *تم تعطيل الردود التلقائية.*' 
                }, { quoted: message });

            case 'اضافة':
            case 'add': {
                // استخراج النص بعد كلمة "اضافة"
                const rest = cleanArgs.substring(sub.length).trim();
                
                // التأكد من وجود علامة | للفصل بين الكلمة والرد
                if (!rest.includes('|')) {
                    return sock.sendMessage(chatId, {
                        text: '❌ *صيغة خاطئة.*\nيجب استخدام علامة `|` للفصل بين الكلمة والرد.\n\n💡 *مثال:*\n`.ردود اضافة سلام | وعليكم السلام 🌹`'
                    }, { quoted: message });
                }

                const [trigger, ...respParts] = rest.split('|');
                const response = respParts.join('|').trim();

                if (!trigger?.trim() || !response) {
                    return sock.sendMessage(chatId, {
                        text: '❌ *لا يمكن ترك الكلمة أو الرد فارغاً.*'
                    }, { quoted: message });
                }

                autorespond.addRule(chatId, trigger.trim(), response);
                return sock.sendMessage(chatId, {
                    text: `✅ *تم حفظ الرد بنجاح*\n\n` +
                          `🔑 *عندما يقول:* "${trigger.trim()}"\n` +
                          `💬 *سأرد بـ:* "${response}"`
                }, { quoted: message });
            }

            case 'حذف':
            case 'remove': {
                const trigger = cleanArgs.substring(sub.length).trim();
                if (!trigger) {
                    return sock.sendMessage(chatId, { 
                        text: '❌ *اكتب الكلمة المراد حذفها.*\nمثال: `.ردود حذف سلام`' 
                    }, { quoted: message });
                }
                
                const ok = autorespond.removeRule(chatId, trigger);
                return sock.sendMessage(chatId, {
                    text: ok ? `✅ *تم حذف الرد المرتبط بكلمة:* "${trigger}"` : '⚠️ *هذه الكلمة غير موجودة في القائمة.*'
                }, { quoted: message });
            }

            case 'قائمة':
            case 'list': {
                const rules = autorespond.getRules(chatId);
                const keys = Object.keys(rules);
                
                if (!keys.length) {
                    return sock.sendMessage(chatId, { 
                        text: '📭 *لا توجد ردود تلقائية مضافة في هذه المجموعة.*' 
                    }, { quoted: message });
                }

                const list = keys.map((k, i) => `${i + 1}. "${k}" ➔ "${rules[k]}"`).join('\n');
                return sock.sendMessage(chatId, { 
                    text: `📝 *قائمة الردود (${keys.length}):*\n\n${list}` 
                }, { quoted: message });
            }

            case 'حالة':
            case 'status': {
                const status = autorespond.isEnabled(chatId) ? '🟢 *مفعل*' : '🔴 *معطل*';
                const count = Object.keys(autorespond.getRules(chatId)).length;
                return sock.sendMessage(chatId, {
                    text: `📊 *حالة الردود التلقائية*\n\n` +
                          `الحالة: ${status}\n` +
                          `عدد الردود المضافة: ${count}`
                }, { quoted: message });
            }

            default:
                return sock.sendMessage(chatId, { text: '❌ *أمر غير معروف.* اكتب `.ردود` للمساعدة.' }, { quoted: message });
        }
    } catch (e) {
        console.error('Autorespond Command Error:', e);
        return sock.sendMessage(chatId, { text: '❌ *حدث خطأ داخلي أثناء تنفيذ الأمر.*' }, { quoted: message });
    }
};