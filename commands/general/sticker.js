const { downloadMediaMessage } = require('@whiskeysockets/baileys');
const { Sticker, StickerTypes } = require('wa-sticker-formatter');
const ffmpeg = require('fluent-ffmpeg');
const fs = require('fs');
const path = require('path');
const os = require('os');
const pino = require('pino');
const config = require('../../config');

module.exports = async (sock, chatId, msg) => {
    let tempVideo = null;
    let tempAudio = null;

    try {
        const message = msg.message;
        const isImage = message.imageMessage;
        const isVideo = message.videoMessage;

        if (!isImage && !isVideo) {
            return await sock.sendMessage(chatId, { 
                text: '⚠️ *يرجى الرد على صورة أو فيديو قصير وكتابة الأمر* `.sticker`' 
            }, { quoted: msg });
        }

        // إرسال تفاعل الساعة الرملية ليعلم المستخدم أن البوت يعالج الطلب
        try { await sock.sendMessage(chatId, { react: { text: '⏳', key: msg.key } }); } catch (_) {}

        // 1. تحميل الوسائط
        const buffer = await downloadMediaMessage(msg, 'buffer', {}, { logger: pino({ level: 'silent' }) });

        // التأكد من أن حجم الملف لا يتجاوز 5 ميجابايت (لتجنب انهيار البوت)
        if (buffer.length > 5 * 1024 * 1024) {
            return await sock.sendMessage(chatId, { 
                text: '❌ *حجم الملف كبير جداً.*\nيرجى إرسال صورة أو فيديو أصغر من 5 ميجابايت.' 
            }, { quoted: msg });
        }

        const packName = config.sticker?.pack || 'Security Group';
        const authorName = config.sticker?.author || 'Bot';

        // ==========================================
        // 2. إذا كانت صورة (ملصق عادي)
        // ==========================================
        if (isImage) {
            const sticker = new Sticker(buffer, {
                pack: packName,
                author: authorName,
                type: StickerTypes.FULL,
                quality: 70
            });
            const stickerBuffer = await sticker.toBuffer();
            
            await sock.sendMessage(chatId, { sticker: stickerBuffer }, { quoted: msg });
            try { await sock.sendMessage(chatId, { react: { text: '✅', key: msg.key } }); } catch (_) {}
            return;
        }

        // ==========================================
        // 3. إذا كان فيديو (ملصق متحرك مع صوت)
        // ==========================================
        tempVideo = path.join(os.tmpdir(), `vid_${Date.now()}.mp4`);
        tempAudio = path.join(os.tmpdir(), `aud_${Date.now()}.ogg`);
        fs.writeFileSync(tempVideo, buffer);

        // صنع الملصق المتحرك (بدون صوت)
        const sticker = new Sticker(buffer, {
            pack: packName,
            author: authorName,
            type: StickerTypes.FULL,
            quality: 60 // تقليل الجودة قليلاً لضمان قبول الفيديو
        });
        const stickerBuffer = await sticker.toBuffer();

        // استخراج الصوت وتحويله لصيغة Ogg Opus
        let hasAudio = false;
        await new Promise((resolve) => {
            ffmpeg(tempVideo)
                .outputOptions(['-c:a libopus', '-b:a 16k', '-ar 48000', '-ac 1'])
                .toFormat('ogg')
                .on('end', () => { hasAudio = true; resolve(); })
                .on('error', (err) => {
                    // إذا لم يكن للفيديو صوت، نتجاهل الخطأ ونكمل بدون صوت
                    console.log('FFmpeg Audio Extraction skipped (likely no audio):', err.message);
                    resolve();
                })
                .save(tempAudio);
        });

        // إرسال الملصق
        if (hasAudio && fs.existsSync(tempAudio)) {
            const audioBuffer = fs.readFileSync(tempAudio);
            await sock.sendMessage(chatId, {
                audioSticker: {
                    sticker: stickerBuffer,
                    audio: audioBuffer
                }
            }, { quoted: msg });
        } else {
            // إرسال ملصق متحرك بدون صوت في حال عدم وجود صوت
            await sock.sendMessage(chatId, { sticker: stickerBuffer }, { quoted: msg });
        }

        // تفاعل النجاح
        try { await sock.sendMessage(chatId, { react: { text: '✅', key: msg.key } }); } catch (_) {}

    } catch (e) {
        console.error('Sticker Command Error:', e);
        try { await sock.sendMessage(chatId, { react: { text: '❌', key: msg.key } }); } catch (_) {}
        await sock.sendMessage(chatId, { 
            text: '❌ *حدث خطأ أثناء صنع الملصق.*\nتأكد من تثبيت FFmpeg على السيرفر، وأن الفيديو قصير (أقل من 10 ثوانٍ).' 
        }, { quoted: msg });
    } finally {
        // 🛡️ حماية السيرفر: حذف الملفات المؤقتة دائماً سواء نجحت العملية أو فشلت
        try {
            if (tempVideo && fs.existsSync(tempVideo)) fs.unlinkSync(tempVideo);
            if (tempAudio && fs.existsSync(tempAudio)) fs.unlinkSync(tempAudio);
        } catch (cleanupErr) {
            console.error('Error cleaning up temp files:', cleanupErr);
        }
    }
};