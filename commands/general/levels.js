const levels = require('../../lib/levels');
const config = require('../../config');

// دالة لإنشاء شريط تقدم مرئي (مثال: [██████░░░░])
function createProgressBar(current, total, length = 10) {
    if (total <= 0) return '🔘'.repeat(length);
    let percent = current / total;
    if (percent > 1) percent = 1;
    if (percent < 0) percent = 0;
    
    const filled = Math.round(length * percent);
    const empty = length - filled;
    return '🟩'.repeat(filled) + '⬜'.repeat(empty);
}

module.exports = async function levelsCommand(sock, chatId, message, sub, mentioned) {
    try {
        // 1. التأكد من أن الأمر في مجموعة (لأن النقاط تُحسب في المجموعات)
        if (!chatId.endsWith('@g.us') && (sub === 'top' || sub === 'توب')) {
            return sock.sendMessage(chatId, { 
                text: '⚠️ *لوحة الصدارة تعمل داخل المجموعات فقط.*' 
            }, { quoted: message });
        }

        // 2. عرض لوحة الصدارة (Top)
        if (sub === 'توب' || sub === 'top' || sub === 'الصدارة') {
            const top = levels.getTop(chatId, 10);
            
            if (!top || top.length === 0) {
                return sock.sendMessage(chatId, { 
                    text: '📭 *لا توجد بيانات أو نقاط مسجلة في هذه المجموعة حتى الآن.*\n💡 تحدثوا أكثر لتجميع النقاط!' 
                }, { quoted: message });
            }

            const list = top.map((u, i) => {
                const medal = ['🥇', '🥈', '🥉'][i] || `#${i + 1} `;
                return `${medal} @${u.id.split('@')[0]}\n      └─ Lv.${u.level} | ${u.xp} XP`;
            }).join('\n\n');

            return sock.sendMessage(chatId, {
                text: `╭━━≪🏆 *أفضل 10 أعضاء* ≫━━╮\n\n${list}\n\n╰━━≪ *${config.botName}* ≫━━╯`,
                mentions: top.map(u => u.id)
            }, { quoted: message });
        }

        // 3. عرض مستوى العضو (Me / Rank)
        const target = (mentioned && mentioned.length > 0) ? mentioned[0] : (message.key.participant || message.key.remoteJid);
        const info = levels.getUser(chatId, target);

        if (!info || info.xp === 0) {
            return sock.sendMessage(chatId, {
                text: `📊 *مستوى العضو*\n\n👤 @${target.split('@')[0]}\n⚠️ *لم يقم بإرسال أي رسائل في هذه المجموعة حتى الآن.*`,
                mentions: [target]
            }, { quoted: message });
        }

        // حساب المستوى والنقاط
        const currentLevel = levels.xpToLevel(info.xp);
        const currentLevelXP = levels.xpForLevel(currentLevel);
        const nextLevelXP = levels.xpForLevel(currentLevel + 1);
        
        // النقاط المطلوبة للمستوى التالي
        const xpNeeded = nextLevelXP - currentLevelXP;
        const xpCollected = info.xp - currentLevelXP;
        const remaining = Math.max(0, nextLevelXP - info.xp);

        const progressBar = createProgressBar(xpCollected, xpNeeded, 8);

        await sock.sendMessage(chatId, {
            text: `╭━━≪📊 *بطاقة المستوى* ≫━━╮\n` +
                  `👤 *العضو:* @${target.split('@')[0]}\n` +
                  `⭐ *المستوى:* ${currentLevel}\n` +
                  `📈 *النقاط (XP):* ${info.xp}\n` +
                  `💬 *الرسائل:* ${info.messages}\n\n` +
                  `📊 *التقدم:* ${progressBar}\n` +
                  `🎯 *المتبقي:* ${remaining} XP للمستوى ${currentLevel + 1}\n` +
                  `╰━━≪ *${config.botName}* ≫━━╯`,
            mentions: [target]
        }, { quoted: message });

    } catch (e) {
        console.error('Levels Command Error:', e);
        return sock.sendMessage(chatId, { 
            text: '❌ *حدث خطأ داخلي أثناء جلب بيانات المستوى.*' 
        }, { quoted: message });
    }
};