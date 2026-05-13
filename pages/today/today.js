// pages/today/today.js
const storage = require('../../utils/storage');
const content = require('../../utils/content');

Page({
  data: {
    greeting: '',
    dateText: '',
    streak: 0,
    hasPracticedToday: false,
    todayScript: {},
    latestSuggestion: null,
    stateFields: [
      { key: 'stress', label: '压力' },
      { key: 'fatigue', label: '疲劳' },
      { key: 'focus', label: '专注' },
    ],
    currentState: { stress: 0, fatigue: 0, focus: 0 },
  },

  onLoad() {
    this._initPage();
  },

  onShow() {
    this._initPage();
  },

  _initPage() {
    const now = new Date();
    const hour = now.getHours();
    let greeting = '晚上好';
    if (hour < 6) greeting = '深夜好';
    else if (hour < 12) greeting = '早上好';
    else if (hour < 18) greeting = '下午好';

    const dateText = `${now.getMonth() + 1}月${now.getDate()}日 · ${['日','一','二','三','四','五','六'][now.getDay()]}`;

    const profile = storage.getUserProfile();
    const records = storage.getRecentRecords(30);
    const streak = storage.getStreak();
    const today = storage.getToday();
    const hasPracticedToday = records.some(r => r.date === today);

    const totalDays = records.length;
    const dailyMinutes = (profile && profile.dailyMinutes) || 10;
    const todayScript = content.getTodayRecommendedScript(totalDays, dailyMinutes);

    const latestSuggestion = storage.getLatestSuggestion();

    this.setData({
      greeting,
      dateText,
      streak,
      hasPracticedToday,
      todayScript: todayScript || {},
      latestSuggestion,
    });
  },

  onStartPractice() {
    const { todayScript } = this.data;
    wx.navigateTo({
      url: `/pages/practice/practice?scriptId=${todayScript.id || 'breath_basic'}`,
    });
  },

  onViewSuggestion() {
    wx.navigateTo({ url: '/pages/suggestion/suggestion' });
  },

  onStateSelect(e) {
    const { field, val } = e.currentTarget.dataset;
    const currentState = { ...this.data.currentState, [field]: val };
    this.setData({ currentState });
    // 保存快速状态（轻量，仅本地）
    wx.setStorageSync('zg_quick_state_' + storage.getToday(), currentState);
  },
});
