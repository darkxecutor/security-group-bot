const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '../data');
const FILE = path.join(DATA_DIR, 'badwords.json');

// التأكد من وجود مجلد البيانات
if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
}

// الكلمات الافتراضية — الدارجة المغربية
const DEFAULT_BAD_WORDS = [
    'w9', 'ولد قحبة', 'ولد القحبة', 'ولد القحبه', 'زامل', 'طبون', 'ترمة', 'ترمه',
    'زب', 'زبي', 'قحبة', 'قحبه', 'نيك', 'ينيك', 'شرموطة', 'شرموطه',
    'عاهرة', 'عاهره', 'حمار', 'حمارة', 'كلب', 'كلبة', 'خنزير', 'حقير', 'تافه',
    'خرا', 'زبل', 'طيز', 'كس', 'بزاز', 'غبي', 'غبية', 'معفن', 'معفنة',
    'زكارة', 'زكار', 'حمق', 'حمقة', 'بغل', 'بغلة', 'قذر', 'قذرة',
    'يلعن', 'لعنة', 'تبا', 'كس امك', 'كس أمك', 'تباً', 'حمق عليك',
    'شرموط', 'قواد', 'قوادة', 'عاهر', 'فاسق', 'زاني', 'زانيا'
];

// 🚀 كاش البيانات في الذاكرة العشوائية
let cache = { global: DEFAULT_BAD_WORDS, groups: {} };

// تحميل البيانات مرة واحدة عند التشغيل
try {
    if (fs.existsSync(FILE)) {
        const loaded = JSON.parse(fs.readFileSync(FILE, 'utf8'));
        cache = {
            global: loaded.global || DEFAULT_BAD_WORDS,
            groups: loaded.groups || {}
        };
    } else {
        fs.writeFileSync(FILE, JSON.stringify(cache, null, 2));
    }
} catch (e) {
    console.error('Error loading badwords:', e);
}

// حفظ غير متزامن في الخلفية
function save() {
    fs.writeFile(FILE, JSON.stringify(cache, null, 2), (err) => {
        if (err) console.error('Error saving badwords:', err);
    });
}

// ============ خوارزميات معالجة النصوص ============
function normalizeArabic(s) {
    if (!s) return '';
    return s
        .toLowerCase()
        .replace(/[أإآا]/g, 'ا')
        .replace(/[ةه]/g, 'ه')
        .replace(/[ىي]/g, 'ي')
        .replace(/[ؤو]/g, 'و')
        .replace(/[ئي]/g, 'ي')
        .replace(/[\u064B-\u0652]/g, '') // إزالة التشكيل
        .replace(/\s+/g, ' ')
        .trim();
}

function escapeRegex(s) {
    return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function containsBadWord(text, badWords) {
    if (!text || !badWords?.length) return null;
    
    const normText = ' ' + normalizeArabic(text) + ' ';
    
    for (const w of badWords) {
        const nw = normalizeArabic(w);
        if (!nw) continue;

        if (nw.includes(' ')) {
            // عبارة مركبة (بحث مطابق)
            if (normText.includes(' ' + nw)) return w;
        } else {
            // كلمة مفردة (استخدام Regex لضمان حدود الكلمة)
            try {
                const re = new RegExp(`(?:^|[^\\p{L}\\p{N}])${escapeRegex(nw)}(?:$|[^\\p{L}\\p{N}])`, 'u');
                if (re.test(normText)) return w;
            } catch {
                // خطة بديلة في حال عدم دعم Regex
                if (normText.includes(' ' + nw + ' ')) return w;
            }
        }
    }
    return null;
}

// ============ إدارة الكلمات ============
function isEnabled(groupId) {
    return !!cache.groups?.[groupId]?.enabled;
}

function getAll(groupId) {
    // دمج الكلمات العامة مع كلمات المجموعة
    return [...(cache.global || []), ...(cache.groups?.[groupId]?.words || [])];
}

function getGroupWords(groupId) {
    return cache.groups?.[groupId]?.words || [];
}

function setEnabled(groupId, enabled) {
    if (!cache.groups) cache.groups = {};
    if (!cache.groups[groupId]) cache.groups[groupId] = { enabled: false, words: [] };
    cache.groups[groupId].enabled = enabled;
    save();
}

function addWord(groupId, word) {
    if (!cache.groups) cache.groups = {};
    if (!cache.groups[groupId]) cache.groups[groupId] = { enabled: false, words: [] };
    
    // تنظيف الكلمة قبل إضافتها
    const cleanWord = word.trim();
    if (!cache.groups[groupId].words.includes(cleanWord)) {
        cache.groups[groupId].words.push(cleanWord);
        save();
        return true;
    }
    return false;
}

function removeWord(groupId, word) {
    if (cache.groups?.[groupId]?.words) {
        const cleanWord = word.trim();
        const i = cache.groups[groupId].words.indexOf(cleanWord);
        if (i > -1) {
            cache.groups[groupId].words.splice(i, 1);
            save();
            return true;
        }
    }
    return false;
}

module.exports = {
    DEFAULT_BAD_WORDS, containsBadWord, isEnabled,
    getAll, getGroupWords, setEnabled, addWord, removeWord
};