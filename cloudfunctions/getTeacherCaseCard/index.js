const cloud = require("wx-server-sdk");
const https = require("https");
const { URL } = require("url");

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const HTTP_TIMEOUT_MS = Number(process.env.FASTGPT_HTTP_TIMEOUT_MS || 9000);
const FLOW_TIMEOUT_MS = Number(process.env.FASTGPT_FLOW_TIMEOUT_MS || 10000);

function makeRequestId(prefix) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function normalizeWorkflowUrl(rawUrl) {
  const url = (rawUrl || "").trim();
  if (!url) return "";
  if (/\/v\d+\/chat\/completions\/?$/.test(url)) return url;
  if (/\/api\/?$/.test(url)) return `${url.replace(/\/+$/, "")}/v1/chat/completions`;
  if (/^https?:\/\/[^/]+\/?$/.test(url)) return `${url.replace(/\/+$/, "")}/api/v1/chat/completions`;
  return url;
}

function normalizeBaseUrl(rawUrl) {
  const source = (rawUrl || "").trim();
  if (!source) return "";
  if (/\/v\d+\/chat\/completions\/?$/i.test(source)) {
    return source.replace(/\/v\d+\/chat\/completions\/?$/i, "");
  }
  if (/\/api\/?$/i.test(source)) return source.replace(/\/+$/, "");
  if (/^https?:\/\/[^/]+\/?$/i.test(source)) return `${source.replace(/\/+$/, "")}/api`;
  return source.replace(/\/+$/, "");
}

function buildPaginationUrl(baseUrl) {
  const b = normalizeBaseUrl(baseUrl);
  if (!b) return "";
  if (/\/api$/i.test(b)) return `${b}/core/chat/getPaginationRecords`;
  return `${b}/api/core/chat/getPaginationRecords`;
}

function postJson(url, payload, apiKey) {
  return new Promise((resolve, reject) => {
    const parsedUrl = new URL(url);
    const requestBody = JSON.stringify(payload);
    const req = https.request(
      {
        protocol: parsedUrl.protocol,
        hostname: parsedUrl.hostname,
        port: parsedUrl.port || 443,
        path: `${parsedUrl.pathname}${parsedUrl.search || ""}`,
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Content-Length": Buffer.byteLength(requestBody),
          Authorization: `Bearer ${apiKey}`
        }
      },
      (res) => {
        let raw = "";
        res.on("data", (chunk) => {
          raw += chunk;
        });
        res.on("end", () => {
          resolve({
            statusCode: res.statusCode,
            body: raw
          });
        });
      }
    );
    req.setTimeout(HTTP_TIMEOUT_MS, () => {
      req.destroy(new Error(`http timeout after ${HTTP_TIMEOUT_MS}ms`));
    });
    req.on("error", reject);
    req.write(requestBody);
    req.end();
  });
}

function withHardTimeout(promise, timeoutMs, timeoutMessage) {
  let timeoutId = null;
  const timeoutPromise = new Promise((_, reject) => {
    timeoutId = setTimeout(() => reject(new Error(timeoutMessage)), timeoutMs);
  });
  return Promise.race([promise, timeoutPromise]).finally(() => {
    if (timeoutId) clearTimeout(timeoutId);
  });
}

function tryParseJson(value) {
  if (typeof value !== "string") return value;
  try {
    return JSON.parse(value);
  } catch (error) {
    return value;
  }
}

function extractJsonObjectsFromText(text) {
  if (typeof text !== "string" || !text.includes("{")) return [];
  const out = [];
  let depth = 0;
  let start = -1;
  let inString = false;
  let escaped = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') {
      inString = true;
      continue;
    }
    if (ch === "{") {
      if (depth === 0) start = i;
      depth += 1;
      continue;
    }
    if (ch === "}" && depth > 0) {
      depth -= 1;
      if (depth === 0 && start >= 0) {
        const parsed = tryParseJson(text.slice(start, i + 1));
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) out.push(parsed);
        start = -1;
      }
    }
  }
  return out;
}

function isMeaningfulValue(value) {
  if (typeof value !== "string") return false;
  const v = value.trim();
  if (!v) return false;
  const placeholders = [
    "暂无",
    "未知",
    "无",
    "未提供",
    "none",
    "null",
    "n/a",
    "unknown"
  ];
  const lower = v.toLowerCase();
  return !placeholders.some((key) => lower.includes(key.toLowerCase()));
}

function pickFirstMeaningful(values, fallback = "") {
  for (const value of values) {
    if (typeof value === "string" && isMeaningfulValue(value)) return value.trim();
  }
  for (const value of values) {
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return fallback;
}

function isCaseCardTextMissing(caseCard) {
  const human = String(caseCard?.userPracticeText || "").trim();
  const ai = String(caseCard?.aiReplyText || "").trim();
  return !isMeaningfulValue(human) && !isMeaningfulValue(ai);
}

function parseRecordsFromPaginationBody(rawBody) {
  const root = tryParseJson(rawBody) || {};
  const candidates = [];
  const pushArrayCandidate = (arr) => {
    if (Array.isArray(arr) && arr.length > 0) candidates.push(arr);
  };
  pushArrayCandidate(Array.isArray(root) ? root : null);
  pushArrayCandidate(root?.data?.list);
  pushArrayCandidate(root?.list);
  pushArrayCandidate(root?.data?.records);
  pushArrayCandidate(root?.records);
  pushArrayCandidate(root?.data?.items);
  pushArrayCandidate(root?.items);
  pushArrayCandidate(root?.data?.data?.list);
  pushArrayCandidate(root?.data?.data?.records);

  const answer = root?.answer;
  if (typeof answer === "string") {
    const parsedAnswer = tryParseJson(answer);
    pushArrayCandidate(parsedAnswer?.data?.list);
    pushArrayCandidate(parsedAnswer?.list);
    pushArrayCandidate(parsedAnswer?.records);
  }

  const content = root?.choices?.[0]?.message?.content;
  if (typeof content === "string") {
    const parsedContent = tryParseJson(content);
    pushArrayCandidate(parsedContent?.data?.list);
    pushArrayCandidate(parsedContent?.list);
    pushArrayCandidate(parsedContent?.records);
  }

  const objectCandidates = [];
  collectObjectCandidatesDeep(root, objectCandidates);
  for (const obj of objectCandidates) {
    if (!obj || typeof obj !== "object" || Array.isArray(obj)) continue;
    pushArrayCandidate(obj.list);
    pushArrayCandidate(obj.records);
    pushArrayCandidate(obj.items);
    pushArrayCandidate(obj.data?.list);
    pushArrayCandidate(obj.data?.records);
    pushArrayCandidate(obj.data?.items);
  }

  for (const list of candidates) {
    if (Array.isArray(list) && list.length > 0) return list;
  }
  return [];
}

function extractTextFromAny(value) {
  if (typeof value === "string") return value.trim();
  if (typeof value === "number") return String(value);
  if (!value) return "";
  if (Array.isArray(value)) {
    for (const item of value) {
      const t = extractTextFromAny(item);
      if (isMeaningfulValue(t)) return t;
    }
    return "";
  }
  if (typeof value === "object") {
    const direct = [
      value.text,
      value.content,
      value.value,
      value.message,
      value.answer,
      value.question,
      value.humanText,
      value.aiText
    ];
    for (const item of direct) {
      const t = extractTextFromAny(item);
      if (isMeaningfulValue(t)) return t;
    }
    for (const key of Object.keys(value)) {
      const t = extractTextFromAny(value[key]);
      if (isMeaningfulValue(t)) return t;
    }
  }
  return "";
}

function pickBestDialogueRecord(list, chatId) {
  const objectCandidates = [];
  collectObjectCandidatesDeep(list, objectCandidates);

  const normalized = objectCandidates
    .filter((item) => item && typeof item === "object" && !Array.isArray(item))
    .map((item) => {
      const recordChatId = pickFirstMeaningful([
        item?.chatId,
        item?.chat_id,
        item?.conversationId,
        item?.conversation_id,
        item?.id
      ], "");
      const humanText = pickFirstMeaningful([
        item?.humanText,
        item?.question,
        item?.prompt,
        item?.userText,
        item?.content,
        item?.human?.text,
        item?.user?.text,
        item?.request,
        item?.message,
        extractTextFromAny(item?.human),
        extractTextFromAny(item?.user)
      ], "");
      const aiText = pickFirstMeaningful([
        item?.aiText,
        item?.answer,
        item?.response,
        item?.assistantText,
        item?.ai?.text,
        item?.assistant?.text,
        item?.reply,
        extractTextFromAny(item?.ai),
        extractTextFromAny(item?.assistant)
      ], "");
      return {
        chatId: recordChatId,
        humanText,
        aiText
      };
    })
    .filter((item) => isMeaningfulValue(item.humanText) || isMeaningfulValue(item.aiText));

  if (normalized.length === 0) {
    return {
      picked: null,
      debug: { dialogueCandidateCount: 0 }
    };
  }

  const target = String(chatId || "").trim();
  const scored = normalized.map((item) => {
    const cid = String(item.chatId || "").trim();
    let score = 0;
    if (target && cid && cid === target) score += 10;
    else if (target && cid && (cid.includes(target) || target.includes(cid))) score += 6;
    if (isMeaningfulValue(item.humanText)) score += 4;
    if (isMeaningfulValue(item.aiText)) score += 4;
    return { ...item, score };
  });
  scored.sort((a, b) => b.score - a.score);

  return {
    picked: scored[0] || null,
    debug: {
      dialogueCandidateCount: scored.length,
      topDialogueCandidates: scored.slice(0, 3).map((item) => ({
        chatId: item.chatId,
        score: item.score,
        humanPreview: String(item.humanText || "").slice(0, 40),
        aiPreview: String(item.aiText || "").slice(0, 40)
      }))
    }
  };
}

async function enrichCaseCardWithDialogue(caseCard, chatId, appId, apiKey, baseUrl) {
  if (!isCaseCardTextMissing(caseCard)) {
    return {
      caseCard,
      enrichDebug: { enabled: false, reason: "casecard_already_has_text" }
    };
  }
  if (!appId) {
    return {
      caseCard,
      enrichDebug: { enabled: false, reason: "missing_app_id" }
    };
  }
  const requestUrl = buildPaginationUrl(baseUrl);
  if (!requestUrl) {
    return {
      caseCard,
      enrichDebug: { enabled: false, reason: "missing_base_url" }
    };
  }

  try {
    const payload = {
      appId,
      offset: 0,
      pageNum: 1,
      pageSize: 100,
      sourceName: "",
      dateStart: "",
      dateEnd: ""
    };
    const resp = await withHardTimeout(
      postJson(requestUrl, payload, apiKey),
      FLOW_TIMEOUT_MS,
      `flow timeout after ${FLOW_TIMEOUT_MS}ms`
    );
    if (resp.statusCode < 200 || resp.statusCode >= 300) {
      return {
        caseCard,
        enrichDebug: {
          enabled: true,
          reason: `pagination_http_${resp.statusCode}`,
          requestUrl,
          detail: String(resp.body || "").slice(0, 300)
        }
      };
    }

    const list = parseRecordsFromPaginationBody(resp.body);
    const pickedResult = pickBestDialogueRecord(list, chatId);
    const picked = pickedResult?.picked;
    if (!picked) {
      return {
        caseCard,
        enrichDebug: {
          enabled: true,
          reason: "no_dialogue_record_found",
          requestUrl,
          listCount: Array.isArray(list) ? list.length : 0,
          dialogueDebug: pickedResult?.debug || {},
          paginationPreview: String(resp.body || "").slice(0, 1200)
        }
      };
    }

    const merged = {
      ...caseCard,
      userPracticeText: pickFirstMeaningful([caseCard.userPracticeText, picked.humanText], caseCard.userPracticeText),
      aiReplyText: pickFirstMeaningful([caseCard.aiReplyText, picked.aiText], caseCard.aiReplyText)
    };
    return {
      caseCard: merged,
      enrichDebug: {
        enabled: true,
        reason: "filled_from_pagination",
        requestUrl,
        listCount: Array.isArray(list) ? list.length : 0,
        dialogueDebug: pickedResult?.debug || {}
      }
    };
  } catch (error) {
    return {
      caseCard,
      enrichDebug: {
        enabled: true,
        reason: "pagination_runtime_error",
        error: error.message || "unknown error"
      }
    };
  }
}

function scoreCaseCardCandidate(candidate) {
  if (!candidate || typeof candidate !== "object") return 0;
  let score = 0;
  const userPractice = pickFirstMeaningful([
    candidate.userPracticeText,
    candidate.userPracticeDisplayText,
    candidate.humanText,
    candidate.userText,
    candidate.question
  ]);
  const aiReply = pickFirstMeaningful([
    candidate.aiReplyText,
    candidate.aiText,
    candidate.assistantText,
    candidate.answer,
    candidate.response
  ]);
  const summary = pickFirstMeaningful([candidate.caseSummary, candidate.summary, candidate.displayTitle]);
  const guidance = candidate.aiGuidance || {};

  if (isMeaningfulValue(userPractice)) score += 5;
  if (isMeaningfulValue(aiReply)) score += 5;
  if (isMeaningfulValue(summary)) score += 2;
  if (isMeaningfulValue(guidance.observation || "")) score += 2;
  if (isMeaningfulValue(guidance.suggestion || "")) score += 2;
  if (candidate.chatId || candidate.caseId) score += 1;
  return score;
}

function collectObjectCandidatesDeep(value, out, depth = 0) {
  if (!value || depth > 6) return;
  if (Array.isArray(value)) {
    for (const item of value) collectObjectCandidatesDeep(item, out, depth + 1);
    return;
  }
  if (typeof value === "object") {
    out.push(value);
    for (const key of Object.keys(value)) {
      collectObjectCandidatesDeep(value[key], out, depth + 1);
    }
    return;
  }
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) return;
    const parsed = tryParseJson(trimmed);
    if (parsed && parsed !== trimmed) {
      collectObjectCandidatesDeep(parsed, out, depth + 1);
    }
    const chunks = extractJsonObjectsFromText(trimmed);
    for (const obj of chunks) {
      collectObjectCandidatesDeep(obj, out, depth + 1);
    }
  }
}

function dedupeObjectCandidates(candidates) {
  const out = [];
  const seen = new Set();
  for (const item of candidates) {
    if (!item || typeof item !== "object") continue;
    let key = "";
    try {
      key = JSON.stringify(item);
    } catch (error) {
      key = `${Object.keys(item).sort().join(",")}-${out.length}`;
    }
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(item);
  }
  return out;
}

function normalizeRiskLabel(level) {
  const v = String(level || "").toLowerCase();
  if (v === "low" || v === "低") return "低风险";
  if (v === "medium" || v === "中") return "中风险";
  if (v === "high" || v === "高") return "高风险";
  return "未评估";
}

function buildFallback(chatId, reason) {
  return {
    caseId: `fallback-${chatId}`,
    chatId,
    displayTitle: "案例卡片生成失败（降级）",
    caseSummary: `本次请求失败：${reason}`,
    userName: "匿名用户",
    lastDialogueTime: "",
    userPracticeText: "暂无用户原文",
    aiReplyText: "暂无 AI 回复",
    suggestedTags: [],
    riskLevel: "unknown",
    riskLevelLabel: "未评估",
    aiGuidance: {
      observation: "本次请求触发降级。",
      suggestion: "请检查工作流参数和 API Key。",
      lifeReminder: "建议稍后重试。",
      tomorrowFocus: "继续基础练习。"
    },
    teacherReviewDraft: {
      status: "pending",
      accuracy: "",
      deviationTypeOptions: ["判断偏差", "建议过重", "建议过轻", "表述不当", "遗漏关键信息", "边界风险", "无需纠偏"],
      teacherComment: "",
      revisedSuggestion: "",
      shouldSaveToKb: false
    }
  };
}

function parseCaseCardFromBody(rawBody, chatId) {
  const root = tryParseJson(rawBody) || {};
  const candidates = [];

  if (root && typeof root === "object") candidates.push(root);
  if (root?.data && typeof root.data === "object") candidates.push(root.data);
  if (root?.responseData && typeof root.responseData === "object") candidates.push(root.responseData);
  if (root?.data?.caseCard && typeof root.data.caseCard === "object") candidates.push(root.data.caseCard);
  if (root?.caseCard && typeof root.caseCard === "object") candidates.push(root.caseCard);
  if (root?.caseCardJson) candidates.push(tryParseJson(root.caseCardJson));
  if (root?.caseId || root?.userPracticeText || root?.aiReplyText) candidates.push(root);

  const answer = root?.answer;
  if (typeof answer === "string") {
    const parsed = tryParseJson(answer);
    if (Array.isArray(parsed)) {
      for (const item of parsed) {
        if (item && typeof item === "object") candidates.push(item);
      }
    }
    if (parsed && typeof parsed === "object") candidates.push(parsed);
    candidates.push(...extractJsonObjectsFromText(answer));
  }

  const content = root?.choices?.[0]?.message?.content;
  if (typeof content === "string") {
    const parsed = tryParseJson(content);
    if (Array.isArray(parsed)) {
      for (const item of parsed) {
        if (item && typeof item === "object") candidates.push(item);
      }
    }
    if (parsed && typeof parsed === "object") candidates.push(parsed);
    candidates.push(...extractJsonObjectsFromText(content));
  }

  // 深度遍历兜底：很多工作流会把有效 JSON 放在 data/answerText/custom 字段里
  collectObjectCandidatesDeep(root, candidates);
  const uniqCandidates = dedupeObjectCandidates(candidates);

  let bestCandidate = null;
  let bestScore = -1;
  const candidateScores = [];
  for (const c of uniqCandidates) {
    if (!c || typeof c !== "object") continue;
    if (c.caseCardJson) {
      const nested = tryParseJson(c.caseCardJson);
      if (nested && typeof nested === "object") {
        const nestedScore = scoreCaseCardCandidate(nested);
        candidateScores.push({
          score: nestedScore,
          keys: Object.keys(nested).slice(0, 12)
        });
        if (nestedScore > bestScore) {
          bestScore = nestedScore;
          bestCandidate = nested;
        }
      }
    }
    const score = scoreCaseCardCandidate(c);
    candidateScores.push({
      score,
      keys: Object.keys(c).slice(0, 12)
    });
    if (score > bestScore) {
      bestScore = score;
      bestCandidate = c;
    }
  }

  if (bestCandidate) {
    return {
      rawCaseCard: bestCandidate,
      parseDebug: {
        candidateCount: uniqCandidates.length,
        bestScore,
        topCandidates: candidateScores
          .sort((a, b) => b.score - a.score)
          .slice(0, 5)
      }
    };
  }

  return {
    rawCaseCard: {
      caseId: chatId,
      chatId,
      displayTitle: "案例卡片",
      caseSummary: "暂无摘要",
      userPracticeText: "暂无用户原文",
      aiReplyText: typeof content === "string" ? content : "",
      suggestedTags: [],
      riskLevel: "unknown",
      teacherReviewDraft: {
        status: "pending",
        accuracy: "",
        deviationTypeOptions: ["判断偏差", "建议过重", "建议过轻", "表述不当", "遗漏关键信息", "边界风险", "无需纠偏"],
        teacherComment: "",
        revisedSuggestion: "",
        shouldSaveToKb: false
      }
    },
    parseDebug: {
      candidateCount: uniqCandidates.length,
      bestScore: -1,
      topCandidates: []
    }
  };
}

function toCaseCardView(caseCard, chatId) {
  const userPracticeText = pickFirstMeaningful([
    caseCard?.userPracticeText,
    caseCard?.userPracticeDisplayText,
    caseCard?.humanText,
    caseCard?.userText,
    caseCard?.question
  ], "暂无用户原文");
  const aiReplyText = pickFirstMeaningful([
    caseCard?.aiReplyText,
    caseCard?.aiText,
    caseCard?.assistantText,
    caseCard?.answer,
    caseCard?.response
  ], "暂无 AI 回复");
  const aiGuidanceSource =
    (caseCard?.aiGuidance && typeof caseCard.aiGuidance === "object" ? caseCard.aiGuidance : null) ||
    tryParseJson(aiReplyText) ||
    {};
  const userName = pickFirstMeaningful(
    [caseCard?.userName, caseCard?.summaryUserName, caseCard?.name, caseCard?.nickName],
    "匿名用户"
  );
  const summaryTime = pickFirstMeaningful(
    [caseCard?.lastDialogueTime, caseCard?.summaryTime, caseCard?.updateTime, caseCard?.createTime],
    "时间未知"
  );

  return {
    caseId: caseCard?.caseId || `case-${chatId}`,
    chatId: caseCard?.chatId || chatId,
    displayTitle: pickFirstMeaningful([caseCard?.displayTitle, caseCard?.title], "案例卡片"),
    caseSummary: pickFirstMeaningful([caseCard?.caseSummary, caseCard?.summary], "暂无摘要"),
    userName,
    lastDialogueTime: summaryTime === "时间未知" ? "" : summaryTime,
    summaryUserName: userName,
    summaryTime,
    riskLevel: caseCard?.riskLevel || "unknown",
    riskLevelLabel: normalizeRiskLabel(caseCard?.riskLevel),
    userPracticeText,
    userPracticeDisplayText: userPracticeText || "暂无用户练习内容",
    aiReplyText,
    aiGuidance: {
      observation: pickFirstMeaningful([aiGuidanceSource?.observation], "暂无观察结论"),
      suggestion: pickFirstMeaningful([aiGuidanceSource?.suggestion], "暂无指导建议"),
      lifeReminder: pickFirstMeaningful([aiGuidanceSource?.lifeReminder], "暂无生活提醒"),
      tomorrowFocus: pickFirstMeaningful([aiGuidanceSource?.tomorrowFocus], "暂无明日重点")
    },
    suggestedTags: Array.isArray(caseCard?.suggestedTags) ? caseCard.suggestedTags : [],
    teacherReviewDraft: caseCard?.teacherReviewDraft || {
      status: "pending",
      accuracy: "",
      deviationTypeOptions: ["判断偏差", "建议过重", "建议过轻", "表述不当", "遗漏关键信息", "边界风险", "无需纠偏"],
      teacherComment: "",
      revisedSuggestion: "",
      shouldSaveToKb: false
    }
  };
}

exports.main = async (event) => {
  const chatId = String(event?.chatId || "").trim();
  const requestId = makeRequestId("casecard");

  if (!chatId) {
    return {
      ok: false,
      error: "chatId is required"
    };
  }

  const apiUrl = normalizeWorkflowUrl(process.env.FASTGPT_BASE_URL || process.env.FASTGPT_WORKFLOW_URL || "");
  const apiKey = process.env.FASTGPT_API_KEY || "";
  if (!apiUrl || !apiKey) {
    return {
      ok: true,
      isFallback: true,
      fallbackReason: "missing_env",
      requestId,
      requestUrl: apiUrl || "",
      caseCard: buildFallback(chatId, "缺少 FASTGPT_BASE_URL 或 FASTGPT_API_KEY")
    };
  }

  const payload = {
    stream: false,
    messages: [
      {
        role: "user",
        content: chatId
      }
    ]
  };

  try {
    const resp = await withHardTimeout(
      postJson(apiUrl, payload, apiKey),
      FLOW_TIMEOUT_MS,
      `flow timeout after ${FLOW_TIMEOUT_MS}ms`
    );

    if (resp.statusCode < 200 || resp.statusCode >= 300) {
      return {
        ok: true,
        isFallback: true,
        fallbackReason: `http_${resp.statusCode}`,
        requestId,
        requestUrl: apiUrl,
        error: `fastgpt request failed: ${resp.statusCode}`,
        detail: String(resp.body || "").slice(0, 400),
        caseCard: buildFallback(chatId, `http_${resp.statusCode}`)
      };
    }

    const parseResult = parseCaseCardFromBody(resp.body, chatId);
    const rawCaseCard = parseResult?.rawCaseCard || {};
    const caseCard = toCaseCardView(rawCaseCard, chatId);

    return {
      ok: true,
      isFallback: false,
      requestId,
      requestUrl: apiUrl,
      responsePreview: String(resp.body || "").slice(0, 2000),
      parseDebug: parseResult?.parseDebug || {},
      enrichDebug: { enabled: false, reason: "disabled_by_user_requirement_only_chatid" },
      caseCard
    };
  } catch (error) {
    return {
      ok: true,
      isFallback: true,
      fallbackReason: "runtime_error",
      requestId,
      requestUrl: apiUrl,
      error: error.message || "unknown error",
      caseCard: buildFallback(chatId, error.message || "runtime_error")
    };
  }
};
