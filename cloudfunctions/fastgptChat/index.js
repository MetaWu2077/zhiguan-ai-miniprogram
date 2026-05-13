// cloudfunctions/fastgptChat/index.js
// 止观AI — FastGPT 云函数
// 云函数运行在 Node.js 环境中，通过微信云开发部署

'use strict';

const http = require('http');
const https = require('https');
const { URL } = require('url');

const CHAT_COMPLETIONS_PATH = '/v1/chat/completions';
const DEFAULT_FASTGPT_ENDPOINT = 'https://api.fastgpt.in/api/v1/chat/completions';

// ===== 高风险词（云端二次过滤） =====
const RISK_WORDS = [
  '自杀', '轻生', '想死', '结束生命', '不想活', '自残', '割腕', '跳楼',
  '服毒', '上吊', '自伤', '伤害自己', '活不下去', '去死',
];

const SAFETY_RESPONSE = {
  success: true,
  data: {
    observation: '我注意到你提到了一些让我关切的内容。',
    suggestion: '你描述的情况超出了止观练习所能支持的范围。如果你正处于困境中，请立即联系专业心理健康机构。',
    lifeReminder: '🆘 紧急求助：\n北京心理危机研究与干预中心：010-82951332\n全国心理援助热线：400-161-9995\n生命热线：400-821-1215\n\n你的生命很重要，请寻求专业帮助。',
    tomorrowFocus: '今天先好好照顾自己，不需要完成任何练习。',
    isSafetyTemplate: true,
  },
};

// ===== 默认 fallback 建议 =====
const FALLBACK_SUGGESTIONS = [
  {
    observation: '今天的练习已完成，每一次坐下来都是对自己的照顾。',
    suggestion: '继续保持规律练习，固定的时间和地点有助于建立习惯。',
    lifeReminder: '在今天某个等待的时刻（等电梯、等红灯），感受脚踩在地上的感觉。',
    tomorrowFocus: '明天练习时，注意呼吸在鼻端还是腹部更清晰，找到你的专注点。',
  },
  {
    observation: '觉察到散乱是进步——你开始能"看见"自己的心了。',
    suggestion: '每次把心带回来，不评判自己，这个动作就是止观的核心训练。',
    lifeReminder: '今晚睡前做三次深呼吸，每次呼气时让身体更沉、更放松。',
    tomorrowFocus: '明天试试数息法：随每次呼气默数1到10，在数字上安住。',
  },
];

/**
 * 检测是否包含高风险词
 */
function hasRiskWord(text) {
  if (!text) return false;
  return RISK_WORDS.some(word => text.includes(word));
}

/**
 * 汇总最近练习趋势，帮助AI做连续性复盘
 */
function summarizeRecentRecords(records = []) {
  if (!Array.isArray(records) || records.length === 0) return '无历史记录';
  const recent = records.slice(0, 7);
  const avgDurationMin = Math.round(recent.reduce((sum, r) => sum + ((r.durationSec || 0) / 60), 0) / recent.length);
  const withReviewCount = recent.filter(r => (r.reviewText || '').trim()).length;
  const stuckCount = {};
  recent.forEach((r) => {
    (r.stuckPoints || []).forEach((p) => {
      stuckCount[p] = (stuckCount[p] || 0) + 1;
    });
  });
  const topStuck = Object.keys(stuckCount).sort((a, b) => stuckCount[b] - stuckCount[a]).slice(0, 3);
  return `最近${recent.length}次练习；平均时长${avgDurationMin}分钟；有文字复盘${withReviewCount}次；高频卡点：${topStuck.length ? topStuck.join('、') : '无明显高频卡点'}`;
}

/**
 * 构建发给 FastGPT 的 messages
 */
function buildMessages(params) {
  const {
    userProfile = {},
    practiceRecord = {},
    preScore = {},
    postScore = {},
    stuckPoints = [],
    postStates = [],
    reviewText = '',
    recentRecords = [],
  } = params;

  const systemPrompt = `你是"止观AI"，一个专注于帮助用户建立每日止观（正念）练习习惯的AI助手。
你的角色是：观察用户的练习状态，给出具体可操作的止观练习建议，以及适合日常生活的正念提醒。

重要边界：
- 你只提供止观/正念练习指导，不提供任何医疗、心理诊断或治疗建议
- 如遇到用户表达明显痛苦或危机，提示寻求专业帮助
- 风格：温和、平实、朴素，避免过度宗教化语言

请用JSON格式回复，包含四个字段：
{
  "observation": "对用户本次练习状态的简短观察（2-3句话）",
  "suggestion": "针对当前状态的具体止观练习建议（3-5句话）",
  "lifeReminder": "一个可在日常生活中实践的正念小提醒（1-2句话）",
  "tomorrowFocus": "明天练习的重点建议（1-2句话）"
}`;

  const userMessage = `
用户练习信息：
- 练习目标：${userProfile.goal || '未填写'}
- 经验水平：${userProfile.experience || '未填写'}
- 今日练习：${practiceRecord.scriptTitle || '未知'}，持续 ${Math.round((practiceRecord.durationSec || 0) / 60)} 分钟

练前状态评分（1-5）：
- 压力：${preScore.stress || '-'}，疲劳：${preScore.fatigue || '-'}，专注：${preScore.focus || '-'}，烦躁：${preScore.irritability || '-'}，昏沉：${preScore.drowsiness || '-'}

练后状态评分（1-5）：
- 压力：${postScore.stress || '-'}，疲劳：${postScore.fatigue || '-'}，专注：${postScore.focus || '-'}，烦躁：${postScore.irritability || '-'}，昏沉：${postScore.drowsiness || '-'}

练习中遇到的卡点：${stuckPoints.length > 0 ? stuckPoints.join('、') : '无'}
练后主观状态标签：${postStates.length > 0 ? postStates.join('、') : '无'}

文字复盘：${reviewText || '（用户未填写）'}
最近趋势：${summarizeRecentRecords(recentRecords)}
`.trim();

  return [
    { role: 'system', content: systemPrompt },
    { role: 'user', content: userMessage },
  ];
}

/**
 * 构建反馈上报消息（进入 FastGPT 工作流）
 */
function buildFeedbackMessages(params) {
  const {
    feedback = '',
    reason = '',
    suggestionSnapshot = {},
    userProfile = {},
    practiceRecord = {},
  } = params;

  const feedbackText = feedback === 'helpful' ? '有帮助' : '没帮助';
  const reasonText = String(reason || '').trim();

  const systemPrompt = `你是"止观AI反馈记录助手"。你的任务是接收用户对上一条建议的反馈，并输出标准 JSON。
请只输出 JSON：
{
  "status": "recorded",
  "feedbackTag": "helpful_or_unhelpful",
  "summary": "一条20字以内的中文摘要"
}`;

  const userMessage = `
用户对上一条建议的反馈：
- 反馈结果：${feedbackText}
- 可选补充原因：${reasonText || '未填写'}

上一条建议内容：
- observation: ${suggestionSnapshot.observation || '无'}
- suggestion: ${suggestionSnapshot.suggestion || '无'}
- lifeReminder: ${suggestionSnapshot.lifeReminder || '无'}
- tomorrowFocus: ${suggestionSnapshot.tomorrowFocus || '无'}

用户背景：
- 练习目标：${userProfile.goal || '未填写'}
- 经验水平：${userProfile.experience || '未填写'}
- 本次练习：${practiceRecord.scriptTitle || '未知'} ${Math.round((practiceRecord.durationSec || 0) / 60)}分钟
`.trim();

  return [
    { role: 'system', content: systemPrompt },
    { role: 'user', content: userMessage },
  ];
}

function resolveFastGPTUrl(rawUrl) {
  const input = String(rawUrl || '').trim();
  const withProtocol = /^https?:\/\//i.test(input) ? input : `https://${input}`;
  if (!input) return DEFAULT_FASTGPT_ENDPOINT;

  try {
    const parsed = new URL(withProtocol);
    const pathname = parsed.pathname.replace(/\/+$/, '');
    if (!pathname || pathname === '/') {
      parsed.pathname = CHAT_COMPLETIONS_PATH;
    } else if (pathname.endsWith('/v1')) {
      parsed.pathname = `${pathname}/chat/completions`;
    } else if (pathname.endsWith('/api/v1')) {
      parsed.pathname = `${pathname}/chat/completions`;
    } else if (!pathname.endsWith(CHAT_COMPLETIONS_PATH)) {
      parsed.pathname = `${pathname}${CHAT_COMPLETIONS_PATH}`;
    }
    return parsed.toString();
  } catch (err) {
    console.warn('[fastgptChat] Invalid FASTGPT_API_URL, fallback to default:', input);
    return DEFAULT_FASTGPT_ENDPOINT;
  }
}

/**
 * 发送请求到 FastGPT（支持 http/https）
 */
function callFastGPT(apiUrl, apiKey, messages, extra = {}) {
  return new Promise((resolve, reject) => {
    const parsed = new URL(apiUrl);
    const timeoutMs = Number(extra.timeoutMs) > 0 ? Number(extra.timeoutMs) : 10000;
    let settled = false;
    const body = JSON.stringify({
      chatId: extra.chatId,
      messages,
      stream: false,
      detail: false,
      customUid: extra.customUid,
    });
    const transport = parsed.protocol === 'http:' ? http : https;
    const finishResolve = (value) => {
      if (settled) return;
      settled = true;
      clearTimeout(hardTimeout);
      resolve(value);
    };
    const finishReject = (err) => {
      if (settled) return;
      settled = true;
      clearTimeout(hardTimeout);
      reject(err);
    };

    const options = {
      hostname: parsed.hostname,
      port: parsed.port || (parsed.protocol === 'http:' ? 80 : 443),
      path: `${parsed.pathname}${parsed.search || ''}`,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
        'Content-Length': Buffer.byteLength(body),
        'Connection': 'close',
      },
    };
    const hardTimeout = setTimeout(() => {
      req.destroy(new Error(`Hard timeout (${timeoutMs}ms)`));
      finishReject(new Error(`Hard timeout (${timeoutMs}ms)`));
    }, timeoutMs);

    const req = transport.request(options, (res) => {
      let data = '';
      res.on('data', chunk => { data += chunk; });
      res.on('end', () => {
        if (res.statusCode >= 400) {
          return finishReject(new Error(`FastGPT HTTP ${res.statusCode}: ${data.slice(0, 300)}`));
        }
        try {
          const resp = JSON.parse(data);
          finishResolve(resp);
        } catch (e) {
          finishReject(new Error(`JSON parse failed: ${data.slice(0, 200)}`));
        }
      });
    });

    req.setTimeout(timeoutMs, () => {
      req.destroy();
      finishReject(new Error(`Request timeout (${timeoutMs}ms)`));
    });

    req.on('error', finishReject);
    req.write(body);
    req.end();
  });
}

/**
 * 从 FastGPT 响应中解析结构化建议
 */
function parseSuggestion(response) {
  try {
    const content = response.choices[0].message.content;
    // 尝试提取 JSON（有些模型会在 JSON 前后加文字）
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]);
      if (parsed.observation && parsed.suggestion) {
        return parsed;
      }
    }
    // 如果解析失败，把整个内容放入 suggestion
    return {
      observation: '你完成了今天的练习。',
      suggestion: content,
      lifeReminder: '今天找一个安静的时刻，做一次深呼吸。',
      tomorrowFocus: '明天继续保持练习的节奏。',
    };
  } catch (e) {
    throw new Error('Failed to parse FastGPT response: ' + e.message);
  }
}

/**
 * 云函数主入口
 */
exports.main = async (event, context) => {
  // ===== 环境变量（在微信云开发控制台配置） =====
  // 注意：不要在代码中硬编码 API Key！
  const FASTGPT_API_KEY = process.env.FASTGPT_API_KEY || '';
  const FASTGPT_API_URL = resolveFastGPTUrl(process.env.FASTGPT_API_URL || DEFAULT_FASTGPT_ENDPOINT);
  const FASTGPT_HTTP_TIMEOUT_MS = Number(process.env.FASTGPT_HTTP_TIMEOUT_MS || 10000);
  const action = event.action === 'feedback' ? 'feedback' : 'suggestion';

  // 0. 点踩反馈上报（写入 FastGPT 工作流）
  if (action === 'feedback') {
    if (!FASTGPT_API_KEY) {
      return {
        success: false,
        error: 'api_key_not_configured',
      };
    }
    try {
      const feedback = event.feedback === 'helpful' ? 'helpful' : 'unhelpful';
      const reason = String(event.reason || '').slice(0, 300);
      const feedbackChatId = event.chatId || `feedback-${Date.now()}`;
      const customUid = event.customUid || event.openid || undefined;
      const messages = buildFeedbackMessages({
        ...event,
        feedback,
        reason,
      });

      await callFastGPT(FASTGPT_API_URL, FASTGPT_API_KEY, messages, {
        chatId: feedbackChatId,
        customUid,
        timeoutMs: FASTGPT_HTTP_TIMEOUT_MS,
      });

      return {
        success: true,
        data: {
          recorded: true,
          action: 'feedback',
          chatId: feedbackChatId,
        },
      };
    } catch (err) {
      console.error('[fastgptChat] Feedback error:', {
        message: err.message,
        apiUrl: FASTGPT_API_URL,
      });
      return {
        success: false,
        error: 'feedback_api_error',
      };
    }
  }

  // 1. 安全词检测（云端第二层）
  const allText = [
    event.reviewText || '',
    (event.stuckPoints || []).join(' '),
    (event.userProfile && event.userProfile.goal) || '',
  ].join(' ');

  if (hasRiskWord(allText)) {
    console.log('[fastgptChat] Safety template triggered');
    return SAFETY_RESPONSE;
  }

  // 2. 检查 API Key 是否配置
  if (!FASTGPT_API_KEY) {
    console.warn('[fastgptChat] FASTGPT_API_KEY not set, using fallback');
    return {
      success: true,
      data: {
        ...FALLBACK_SUGGESTIONS[Math.floor(Math.random() * FALLBACK_SUGGESTIONS.length)],
        isMock: true,
        fallbackReason: 'api_key_not_configured',
      },
    };
  }

  // 3. 构建消息并调用 FastGPT
  try {
    const safeEvent = {
      ...event,
      reviewText: (event.reviewText || '').slice(0, 1200),
      stuckPoints: Array.isArray(event.stuckPoints) ? event.stuckPoints.slice(0, 10) : [],
      postStates: Array.isArray(event.postStates) ? event.postStates.slice(0, 10) : [],
      recentRecords: Array.isArray(event.recentRecords) ? event.recentRecords.slice(0, 20) : [],
    };
    const messages = buildMessages(safeEvent);
    const chatId = event.chatId || `practice-${Date.now()}`;
    const customUid = event.customUid || event.openid || undefined;
    const response = await callFastGPT(FASTGPT_API_URL, FASTGPT_API_KEY, messages, {
      chatId,
      customUid,
      timeoutMs: FASTGPT_HTTP_TIMEOUT_MS,
    });

    if (!response.choices || !response.choices[0]) {
      throw new Error('No choices in response');
    }

    const suggestion = parseSuggestion(response);
    return {
      success: true,
      data: {
        ...suggestion,
        _meta: {
          chatId,
          customUid: customUid || '',
        },
      },
    };

  } catch (err) {
    console.error('[fastgptChat] Error:', {
      message: err.message,
      apiUrl: FASTGPT_API_URL,
      hasApiKey: !!FASTGPT_API_KEY,
      keyPrefix: FASTGPT_API_KEY ? FASTGPT_API_KEY.slice(0, 10) : '',
    });
    // 返回 fallback，不向客户端暴露错误细节
    const fallback = FALLBACK_SUGGESTIONS[Math.floor(Math.random() * FALLBACK_SUGGESTIONS.length)];
    return {
      success: true,
      data: {
        ...fallback,
        isMock: true,
        fallbackReason: 'api_error',
        fallbackError: String(err.message || 'unknown_error').slice(0, 180),
      },
    };
  }
};
