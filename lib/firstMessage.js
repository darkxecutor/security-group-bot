const fs = require('fs');
const path = require('path');

const FILE = path.join(__dirname, '../data/firstMessages.json');

// قائمة الإيموجي — تفاعل عشوائي
const REACT_EMOJIS = ['🖤', '🤍', '❤️', '🧡', '💛', '🩷', '🤎', '🩵', '💙', '💚', '💜'];

// 🚀 كاش الذاكرة
let cache = {};

// تحميل البيانات
try {
    if (fs.existsSync(FILE)) {
        cache = JSON.parse(fs.readFileSync(FILE, 'utf8'));
    } else {
        fs.writeFileSync(FILE, JSON.stringify({}, null, 2));
    }
} catch (e) { console.error('firstMessage load error:', e); }

// حفظ غير متزامن
function save() {
    fs.writeFile(FILE, JSON.stringify(cache, null, 2), (err) => {
        if (err) console.error('firstMessage save error:', err);
    });
}

/**
 * هل هذه أول رسالة للعضو في هذه المجموعة؟
 */
function isFirstMessage(groupId, userId) {
    const seen = cache[groupId]?.[userId] || 0;
    return seen === 0;
}

/**
 * تسجيل رسالة للعضو (زيادة العداد)
 */
function markMessage(groupId, userId) {
    if (!cache[groupId]) cache[groupId] = {};
    if (!cache[groupId][userId]) cache[groupId][userId] = 0;
    
    cache[groupId][userId] += 1;
    save(); // حفظ في الخلفية
    
    return cache[groupId][userId];
}

/**
 * إعادة تصفير عضو (مفيد عند الطرد/الخروج)
 */
function resetMember(groupId, userId) {
    if (cache[groupId]?.[userId]) {
        delete cache[groupId][userId];
        if (Object.keys(cache[groupId]).length === 0) delete cache[groupId];
        save();
    }
}

/**
 * إعادة تصفير مجموعة كاملة
 */
function resetGroup(groupId) {
    if (cache[groupId]) {
        delete cache[groupId];
        save();
    }
}

/**
 * إيموجي عشوائي من القائمة
 */
function randomEmoji() {
    return REACT_EMOJIS[Math.floor(Math.random() * REACT_EMOJIS.length)];
}

module.exports = {
    REACT_EMOJIS,
    isFirstMessage,
    markMessage,
    resetMember,
    resetGroup,
    randomEmoji
};