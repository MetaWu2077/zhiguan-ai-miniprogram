# 微信小程序接入“法师案例卡片生成工作流”说明

这个文档用于指导把第一个 FastGPT 工作流接入微信小程序，并把返回结果展示成“法师标注案例卡片”。当前方案基于 FastGPT 工作流输出标准 JSON，再由小程序页面直接渲染卡片，不需要在小程序里再做复杂文本处理。[cite:94][cite:27]

## 整体流程

建议把链路拆成 4 步，这样前后端职责清晰：[cite:94]

1. 微信小程序进入“案例详情/标注页”。
2. 小程序调用你自己的云函数或后端接口。
3. 云函数再去调用 FastGPT 的“法师案例卡片生成工作流”。
4. FastGPT 返回 `caseCardJson`，云函数解析后返回给小程序页面渲染。[cite:27][cite:94]

不建议小程序前端直接调用 FastGPT，因为 API Key 不应该暴露在客户端，应该由云函数或后端代理请求。[cite:27]

## 推荐架构

| 层 | 作用 | 建议 |
|---|---|---|
| 微信小程序页面 | 展示案例卡片、收集法师标注 | 只处理 UI 和交互 |
| 云函数/后端 | 代理 FastGPT 请求、统一鉴权、记录日志 | 必须保管 API Key |
| FastGPT 工作流 A | 根据 chatId 生成案例卡片 JSON | 负责结构化输出 |
| 数据库 | 存案例和标注结果 | 保存长期数据 |

这种结构的好处是：FastGPT 负责整理，微信小程序负责展示，后端负责安全和持久化，职责边界更稳。[cite:94][cite:27]

## FastGPT 工作流返回格式

第一个工作流建议最终返回一个标准对象，供小程序直接渲染：[cite:94]

```json
{
  "caseId": "case-001",
  "chatId": "practice-1778400582042",
  "displayTitle": "初学者呼吸练习后的烦躁案例",
  "caseSummary": "目标为减压放松；本次练习为呼吸觉察；用户提到卡点：烦躁、昏沉。",
  "userPracticeText": "...",
  "aiReplyText": "...",
  "suggestedTags": ["初学者", "呼吸觉察", "烦躁", "昏沉"],
  "riskLevel": "low",
  "teacherReviewDraft": {
    "status": "pending",
    "accuracy": "",
    "deviationTypeOptions": ["判断偏差", "建议过重", "建议过轻", "表述不当", "遗漏关键信息", "边界风险", "无需纠偏"],
    "teacherComment": "",
    "revisedSuggestion": "",
    "shouldSaveToKb": false
  }
}
```

这里最关键的是让小程序直接拿到结构化字段，而不是再次从长文本中提取信息。[cite:94]

## 云函数调用方式

推荐在微信云函数里封装一个接口，例如：`getTeacherCaseCard`。这个云函数接收 `chatId`，再转发给 FastGPT 工作流。[cite:27]

### 云函数职责

- 接收小程序传来的 `chatId`
- 组装请求参数
- 调用 FastGPT 工作流 API
- 解析返回的 `caseCardJson`
- 返回给小程序页面对象数据

### Node.js 示例

```js
const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })

exports.main = async (event) => {
  const { chatId } = event

  const apiKey = process.env.FASTGPT_API_KEY
  const apiUrl = process.env.FASTGPT_WORKFLOW_URL

  const resp = await fetch(apiUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      chatId
    })
  })

  const data = await resp.json()

  let caseCard = data
  if (typeof data === 'string') {
    caseCard = JSON.parse(data)
  }
  if (data?.answer) {
    caseCard = typeof data.answer === 'string' ? JSON.parse(data.answer) : data.answer
  }

  return {
    ok: true,
    caseCard
  }
}
```

FastGPT 工作流常见的接入方式就是通过 HTTP/API 调用，因此让云函数代理请求是最稳的接法。[cite:27][cite:94]

## 小程序页面设计

建议单独做一个页面，例如：`pages/teacher-case-detail/`，页面职责是展示案例卡片并支持法师填写标注。

### 页面数据结构

```js
Page({
  data: {
    loading: true,
    caseCard: null,
    form: {
      accuracy: '',
      deviationTypes: [],
      teacherComment: '',
      revisedSuggestion: '',
      shouldSaveToKb: false
    }
  }
})
```

### 页面加载时请求案例卡片

```js
Page({
  async onLoad(options) {
    const chatId = options.chatId
    const res = await wx.cloud.callFunction({
      name: 'getTeacherCaseCard',
      data: { chatId }
    })

    const caseCard = res.result.caseCard

    this.setData({
      loading: false,
      caseCard,
      form: {
        accuracy: caseCard.teacherReviewDraft?.accuracy || '',
        deviationTypes: [],
        teacherComment: '',
        revisedSuggestion: '',
        shouldSaveToKb: false
      }
    })
  }
})
```

这样页面初始化时就能把 FastGPT 工作流生成的案例数据带进来。[cite:27]

## 页面展示字段

建议至少展示这几个区域：

- 案例标题：`displayTitle`
- 摘要：`caseSummary`
- 标签：`suggestedTags`
- 风险等级：`riskLevel`
- 用户原文：`userPracticeText`
- AI 回复：`aiReplyText`
- 法师标注表单：`accuracy`、`deviationTypes`、`teacherComment`、`revisedSuggestion`、`shouldSaveToKb`

这样法师在一个页面里就能完成“阅读案例 + 给出纠偏意见”。[cite:94]

## WXML 示例

```xml
<view class="page" wx:if="{{!loading && caseCard}}">
  <view class="card">
    <view class="title">{{caseCard.displayTitle}}</view>
    <view class="summary">{{caseCard.caseSummary}}</view>

    <view class="tag-list">
      <block wx:for="{{caseCard.suggestedTags}}" wx:key="*this">
        <text class="tag">{{item}}</text>
      </block>
    </view>

    <view class="section">
      <view class="label">用户原文</view>
      <view class="content">{{caseCard.userPracticeText}}</view>
    </view>

    <view class="section">
      <view class="label">AI 回复</view>
      <view class="content">{{caseCard.aiReplyText}}</view>
    </view>
  </view>

  <view class="card">
    <view class="label">法师评价</view>
    <input placeholder="如：基本准确/部分偏差" bindinput="onAccuracyInput" value="{{form.accuracy}}" />

    <view class="label">纠偏说明</view>
    <textarea placeholder="请填写哪里有偏差" bindinput="onTeacherCommentInput">{{form.teacherComment}}</textarea>

    <view class="label">修正建议</view>
    <textarea placeholder="请填写建议给用户的正确回应" bindinput="onRevisedSuggestionInput">{{form.revisedSuggestion}}</textarea>

    <label>
      <checkbox checked="{{form.shouldSaveToKb}}" bindtap="onToggleSaveToKb" />纳入知识库候选
    </label>

    <button bindtap="onSubmit">提交标注</button>
  </view>
</view>
```

## WXSS 示例

```css
.page {
  padding: 24rpx;
  background: #f7f7f7;
  min-height: 100vh;
}

.card {
  background: #fff;
  border-radius: 20rpx;
  padding: 24rpx;
  margin-bottom: 24rpx;
}

.title {
  font-size: 36rpx;
  font-weight: 600;
  color: #222;
  margin-bottom: 16rpx;
}

.summary {
  font-size: 28rpx;
  color: #666;
  margin-bottom: 20rpx;
}

.tag-list {
  display: flex;
  flex-wrap: wrap;
  gap: 12rpx;
  margin-bottom: 20rpx;
}

.tag {
  font-size: 24rpx;
  color: #0d6b6f;
  background: #e7f3f4;
  padding: 8rpx 16rpx;
  border-radius: 999rpx;
}

.section {
  margin-top: 20rpx;
}

.label {
  font-size: 28rpx;
  font-weight: 600;
  margin-bottom: 10rpx;
}

.content {
  font-size: 28rpx;
  line-height: 1.7;
  color: #333;
  white-space: pre-wrap;
}
```

## 页面提交思路

法师填写完成后，不应回到第一个工作流，而应把完整卡片对象和表单内容一起提交给第二个“法师标注提交工作流”。第一个工作流负责生成展示数据，第二个工作流负责整理写回载荷，两者职责应该分离。[cite:94][cite:27]

提交时建议把 `caseCard` 和 `form` 合并成一个对象：

```js
const payload = {
  ...this.data.caseCard,
  teacherReviewDraft: {
    status: 'submitted',
    accuracy: this.data.form.accuracy,
    deviationTypes: this.data.form.deviationTypes,
    teacherComment: this.data.form.teacherComment,
    revisedSuggestion: this.data.form.revisedSuggestion,
    shouldSaveToKb: this.data.form.shouldSaveToKb
  }
}
```

然后通过云函数调用第二个工作流即可。[cite:27][cite:94]

## Cursor 开发建议

在 Cursor 里可以直接按下面顺序开始：

1. 建 `teacher-case-detail` 页面。
2. 建 `getTeacherCaseCard` 云函数，先打通第一个工作流。
3. 用固定 `chatId` 验证页面展示。
4. 再建 `submitTeacherAnnotation` 云函数，对接第二个工作流。
5. 最后接数据库保存逻辑。

这样能先跑通“看卡片”，再跑通“提标注”，比一次性把所有链路全写完更稳。[cite:94]
