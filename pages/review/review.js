// pages/review/review.js
const storage = require('../../utils/storage');
const api = require('../../utils/api');
const content = require('../../utils/content');

Page({
  data: {
    postScore: {
      stress: 0, fatigue: 0, focus: 0, irritability: 0, drowsiness: 0,
    },
    postStates: [],
    stuckPoints: [],
    reviewText: '',
    loading: false,
    canSubmit: false,
    scoreFields: [
      { key: 'stress', label: '压力' },
      { key: 'fatigue', label: '疲劳' },
      { key: 'focus', label: '专注' },
      { key: 'irritability', label: '烦躁' },
      { key: 'drowsiness', label: '昏沉' },
    ],
    stateOptions: [],
    stuckOptions: [],
  },

  onLoad() {
    this._initOptionState();
  },

  onShow() {
    // 兼容热更新/页面缓存导致的旧数据结构
    this._initOptionState();
  },

  _initOptionState() {
    const currentStateSelected = new Set(this.data.postStates || []);
    const currentStuckSelected = new Set(this.data.stuckPoints || []);
    const stateOptions = (content.POST_STATE_OPTIONS || []).map(item => ({
      ...item,
      selected: currentStateSelected.has(item.key),
    }));
    const stuckOptions = (content.STUCK_POINT_OPTIONS || []).map(label => ({
      label,
      selected: currentStuckSelected.has(label),
    }));
    this.setData({ stateOptions, stuckOptions });
  },

  onScoreSelect(e) {
    const { field, score } = e.currentTarget.dataset;
    const postScore = { ...this.data.postScore, [field]: Number(score) };
    this.setData({ postScore });
    this._checkCanSubmit(postScore);
  },

  _checkCanSubmit(postScore) {
    const s = postScore;
    const canSubmit = s.stress > 0 && s.fatigue > 0 && s.focus > 0 && s.irritability > 0 && s.drowsiness > 0;
    this.setData({ canSubmit });
  },

  onStateToggle(e) {
    const key = e.currentTarget.dataset.key;
    const stateOptions = (this.data.stateOptions || []).map(item => (
      item.key === key ? { ...item, selected: !item.selected } : item
    ));
    const postStates = stateOptions.filter(item => item.selected).map(item => item.key);
    this.setData({ stateOptions, postStates });
  },

  onStuckToggle(e) {
    const item = e.currentTarget.dataset.item;
    const stuckOptions = (this.data.stuckOptions || []).map(option => (
      option.label === item ? { ...option, selected: !option.selected } : option
    ));
    const stuckPoints = stuckOptions.filter(option => option.selected).map(option => option.label);
    this.setData({ stuckOptions, stuckPoints });
  },

  onReviewInput(e) {
    this.setData({ reviewText: e.detail.value });
  },

  async onSubmit() {
    if (this.data.loading) return;
    if (!this.data.canSubmit) {
      wx.showToast({ title: '请先完成五项评分', icon: 'none' });
      return;
    }
    this.setData({ loading: true });

    const pendingRecord = wx.getStorageSync('zg_pending_record') || {};
    const preScore = wx.getStorageSync('zg_pre_score') || {};
    const userProfile = storage.getUserProfile() || {};
    const recentRecords = storage.getRecentRecords(14);

    const { postScore, stuckPoints, reviewText, postStates } = this.data;

    // 保存练习记录
    const savedRecord = storage.addPracticeRecord({
      ...pendingRecord,
      preScore,
      postScore,
      stuckPoints,
      reviewText,
      postStates,
    });

    // 调用AI建议
    try {
      const suggestion = await api.getAISuggestionWithLoading({
        userProfile,
        practiceRecord: pendingRecord,
        preScore,
        postScore,
        stuckPoints,
        postStates,
        reviewText,
        recentRecords,
      });

      // 保存建议（关联练习记录）
      const savedSuggestion = storage.saveAISuggestion({
        ...suggestion,
        practiceRecordId: savedRecord && savedRecord.id,
      });

      // 更新记录中的建议ID
      if (savedRecord && savedSuggestion) {
        savedRecord.suggestionId = savedSuggestion.id;
      }

      // 清除临时数据
      wx.removeStorageSync('zg_pending_record');
      wx.removeStorageSync('zg_pre_score');

      this.setData({ loading: false });
      wx.redirectTo({ url: '/pages/suggestion/suggestion' });
    } catch (err) {
      console.error('[review] submit error:', err);
      this.setData({ loading: false });
      wx.showToast({ title: '获取建议失败，已保存记录', icon: 'none' });
    }
  },

  onSkip() {
    // 保存基本记录（无评分）
    const pendingRecord = wx.getStorageSync('zg_pending_record') || {};
    if (pendingRecord.scriptId) {
      storage.addPracticeRecord(pendingRecord);
      wx.removeStorageSync('zg_pending_record');
    }
    wx.switchTab({ url: '/pages/today/today' });
  },
});
