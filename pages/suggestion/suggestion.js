// pages/suggestion/suggestion.js
const storage = require('../../utils/storage');
const api = require('../../utils/api');

Page({
  data: {
    suggestion: null,
    feedback: null,
    suggestionId: null,
  },

  onLoad() {
    const latestSuggestion = storage.getLatestSuggestion();
    if (latestSuggestion) {
      this.setData({
        suggestion: latestSuggestion,
        feedback: latestSuggestion.feedback,
        suggestionId: latestSuggestion.id,
      });
    }
  },

  async onFeedback(e) {
    const val = e.currentTarget.dataset.val;
    const { suggestionId, feedback, suggestion } = this.data;
    if (feedback) return; // 已反馈过，不重复
    this.setData({ feedback: val });
    if (suggestionId) {
      storage.updateSuggestionFeedback(suggestionId, val);
    }

    const feedbackResult = await api.submitSuggestionFeedback({
      feedback: val,
      chatId: suggestion && suggestion._meta ? suggestion._meta.chatId : '',
      suggestionSnapshot: suggestion ? {
        observation: suggestion.observation,
        suggestion: suggestion.suggestion,
        lifeReminder: suggestion.lifeReminder,
        tomorrowFocus: suggestion.tomorrowFocus,
      } : {},
      practiceRecord: suggestion && suggestion.practiceRecordId ? { id: suggestion.practiceRecordId } : {},
    });

    if (!feedbackResult.success) {
      console.warn('[suggestion] feedback upload failed:', feedbackResult.error);
    }
  },

  onGoToday() {
    wx.switchTab({ url: '/pages/today/today' });
  },
});
