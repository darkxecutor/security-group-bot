const { isWelcomeOn, getWelcome } = require('../lib/index');
const { getNextWelcome } = require('../lib/welcomeMessages');
const config = require('../config');
const fetch = require('node-fetch'); // تأكد من تثبيتها: npm install node-fetch

async function handleJoin(sock, groupId, participants) {
    try {
        // 1. التحقق من أن الترحيب مفعل
        if (!(await isWelcomeOn(groupId))) return;

        const custom = await getWelcome(groupId);
        const meta = await sock.groupMetadata(groupId).catch(() => null);
        if (!meta) return;

        for (const p of participants || []) {
            const jid = typeof p === 'string' ? p : p.id;
            if (!jid) continue;

            try {
                // 2. جلب اسم العضو
                let displayName = jid.split('@')[0];
                try {
                    const found = meta.participants?.find(x => x.id === jid);
                    if (found?.name) displayName = found.name;
                } catch (_) {}

                // 3. تحديد النص (مخصص أم عشوائي)
                let template = (custom && custom !== 'random') ? custom : getNextWelcome(groupId);
                
                const finalMsg = template
                    .replace(/{user}/g, `@${jid.split('@')[0]}`)
                    .replace(/{group}/g, meta.subject || 'المجموعة')
                    .replace(/{description}/g, meta.desc || 'لا يوجد وصف للمجموعة.');

                // 4. محاولة جلب الصورة من الـ API
                let imageBuffer = null;
                try {
                    // جلب صورة العضو (أو استخدام صورة افتراضية)
                    let profilePicUrl = 'https://i.postimg.cc/bvZv3Lt1/jpeg(2)(1).png';
                    try {
                        const profilePic = await sock.profilePictureUrl(jid, 'image');
                        if (profilePic) profilePicUrl = profilePic;
                    } catch (e) {}

                    // رابط الـ API (تم تعديله ليكون متوافقاً مع الطلبات)
                    const apiUrl = `https://api.some-random-api.com/welcome/img/2/gaming3?type=join&textcolor=green&username=${encodeURIComponent(displayName)}&guildName=${encodeURIComponent(meta.subject)}&memberCount=${meta.participants.length}&avatar=${encodeURIComponent(profilePicUrl)}`;
                    
                    const response = await fetch(apiUrl);
                    if (response.ok) {
                        // 🚀 إصلاح مشكلة الدالة buffer() في الإصدارات الجديدة
                        const arrayBuffer = await response.arrayBuffer();
                        imageBuffer = Buffer.from(arrayBuffer);
                    }
                } catch (imgErr) {
                    console.log('⚠️ فشل جلب صورة الترحيب (API قد يكون معطلاً):', imgErr.message);
                }

                // 5. إرسال الرسالة (مع صورة إذا توفرت، أو نص فقط)
                if (imageBuffer) {
                    await sock.sendMessage(groupId, {
                        image: imageBuffer,
                        caption: finalMsg,
                        mentions: [jid]
                    });
                    console.log(`✅ تم الترحيب (بصورة) بـ ${displayName}`);
                } else {
                    await sock.sendMessage(groupId, {
                        text: finalMsg,
                        mentions: [jid]
                    });
                    console.log(`✅ تم الترحيب (نص فقط) بـ ${displayName}`);
                }

                // تأخير بسيط لمنع الحظر
                await new Promise(r => setTimeout(r, 1000));

            } catch (memberErr) {
                console.error(`❌ خطأ أثناء الترحيب بـ ${jid}:`, memberErr.message);
            }
        }
    } catch (e) {
        console.error('Join Event Error:', e);
    }
}

module.exports = { handleJoin };