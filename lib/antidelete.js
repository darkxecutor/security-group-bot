const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '../data');
const FILE = path.join(DATA_DIR, 'antidelete.json');
const LOG = path.join(DATA_DIR, 'deleted.json');

// التأكد من وجود مجلد البيانات
if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
}

// 🚀 التخزين المؤقت في الذاكرة العشوائية
let settingsCache = {};
try {
    if (fs.existsSync(FILE)) {
        const content = fs.readFileSync(FILE, 'utf8').trim();
        settingsCache = content ? JSON.parse(content) : {};
    } else {
        fs.writeFileSync(FILE, JSON.stringify({}, null, 2));
    }
} catch (e) { 
    console.error('Error loading antidelete settings:', e); 
}

function saveSettings() {
    // حفظ غير متزامن (Async) حتى لا يوقف البوت
    fs.writeFile(FILE, JSON.stringify(settingsCache, null, 2), (err) => {
        if (err) console.error('Error saving antidelete settings:', err);
    });
}

function isEnabled(groupId) { 
    return !!settingsCache[groupId]?.enabled; 
}

function setEnabled(groupId, enabled) {
    if (!settingsCache[groupId]) settingsCache[groupId] = {};
    settingsCache[groupId].enabled = enabled;
    saveSettings();
}

// 🚀 كاش الذاكرة الفائق للرسائل (RAM Cache)
const messageCache = new Map(); 

// 🛡️ قائمة سوداء للرسائل التي حذفها البوت (لمنع إشعار "رسالة محذوفة")
const botDeletedMessages = new Set();

function logDeleted(groupId, sender, text, messageId) {
    messageCache.set(messageId, { groupId, sender, text, time: Date.now() });
    
    // تنظيف الذاكرة تلقائياً إذا تجاوزت 2000 رسالة
    if (messageCache.size > 2000) {
        const firstKey = messageCache.keys().next().value;
        messageCache.delete(firstKey);
    }
}

function getOriginalMessage(messageId) {
    return messageCache.get(messageId);
}

// 🛡️ استدعاء هذه الدالة عندما يقوم البوت بحذف رسالة (رابط/سبام)
function markAsBotDeleted(messageId) {
    botDeletedMessages.add(messageId);
    // مسح الرسالة من القائمة السوداء بعد دقيقة (لتوفير الذاكرة)
    setTimeout(() => botDeletedMessages.delete(messageId), 60000); 
}

function isBotDeleted(messageId) {
    return botDeletedMessages.has(messageId);
}

// الاحتفاظ بالدالة القديمة في حال كانت هناك ملفات أخرى تستخدمها
function getRecent(groupId, limit = 10) {
    try {
        if (!fs.existsSync(LOG)) return [];
        const data = JSON.parse(fs.readFileSync(LOG, 'utf8'));
        return (data[groupId] || []).slice(-limit);
    } catch { 
        return []; 
    }
}

module.exports = { 
    isEnabled, 
    setEnabled, 
    logDeleted, 
    getOriginalMessage, 
    getRecent,
    markAsBotDeleted, 
    isBotDeleted
};