App({
  onLaunch() {
    if (!wx.cloud) {
      console.warn("当前基础库不支持云开发能力");
      return;
    }

    wx.cloud.init({
      env: "cloud1-d4gn96qqt7ae768d7",
      traceUser: true
    });
  }
});
