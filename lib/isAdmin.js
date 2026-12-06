// 🚀 كاش لحفظ بيانات المجموعات لمدة قصيرة (لتجنب سؤال واتساب في كل أمر)
const groupCache = new Map();
const CACHE_TTL = 10000; // 10 ثواني

async function isAdmin(sock, chatId, senderId) {
    try {
        if (!chatId.endsWith('@g.us') || !senderId) {
            return { isSenderAdmin: false, isBotAdmin: false };
        }

        let metadata = null;
        const cached = groupCache.get(chatId);

        // التحقق من الكاش أولاً
        if (cached && (Date.now() - cached.time < CACHE_TTL)) {
            metadata = cached.data;
        } else {
            // جلب البيانات من واتساب
            metadata = await sock.groupMetadata(chatId);
            if (metadata) {
                groupCache.set(chatId, { data: metadata, time: Date.now() });
            }
        }

        if (!metadata || !metadata.participants) {
            return { isSenderAdmin: false, isBotAdmin: false };
        }

        const participants = metadata.participants;
        
        // دالة مساعدة لتنظيف وتوحيد الأرقام
        const cleanId = (id) => (id || '').split('@')[0].split(':')[0];
        const cleanSender = cleanId(senderId);

        // التحقق إذا كان المرسل مشرفاً
        const isSenderAdmin = participants.some(p => {
            const pid = cleanId(p.id);
            const plid = cleanId(p.lid);
            const pphone = cleanId(p.phoneNumber);
            
            const isMatch = (pid === cleanSender) || (plid === cleanSender) || (pphone === cleanSender);
            return isMatch && (p.admin === 'admin' || p.admin === 'superadmin');
        });

        // التحقق إذا كان البوت مشرفاً
        let isBotAdmin = false;
        try {
            const botId = cleanId(sock.user?.id);
            const botLid = cleanId(sock.user?.lid);
            
            isBotAdmin = participants.some(p => {
                const pid = cleanId(p.id);
                const plid = cleanId(p.lid);
                const pphone = cleanId(p.phoneNumber);
                
                // مطابقة البوت (سواء بالتنسيق العادي أو LID)
                const isBot = (pid === botId) || (plid === botLid) || (pphone === botId) ||
                              (pid === botLid) || (plid === botId);
                              
                return isBot && (p.admin === 'admin' || p.admin === 'superadmin');
            });
        } catch (_) {}

        return { isSenderAdmin, isBotAdmin };
        
    } catch (error) {
        console.error('isAdmin error:', error.message);
        return { isSenderAdmin: false, isBotAdmin: false };
    }
}

// 🧹 تنظيف الكاش تلقائياً كل دقيقة لمنع استهلاك الذاكرة
setInterval(() => {
    const now = Date.now();
    for (const [key, value] of groupCache.entries()) {
        if (now - value.time > 60000) { // مسح البيانات التي مر عليها أكثر من دقيقة
            groupCache.delete(key);
        }
    }
}, 60000);

module.exports = isAdmin;