// utils/api.js — AI建议接口封装
// 调用微信云函数 fastgptChat，支持 mock 模式

const content = require('./content');
const safety = require('./safety');

/**
 * 调用AI建议云函数
 *
 * @param {object} params
 * @param {object} params.userProfile    - 用户画像
 * @param {object} params.practiceRecord - 本次练习记录
 * @param {object} params.preScore       - 练前评分
 * @param {object} params.postScore      - 练后评分
 * @param {string[]} params.stuckPoints  - 卡点列表
 * @param {string[]} params.postStates   - 练后主观状态标签
 * @param {string} params.reviewText     - 文字复盘内容
 * @param {object[]} params.recentRecords - 最近练习记录（可选）
 *
 * @returns {Promise<object>} 建议对象
 * {
 *   observation: string,
 *   suggestion: string,
 *   lifeReminder: string,
 *   tomorrowFocus: string,
 *   isMock?: boolean,
 *   isSafetyTemplate?: boolean,
 * }
 */
function getAISuggestion(params) {
  const app = getApp();
  const isMock = app.globalData.mockMode;

  // Mock 模式：直接返回默认建议
  if (isMock) {
    return Promise.resolve({
      ...content.getDefaultSuggestion(),
      isMock: true,
    });
  }

  // 本地安全词检测（作为前置防线）
  const inputText = safety.buildInputText({
    reviewText: params.reviewText,
    stuckPoints: params.stuckPoints,
    goal: params.userProfile && params.userProfile.goal,
  });
  const safetyResponse = safety.getSafetyResponse(inputText);
  if (safetyResponse) {
    return Promise.resolve(safetyResponse);
  }

  // 调用云函数
  return new Promise((resolve) => {
    wx.cloud.callFunction({
      name: 'fastgptChat',
      data: params,
      success(res) {
        if (res.result && res.result.success) {
          resolve(res.result.data);
        } else {
          console.warn('[api] Cloud function returned error, using fallback:', res.result);
          resolve({
            ...content.getDefaultSuggestion(),
            isMock: true,
            fallbackReason: (res.result && res.result.error) || 'unknown',
          });
        }
      },
      fail(err) {
        console.error('[api] callFunction failed:', err);
        resolve({
          ...content.getDefaultSuggestion(),
          isMock: true,
          fallbackReason: err.errMsg || 'call_failed',
        });
      },
    });
  });
}

/**
 * RAG知识库问答
 *
 * @param {object} params
 * @param {string} params.question    - 用户问题
 * @param {object} params.userProfile - 用户画像（可选）
 * @param {string} params.scene       - 场景标识（可选）
 *
 * @returns {Promise<object>}
 * {
 *   answer: string,
 *   references: string[],
 *   isMock?: boolean,
 * }
 */
function getRAGAnswer(params) {
  const app = getApp();
  const isMock = app.globalData.mockMode;

  if (isMock) {
    return Promise.resolve({
      answer: '当前是 Mock 模式。请关闭 Mock 后再测试知识库问答。',
      references: [],
      isMock: true,
    });
  }

  const question = (params && params.question) ? String(params.question).trim() : '';
  if (!question) {
    return Promise.resolve({
      answer: '请先输入你想咨询的问题。',
      references: [],
      isMock: true,
    });
  }

  return new Promise((resolve) => {
    wx.cloud.callFunction({
      name: 'fastgptRag',
      data: {
        question,
        userProfile: params.userProfile || {},
        scene: params.scene || 'daily_qa',
      },
      success(res) {
        if (res.result && res.result.success && res.result.data) {
          resolve(res.result.data);
        } else {
          resolve({
            answer: '知识库暂不可用，请稍后再试。',
            references: [],
            isMock: true,
          });
        }
      },
      fail(err) {
        console.error('[api] fastgptRag failed:', err);
        resolve({
          answer: '调用知识库服务失败，请稍后再试。',
          references: [],
          isMock: true,
        });
      },
    });
  });
}

/**
 * 显示 loading 并调用 AI 建议
 * 返回 Promise，统一处理 loading 状态
 */
function getAISuggestionWithLoading(params) {
  wx.showLoading({ title: '生成建议中…', mask: true });
  return getAISuggestion(params).finally(() => {
    wx.hideLoading();
  });
}

/**
 * 上报用户对 AI 建议的点踩反馈
 *
 * @param {object} params
 * @param {'helpful'|'unhelpful'} params.feedback
 * @param {string} [params.reason]
 * @param {string} [params.chatId]
 * @param {object} [params.suggestionSnapshot]
 * @param {object} [params.userProfile]
 * @param {object} [params.practiceRecord]
 */
function submitSuggestionFeedback(params) {
  const app = getApp();
  const isMock = app.globalData.mockMode;

  if (isMock) {
    return Promise.resolve({
      success: true,
      skipped: true,
      isMock: true,
    });
  }

  const feedback = params && params.feedback === 'helpful' ? 'helpful' : 'unhelpful';

  return new Promise((resolve) => {
    wx.cloud.callFunction({
      name: 'fastgptChat',
      data: {
        action: 'feedback',
        feedback,
        reason: params && params.reason ? params.reason : '',
        chatId: params && params.chatId ? params.chatId : '',
        suggestionSnapshot: params && params.suggestionSnapshot ? params.suggestionSnapshot : {},
        userProfile: params && params.userProfile ? params.userProfile : {},
        practiceRecord: params && params.practiceRecord ? params.practiceRecord : {},
      },
      success(res) {
        resolve({
          success: !!(res.result && res.result.success),
          data: (res.result && res.result.data) || null,
          error: (res.result && res.result.error) || '',
        });
      },
      fail(err) {
        console.error('[api] submitSuggestionFeedback failed:', err);
        resolve({
          success: false,
          error: err.errMsg || 'call_failed',
        });
      },
    });
  });
}

function getRAGAnswerWithLoading(params) {
  wx.showLoading({ title: '检索知识库中…', mask: true });
  return getRAGAnswer(params).finally(() => {
    wx.hideLoading();
  });
}

module.exports = {
  getAISuggestion,
  getAISuggestionWithLoading,
  submitSuggestionFeedback,
  getRAGAnswer,
  getRAGAnswerWithLoading,
};
