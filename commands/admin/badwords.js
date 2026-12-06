const badwords = require('../../lib/badwords');
const config = require('../../config');

module.exports = async function badwordsCommand(sock, chatId, message, args, isAdmin) {
    try {
        if (!isAdmin) {
            return sock.sendMessage(chatId, { text: '⛔ *للمشرفين فقط.*' }, { quoted: message });
        }

        const parts = (args || '').trim().toLowerCase().split(/\s+/);
        const sub = parts[0];

        if (!sub) {
            return sock.sendMessage(chatId, {
                text: `╭━━≪🛡️ *فلتر الكلمات السيئة* ≫━━╮\n` +
                      `▫️ .منع الكلمات تفعيل / تعطيل\n` +
                      `▫️ .منع الكلمات اضافة [كلمة]\n` +
                      `▫️ .منع الكلمات حذف [كلمة]\n` +
                      `▫️ .منع الكلمات مسح (لحذف القائمة كاملة)\n` +
                      `▫️ .منع الكلمات قائمة\n` +
                      `▫️ .منع الكلمات حالة\n` +
                      `╰━━≪ *${config.botName}* ≫━━╯`
            }, { quoted: message });
        }

        switch (sub) {
            case 'on':
            case 'تفعيل':
                badwords.setEnabled(chatId, true);
                return sock.sendMessage(chatId, {
                    text: '✅ *تم تفعيل الفلتر.*\n⚠️ كل كلمة سيئة = تحذير | 3 تحذيرات = طرد'
                }, { quoted: message });

            case 'off':
            case 'تعطيل':
                badwords.setEnabled(chatId, false);
                return sock.sendMessage(chatId, { text: '✅ *تم تعطيل الفلتر.*' }, { quoted: message });

            case 'status':
            case 'حالة': {
                const en = badwords.isEnabled(chatId);
                const cnt = badwords.getGroupWords(chatId).length;
                return sock.sendMessage(chatId, {
                    text: `📊 *حالة الفلتر*\nالحالة: ${en ? '🟢 مفعل' : '🔴 معطل'}\nالكلمات المضافة: ${cnt}`
                }, { quoted: message });
            }

            case 'اضافة':
            case 'add': {
                const word = parts.slice(1).join(' ').trim();
                if (!word || word.length < 2) return sock.sendMessage(chatId, { text: '❌ *اكتب كلمة صحيحة (حرفين على الأقل).*' }, { quoted: message });
                const ok = badwords.addWord(chatId, word);
                return sock.sendMessage(chatId, {
                    text: ok ? `✅ *تمت إضافة الكلمة:* ${word}` : '⚠️ *هذه الكلمة موجودة بالفعل.*'
                }, { quoted: message });
            }

            case 'حذف':
            case 'remove': {
                const word = parts.slice(1).join(' ').trim();
                if (!word) return sock.sendMessage(chatId, { text: '❌ *اكتب الكلمة المراد حذفها.*' }, { quoted: message });
                const ok = badwords.removeWord(chatId, word);
                return sock.sendMessage(chatId, {
                    text: ok ? `✅ *تم حذف الكلمة:* ${word}` : '⚠️ *هذه الكلمة غير موجودة بالقائمة.*'
                }, { quoted: message });
            }
            
            case 'مسح':
            case 'clear': {
                // افتراض أن دالة الحذف تقبل مصفوفة أو نقوم بتصفيرها
                const words = badwords.getGroupWords(chatId);
                if (words.length === 0) return sock.sendMessage(chatId, { text: '📭 *القائمة فارغة بالفعل.*' }, { quoted: message });
                
                for (const w of words) {
                    badwords.removeWord(chatId, w);
                }
                return sock.sendMessage(chatId, { text: '✅ *تم مسح جميع الكلمات بنجاح.*' }, { quoted: message });
            }

            case 'قائمة':
            case 'list': {
                const words = badwords.getGroupWords(chatId);
                if (!words.length) return sock.sendMessage(chatId, { text: '📭 *لا توجد كلمات مخصصة في هذه المجموعة.*' }, { quoted: message });
                
                // عرض الكلمات على شكل أعمدة لتوفير المساحة
                const formattedWords = words.map((w, i) => `${i + 1}. ${w}`).join('\n');
                return sock.sendMessage(chatId, {
                    text: `📝 *قائمة الكلمات الممنوعة (${words.length}):*\n\n${formattedWords}`
                }, { quoted: message });
            }

            default:
                return sock.sendMessage(chatId, { text: '❌ *أمر غير معروف.*' }, { quoted: message });
        }
    } catch (e) {
        console.error('Badwords Command Error:', e);
    }
};