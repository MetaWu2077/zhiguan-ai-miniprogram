// pages/welcome/welcome.js
const storage = require('../../utils/storage');

Page({
  data: {
    showDisclaimer: false,
  },

  onLoad() {
    const app = getApp();
    // 如果已完成入门问卷，直接跳转到今日页
    if (app.globalData.hasOnboarded) {
      wx.switchTab({ url: '/pages/today/today' });
    }
  },

  onStart() {
    const app = getApp();
    if (app.globalData.hasOnboarded) {
      wx.switchTab({ url: '/pages/today/today' });
    } else {
      wx.navigateTo({ url: '/pages/onboarding/onboarding' });
    }
  },

  onShowDisclaimer() {
    this.setData({ showDisclaimer: true });
  },

  onCloseDisclaimer() {
    this.setData({ showDisclaimer: false });
  },
});
