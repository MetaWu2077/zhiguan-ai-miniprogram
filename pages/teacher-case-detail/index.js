function buildInitialForm(caseCard) {
  return {
    teacherAdvice: caseCard?.teacherReviewDraft?.teacherComment || ""
  };
}

function buildCaseCardViewModel(caseCard) {
  const safeCard = caseCard || {};
  return {
    ...safeCard,
    summaryUserNameView: safeCard.summaryUserName || safeCard.userName || "匿名用户",
    summaryTimeView: safeCard.summaryTime || safeCard.lastDialogueTime || "时间未知",
    riskLevelLabelView: safeCard.riskLevelLabel || "未评估",
    userPracticeViewText:
      safeCard.userPracticeDisplayText || safeCard.userPracticeText || "暂无用户练习内容",
    aiGuidance: {
      observation: safeCard.aiGuidance?.observation || "暂无观察结论",
      suggestion: safeCard.aiGuidance?.suggestion || "暂无指导建议",
      lifeReminder: safeCard.aiGuidance?.lifeReminder || "暂无生活提醒",
      tomorrowFocus: safeCard.aiGuidance?.tomorrowFocus || "暂无明日重点"
    }
  };
}

Page({
  data: {
    loading: true,
    submitting: false,
    chatId: "",
    appId: "",
    caseCard: null,
    form: buildInitialForm(null),
    errorText: "",
    debugText: ""
  },

  onLoad(options) {
    const chatId = decodeURIComponent(options?.chatId || "").trim();
    const appId = decodeURIComponent(options?.appId || "").trim();
    if (!chatId) {
      this.setData({
        loading: false,
        errorText: "缺少 chatId 参数"
      });
      return;
    }

    this.setData({ chatId, appId });
    this.fetchCaseCard(chatId, appId);
  },

  async fetchCaseCard(chatId, appId) {
    this.setData({
      loading: true,
      errorText: ""
    });
    try {
      const res = await wx.cloud.callFunction({
        name: "getTeacherCaseCard",
        data: { chatId, appId }
      });
      if (!res?.result?.ok) {
        throw new Error(res?.result?.error || "拉取详情失败");
      }

      const caseCard = res?.result?.caseCard;
      const viewCaseCard = buildCaseCardViewModel(caseCard);
      const debugText = JSON.stringify(
        {
          requestId: res?.result?.requestId || "",
          requestUrl: res?.result?.requestUrl || "",
          isFallback: !!res?.result?.isFallback,
          fallbackReason: res?.result?.fallbackReason || "",
          parseDebug: res?.result?.parseDebug || {},
          enrichDebug: res?.result?.enrichDebug || {},
          responsePreview: res?.result?.responsePreview || "",
          rawCaseCard: caseCard
        },
        null,
        2
      );

      this.setData({
        loading: false,
        caseCard: viewCaseCard,
        form: buildInitialForm(viewCaseCard),
        debugText
      });
    } catch (error) {
      this.setData({
        loading: false,
        errorText: error.message || "拉取详情失败"
      });
    }
  },

  onTeacherAdviceInput(e) {
    this.setData({
      "form.teacherAdvice": e.detail.value
    });
  },

  async onSubmit() {
    const advice = this.data.form.teacherAdvice.trim();
    if (!advice) {
      wx.showToast({
        title: "请填写法师指导意见",
        icon: "none"
      });
      return;
    }

    this.setData({ submitting: true });
    try {
      const submitChatId = this.data.chatId;
      const submitCaseId = this.data.caseCard?.caseId || `case-${submitChatId}`;
      const payload = {
        ...this.data.caseCard,
        chatId: submitChatId,
        caseId: submitCaseId,
        teacherReviewDraft: {
          status: "submitted",
          accuracy: "法师已评阅",
          teacherComment: advice,
          revisedSuggestion: advice,
          shouldSaveToKb: false
        }
      };

      const res = await wx.cloud.callFunction({
        name: "submitTeacherAnnotation",
        data: {
          chatId: submitChatId,
          payload,
          appId: this.data.appId
        }
      });
      if (!res?.result?.ok) {
        throw new Error(res?.result?.error || "提交失败");
      }

      wx.showToast({
        title: "提交成功",
        icon: "success"
      });
    } catch (error) {
      wx.showToast({
        title: error.message || "提交失败",
        icon: "none"
      });
    } finally {
      this.setData({ submitting: false });
    }
  },

  onCopyDebug() {
    if (!this.data.debugText) return;
    wx.setClipboardData({
      data: this.data.debugText
    });
  }
});
