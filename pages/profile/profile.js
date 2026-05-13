// pages/profile/profile.js
const storage = require('../../utils/storage');

const EXPERIENCE_LABELS = {
  none: '完全没有经验',
  little: '少许经验',
  some: '有一些经验',
  experienced: '较有经验',
};

Page({
  data: {
    profile: {},
    experienceLabel: '',
    mockMode: false,
  },

  onLoad() {
    this._loadData();
  },

  onShow() {
    this._loadData();
  },

  _loadData() {
    const profile = storage.getUserProfile() || {};
    const app = getApp();
    this.setData({
      profile,
      experienceLabel: EXPERIENCE_LABELS[profile.experience] || '未设置',
      mockMode: app.globalData.mockMode,
    });
  },

  onReset() {
    wx.showModal({
      title: '重新填写入门问卷',
      content: '将清空现有用户画像（练习记录保留），重新设置目标和经验水平',
      confirmText: '确认',
      cancelText: '取消',
      success: (res) => {
        if (res.confirm) {
          const profile = storage.getUserProfile() || {};
          // 只清除画像字段，保留 baseline 历史
          storage.saveUserProfile({
            ...profile,
            goal: '',
            experience: '',
            dailyMinutes: 0,
          });
          getApp().globalData.hasOnboarded = false;
          wx.navigateTo({ url: '/pages/onboarding/onboarding' });
        }
      },
    });
  },

  onToggleMock(e) {
    const mockMode = e.detail.value !== undefined ? e.detail.value : !this.data.mockMode;
    getApp().globalData.mockMode = mockMode;
    this.setData({ mockMode });
    wx.showToast({
      title: mockMode ? 'Mock模式已开启' : 'Mock模式已关闭',
      icon: 'none',
    });
  },

  onShowPrivacy() {
    wx.showModal({
      title: '隐私声明',
      content: '止观AI 的所有练习数据（包括状态评分、复盘内容）仅存储在你的本地设备上。AI建议通过微信云函数处理，不会存储你的个人可识别信息。\n\n你可以随时申请删除所有数据。',
      showCancel: false,
      confirmText: '我知道了',
    });
  },

  onDeleteData() {
    wx.showModal({
      title: '删除所有数据',
      content: '这将永久删除你的所有本地数据，包括练习记录、AI建议和用户画像。此操作不可撤销。',
      confirmText: '确认删除',
      confirmColor: '#c0392b',
      cancelText: '取消',
      success: (res) => {
        if (res.confirm) {
          storage.clearAllData();
          getApp().globalData.hasOnboarded = false;
          wx.showToast({ title: '数据已删除', icon: 'success' });
          setTimeout(() => {
            wx.reLaunch({ url: '/pages/welcome/welcome' });
          }, 1500);
        }
      },
    });
  },

  onShowDisclaimer() {
    wx.showModal({
      title: '非医疗声明',
      content: '止观AI 是一款正念练习辅助工具，提供的所有内容均不构成医疗诊断或治疗意见。如有严重心理健康问题，请寻求专业医疗机构帮助。\n\n全国心理援助热线：400-161-9995',
      showCancel: false,
      confirmText: '我已了解',
    });
  },
});
