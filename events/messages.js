// ============================================================
// Security Group Bot — Message Handler
// ============================================================

const fs = require('fs');
const path = require('path');

const config = require('../config');
const isAdmin = require('../lib/isAdmin');
const badwords = require('../lib/badwords');
const levels = require('../lib/levels');
const autorespond = require('../lib/autorespond');
const antispam = require('../lib/antispam');
const antidelete = require('../lib/antidelete');
const firstMessage = require('../lib/firstMessage');
const { checkAntiContact, handleAntiContactCommand } = require('../commands/admin/anticontact');
const { getAntilink, incrementWarningCount, resetWarningCount } = require('../lib/antilinkHelper');

// ============ استيراد الأوامر ============
const helpCommand = require('../commands/general/help');
const stickerCommand = require('../commands/general/sticker');
const levelsCommand = require('../commands/general/levels');
const autorespondCommand = require('../commands/general/autorespond');
const kickCommand = require('../commands/admin/kick');
const deleteCommand = require('../commands/admin/delete');
const banCommand = require('../commands/admin/ban');
const warningsCommand = require('../commands/admin/warnings');
const badwordsCommand = require('../commands/admin/badwords');
const antispamCommand = require('../commands/admin/antispam');
const anticallCommand = require('../commands/admin/anticall');
const antideleteCommand = require('../commands/admin/antidelete');
const { handleAntilinkCommand } = require('../commands/admin/antilink');
const welcomeCommand = require('../commands/admin/welcome');
const goodbyeCommand = require('../commands/admin/goodbye');

// ============================================================
// أدوات مساعدة
// ============================================================
const WARN_FILE = path.join(__dirname, '../data/warnings.json');

function containsURL(str) {
    return /(https?:\/\/)?([a-z0-9-]+\.)+[a-z]{2,}(\/[^\s]*)?/i.test(str);
}

function loadWarnings() {
    try {
        if (!fs.existsSync(WARN_FILE)) {
            fs.writeFileSync(WARN_FILE, JSON.stringify({}, null, 2));
            return {};
        }
        const content = fs.readFileSync(WARN_FILE, 'utf8').trim();
        return content ? JSON.parse(content) : {};
    } catch { return {}; }
}

function saveWarnings(data) {
    try { fs.writeFileSync(WARN_FILE, JSON.stringify(data, null, 2)); }
    catch (e) { console.error('saveWarnings:', e); }
}

function extractText(msg) {
    return msg.message?.conversation
        || msg.message?.extendedTextMessage?.text
        || msg.message?.imageMessage?.caption
        || msg.message?.videoMessage?.caption
        || '';
}

function getRealSender(msg) {
    return msg.key.participant || msg.key.remoteJid || msg.participant;
}

async function reactFirstMessage(sock, chatId, msg, sender) {
    try {
        if (!chatId.endsWith('@g.us')) return;
        if (msg.key.fromMe) return;

        if (!firstMessage.isFirstMessage(chatId, sender)) {
            firstMessage.markMessage(chatId, sender);
            return;
        }
        const emoji = firstMessage.randomEmoji();
        try { await sock.sendMessage(chatId, { react: { text: emoji, key: msg.key } }); } catch (_) {}
        firstMessage.markMessage(chatId, sender);
    } catch (e) {}
}

async function runAntilink(sock, msg) {
    const jid = msg.key.remoteJid;
    if (!jid || !jid.endsWith('@g.us')) return;

    const txt = extractText(msg);
    if (!txt || !containsURL(txt.trim())) return;

    const sender = getRealSender(msg);
    if (!sender) return;

    const { isSenderAdmin } = await isAdmin(sock, jid, sender);
    if (isSenderAdmin) return;

    const cfg = getAntilink(jid);
    if (!cfg || !cfg.enabled) return;

    // 🛡️ إخبار مضاد الحذف أن البوت هو من سيحذف الرسالة
    antidelete.markAsBotDeleted(msg.key.id);

    try { await sock.sendMessage(jid, { react: { text: '🌶️', key: msg.key } }); } catch (_) {}
    try { await sock.sendMessage(jid, { delete: msg.key }); } catch (_) {}

    const name = sender.split('@')[0];
    const action = cfg.action;
    const limit = cfg.warnCount || 3;

    if (action === 'kick') {
        try {
            await sock.groupParticipantsUpdate(jid, [sender], 'remove');
            await sock.sendMessage(jid, { text: `🚫 @${name} طُرد لإرسال رابط`, mentions: [sender] });
        } catch (_) {}
        return;
    }

    // إجراء التحذير
    const n = await incrementWarningCount(jid, sender);
    const remaining = limit - n;

    if (n >= limit) {
        try {
            await sock.groupParticipantsUpdate(jid, [sender], 'remove');
            await resetWarningCount(jid, sender);
            await sock.sendMessage(jid, { 
                text: `*╮━━≪🚫طرد تلقائي ≫━━╭*\n*👤 @${name}*\n*🔇 السبب: تجاوز ${limit} تحذيرات بسبب الروابط*\n*╰━━≪ ${config.botName} ≫━━╯*`, 
                mentions: [sender] 
            });
        } catch (_) {}
    } else {
        // ✨ التنسيق الدقيق للتحذير
        await sock.sendMessage(jid, { 
            text: `   *╮━━≪🌶️ممنوع الروابط ≫━━╭*\n` +
                  `  *⚠️ @${name}*\n` +
                  `     *الروابط ممنوع!*\n` +
                  `    *🚫تحذير: ${n}/${limit}*\n` +
                  `   *📊 متبقي ${remaining} تحذير قبل الطرد*\n` +
                  `*╰━━≪ ${config.botName} ≫━━╯*`, 
            mentions: [sender] 
        });
    }
}

async function runBadwords(sock, chatId, msg, sender) {
    if (!badwords.isEnabled(chatId)) return false;
    const text = extractText(msg);
    if (!text) return false;

    const { isSenderAdmin } = await isAdmin(sock, chatId, sender);
    if (isSenderAdmin) return false;

    const words = badwords.getAll(chatId);
    const bad = badwords.containsBadWord(text, words);
    if (!bad) return false;

    // 🛡️ إخبار مضاد الحذف أن البوت هو من سيحذف الرسالة
    antidelete.markAsBotDeleted(msg.key.id);

    try { await sock.sendMessage(chatId, { delete: msg.key }); } catch (_) {}

    const warnings = loadWarnings();
    if (!warnings[chatId]) warnings[chatId] = {};
    warnings[chatId][sender] = (warnings[chatId][sender] || 0) + 1;
    const count = warnings[chatId][sender];
    saveWarnings(warnings);

    const name = sender.split('@')[0];
    const maxWarn = config.maxWarnings || 3;

    if (count >= maxWarn) {
        try {
            await sock.groupParticipantsUpdate(chatId, [sender], 'remove');
            delete warnings[chatId][sender];
            saveWarnings(warnings);
            await sock.sendMessage(chatId, {
                text: `*╮━━≪🚫طرد تلقائي ≫━━╭*\n*👤 @${name}*\n*🔇 السبب: تجاوز ${maxWarn} تحذيرات بكلمات سيئة*\n*╰━━≪ ${config.botName} ≫━━╯*`,
                mentions: [sender]
            });
        } catch (e) {}
    } else {
        const remaining = maxWarn - count;
        const replies = [`😠 سد فمك! عندك تحذير ${count}/${maxWarn}`, `🤐 سد فمك! تحذير ثاني ${count}/${maxWarn}`, `🔴 تحذير أخير! ${count}/${maxWarn}`];
        const reply = replies[count - 1] || `⚠️ تحذير ${count}/${maxWarn}`;
        
        // ✨ التنسيق الدقيق للتحذير
        await sock.sendMessage(chatId, {
            text: `   *╮━━≪⚠️كلـــمة ســـــيــئــة ≫━━╭*\n` +
                  `*👤 @${name}*\n` +
                  `*🔇 ${reply}*\n` +
                  `*📊 متبقي ${remaining} تحذير قبل الطرد*\n` +
                  `*╰━━≪ ${config.botName} ≫━━╯*`,
            mentions: [sender]
        });
    }
    return true;
}

async function runAntispam(sock, chatId, msg, sender) {
    if (!antispam.isEnabled(chatId)) return false;
    if (!antispam.checkSpam(chatId, sender)) return false;

    const { isSenderAdmin } = await isAdmin(sock, chatId, sender);
    if (isSenderAdmin) return false;

    // 🛡️ منع إشعار الحذف للسبام
    antidelete.markAsBotDeleted(msg.key.id);

    try { await sock.sendMessage(chatId, { delete: msg.key }); } catch (_) {}
    
    const name = sender.split('@')[0];
    await sock.sendMessage(chatId, { text: `⚡ @${name} اهدأ شوية! ممنوع السبام 🚫`, mentions: [sender] });
    return true;
}

function logForAntidelete(chatId, sender, msg) {
    if (!antidelete.isEnabled(chatId)) return;
    const text = extractText(msg)
        || (msg.message?.imageMessage ? '📷 صورة' : '')
        || (msg.message?.videoMessage ? '🎥 فيديو' : '')
        || (msg.message?.stickerMessage ? '🏷️ ملصق' : '')
        || (msg.message?.audioMessage ? '🎵 صوت' : '')
        || (msg.message?.documentMessage ? '📄 ملف' : '');
    
    if (text && sender) antidelete.logDeleted(chatId, sender, text, msg.key.id);
}

async function handleMessages(sock, msg) {
    try {
        if (!msg?.message) return;
        const chatId = msg.key.remoteJid;
        if (!chatId) return;

        const senderId = getRealSender(msg);
        const isGroup = chatId.endsWith('@g.us');

        if (isGroup && !msg.key.fromMe) {
            await reactFirstMessage(sock, chatId, msg, senderId);
        }

        if (isGroup) {
            logForAntidelete(chatId, senderId, msg);
        }

        const text = extractText(msg);
        const isCommand = text && text.startsWith(config.prefix);

        if (isGroup) {
            if (await runBadwords(sock, chatId, msg, senderId)) return;
            if (await runAntispam(sock, chatId, msg, senderId)) return;
            if (await checkAntiContact(sock, chatId, msg)) return;
            await runAntilink(sock, msg);

            if (!isCommand) {
                const { isSenderAdmin } = await isAdmin(sock, chatId, senderId);
                if (!isSenderAdmin) levels.addXP(chatId, senderId);
            }

            if (!isCommand && text) {
                const autoReply = autorespond.findResponse(chatId, text);
                if (autoReply) {
                    try { await sock.sendMessage(chatId, { text: autoReply }, { quoted: msg }); } catch (e) {}
                }
            }
        }

        if (!isCommand) return;

        const cmdBody = text.slice(config.prefix.length).trim();
        if (!cmdBody) return;

        const cmd = cmdBody.split(/\s+/)[0].toLowerCase();
        const cmdFull = cmdBody;
        const mentioned = msg.message.extendedTextMessage?.contextInfo?.mentionedJid || [];

        console.log(`🎯 [Command Detected]: ${cmd}`);

        // -------- أوامر عامة --------
        if (['help', 'menu', 'قائمة', 'اوامر', 'أوامر', 'بوت', 'bot'].includes(cmd)) {
            return helpCommand(sock, chatId, msg);
        }

        if (['ملصق', 'sticker', 'stiker', 's'].includes(cmd)) {
            return stickerCommand(sock, chatId, msg);
        }

        if (['مستواي', 'نقاطي', 'rank', 'me'].includes(cmd)) {
            return levelsCommand(sock, chatId, msg, 'me', mentioned);
        }

        if (['توب', 'top', 'الصدارة'].includes(cmd)) {
            return levelsCommand(sock, chatId, msg, 'top', mentioned);
        }

        if (!isGroup) return;

        const { isSenderAdmin } = await isAdmin(sock, chatId, senderId);

        // -------- أوامر المجموعة --------
        switch (cmd) {
            case 'طرد':
            case 'kick':
                return kickCommand(sock, chatId, senderId, mentioned, msg);

            case 'حذف':
            case 'delete':
                return deleteCommand(sock, chatId, msg, senderId);

            case 'حظر':
            case 'ban':
                return banCommand(sock, chatId, msg);

            case 'تحذيرات':
            case 'warnings':
                return warningsCommand(sock, chatId, mentioned, msg);

            case 'anticall':
            case 'مضاد-المكالمات':
                return anticallCommand(sock, chatId, msg, cmdFull.replace(/^(anticall|مضاد-المكالمات)\s*/, ''), isSenderAdmin);

            case 'antidelete':
            case 'مضاد-الحذف':
                return antideleteCommand(sock, chatId, msg, cmdFull.replace(/^(antidelete|مضاد-الحذف)\s*/, ''), isSenderAdmin);

            case 'antispam':
            case 'مضاد-السبام':
                return antispamCommand(sock, chatId, msg, cmdFull.replace(/^(antispam|مضاد-السبام)\s*/, ''), isSenderAdmin);
            
            case 'anticontact':
            case 'منع-جهات-الاتصال': {
                return handleAntiContactCommand(sock, chatId, msg, cmdFull.replace(/^(anticontact|منع-جهات-الاتصال)\s*/, ''), isSenderAdmin);
            }

            case 'antilink':
            case 'منع-الروابط': {
                return handleAntilinkCommand(sock, chatId, cmdFull, senderId, isSenderAdmin, msg);
            }

            case 'منع': {
                if (text.startsWith('.منع الروابط')) {
                    return handleAntilinkCommand(sock, chatId, cmdFull, senderId, isSenderAdmin, msg);
                }
                if (text.startsWith('.منع الكلمات')) {
                    return badwordsCommand(sock, chatId, msg, cmdFull.replace(/^منع الكلمات\s*/, ''), isSenderAdmin);
                }
                break;
            }

            case 'مضاد': {
                if (text.startsWith('.مضاد جهات') || text.startsWith('.مضاد جهات الاتصال')) {
                    const args = cmdFull.replace(/^مضاد جهات الاتصال\s*/, '').replace(/^مضاد جهات\s*/, '');
                    return handleAntiContactCommand(sock, chatId, msg, args, isSenderAdmin);
                }
                if (text.startsWith('.مضاد السبام')) return antispamCommand(sock, chatId, msg, cmdFull.replace(/^مضاد السبام\s*/, ''), isSenderAdmin);
                if (text.startsWith('.مضاد المكالمات')) return anticallCommand(sock, chatId, msg, cmdFull.replace(/^مضاد المكالمات\s*/, ''), isSenderAdmin);
                if (text.startsWith('.مضاد الحذف')) return antideleteCommand(sock, chatId, msg, cmdFull.replace(/^مضاد الحذف\s*/, ''), isSenderAdmin);
                break;
            }

            case 'ردود':
            case 'autorespond':
                return autorespondCommand(sock, chatId, msg, cmdFull.split(' ').slice(1).join(' '), isSenderAdmin);

            case 'ترحيب':
            case 'welcome':
                return welcomeCommand(sock, chatId, msg, cmdFull.split(' ').slice(1).join(' '), senderId);

            case 'وداع':
            case 'goodbye':
                return goodbyeCommand(sock, chatId, msg, cmdFull.split(' ').slice(1).join(' '), senderId);

            default:
                console.log(`❌ الأمر "${cmd}" غير مدرج في لوحة التحكم.`);
                break;
        }

    } catch (e) {
        console.error('❌ handleMessages error:', e);
    }
}

module.exports = { handleMessages, logForAntidelete };