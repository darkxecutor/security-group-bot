const fs = require('fs');
const path = require('path');
const isAdmin = require('../../lib/isAdmin');
const { isSudo } = require('../../lib/index'); // تأكد من أن مسار isSudo صحيح في مشروعك
const config = require('../../config');

const BANNED_FILE = path.join(__dirname, '../../data/banned.json');

// التأكد من وجود مجلد البيانات وملف الحظر
const DATA_DIR = path.join(__dirname, '../../data');
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

function load() {
    try {
        if (!fs.existsSync(BANNED_FILE)) {
            fs.writeFileSync(BANNED_FILE, JSON.stringify([], null, 2));
            return [];
        }
        return JSON.parse(fs.readFileSync(BANNED_FILE, 'utf8'));
    } catch (e) {
        console.error('Error loading banned list:', e);
        return [];
    }
}

function save(list) {
    try {
        fs.writeFileSync(BANNED_FILE, JSON.stringify(list, null, 2));
    } catch (e) {
        console.error('Error saving banned list:', e);
    }
}

module.exports = async function banCommand(sock, chatId, message) {
    try {
        const isGroup = chatId.endsWith('@g.us');
        const senderId = message.key.participant || message.key.remoteJid;

        // 1. التحقق من الصلاحيات
        if (isGroup) {
            const { isSenderAdmin, isBotAdmin } = await isAdmin(sock, chatId, senderId);
            
            if (!isBotAdmin) {
                return sock.sendMessage(chatId, { 
                    text: '❌ *يجب أن أكون مشرفاً (Admin) لكي أتمكن من الحظر.*' 
                }, { quoted: message });
            }
            if (!isSenderAdmin && !message.key.fromMe) {
                return sock.sendMessage(chatId, { 
                    text: '⛔ *عذراً، هذا الأمر مخصص لمشرفي المجموعة فقط.*' 
                }, { quoted: message });
            }
        } else {
            // في المحادثة الخاصة، فقط المطور (Sudo) يمكنه استخدام الأمر
            if (!message.key.fromMe && !(await isSudo(senderId))) {
                return sock.sendMessage(chatId, { 
                    text: '⛔ *هذا الأمر مخصص للمطور فقط في المحادثة الخاصة.*' 
                }, { quoted: message });
            }
        }

        // 2. استخراج العضو المستهدف (بالمنشن أو بالرد)
        const ctx = message.message?.extendedTextMessage?.contextInfo;
        const target = ctx?.mentionedJid?.[0] || ctx?.participant;

        if (!target) {
            return sock.sendMessage(chatId, {
                text: `╭━━≪🔨 *أمر الحظر* ≫━━╮\n` +
                      `💡 *طريقة الاستخدام:*\n` +
                      `▫️ بالمنشن: \`.حظر @عضو\`\n` +
                      `▫️ بالرد: قم بالرد على رسالة العضو واكتب \`.حظر\`\n` +
                      `╰━━≪ *${config.botName}* ≫━━╯`
            }, { quoted: message });
        }

        // 3. التحقق من أن العضو ليس البوت نفسه
        const botId = (sock.user?.id || '').split(':')[0] + '@s.whatsapp.net';
        if (target === botId) {
            return sock.sendMessage(chatId, { 
                text: '⚠️ *لا يمكنني حظر نفسي!*' 
            }, { quoted: message });
        }

        // التحقق من أن العضو ليس هو من يرسل الأمر
        if (target === senderId) {
            return sock.sendMessage(chatId, { 
                text: '⚠️ *لا يمكنك حظر نفسك!*' 
            }, { quoted: message });
        }

        // 4. التحقق من قائمة الحظر
        const list = load();
        if (list.includes(target)) {
            return sock.sendMessage(chatId, {
                text: `ℹ️ *العضو @${target.split('@')[0]} محظور بالفعل في النظام.*`,
                mentions: [target]
            }, { quoted: message });
        }

        // 5. تنفيذ الحظر
        list.push(target);
        save(list);

        // إرسال تفاعل (Reaction) نجاح
        try { await sock.sendMessage(chatId, { react: { text: '🔨', key: message.key } }); } catch (_) {}

        // إرسال رسالة التأكيد
        return sock.sendMessage(chatId, {
            text: `╭━━≪🚫 *حظر عضو* ≫━━╮\n` +
                  `👤 *العضو:* @${target.split('@')[0]}\n` +
                  `✅ *تم إضافته إلى قائمة الحظر بنجاح.*\n` +
                  `⚠️ لن يتمكن من استخدام أوامر البوت بعد الآن.\n` +
                  `╰━━≪ *${config.botName}* ≫━━╯`,
            mentions: [target]
        }, { quoted: message });

    } catch (e) {
        console.error('Ban Command Error:', e);
        return sock.sendMessage(chatId, { 
            text: '❌ *حدث خطأ داخلي أثناء محاولة حظر العضو.*' 
        }, { quoted: message });
    }
};