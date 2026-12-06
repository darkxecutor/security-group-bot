const fs = require('fs');
const path = require('path');
const config = require('../../config');

const DATA_DIR = path.join(__dirname, '../../data');
const FILE = path.join(DATA_DIR, 'anticontact.json');
const WARN_FILE = path.join(DATA_DIR, 'warnings.json');

// التأكد من وجود مجلد البيانات
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

function load(file, def) {
    try {
        if (!fs.existsSync(file)) {
            fs.writeFileSync(file, JSON.stringify(def, null, 2));
            return def;
        }
        const content = fs.readFileSync(file, 'utf8').trim();
        return content ? JSON.parse(content) : def;
    } catch { return def; }
}

function save(file, d) {
    try { fs.writeFileSync(file, JSON.stringify(d, null, 2)); } catch (e) { console.error(e); }
}

// 🚀 دالة استقبال الأوامر
async function handleAntiContactCommand(sock, chatId, message, args, isAdmin) {
    try {
        // التحقق من الصلاحيات
        if (!isAdmin) {
            return sock.sendMessage(chatId, { text: '⛔ *عذراً، هذا الأمر للمشرفين فقط.*' }, { quoted: message });
        }

        const settings = load(FILE, {});
        if (!settings[chatId]) settings[chatId] = { status: 'off', action: 'warn', maxWarnings: 3 };
        const cfg = settings[chatId];

        const parts = (args || '').trim().toLowerCase().split(/\s+/);
        const sub = parts[0];

        if (!sub) {
            return sock.sendMessage(chatId, {
                text: `╭━━≪🛡️ *مضاد جهات الاتصال* ≫━━╮\n` +
                      `📊 *الحالة:* ${cfg.status === 'on' ? '🟢 مفعل' : '🔴 معطل'}\n` +
                      `⚙️ *الإجراء:* ${cfg.action}\n\n` +
                      `💡 *الأوامر:*\n` +
                      `▫️ \`.anticontact on\` (تفعيل)\n` +
                      `▫️ \`.anticontact off\` (تعطيل)\n` +
                      `▫️ \`.anticontact اجراء [حذف/طرد/تحذير]\`\n` +
                      `╰━━≪ *${config.botName}* ≫━━╯`
            }, { quoted: message });
        }

        if (sub === 'on' || sub === 'تفعيل') {
            cfg.status = 'on'; save(FILE, settings);
            return sock.sendMessage(chatId, { text: '✅ *تم تفعيل مضاد جهات الاتصال بنجاح.*\n⚠️ سيتم معاقبة من يرسل جهة اتصال.' }, { quoted: message });
        }
        
        if (sub === 'off' || sub === 'تعطيل') {
            cfg.status = 'off'; save(FILE, settings);
            return sock.sendMessage(chatId, { text: '✅ *تم تعطيل مضاد جهات الاتصال.*' }, { quoted: message });
        }

        if (sub === 'اجراء' || sub === 'set') {
            let act = parts[1];
            if (act === 'حذف') act = 'delete';
            if (act === 'طرد') act = 'kick';
            if (act === 'تحذير') act = 'warn';
            
            if (!['delete', 'kick', 'warn'].includes(act)) {
                return sock.sendMessage(chatId, { text: '❌ *اختر إجراءً صحيحاً: حذف | طرد | تحذير*' }, { quoted: message });
            }
            cfg.action = act; save(FILE, settings);
            return sock.sendMessage(chatId, { text: `✅ *تم تعيين الإجراء إلى:* ${act}` }, { quoted: message });
        }
        
        return sock.sendMessage(chatId, { text: '❌ *أمر غير معروف.* اكتب `.anticontact` للمساعدة.' }, { quoted: message });
    } catch (e) {
        console.error('AntiContact Command Error:', e);
    }
}

// 🚀 دالة الفحص التلقائي (عندما يرسل عضو جهة اتصال)
async function checkAntiContact(sock, chatId, message) {
    try {
        const settings = load(FILE, {});
        const cfg = settings[chatId];
        if (!cfg || cfg.status !== 'on') return false;

        const isContact = message.message?.contactMessage || message.message?.contactsArrayMessage;
        if (!isContact) return false;

        const sender = message.key.participant || message.key.remoteJid;
        
        // حذف الرسالة فوراً
        try { await sock.sendMessage(chatId, { delete: message.key }); } catch (_) {}

        if (cfg.action === 'kick') {
            try {
                await sock.groupParticipantsUpdate(chatId, [sender], 'remove');
                await sock.sendMessage(chatId, { text: `🚫 @${sender.split('@')[0]} طُرد لإرسال جهة اتصال.`, mentions: [sender] });
            } catch (_) {}
            return true;
        }

        if (cfg.action === 'delete') {
            await sock.sendMessage(chatId, {
                text: `🗑️ @${sender.split('@')[0]} ممنوع إرسال جهات الاتصال.`,
                mentions: [sender]
            });
            return true;
        }

        // إجراء التحذير
        const warnings = load(WARN_FILE, {});
        if (!warnings[chatId]) warnings[chatId] = {};
        warnings[chatId][sender] = (warnings[chatId][sender] || 0) + 1;
        save(WARN_FILE, warnings);
        const n = warnings[chatId][sender];

        if (n >= (cfg.maxWarnings || 3)) {
            try {
                await sock.groupParticipantsUpdate(chatId, [sender], 'remove');
                delete warnings[chatId][sender];
                save(WARN_FILE, warnings);
                await sock.sendMessage(chatId, {
                    text: `🚫 @${sender.split('@')[0]} طُرد بعد ${n} تحذيرات (جهات اتصال).`,
                    mentions: [sender]
                });
            } catch (_) {}
        } else {
            await sock.sendMessage(chatId, {
                text: `⚠️ @${sender.split('@')[0]} تحذير ${n}/${cfg.maxWarnings} (ممنوع إرسال جهات الاتصال).`,
                mentions: [sender]
            });
        }
        return true;
    } catch (e) {
        console.error('checkAntiContact Error:', e);
        return false;
    }
}

module.exports = { handleAntiContactCommand, checkAntiContact };