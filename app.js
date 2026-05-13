// app.js — 止观AI 小程序入口
const storage = require('./utils/storage');

App({
  onLaunch() {
    // 初始化云开发
    if (wx.cloud) {
      wx.cloud.init({
        // env 填写你在微信云开发控制台创建的环境 ID
        env: 'cloud1-d4gn96qqt7ae768d7',
        traceUser: true,
      });
    } else {
      console.warn('当前基础库不支持云开发，请升级微信或基础库版本');
    }

    // 检查是否已完成入门问卷
    const profile = storage.getUserProfile();
    this.globalData.hasOnboarded = !!(profile && profile.goal);

    // 检查是否是首次启动（显示欢迎页）
    const launched = wx.getStorageSync('__launched__');
    this.globalData.isFirstLaunch = !launched;
    if (!launched) {
      wx.setStorageSync('__launched__', true);
    }
  },

  onShow() {},
  onHide() {},

  globalData: {
    hasOnboarded: false,
    isFirstLaunch: false,
    // mock 模式：true 时不调用云函数，直接返回预设建议
    // 开发调试时可设为 true，上线后改为 false
    mockMode: false,
  },
});
