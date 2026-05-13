// pages/path/path.js
const content = require('../../utils/content');
const storage = require('../../utils/storage');

Page({
  data: {
    activeTab: '7',
    currentPath: [],
    completedDays: 0,
  },

  onLoad() {
    this._updateData();
  },

  onShow() {
    this._updateData();
  },

  _updateData() {
    const { activeTab } = this.data;
    const records = storage.getPracticeRecords();
    const completedDays = records.length;
    const currentPath = activeTab === '7' ? content.PATH_7DAY : content.PATH_21DAY;
    this.setData({ currentPath, completedDays });
  },

  onTabSwitch(e) {
    const tab = e.currentTarget.dataset.tab;
    const currentPath = tab === '7' ? content.PATH_7DAY : content.PATH_21DAY;
    const records = storage.getPracticeRecords();
    this.setData({ activeTab: tab, currentPath, completedDays: records.length });
  },

  onPathItemTap(e) {
    const { scriptid, day, completed } = e.currentTarget.dataset;
    const { completedDays } = this.data;

    // 允许练习当前天 或 已完成天（重温）
    if (day <= completedDays + 1) {
      wx.navigateTo({
        url: `/pages/practice/practice?scriptId=${scriptid}`,
      });
    } else {
      wx.showToast({
        title: `完成前 ${day - 1} 天后解锁`,
        icon: 'none',
      });
    }
  },
});
