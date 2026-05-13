// config.example.js
// 复制本文件为 config.js（此文件不应提交到版本控制）
// 本文件仅作说明，小程序端实际无需 config.js，
// 环境变量在微信云开发控制台的云函数配置中设置。

module.exports = {
  // ============================================================
  // 微信小程序 AppID
  // 来源：微信公众平台 → 开发 → 开发管理 → 开发设置
  // 填入 project.config.json 的 "appid" 字段
  // ============================================================
  WECHAT_APPID: 'wx_your_appid_here',

  // ============================================================
  // 微信云开发环境 ID
  // 来源：微信云开发控制台 → 环境
  // 填入 app.js 的 wx.cloud.init({ env: '...' })
  // ============================================================
  CLOUD_ENV_ID: 'your-cloud-env-id',

  // ============================================================
  // FastGPT 相关配置（在云函数环境变量中设置，不在前端代码中）
  //
  // FASTGPT_API_KEY:
  //   来源：FastGPT 控制台 → 应用 → API访问 → API Key
  //   说明：形如 fastgpt-xxxxxxxxxxxxxx
  //
  // FASTGPT_API_URL:
  //   推荐填写 BaseURL（例如：https://api.fastgpt.in/api 或 http://localhost:3000/api）
  //   也兼容直接填写完整接口地址（.../v1/chat/completions）
  //   注意：如果你使用的是 FastGPT 私有部署或企业版，
  //         控制台会提供不同的地址，以控制台给出的为准。
  //
  // 设置位置：
  //   微信云开发控制台 → 云函数 → fastgptChat → 函数配置 → 环境变量
  //   添加：
  //     FASTGPT_API_KEY = fastgpt-your-key-here
  //     FASTGPT_API_URL = https://api.fastgpt.in/api
  //     FASTGPT_RAG_API_KEY = fastgpt-your-rag-key-here   (可选)
  //     FASTGPT_RAG_API_URL = https://api.fastgpt.in/api  (可选)
  // ============================================================
  FASTGPT_API_KEY: 'fastgpt-your-key-here',
  FASTGPT_API_URL: 'https://api.fastgpt.in/api',
  FASTGPT_RAG_API_KEY: 'fastgpt-your-rag-key-here',
  FASTGPT_RAG_API_URL: 'https://api.fastgpt.in/api',
};
