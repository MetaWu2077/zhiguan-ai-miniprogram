// utils/storage.js — 本地存储封装
// 首版使用微信本地存储（wx.getStorageSync/setStorageSync）
// 正式版应迁移至云数据库（wx.cloud.database）

const KEYS = {
  USER_PROFILE: 'zg_user_profile',
  PRACTICE_RECORDS: 'zg_practice_records',
  AI_SUGGESTIONS: 'zg_ai_suggestions',
  STREAK: 'zg_streak',
  LAST_PRACTICE_DATE: 'zg_last_practice_date',
};

// ===== 用户画像 =====

/**
 * 获取用户画像
 * @returns {object|null}
 */
function getUserProfile() {
  try {
    return wx.getStorageSync(KEYS.USER_PROFILE) || null;
  } catch (e) {
    console.error('[storage] getUserProfile error:', e);
    return null;
  }
}

/**
 * 保存用户画像
 * @param {object} profile
 * {
 *   goal: string,           // 练习目标
 *   experience: string,     // 经验水平 'none'|'little'|'some'|'experienced'
 *   dailyMinutes: number,   // 每日可用时间（分钟）
 *   baseline: {             // 基线评分（入门时）
 *     stress: number,       // 1-5
 *     fatigue: number,
 *     focus: number,
 *     irritability: number,
 *     drowsiness: number,
 *   }
 * }
 */
function saveUserProfile(profile) {
  try {
    const existing = getUserProfile() || {};
    const merged = { ...existing, ...profile, updatedAt: Date.now() };
    wx.setStorageSync(KEYS.USER_PROFILE, merged);
    return true;
  } catch (e) {
    console.error('[storage] saveUserProfile error:', e);
    return false;
  }
}

// ===== 练习记录 =====

/**
 * 获取所有练习记录
 * @returns {Array}
 */
function getPracticeRecords() {
  try {
    return wx.getStorageSync(KEYS.PRACTICE_RECORDS) || [];
  } catch (e) {
    console.error('[storage] getPracticeRecords error:', e);
    return [];
  }
}

/**
 * 添加一条练习记录
 * @param {object} record
 * {
 *   date: string,         // 'YYYY-MM-DD'
 *   scriptId: string,     // 练习脚本ID
 *   scriptTitle: string,
 *   durationSec: number,  // 实际练习秒数
 *   preScore: object,     // 练前评分
 *   postScore: object,    // 练后评分
 *   stuckPoints: string[],
 *   reviewText: string,
 *   suggestionId: string, // 关联AI建议ID
 * }
 */
function addPracticeRecord(record) {
  try {
    const records = getPracticeRecords();
    const newRecord = {
      ...record,
      id: `pr_${Date.now()}`,
      createdAt: Date.now(),
    };
    records.unshift(newRecord); // 最新的放前面
    // 最多保留180条
    if (records.length > 180) records.splice(180);
    wx.setStorageSync(KEYS.PRACTICE_RECORDS, records);
    _updateStreak(record.date);
    return newRecord;
  } catch (e) {
    console.error('[storage] addPracticeRecord error:', e);
    return null;
  }
}

/**
 * 获取最近N条练习记录
 * @param {number} n
 */
function getRecentRecords(n = 10) {
  return getPracticeRecords().slice(0, n);
}

/**
 * 获取某日期的练习记录
 * @param {string} date 'YYYY-MM-DD'
 */
function getRecordsByDate(date) {
  return getPracticeRecords().filter(r => r.date === date);
}

// ===== AI 建议 =====

/**
 * 获取所有AI建议
 * @returns {Array}
 */
function getAISuggestions() {
  try {
    return wx.getStorageSync(KEYS.AI_SUGGESTIONS) || [];
  } catch (e) {
    return [];
  }
}

/**
 * 保存一条AI建议
 * @param {object} suggestion
 */
function saveAISuggestion(suggestion) {
  try {
    const suggestions = getAISuggestions();
    const newSuggestion = {
      ...suggestion,
      id: `sg_${Date.now()}`,
      createdAt: Date.now(),
      feedback: null, // null | 'helpful' | 'unhelpful'
    };
    suggestions.unshift(newSuggestion);
    if (suggestions.length > 60) suggestions.splice(60);
    wx.setStorageSync(KEYS.AI_SUGGESTIONS, suggestions);
    return newSuggestion;
  } catch (e) {
    console.error('[storage] saveAISuggestion error:', e);
    return null;
  }
}

/**
 * 获取最新一条AI建议
 */
function getLatestSuggestion() {
  const suggestions = getAISuggestions();
  return suggestions.length > 0 ? suggestions[0] : null;
}

/**
 * 更新AI建议的反馈
 * @param {string} id
 * @param {'helpful'|'unhelpful'} feedback
 */
function updateSuggestionFeedback(id, feedback) {
  try {
    const suggestions = getAISuggestions();
    const idx = suggestions.findIndex(s => s.id === id);
    if (idx !== -1) {
      suggestions[idx].feedback = feedback;
      wx.setStorageSync(KEYS.AI_SUGGESTIONS, suggestions);
      return true;
    }
    return false;
  } catch (e) {
    console.error('[storage] updateSuggestionFeedback error:', e);
    return false;
  }
}

// ===== 连续天数 =====

/**
 * 获取当前连续练习天数
 */
function getStreak() {
  try {
    return wx.getStorageSync(KEYS.STREAK) || 0;
  } catch (e) {
    return 0;
  }
}

/**
 * 更新连续天数（内部调用）
 */
function _updateStreak(dateStr) {
  try {
    const lastDate = wx.getStorageSync(KEYS.LAST_PRACTICE_DATE) || '';
    const today = dateStr || _getToday();
    if (lastDate === today) return; // 今天已练过，不重复计算

    const yesterday = _getDateOffset(-1);
    const currentStreak = getStreak();

    let newStreak = 1;
    if (lastDate === yesterday) {
      newStreak = currentStreak + 1;
    }

    wx.setStorageSync(KEYS.STREAK, newStreak);
    wx.setStorageSync(KEYS.LAST_PRACTICE_DATE, today);
  } catch (e) {
    console.error('[storage] _updateStreak error:', e);
  }
}

// ===== 数据删除 =====

/**
 * 清除所有用户数据（隐私功能）
 */
function clearAllData() {
  try {
    Object.values(KEYS).forEach(key => {
      wx.removeStorageSync(key);
    });
    return true;
  } catch (e) {
    console.error('[storage] clearAllData error:', e);
    return false;
  }
}

// ===== 工具函数 =====

function _getToday() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function _getDateOffset(offset) {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/**
 * 获取今日日期字符串 'YYYY-MM-DD'
 */
function getToday() {
  return _getToday();
}

module.exports = {
  getUserProfile,
  saveUserProfile,
  getPracticeRecords,
  addPracticeRecord,
  getRecentRecords,
  getRecordsByDate,
  getAISuggestions,
  saveAISuggestion,
  getLatestSuggestion,
  updateSuggestionFeedback,
  getStreak,
  clearAllData,
  getToday,
};
