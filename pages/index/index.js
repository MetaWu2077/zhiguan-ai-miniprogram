Page({
  data: {
    loading: true,
    records: [],
    errorText: "",
    statusText: "",
    debugText: ""
  },

  onLoad() {
    this.fetchRecords();
  },

  async fetchRecords() {
    this.setData({
      loading: true,
      errorText: "",
      statusText: "正在拉取记录...",
      debugText: ""
    });

    try {
      const res = await wx.cloud.callFunction({
        name: "getTeacherCaseRecords",
        data: {}
      });
      const result = res?.result || {};
      if (!result.ok) {
        throw new Error(result.error || "拉取记录失败");
      }

      let records = Array.isArray(result.records) ? result.records : [];
      if (records.length === 0 && Array.isArray(result.groups)) {
        records = result.groups
          .map((group) => (Array.isArray(group?.items) ? group.items : []))
          .reduce((all, list) => all.concat(list), []);
      }

      this.setData({
        loading: false,
        records,
        errorText: records.length === 0 ? result.warning || "暂无记录" : "",
        statusText: `拉取完成：${records.length} 条（来源：${result.source || "unknown"}）`,
        debugText: JSON.stringify(
          {
            ok: result.ok,
            source: result.source || "",
            requestUrl: result.requestUrl || "",
            warning: result.warning || "",
            detail: result.detail || "",
            recordsCount: records.length,
            sampleRecord: records[0] || null
          },
          null,
          2
        )
      });
    } catch (error) {
      this.setData({
        loading: false,
        errorText: error.message || "拉取记录失败",
        statusText: "请求失败",
        debugText: JSON.stringify({ error: error.message || "unknown error" }, null, 2)
      });
    }
  },

  onSelectRecord(e) {
    const item = e.currentTarget?.dataset?.item;
    if (!item?.chatId || item.chatId === "unknown-chat") {
      wx.showToast({
        title: "该记录缺少 chatId，无法进入详情",
        icon: "none"
      });
      return;
    }

    wx.navigateTo({
      url: `/pages/teacher-case-detail/index?chatId=${encodeURIComponent(
        item.chatId
      )}&appId=${encodeURIComponent(item.appId || "")}`
    });
  },

  onRefresh() {
    this.fetchRecords();
  },

  onCopyDebug() {
    if (!this.data.debugText) return;
    wx.setClipboardData({
      data: this.data.debugText
    });
  }
});
