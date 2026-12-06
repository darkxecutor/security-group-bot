const fs = require('fs');
const path = require('path');

const dataDir = path.join(__dirname, '../data');
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

// 🛡️ دالة قراءة آمنة
function safeLoad(fileName, defaultVal) {
    const p = path.join(dataDir, fileName);
    try {
        if (!fs.existsSync(p)) return defaultVal;
        const content = fs.readFileSync(p, 'utf8').trim();
        if (!content) return defaultVal;
        return JSON.parse(content);
    } catch (e) {
        console.error(`⚠️ ملف تالف (${fileName}) - تم تصفيره.`);
        return defaultVal;
    }
}

// تحميل البيانات بأمان
let welcomeCache = safeLoad('welcome.json', {});
let goodbyeCache = safeLoad('goodbye.json', {});
let ownersCache = safeLoad('owners.json', []);

function saveWelcome() {
    fs.writeFile(path.join(dataDir, 'welcome.json'), JSON.stringify(welcomeCache, null, 2), (e) => {
        if (e) console.error('Error saving welcome:', e);
    });
}
function saveGoodbye() {
    fs.writeFile(path.join(dataDir, 'goodbye.json'), JSON.stringify(goodbyeCache, null, 2), (e) => {
        if (e) console.error('Error saving goodbye:', e);
    });
}

/* ============ Welcome ============ */
async function isWelcomeOn(groupId) {
    return !!(welcomeCache[groupId] && welcomeCache[groupId].enabled);
}
async function getWelcome(groupId) {
    return welcomeCache[groupId]?.message || null;
}
async function addWelcome(groupId, enabled, message) {
    welcomeCache[groupId] = { enabled, message };
    saveWelcome();
}
async function delWelcome(groupId) {
    delete welcomeCache[groupId];
    saveWelcome();
}

/* ============ Goodbye ============ */
async function isGoodByeOn(groupId) {
    return !!(goodbyeCache[groupId] && goodbyeCache[groupId].enabled);
}
async function getGoodbye(groupId) {
    return goodbyeCache[groupId]?.message || null;
}
async function addGoodbye(groupId, enabled, message) {
    goodbyeCache[groupId] = { enabled, message };
    saveGoodbye();
}
async function delGoodBye(groupId) {
    delete goodbyeCache[groupId];
    saveGoodbye();
}

/* ============ Sudo/Owners ============ */
async function isSudo(userId) {
    if (!userId) return false;
    const num = userId.split('@')[0].split(':')[0];
    return ownersCache.includes(num);
}

module.exports = {
    isWelcomeOn, getWelcome, addWelcome, delWelcome,
    isGoodByeOn, getGoodbye, addGoodbye, delGoodBye,
    isSudo
};