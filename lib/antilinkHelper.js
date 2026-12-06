const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '../data');
const SETTINGS_FILE = path.join(DATA_DIR, 'antilink.json');
const WARN_FILE = path.join(DATA_DIR, 'warnings.json');

// التأكد من وجود مجلد البيانات
if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
}

// 🛡️ دالة قراءة آمنة (تمنع الانهيار إذا كان الملف فارغاً أو تالفاً)
function safeLoad(filePath) {
    try {
        if (!fs.existsSync(filePath)) return {};
        const content = fs.readFileSync(filePath, 'utf8').trim();
        if (!content) return {}; // إذا كان الملف فارغاً، نرجع كائن فارغ
        return JSON.parse(content);
    } catch (e) {
        console.error(`⚠️ ملف تالف (${path.basename(filePath)}) - تم تصفيره.`);
        return {};
    }
}

// 🚀 التخزين في الذاكرة العشوائية لسرعة فائقة
let settingsCache = safeLoad(SETTINGS_FILE);
let warningsCache = safeLoad(WARN_FILE);

function saveToDisk(file, data) {
    fs.writeFile(file, JSON.stringify(data, null, 2), (err) => {
        if (err) console.error(`Error saving ${path.basename(file)}:`, err);
    });
}

// ============ إعدادات مضاد الروابط ============
function setAntilink(groupId, status, action, warnCount = 3) {
    settingsCache[groupId] = {
        enabled: status === 'on',
        // 🚀 الإجراء الافتراضي هو "تحذير" (warn) بدلاً من "حذف" (delete)
        action: action || 'warn', 
        warnCount: warnCount || 3,
        updatedAt: new Date().toISOString()
    };
    saveToDisk(SETTINGS_FILE, settingsCache);
    return true;
}

function getAntilink(groupId) {
    const cfg = settingsCache[groupId];
    if (!cfg) return null;
    return {
        enabled: !!cfg.enabled,
        // 🚀 الإجراء الافتراضي هنا أيضاً "تحذير"
        action: cfg.action || 'warn', 
        warnCount: cfg.warnCount || 3
    };
}

function removeAntilink(groupId) {
    delete settingsCache[groupId];
    saveToDisk(SETTINGS_FILE, settingsCache);
    return true;
}

// ============ إدارة التحذيرات ============
async function incrementWarningCount(groupId, userId) {
    if (!warningsCache[groupId]) warningsCache[groupId] = {};
    if (!warningsCache[groupId][userId]) warningsCache[groupId][userId] = 0;
    
    warningsCache[groupId][userId]++;
    saveToDisk(WARN_FILE, warningsCache); // حفظ في الخلفية
    
    return warningsCache[groupId][userId];
}

async function resetWarningCount(groupId, userId) {
    if (warningsCache[groupId] && warningsCache[groupId][userId]) {
        delete warningsCache[groupId][userId];
        saveToDisk(WARN_FILE, warningsCache);
    }
}

async function getWarningCount(groupId, userId) {
    return warningsCache[groupId]?.[userId] || 0;
}

module.exports = {
    setAntilink, getAntilink, removeAntilink,
    incrementWarningCount, resetWarningCount, getWarningCount
};