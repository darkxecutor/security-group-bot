const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '../data');
const FILE = path.join(DATA_DIR, 'antispam.json');

// التأكد من وجود مجلد البيانات
if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
}

// 🚀 كاش الإعدادات في الذاكرة
let configCache = {};
try {
    if (fs.existsSync(FILE)) {
        configCache = JSON.parse(fs.readFileSync(FILE, 'utf8'));
    }
} catch (e) { console.error('Error loading antispam config:', e); }

// ذاكرة تتبع الرسائل
const tracker = {};

// حفظ غير متزامن
function save() {
    fs.writeFile(FILE, JSON.stringify(configCache, null, 2), (err) => {
        if (err) console.error('Error saving antispam config:', err);
    });
}

// ============ الإعدادات ============
function isEnabled(groupId) { 
    return !!configCache[groupId]?.enabled; 
}

function getConfig(groupId) {
    return configCache[groupId] || { enabled: false, maxMessages: 5, windowSec: 10 };
}

function setEnabled(groupId, enabled, maxMessages = 5, windowSec = 10) {
    configCache[groupId] = { enabled, maxMessages, windowSec };
    save();
}

// ============ نظام كشف السبام ============
function checkSpam(groupId, userId) {
    const cfg = getConfig(groupId);
    if (!cfg.enabled) return false;

    const key = `${groupId}:${userId}`;
    const now = Date.now();
    const winMs = (cfg.windowSec || 10) * 1000;

    if (!tracker[key]) tracker[key] = [];
    
    // تصفية الرسائل القديمة (التي خرجت من النافذة الزمنية)
    tracker[key] = tracker[key].filter(t => now - t < winMs);
    tracker[key].push(now);

    return tracker[key].length > (cfg.maxMessages || 5);
}

function reset(groupId, userId) { 
    delete tracker[`${groupId}:${userId}`]; 
}

// 🧹 منظف الذاكرة (يمسح بيانات الأعضاء الذين لم يرسلوا رسائل منذ 5 دقائق)
setInterval(() => {
    const now = Date.now();
    for (const key in tracker) {
        // إذا كانت آخر رسالة مسجلة أقدم من 5 دقائق (300,000 مللي ثانية)
        if (tracker[key].length > 0 && now - tracker[key][tracker[key].length - 1] > 300000) {
            delete tracker[key];
        }
    }
}, 5 * 60 * 1000); // يعمل كل 5 دقائق

module.exports = { isEnabled, getConfig, setEnabled, checkSpam, reset };