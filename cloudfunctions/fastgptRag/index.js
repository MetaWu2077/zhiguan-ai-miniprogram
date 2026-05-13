'use strict';

const http = require('http');
const https = require('https');
const { URL } = require('url');

const CHAT_COMPLETIONS_PATH = '/v1/chat/completions';
const DEFAULT_FASTGPT_ENDPOINT = 'https://api.fastgpt.in/api/v1/chat/completions';

const FALLBACK_ANSWER = {
  success: true,
  data: {
    answer: '当前知识库服务暂不可用。请稍后重试，或先根据练习引导完成一次基础呼吸观察。',
    references: [],
    isMock: true,
    fallbackReason: 'api_error',
  },
};

function buildMessages(event) {
  const {
    question = '',
    userProfile = {},
    scene = 'daily_qa',
  } = event;

  const systemPrompt = `你是"止观AI知识库问答助手"。
任务：
1) 优先基于知识库内容给出准确、简洁、可执行的回答；
2) 如问题涉及练习方法，请给出步骤化建议（不超过5步）；
3) 不要编造事实，无法确认时明确说明"知识库中暂无明确信息"；
4) 不提供医疗诊断和治疗建议。

请始终返回 JSON：
{
  "answer": "给用户的回答",
  "references": ["可选：引用到的知识点标题或关键词，最多3条"]
}`;

  const userPrompt = `
场景：${scene}
用户背景：
- 练习目标：${userProfile.goal || '未填写'}
- 经验水平：${userProfile.experience || '未填写'}

用户问题：
${question}
`.trim();

  return [
    { role: 'system', content: systemPrompt },
    { role: 'user', content: userPrompt },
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
    console.warn('[fastgptRag] Invalid FASTGPT_RAG_API_URL, fallback to default:', input);
    return DEFAULT_FASTGPT_ENDPOINT;
  }
}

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
          finishResolve(JSON.parse(data));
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

function parseAnswer(response) {
  const content = response && response.choices && response.choices[0] && response.choices[0].message && response.choices[0].message.content;
  if (!content) {
    throw new Error('No answer content in response');
  }
  const jsonMatch = content.match(/\{[\s\S]*\}/);
  if (jsonMatch) {
    try {
      const parsed = JSON.parse(jsonMatch[0]);
      return {
        answer: parsed.answer || '知识库中暂无明确信息。',
        references: Array.isArray(parsed.references) ? parsed.references.slice(0, 3) : [],
      };
    } catch (e) {
      // ignore parse error and fallback to plain text
    }
  }
  return {
    answer: String(content),
    references: [],
  };
}

exports.main = async (event) => {
  const question = (event.question || '').trim();
  if (!question) {
    return {
      success: false,
      error: 'question_required',
    };
  }

  const FASTGPT_API_KEY = process.env.FASTGPT_RAG_API_KEY || process.env.FASTGPT_API_KEY || '';
  const FASTGPT_API_URL = resolveFastGPTUrl(
    process.env.FASTGPT_RAG_API_URL || process.env.FASTGPT_API_URL || DEFAULT_FASTGPT_ENDPOINT
  );
  const FASTGPT_HTTP_TIMEOUT_MS = Number(process.env.FASTGPT_HTTP_TIMEOUT_MS || 10000);

  if (!FASTGPT_API_KEY) {
    return FALLBACK_ANSWER;
  }

  try {
    const messages = buildMessages({
      ...event,
      question: question.slice(0, 1000),
    });
    const response = await callFastGPT(FASTGPT_API_URL, FASTGPT_API_KEY, messages, {
      chatId: event.chatId || `rag-${Date.now()}`,
      customUid: event.customUid || event.openid || undefined,
      timeoutMs: FASTGPT_HTTP_TIMEOUT_MS,
    });
    const answer = parseAnswer(response);
    return { success: true, data: answer };
  } catch (err) {
    console.error('[fastgptRag] Error:', {
      message: err.message,
      apiUrl: FASTGPT_API_URL,
      hasApiKey: !!FASTGPT_API_KEY,
      keyPrefix: FASTGPT_API_KEY ? FASTGPT_API_KEY.slice(0, 10) : '',
    });
    return {
      success: true,
      data: {
        ...FALLBACK_ANSWER.data,
        fallbackError: String(err.message || 'unknown_error').slice(0, 180),
      },
    };
  }
};
