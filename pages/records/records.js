// pages/records/records.js
const storage = require('../../utils/storage');

Page({
  data: {
    records: [],
    totalDays: 0,
    streak: 0,
    totalMinutes: 0,
  },

  onLoad() {
    this._loadData();
  },

  onShow() {
    this._loadData();
  },

  _loadData() {
    const rawRecords = storage.getPracticeRecords();
    const streak = storage.getStreak();
    const totalDays = rawRecords.length;
    const totalMinutes = Math.round(
      rawRecords.reduce((sum, r) => sum + (r.durationSec || 0), 0) / 60
    );

    // 格式化记录
    const records = rawRecords.slice(0, 30).map(r => {
      const d = new Date(r.createdAt || Date.now());
      const dateDisplay = `${d.getMonth() + 1}/${d.getDate()}`;

      const durationMin = Math.round((r.durationSec || 0) / 60);
      const durationDisplay = durationMin >= 1 ? `${durationMin}分钟` : '< 1分钟';

      let stressDelta = null;
      let hasScore = false;
      if (r.preScore && r.postScore && r.preScore.stress && r.postScore.stress) {
        stressDelta = r.postScore.stress - r.preScore.stress;
        hasScore = true;
      }

      return {
        ...r,
        dateDisplay,
        durationDisplay,
        stressDelta,
        hasScore,
      };
    });

    this.setData({ records, totalDays, streak, totalMinutes });
  },

  onGoPractice() {
    wx.switchTab({ url: '/pages/today/today' });
  },
});
