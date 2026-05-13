# 止观AI 微信小程序

> 每日止观训练闭环 · MVP骨架

一个面向"止观AI"MVP的原生微信小程序项目骨架，使用原生 JS/WXML/WXSS + 微信云开发云函数，无需安装复杂依赖框架。

---

## 项目结构

```
zhiguan-ai-miniprogram/
├── app.js                        # 小程序入口，初始化云开发
├── app.json                      # 全局配置（页面、TabBar、云开发）
├── app.wxss                      # 全局样式（CSS变量、通用组件）
├── sitemap.json                  # 搜索配置（默认禁止索引）
├── project.config.json           # 微信开发者工具项目配置
├── config.example.js             # 配置说明（复制为 config.js 后参考）
│
├── pages/
│   ├── welcome/                  # 欢迎页（首次启动）
│   ├── onboarding/               # 入门问卷（4步）
│   ├── today/                    # 今日页 [TabBar]
│   ├── practice/                 # 练习引导页（计时、引导词）
│   ├── review/                   # 练后复盘页（评分、卡点、文字）
│   ├── suggestion/               # AI建议页（观察/建议/生活提醒/明日重点）
│   ├── path/                     # 路径页 [TabBar]（7天/21天）
│   ├── records/                  # 记录页 [TabBar]
│   └── profile/                  # 我的页 [TabBar]
│
├── utils/
│   ├── api.js                    # 云函数调用封装（支持mock模式）
│   ├── storage.js                # 本地存储封装（用户画像、记录、建议）
│   ├── safety.js                 # 高风险词检测，返回安全模板
│   └── content.js                # 7天/21天路径、练习脚本、默认模板
│
└── cloudfunctions/
    ├── fastgptChat/
    │   ├── index.js              # 复盘建议云函数（安全检测 → FastGPT → fallback）
    │   └── package.json
    └── fastgptRag/
        ├── index.js              # RAG问答云函数（知识库问答）
        └── package.json
```

---

## 微信开发者工具导入步骤

1. 下载并安装 [微信开发者工具](https://developers.weixin.qq.com/miniprogram/dev/devtools/download.html)

2. 打开微信开发者工具，点击 **"+"** 新建项目，或 **"导入项目"**

3. 选择目录：`zhiguan-ai-miniprogram/`

4. 填写 **AppID**（见下方"需要用户填写的内容"）

5. 后端服务选择 **微信云开发**

6. 点击确认，项目即可导入

> **注意：** 项目已内置基础 TabBar 图标。如果你后续替换视觉风格，只需覆盖 `images/tabbar/` 目录下的同名 PNG 图片。

---

## 开通云开发和部署云函数

### 1. 开通云开发

1. 在微信开发者工具顶部点击 **"云开发"** 按钮
2. 按提示创建云开发环境（免费套餐即可）
3. 记录**环境 ID**（如 `zhiguan-ai-xxx`）
4. 打开 `app.js`，将 `env: 'YOUR_CLOUD_ENV_ID'` 替换为你的环境 ID

### 2. 部署云函数

方法一（推荐）：
1. 在微信开发者工具左侧目录树中，右键点击 `cloudfunctions/fastgptChat`
2. 选择 **"上传并部署：云端安装依赖"**
3. 再右键点击 `cloudfunctions/fastgptRag`，同样执行上传部署
4. 等待部署完成

方法二（命令行）：
```bash
# 需要已安装微信云开发 CLI
tcb fn deploy --name fastgptChat --env YOUR_CLOUD_ENV_ID
tcb fn deploy --name fastgptRag --env YOUR_CLOUD_ENV_ID
```

### 3. 配置云函数环境变量

1. 打开 [微信云开发控制台](https://cloud.weixin.qq.com/)
2. 进入 **云函数 → fastgptChat → 函数配置 → 环境变量**
3. 添加以下环境变量：

| 变量名 | 说明 |
|--------|------|
| `FASTGPT_API_KEY` | FastGPT API Key（见下方配置步骤） |
| `FASTGPT_API_URL` | FastGPT BaseURL 或完整接口地址（见下方说明） |
| `FASTGPT_RAG_API_KEY` | （可选）RAG问答专用 Key；不填则复用 `FASTGPT_API_KEY` |
| `FASTGPT_RAG_API_URL` | （可选）RAG问答专用地址；不填则复用 `FASTGPT_API_URL` |

---

## FastGPT 云版配置步骤

### 1. 注册并创建应用

1. 访问 [FastGPT 官网](https://fastgpt.in/)，注册账号
2. 进入控制台，点击 **"创建应用"**
3. 选择 **"简单应用"** 或根据需要选择其他模板
4. 在应用系统提示词中，可参考以下示范（按需调整）：

```
你是"止观AI"，专注于帮助用户建立每日止观（正念）练习习惯的AI助手。
你的角色是：观察用户的练习状态，给出具体可操作的止观练习建议，以及适合日常生活的正念提醒。

重要边界：
- 只提供止观/正念练习指导，不提供任何医疗、心理诊断或治疗建议
- 风格：温和、平实、朴素，避免过度宗教化语言
- 遇到用户明显痛苦或危机描述，提示联系专业心理健康机构

请用JSON格式回复，包含四个字段：observation、suggestion、lifeReminder、tomorrowFocus
```

### 2. 创建知识库（可选）

如果需要引用止观相关资料，可在 **知识库** 模块上传文档，然后关联到应用。

### 3. 获取 API Key

1. 进入 **账号设置 → API Key**
2. 点击 **"新建API Key"**，复制 Key（格式：`fastgpt-xxxxxxxxxxxxxxxxxxxx`）

### 4. 确认 BaseURL

FastGPT 云版推荐配置为 BaseURL：
```
https://api.fastgpt.in/api
```

> 云函数会自动拼接 `/v1/chat/completions`。如果你已经配置了完整接口地址（`.../v1/chat/completions`），也兼容。
>
> **重要：** 如果你使用的是 FastGPT 企业版、私有部署或控制台给出的地址不同，**以控制台提供的 BaseURL 为准**，将其配置到 `FASTGPT_API_URL` 环境变量。

### 5. 填写环境变量

将获取的 API Key 和 BaseURL 填入微信云开发控制台的云函数环境变量（见上方"配置云函数环境变量"）。

---

## FastGPT 知识库快速搭建（建议 30 分钟完成）

### 1) 最小知识库目录建议

- `01-基础概念.md`：止、观、止观的定义与区别
- `02-常见卡点.md`：散乱、昏沉、烦躁、身体不适的应对
- `03-练习脚本说明.md`：各脚本适用人群、时长、注意事项
- `04-禁忌与边界.md`：非医疗声明、危机转介规则

### 2) 切分与召回参数（RAG 推荐）

- 分段长度：`500~800` 中文字符
- 分段重叠：`80~120` 字符
- 检索 TopK：`3~5`
- 重排（rerank）：开启
- 无命中阈值：建议设置，避免模型硬编

### 3) 建议的检索标签

- `基础入门`
- `散乱`
- `昏沉`
- `情绪波动`
- `身体扫描`
- `睡前练习`

---

## RAG 问答配置（本项目）

本项目已新增云函数：`cloudfunctions/fastgptRag`。

- 小程序侧调用入口：`utils/api.js` 中 `getRAGAnswer()` / `getRAGAnswerWithLoading()`
- 云函数能力：统一 JSON 输出（`answer` + `references`），自动 fallback
- 复用策略：默认复用 `FASTGPT_API_KEY` / `FASTGPT_API_URL`，也支持独立 `FASTGPT_RAG_*` 环境变量

建议在 FastGPT 控制台建立 **独立 RAG 应用**（知识库问答），与复盘建议应用分离，方便后续统计与调优。

---

## AI 复盘工作流设计（推荐节点）

### 工作流目标

把一次练习后的结构化数据（练前练后评分、卡点、文字复盘、近期趋势）转成：
- 当次观察
- 可执行建议
- 生活提醒
- 明日重点

### 推荐流程（FastGPT 工作流）

1. **输入节点**：接收 `userProfile`、`preScore`、`postScore`、`stuckPoints`、`postStates`、`reviewText`、`recentRecords`
2. **规则节点**：高风险词/危机信号检测（命中则走安全模板）
3. **知识检索节点（RAG）**：按卡点与标签检索知识库片段
4. **分析节点**：计算变化量（如压力下降、专注上升）
5. **生成节点**：输出结构化 JSON（4字段）
6. **输出校验节点**：字段完整性校验，不完整则二次重写

### 本项目已接入的数据增强

`pages/review/review.js` 提交复盘时，已额外传入：
- `postStates`
- `recentRecords`（最近 14 次）

云函数 `fastgptChat` 会把这些信息汇总到 Prompt 中，用于提升“连续性建议”的质量。

---

## Mock 模式开关

在**开发调试**时，不需要真实调用 FastGPT，可开启 Mock 模式：

**方法一：代码中修改（永久）**

打开 `app.js`，将：
```js
mockMode: false,
```
改为：
```js
mockMode: true,
```

**方法二：在小程序内切换（临时）**

进入 **"我的"** 页面 → **"Mock模式（开发调试）"** → 打开开关。

> Mock 模式下，所有 AI 建议将从 `utils/content.js` 中的 `DEFAULT_SUGGESTIONS` 预设数组随机返回，不调用云函数。上线前请确保关闭 Mock 模式。

---

## 需要用户填写的内容

### 必填（项目无法运行）

| 位置 | 字段 | 说明 |
|------|------|------|
| `project.config.json` | `"appid": "YOUR_APPID_HERE"` | 微信小程序 AppID<br>来源：[微信公众平台](https://mp.weixin.qq.com/) → 开发 → 开发管理 → 开发设置 |
| `app.js` | `env: 'YOUR_CLOUD_ENV_ID'` | 云开发环境 ID<br>来源：微信云开发控制台 → 环境 |

### 云函数环境变量（必填，AI功能依赖）

| 变量名 | 示例值 | 来源 |
|--------|--------|------|
| `FASTGPT_API_KEY` | `fastgpt-abc123...` | FastGPT 控制台 → 账号设置 → API Key |
| `FASTGPT_API_URL` | `https://api.fastgpt.in/api` | FastGPT 控制台（以实际为准） |

> **不填写云函数环境变量的后果：** 云函数将自动 fallback 到预设的 Mock 建议，小程序其他功能正常运行，不会崩溃。

---

## 合规提醒

### 1. 小程序类目

在微信公众平台提交审核时，选择类目：
- 主类目：**工具 → 效率工具**，或 **教育 → 学习辅助**
- 若涉及 AI 问答，可能需要同时勾选：**AI 问答**（需主体资质）

### 2. 算法备案 & 第三方服务协议

- 如在中国大陆上线，使用 AI 生成内容需根据《互联网信息服务算法推荐管理规定》进行**算法备案**（或通过 FastGPT 已备案的接口服务）
- 需签署并展示 FastGPT / 云服务商的第三方服务协议（在隐私政策中注明）

### 3. 非医疗声明（已内置）

本项目已在以下位置内置非医疗声明：
- `pages/welcome`：欢迎页弹窗
- `pages/today`：页面底部文字
- `pages/profile`：关于 → 非医疗声明
- `cloudfunctions/fastgptChat`：系统提示词中的边界声明

**上线前请确认声明内容符合实际产品情况，并咨询法律意见。**

### 4. 数据处理

- MVP 版本：练习数据存储在用户本地（`wx.setStorageSync`），不上传服务器
- AI 分析时通过云函数传入匿名化摘要，不传输用户可识别个人信息
- 用户可通过"我的" → "申请删除我的数据" 一键清除本地所有数据

---

## 后续开发建议

### 短期（MVP 验证期）

- [ ] 替换 TabBar 图标为正式设计资产（需 PNG 格式，81×81px）
- [ ] 补全更多练习脚本（`utils/content.js` 中的 `PRACTICE_SCRIPTS`）
- [ ] 添加练习提醒（微信订阅消息或本地通知）
- [ ] 完善状态趋势图（可用 Canvas 或 ECharts 小程序版）

### 中期（正式版）

- [ ] **迁移数据至云数据库：** 将练习记录、AI 建议迁移到 `wx.cloud.database()`，支持多设备同步
- [ ] **用户账号体系：** 使用 `wx.cloud.callFunction` + `openid` 实现无感登录
- [ ] **个性化路径：** 根据用户历史状态动态调整推荐练习
- [ ] **音频引导：** 将文字引导转换为 TTS 音频，提升沉浸感
- [ ] **社区功能：** 练习打卡、匿名分享（需重新评估合规）

### 长期

- [ ] 企业/团队版：集体止观练习
- [ ] 小程序插件：将止观计时器发布为可嵌入其他小程序的插件
- [ ] 跨平台：使用 Taro / uni-app 迁移到 Android/iOS

---

## 本地开发流程

```
1. 克隆/下载项目目录
2. 用微信开发者工具导入
3. 在 project.config.json 填写 AppID
4. 在 app.js 填写云开发环境 ID
5. 开通云开发，上传 fastgptChat 云函数
6. 在云开发控制台配置环境变量（或开启 Mock 模式跳过）
7. 编译预览即可运行
```

---

## 技术栈

- 微信小程序原生框架（WXML / WXSS / JS）
- 微信云开发（云函数、本地存储）
- FastGPT（通过 OpenAI 风格 API 接入，Node.js HTTPS 请求）

无需 npm 安装任何依赖，可直接在微信开发者工具中运行。
