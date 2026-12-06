const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '../data');
const FILE = path.join(DATA_DIR, 'anticall.json');

// التأكد من وجود مجلد البيانات
if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
}

// 🚀 التخزين في الذاكرة العشوائية لسرعة فائقة
let isAnticallEnabled = true; 

// تحميل الإعدادات مرة واحدة عند بدء التشغيل
try {
    if (fs.existsSync(FILE)) {
        const data = JSON.parse(fs.readFileSync(FILE, 'utf8'));
        isAnticallEnabled = data.enabled !== false;
    } else {
        fs.writeFileSync(FILE, JSON.stringify({ enabled: true }, null, 2));
    }
} catch (e) {
    console.error('Error loading anticall settings:', e);
}

function save() {
    // حفظ غير متزامن حتى لا يوقف البوت
    fs.writeFile(FILE, JSON.stringify({ enabled: isAnticallEnabled }, null, 2), (err) => {
        if (err) console.error('Error saving anticall settings:', err);
    });
}

function isEnabled() { 
    return isAnticallEnabled; 
}

function setEnabled(enabled) { 
    isAnticallEnabled = enabled; 
    save(); 
}

module.exports = { isEnabled, setEnabled };