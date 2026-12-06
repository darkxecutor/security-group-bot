const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '../data');
const FILE = path.join(DATA_DIR, 'autorespond.json');

// التأكد من وجود مجلد البيانات
if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
}

// 🚀 التخزين المؤقت في الذاكرة العشوائية (RAM) لسرعة فائقة
let cache = {};

// تحميل البيانات مرة واحدة عند بدء التشغيل
try {
    if (fs.existsSync(FILE)) {
        cache = JSON.parse(fs.readFileSync(FILE, 'utf8'));
    } else {
        fs.writeFileSync(FILE, JSON.stringify({}, null, 2));
    }
} catch (e) {
    console.error('Error loading autorespond config:', e);
}

// حفظ غير متزامن (لا يوقف البوت)
function save() {
    fs.writeFile(FILE, JSON.stringify(cache, null, 2), (err) => {
        if (err) console.error('Error saving autorespond config:', err);
    });
}

// ============ الدوال الأساسية ============
function isEnabled(groupId) { 
    return !!cache[groupId]?.enabled; 
}

function getRules(groupId) { 
    return cache[groupId]?.rules || {}; 
}

function setEnabled(groupId, enabled) {
    if (!cache[groupId]) cache[groupId] = { enabled: false, rules: {} };
    cache[groupId].enabled = enabled;
    save();
}

function addRule(groupId, trigger, response) {
    if (!cache[groupId]) cache[groupId] = { enabled: false, rules: {} };
    // تحويل الكلمة المفتاحية إلى أحرف صغيرة لضمان البحث الدقيق
    cache[groupId].rules[trigger.toLowerCase().trim()] = response;
    save();
}

function removeRule(groupId, trigger) {
    if (cache[groupId]?.rules) {
        const t = trigger.toLowerCase().trim();
        if (cache[groupId].rules[t]) {
            delete cache[groupId].rules[t];
            save();
            return true;
        }
    }
    return false;
}

// ============ محرك البحث عن الردود ============
function findResponse(groupId, text) {
    // التحقق المباشر من الذاكرة
    const groupData = cache[groupId];
    if (!groupData || !groupData.enabled) return null;

    const rules = groupData.rules;
    if (!rules || Object.keys(rules).length === 0) return null;

    const lowerText = text.toLowerCase().trim();

    // 1. البحث عن تطابق تام (Exact Match)
    if (rules[lowerText]) {
        return rules[lowerText];
    }

    // 2. البحث عن تطابق جزئي (Partial Match) - إذا كانت الكلمة موجودة داخل الجملة
    for (const [trigger, response] of Object.entries(rules)) {
        if (lowerText.includes(trigger)) {
            return response;
        }
    }

    return null;
}

module.exports = { isEnabled, getRules, setEnabled, addRule, removeRule, findResponse };