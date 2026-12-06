const {
    default: makeWASocket,
    useMultiFileAuthState,
    DisconnectReason,
    fetchLatestBaileysVersion,
    WAMessageStubType
} = require('@whiskeysockets/baileys');
const { Boom } = require('@hapi/boom');
const pino = require('pino');
const qrcode = require('qrcode-terminal');

const config = require('./config');
const store = require('./lib/store');
const anticall = require('./lib/anticall');
const antidelete = require('./lib/antidelete');
const { handleMessages } = require('./events/messages');
const { handleJoin } = require('./events/join');
const { handleLeave } = require('./events/leave');

let reconnectAttempts = 0;

async function startBot() {
    try {
        const { state, saveCreds } = await useMultiFileAuthState(config.sessionName);
        const { version } = await fetchLatestBaileysVersion();

        const sock = makeWASocket({
            version,
            logger: pino({ level: 'silent' }),
            printQRInTerminal: false,
            auth: state,
            browser: [config.botName, 'Chrome', '2.1.0'],
            platform: 'macos', // هام جداً لحل مشكلة الخطأ 405
            keepAliveIntervalMs: 10000,
            retryRequestDelayMs: 2000
        });

        store.bind(sock.ev);
        sock.ev.on('creds.update', saveCreds);

        // ============ اتصال ============
        sock.ev.on('connection.update', (update) => {
            const { connection, lastDisconnect, qr } = update;
            
            if (qr) {
                console.log(`\n📱 امسح رمز QR لتشغيل ${config.botName}\n`);
                qrcode.generate(qr, { small: true });
            }

            if (connection === 'close') {
                const code = (lastDisconnect?.error instanceof Boom)
                    ? lastDisconnect.error.output?.statusCode : 500;
                
                console.log(`\n⚠️ انقطع الاتصال. كود الخطأ: ${code}`);

                // الأخطاء النهائية التي لا يجب إعادة المحاولة فيها
                const terminalErrors = [
                    DisconnectReason.loggedOut,          // 401
                    DisconnectReason.badSession,         // 500
                    DisconnectReason.connectionReplaced, // 440
                    405                                  // 405 = Connection Failure
                ];

                if (terminalErrors.includes(code)) {
                    console.log(`❌ خطأ نهائي (${code}). البوت سيتوقف لتجنب الحظر. يرجى حذف مجلد الجلسة وإعادة التشغيل.`);
                    return;
                }

                // إعادة التشغيل المطلوبة (شائع بعد مسح QR لأول مرة)
                if (code === DisconnectReason.restartRequired) {
                    console.log('🔄 إعادة التشغيل مطلوبة (Restart Required)...');
                    if (sock?.end) sock.end(undefined);
                    return startBot();
                }

                // أي خطأ آخر (مثل 428 أو 503) -> نستخدم تأخيراً متزايداً
                reconnectAttempts++;
                const delay = Math.min(3000 * reconnectAttempts, 30000);
                console.log(`🔄 إعادة الاتصال بعد ${(delay / 1000).toFixed(0)} ثانية...`);

                setTimeout(() => {
                    if (sock?.end) sock.end(undefined);
                    startBot();
                }, delay);

            } else if (connection === 'open') {
                reconnectAttempts = 0;
                console.log(`\n╔══════════════════════════════════╗`);
                console.log(`║   ✅ ${config.botName} v${config.version}     ║`);
                console.log(`║   👨‍💻 ${config.developer}   ║`);
                console.log(`╚══════════════════════════════════╝\n`);
            }
        });

        // ============ رسائل ============
        sock.ev.on('messages.upsert', async ({ messages, type }) => {
            if (type !== 'notify') return;
            for (const msg of messages) {
                if (!msg.message) continue;

                const text = msg.message.conversation || msg.message.extendedTextMessage?.text || "[رسالة غير نصية]";
                const sender = msg.key.participant || msg.key.remoteJid;
                console.log(`📩 وصلت رسالة | المرسل: ${sender} | النص: ${text}`);

                if (msg.key.fromMe) continue;

                await handleMessages(sock, msg);
            }
        });

        // ============ مضاد الحذف ============
        sock.ev.on('messages.update', async (updates) => {
            for (const u of updates) {
                if (!u.key?.remoteJid?.endsWith('@g.us')) continue;
                if (u.update?.messageStubType === WAMessageStubType.REVOKE ||
                    u.update?.message === null) {
                    
                    // 🛡️ إذا كان البوت هو من حذف الرسالة (رابط أو سبام)، تجاهل الإشعار
                    if (antidelete.isBotDeleted(u.key.id)) continue;

                    if (!antidelete.isEnabled(u.key.remoteJid)) continue;

                    let sender, deletedText;

                    // البحث في الذاكرة السريعة أولاً
                    const cachedMsg = antidelete.getOriginalMessage(u.key.id);
                    if (cachedMsg) {
                        sender = cachedMsg.sender;
                        deletedText = cachedMsg.text;
                    } else {
                        // البحث في المخزن القديم كخطة بديلة
                        const original = (store.messages[u.key.remoteJid] || [])
                            .find(m => m.key.id === u.key.id);
                        if (original) {
                            sender = original.key.participant || original.key.remoteJid;
                            deletedText = original.message?.conversation
                                || original.message?.extendedTextMessage?.text
                                || original.message?.imageMessage?.caption
                                || '📷 وسائط';
                        }
                    }

                    // إرسال إشعار الرسالة المحذوفة (إذا حذفها عضو وليس البوت)
                    if (deletedText && sender) {
                        try {
                            await sock.sendMessage(u.key.remoteJid, {
                                text: `🗂️ *رسالة محذوفة*\n👤 @${sender.split('@')[0]}\n💬 "${deletedText.slice(0, 500)}"`,
                                mentions: [sender]
                            });
                        } catch (_) {}
                    }
                }
            }
        });

        // ============ مضاد المكالمات ============
        sock.ev.on('call', async (calls) => {
            if (!anticall.isEnabled()) return;
            for (const c of calls) {
                try {
                    if (c.status === 'offer') {
                        await sock.rejectCall(c.id, c.from);
                        try {
                            await sock.sendMessage(c.from, {
                                text: `📞 *مضاد المكالمات*\n⚠️ المكالمات غير مسموح بها.\n🚫 تم رفض مكالمتك.`
                            });
                        } catch (_) {}
                    }
                } catch (e) {
                    console.error('call reject error:', e);
                }
            }
        });

        // ============ انضم / غادر ============
        sock.ev.on('group-participants.update', async (update) => {
            try {
                if (update.action === 'add') await handleJoin(sock, update.id, update.participants);
                else if (update.action === 'remove') await handleLeave(sock, update.id, update.participants);
            } catch (e) { console.error('group update:', e); }
        });

        return sock;

    } catch (error) {
        console.error('❌ خطأ في التشغيل:', error);
        // إعادة المحاولة بعد 5 ثواني إذا فشل التشغيل
        setTimeout(startBot, 5000);
    }
}

process.on('uncaughtException', (e) => console.error('uncaughtException:', e));
process.on('unhandledRejection', (e) => console.error('unhandledRejection:', e));

startBot().catch(err => {
    console.error('❌ فشل التشغيل:', err);
    process.exit(1);
});