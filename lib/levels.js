const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '../data');
const FILE = path.join(DATA_DIR, 'levels.json');

// التأكد من وجود مجلد البيانات
if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
}

// 🚀 التخزين المؤقت في الذاكرة العشوائية
let cache = {};
let hasUnsavedChanges = false;

// تحميل البيانات مرة واحدة عند بدء التشغيل
try {
    if (fs.existsSync(FILE)) {
        cache = JSON.parse(fs.readFileSync(FILE, 'utf8'));
    } else {
        fs.writeFileSync(FILE, JSON.stringify({}, null, 2));
    }
} catch (e) {
    console.error('Error loading levels data:', e);
}

// دالة الحفظ غير المتزامن
function saveToDisk() {
    if (!hasUnsavedChanges) return;
    
    fs.writeFile(FILE, JSON.stringify(cache, null, 2), (err) => {
        if (err) {
            console.error('Error saving levels data:', err);
        } else {
            hasUnsavedChanges = false;
        }
    });
}

// ⏱️ حفظ تلقائي كل 15 ثانية (إذا كانت هناك تغييرات)
setInterval(saveToDisk, 15000);

// 🛡️ حفظ البيانات عند إغلاق البوت (Ctrl+C)
process.on('SIGINT', () => {
    if (hasUnsavedChanges) {
        fs.writeFileSync(FILE, JSON.stringify(cache, null, 2));
        console.log('\n💾 تم حفظ بيانات النقاط بنجاح قبل الإغلاق.');
    }
    process.exit(0);
});

// ============ المعادلات الحسابية ============
// المستوى = √(XP / 10)
function xpToLevel(xp) { 
    return Math.floor(Math.sqrt(xp / 10)); 
}

function xpForLevel(level) { 
    return level * level * 10; 
}

// ============ الدوال الأساسية ============
function addXP(groupId, userId) {
    // التحقق من وجود المجموعة والعضو في الذاكرة
    if (!cache[groupId]) cache[groupId] = {};
    if (!cache[groupId][userId]) cache[groupId][userId] = { xp: 0, messages: 0 };
    
    // إضافة النقطة
    cache[groupId][userId].xp += 1;
    cache[groupId][userId].messages += 1;
    
    // تحديد أن هناك تغييرات تحتاج للحفظ
    hasUnsavedChanges = true;
    
    return cache[groupId][userId];
}

function getUser(groupId, userId) {
    return cache[groupId]?.[userId] || { xp: 0, messages: 0 };
}

function getTop(groupId, limit = 10) {
    const g = cache[groupId] || {};
    
    return Object.entries(g)
        .map(([id, info]) => ({
            id, 
            xp: info.xp, 
            messages: info.messages,
            level: xpToLevel(info.xp)
        }))
        .sort((a, b) => b.xp - a.xp)
        .slice(0, limit);
}

module.exports = { xpToLevel, xpForLevel, addXP, getUser, getTop };