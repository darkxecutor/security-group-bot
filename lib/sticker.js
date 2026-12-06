const sharp = require('sharp');
const ffmpeg = require('fluent-ffmpeg');
const ffmpegPath = require('ffmpeg-static');
const path = require('path');
const fs = require('fs').promises; // 🚀 استخدام الوعود للعمليات غير المتزامنة
const os = require('os');
const config = require('../config');

ffmpeg.setFfmpegPath(ffmpegPath);

/**
 * تحويل صورة إلى ملصق
 */
async function imageToSticker(buffer) {
    return await sharp(buffer)
        .resize(512, 512, {
            fit: 'contain',
            background: { r: 0, g: 0, b: 0, alpha: 0 }
        })
        .webp({ quality: 85 })
        .toBuffer();
}

/**
 * تحويل فيديو إلى ملصق متحرك — مع الصوت
 */
async function videoToSticker(inputBuffer, withAudio = config.sticker?.withAudio) {
    const tmp = os.tmpdir();
    // 🛡️ إضافة أرقام عشوائية لمنع تداخل الملفات
    const uniqueId = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;
    const inputPath = path.join(tmp, `sg_in_${uniqueId}.mp4`);
    const outputPath = path.join(tmp, `sg_out_${uniqueId}.webp`);

    try {
        // حفظ الملف المدخل (Async)
        await fs.writeFile(inputPath, inputBuffer);

        await new Promise((resolve, reject) => {
            const baseArgs = [
                '-vcodec', 'libwebp',
                '-vf', `scale=512:512:force_original_aspect_ratio=decrease,fps=15,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=#00000000`,
                '-lossless', '0',
                '-q:v', '50',
                '-loop', '0',
                '-preset', 'default',
                '-t', String(config.sticker?.maxVideoSec || 6)
            ];

            const opts = withAudio
                ? [...baseArgs, '-c:a', 'libopus', '-b:a', '48k', '-shortest']
                : [...baseArgs, '-an'];

            ffmpeg(inputPath)
                .outputOptions(opts)
                .on('end', resolve)
                .on('error', (err) => {
                    // في حال فشل استخراج الصوت، نعيد المحاولة بدون صوت
                    if (withAudio) {
                        console.log('Audio extraction failed, trying without audio...');
                        ffmpeg(inputPath)
                            .outputOptions([...baseArgs, '-an'])
                            .on('end', resolve)
                            .on('error', reject)
                            .save(outputPath);
                    } else {
                        reject(err);
                    }
                })
                .save(outputPath);
        });

        // قراءة الناتج (Async)
        const resultBuffer = await fs.readFile(outputPath);
        return resultBuffer;

    } finally {
        // 🧹 تنظيف آمن للملفات المؤقتة في كل الحالات
        try { await fs.unlink(inputPath); } catch (_) {}
        try { await fs.unlink(outputPath); } catch (_) {}
    }
}

module.exports = { imageToSticker, videoToSticker };