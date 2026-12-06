const fs = require('fs');
const path = require('path');
const isAdmin = require('../../lib/isAdmin');
const config = require('../../config');

const FILE = path.join(__dirname, '../../data/warnings.json');

// التأكد من وجود مجلد البيانات وملف التحذيرات
const DATA_DIR = path.join(__dirname, '../../data');
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

function load() {
    try {
        if (!fs.existsSync(FILE)) {
            fs.writeFileSync(FILE, '{}');
            return {};
        }
        return JSON.parse(fs.readFileSync(FILE, 'utf8'));
    } catch { return {}; }
}

function save(data) {
    try { fs.writeFileSync(FILE, JSON.stringify(data, null, 2)); } catch (e) { console.error(e); }
}

module.exports = async function warningsCommand(sock, chatId, mentionedJidList, message) {
    try {
        const senderId = message.key.participant || message.key.remoteJid;
        const { isSenderAdmin } = await isAdmin(sock, chatId, senderId);
        const isOwner = message.key.fromMe;

        // التحقق من النص لمعرفة إذا كان المشرف يريد تصفير التحذيرات
        const text = message.message?.conversation || message.message?.extendedTextMessage?.text || '';
        const isResetRequest = text.toLowerCase().includes('reset') || text.includes('تصفير') || text.includes('حذف');

        const warnings = load();
        const groupWarnings = warnings[chatId] || {};

        // ==========================================
        // 1. في حال عدم عمل منشن (عرض قائمة الأكثر تحذيراً)
        // ==========================================
        if (!mentionedJidList || mentionedJidList.length === 0) {
            const entries = Object.entries(groupWarnings);
            
            if (entries.length === 0) {
                return sock.sendMessage(chatId, { 
                    text: '✅ *لا يوجد أي أعضاء لديهم تحذيرات في هذه المجموعة حالياً.*' 
                }, { quoted: message });
            }

            // ترتيب الأعضاء تنازلياً حسب عدد التحذيرات
            const sorted = entries.sort((a, b) => b[1] - a[1]).slice(0, 5);
            let listText = `╭━━≪⚠️ *الأكثر تحذيراً* ≫━━╮\n`;
            
            sorted.forEach(([user, count], index) => {
                listText += `${index + 1}. @${user.split('@')[0]} : ${count} تحذير\n`;
            });
            
            listText += `╰━━≪ *${config.botName}* ≫━━╯`;

            return sock.sendMessage(chatId, {
                text: listText,
                mentions: sorted.map(s => s[0])
            }, { quoted: message });
        }

        // ==========================================
        // 2. في حال عمل منشن لعضو معين
        // ==========================================
        const user = mentionedJidList[0];
        const count = groupWarnings[user] || 0;

        // التحقق من الصلاحيات (المشرف فقط يمكنه رؤية تحذيرات الآخرين)
        if (!isSenderAdmin && !isOwner && senderId !== user) {
            return sock.sendMessage(chatId, { 
                text: '⛔ *عذراً، لا يمكنك رؤية تحذيرات الآخرين. (للمشرفين فقط)*' 
            }, { quoted: message });
        }

        // إذا كان الطلب هو "تصفير التحذيرات"
        if (isResetRequest) {
            if (!isSenderAdmin && !isOwner) {
                return sock.sendMessage(chatId, { text: '⛔ *للمشرفين فقط.*' }, { quoted: message });
            }
            if (count === 0) {
                return sock.sendMessage(chatId, { text: `ℹ️ *العضو @${user.split('@')[0]} ليس لديه تحذيرات بالفعل.*`, mentions: [user] }, { quoted: message });
            }
            
            delete groupWarnings[user];
            warnings[chatId] = groupWarnings;
            save(warnings);

            return sock.sendMessage(chatId, {
                text: `✅ *تم تصفير جميع تحذيرات العضو* @${user.split('@')[0]}`,
                mentions: [user]
            }, { quoted: message });
        }

        // عرض حالة التحذيرات
        let status = '✅ آمن';
        let emoji = '🟢';
        
        if (count === 1) { status = 'تحذير واحد'; emoji = '⚠️'; }
        else if (count === 2) { status = 'تحذيران'; emoji = '⚠️⚠️'; }
        else if (count >= 3) { status = 'خطر — سيتم الطرد'; emoji = '🔴'; }

        await sock.sendMessage(chatId, {
            text: `╭━━≪${emoji} *سجل التحذيرات* ≫━━╮\n` +
                  `👤 *العضو:* @${user.split('@')[0]}\n` +
                  `🔢 *عدد التحذيرات:* ${count}\n` +
                  `📊 *الحالة:* ${status}\n\n` +
                  `💡 *لتصفير التحذيرات:*\n` +
                  `\`.تحذيرات @${user.split('@')[0]} reset\`\n` +
                  `╰━━≪ *${config.botName}* ≫━━╯`,
            mentions: [user]
        }, { quoted: message });

    } catch (e) {
        console.error('Warnings Command Error:', e);
    }
};