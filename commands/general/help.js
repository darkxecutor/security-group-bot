const fs = require('fs');
const path = require('path');

const ALIASES = ['help', 'menu', 'قائمة', 'اوامر', 'أوامر', 'بوت', 'bot'];

async function helpCommand(sock, chatId, message) {
    let text = message?.message?.conversation
        || message?.message?.extendedTextMessage?.text
        || message?.message?.imageMessage?.caption
        || '';
    const cmd = text.trim().split(' ')[0].toLowerCase();
    if (!ALIASES.some(a => cmd === `.${a}`)) return;

    const helpMessage = `
*╔═════════🛡️═════════╗*
       *𝑺𝑬𝑪𝑼𝑹𝑰𝑻𝒀 𝑮𝑹𝑶𝑼𝑷*
    *𝑽𝒆𝒓𝒔𝒊𝒐𝒏: 2.1.0*
    *𝑫𝒆𝒗: +212 783-115246*
*╚═════════🛡️═════════╝*

🛡️ *الحماية التلقائية*
─────────────────
∙ منع الروابط تفعيل
∙ منع الكلمات تفعيل
∙ مضاد جهات الاتصال on
∙ مضاد السبام تفعيل
∙ مضاد المكالمات تفعيل
∙ مضاد الحذف تفعيل
─────────────────

👑 *أوامر المشرفين*
─────────────────
∙ طرد @عضو
∙ حظر @عضو
∙ حذف [عدد]
∙ تحذيرات @عضو
∙ ترحيب on/set/off
∙ وداع on/set/off
∙ ردود اضافة كلمة | رد
─────────────────

🎨 *أدوات*
─────────────────
∙ ملصق (رد على صورة/فيديو)
∙ مستواي
∙ توب
─────────────────

💡 *ميزات جديدة:*
🎵 ملصقات فيديو *بالصوت*
🤖 ردود تلقائية ذكية
📊 نظام XP ومستويات
⚡ مضاد سبام
📞 مضاد مكالمات
🗂️ كشف الرسائل المحذوفة
🚫 فلتر الدارجة المغربية

> *Security Group — Protecting Your Community*
`;

    try {
        // تحديد مسار الصورة (يفترض أن مجلد jawad موجود في المجلد الرئيسي للمشروع)
        const imagePath = path.join(process.cwd(), 'jawad', 'jaouad.jpeg');

        // التحقق من وجود الصورة
        if (fs.existsSync(imagePath)) {
            // إرسال الصورة مع النص كـ Caption
            await sock.sendMessage(chatId, { 
                image: fs.readFileSync(imagePath), 
                caption: helpMessage 
            }, { quoted: message });
        } else {
            // إذا لم يجد الصورة، يرسل النص فقط (حماية من الانهيار)
            console.log('⚠️ تحذير: لم يتم العثور على الصورة في المسار:', imagePath);
            await sock.sendMessage(chatId, { text: helpMessage }, { quoted: message });
        }

        // إرسال التفاعل (🛡️)
        await sock.sendMessage(chatId, { react: { text: '🛡️', key: message.key } });
        
    } catch (e) { 
        console.error('Help Command Error:', e); 
    }
}

module.exports = helpCommand;