// مخزن بسيط للرسائل في الذاكرة (لأمر الحذف)
const store = {
    messages: {},
    lastActivity: {}, // 🕒 تتبع آخر وقت تم فيه استخدام المجموعة

    bind(ev) {
        ev.on('messages.upsert', ({ messages }) => {
            for (const msg of messages) {
                const jid = msg.key?.remoteJid;
                if (!jid) continue;

                if (!this.messages[jid]) this.messages[jid] = [];
                
                // إضافة الرسالة للمخزن
                this.messages[jid].push(msg);
                
                // الإبقاء على آخر 100 رسالة فقط
                if (this.messages[jid].length > 100) {
                    this.messages[jid].shift();
                }

                // تحديث وقت آخر نشاط للمجموعة
                this.lastActivity[jid] = Date.now();
            }
        });
    },

    async loadMessage(jid, id) {
        return (this.messages[jid] || []).find(m => m.key.id === id);
    }
};

// 🧹 منظف الذاكرة: يعمل كل 10 دقائق لمسح بيانات المجموعات الخاملة
setInterval(() => {
    const now = Date.now();
    const MAX_IDLE_TIME = 30 * 60 * 1000; // 30 دقيقة

    for (const jid in this.lastActivity) {
        // إذا لم تتلق المجموعة أي رسالة منذ 30 دقيقة، يتم مسح رسائلها
        if (now - this.lastActivity[jid] > MAX_IDLE_TIME) {
            delete this.messages[jid];
            delete this.lastActivity[jid];
        }
    }
}, 10 * 60 * 1000); // يعمل كل 10 دقائق

module.exports = store;