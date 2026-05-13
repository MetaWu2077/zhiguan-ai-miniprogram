const cloud = require("wx-server-sdk");
const https = require("https");
const { URL } = require("url");

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const HTTP_TIMEOUT_MS = Number(process.env.FASTGPT_HTTP_TIMEOUT_MS || 9000);
const FLOW_TIMEOUT_MS = Number(process.env.FASTGPT_FLOW_TIMEOUT_MS || 10000);
const DEFAULT_PAGE_SIZE = Number(process.env.FASTGPT_RECORDS_PAGE_SIZE || 200);

function normalizeWorkflowUrl(rawUrl) {
  const url = (rawUrl || "").trim();
  if (!url) return "";
  if (/\/v\d+\/chat\/completions\/?$/i.test(url)) return url;
  if (/\/api\/?$/i.test(url)) return `${url.replace(/\/+$/, "")}/v1/chat/completions`;
  if (/^https?:\/\/[^/]+\/?$/i.test(url)) return `${url.replace(/\/+$/, "")}/api/v1/chat/completions`;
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

function toTimeValue(v) {
  if (!v) return 0;
  if (typeof v === "object") {
    if (typeof v.$date !== "undefined") return toTimeValue(v.$date);
    if (typeof v.$numberLong !== "undefined") return toTimeValue(v.$numberLong);
    if (typeof v.seconds === "number") return v.seconds * 1000;
    if (typeof v._seconds === "number") return v._seconds * 1000;
    if (typeof v.timestamp !== "undefined") return toTimeValue(v.timestamp);
  }
  if (typeof v === "number") return v < 1e12 ? v * 1000 : v;
  if (typeof v === "string" && /^[0-9a-fA-F]{24}$/.test(v)) {
    return parseInt(v.slice(0, 8), 16) * 1000;
  }
  const n = Number(v);
  if (!Number.isNaN(n)) return n < 1e12 ? n * 1000 : n;
  const d = new Date(v).getTime();
  return Number.isNaN(d) ? 0 : d;
}

function formatDate(ts) {
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return "时间未知";
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function normalizeRecord(item, idx) {
  const ts = toTimeValue(
    item?.updateTime || item?.createTime || item?.timestamp || item?.time || item?.date || item?._id
  );
  const humanText = item?.humanText || item?.question || item?.prompt || item?.content || "";
  const aiText = item?.aiText || item?.answer || item?.response || "";
  const titleFromText = String(humanText || aiText || "").trim().slice(0, 40);

  return {
    recordId: item?._id || item?.recordId || `record-${ts || Date.now()}-${idx}`,
    chatId: item?.chatId || item?.chat_id || "",
    appId: item?.appId || item?.app_id || "",
    timestamp: ts || Date.now(),
    date: formatDate(ts || Date.now()),
    title: item?.title || item?.customTitle || item?.name || titleFromText || "无标题",
    humanText: typeof humanText === "string" ? humanText : "",
    aiText: typeof aiText === "string" ? aiText : ""
  };
}

function normalizeRecordWithDate(item, idx, forcedDate) {
  const normalized = normalizeRecord(item, idx);
  if (forcedDate && forcedDate !== "时间未知") {
    normalized.date = forcedDate;
    if (!normalized.timestamp || normalized.timestamp === 0) {
      normalized.timestamp = toTimeValue(forcedDate) || Date.now();
    }
  }
  return normalized;
}

function buildFallback(reason) {
  const now = Date.now();
  return [{
    recordId: `fallback-${now}`,
    chatId: "unknown-chat",
    appId: "",
    timestamp: now,
    date: formatDate(now),
    title: `未拉取到历史记录（${reason}）`,
    fromSynthetic: true
  }];
}

function parseRecordsFromBody(rawBody) {
  const root = tryParseJson(rawBody) || {};
  const listCandidates = [];
  const groupCandidates = [];

  if (Array.isArray(root)) listCandidates.push(root);

  if (Array.isArray(root?.data?.list)) listCandidates.push(root.data.list);
  if (Array.isArray(root?.data?.records)) listCandidates.push(root.data.records);
  if (Array.isArray(root?.data?.items)) listCandidates.push(root.data.items);
  if (Array.isArray(root?.data?.groups)) groupCandidates.push(root.data.groups);
  if (Array.isArray(root?.list)) listCandidates.push(root.list);
  if (Array.isArray(root?.records)) listCandidates.push(root.records);
  if (Array.isArray(root?.items)) listCandidates.push(root.items);
  if (Array.isArray(root?.groups)) groupCandidates.push(root.groups);

  const answer = root?.answer;
  if (typeof answer === "string") {
    const parsedAnswer = tryParseJson(answer);
    if (Array.isArray(parsedAnswer)) listCandidates.push(parsedAnswer);
    if (Array.isArray(parsedAnswer?.data?.list)) listCandidates.push(parsedAnswer.data.list);
    if (Array.isArray(parsedAnswer?.list)) listCandidates.push(parsedAnswer.list);
    if (Array.isArray(parsedAnswer?.records)) listCandidates.push(parsedAnswer.records);
    if (Array.isArray(parsedAnswer?.groups)) groupCandidates.push(parsedAnswer.groups);
    if (Array.isArray(parsedAnswer?.data?.groups)) groupCandidates.push(parsedAnswer.data.groups);

    const chunks = extractJsonObjectsFromText(answer);
    for (const obj of chunks) {
      if (Array.isArray(obj?.data?.list)) listCandidates.push(obj.data.list);
      if (Array.isArray(obj?.list)) listCandidates.push(obj.list);
      if (Array.isArray(obj?.records)) listCandidates.push(obj.records);
      if (Array.isArray(obj?.groups)) groupCandidates.push(obj.groups);
      if (Array.isArray(obj?.data?.groups)) groupCandidates.push(obj.data.groups);
    }
  }

  const content = root?.choices?.[0]?.message?.content;
  if (typeof content === "string") {
    const parsedContent = tryParseJson(content);
    if (Array.isArray(parsedContent)) listCandidates.push(parsedContent);
    if (Array.isArray(parsedContent?.data?.list)) listCandidates.push(parsedContent.data.list);
    if (Array.isArray(parsedContent?.list)) listCandidates.push(parsedContent.list);
    if (Array.isArray(parsedContent?.records)) listCandidates.push(parsedContent.records);
    if (Array.isArray(parsedContent?.groups)) groupCandidates.push(parsedContent.groups);
    if (Array.isArray(parsedContent?.data?.groups)) groupCandidates.push(parsedContent.data.groups);

    const chunks = extractJsonObjectsFromText(content);
    for (const obj of chunks) {
      if (Array.isArray(obj?.data?.list)) listCandidates.push(obj.data.list);
      if (Array.isArray(obj?.list)) listCandidates.push(obj.list);
      if (Array.isArray(obj?.records)) listCandidates.push(obj.records);
      if (Array.isArray(obj?.groups)) groupCandidates.push(obj.groups);
      if (Array.isArray(obj?.data?.groups)) groupCandidates.push(obj.data.groups);
    }
  }

  for (const list of listCandidates) {
    const records = list.map((item, idx) => normalizeRecord(item, idx)).filter((item) => !!item.recordId);
    if (records.length > 0) return records;
  }

  for (const groups of groupCandidates) {
    const records = [];
    for (const group of groups) {
      const groupDate = String(group?.date || group?.day || "").trim();
      const items = Array.isArray(group?.items)
        ? group.items
        : Array.isArray(group?.records)
          ? group.records
          : Array.isArray(group?.list)
            ? group.list
            : [];
      items.forEach((item, idx) => {
        records.push(normalizeRecordWithDate(item, idx, groupDate));
      });
    }
    if (records.length > 0) return records;
  }

  return [];
}

function buildGroups(records) {
  const groupMap = {};
  for (const item of records) {
    if (!groupMap[item.date]) groupMap[item.date] = [];
    groupMap[item.date].push(item);
  }
  return Object.keys(groupMap)
    .sort((a, b) => (a < b ? 1 : -1))
    .map((date) => ({
      date,
      items: groupMap[date].sort((a, b) => b.timestamp - a.timestamp)
    }));
}

async function callRecordsWorkflow(workflowUrl, apiKey, fallbackApiKey, appId) {
  const payload = {
    chatId: `records-${Date.now()}`,
    stream: false,
    detail: false,
    variables: {
      appId
    },
    messages: [
      {
        role: "system",
        content: "返回记录列表 JSON。优先返回 { data: { list: [...] } } 或 { list: [...] }。"
      },
      {
        role: "user",
        content: appId ? `返回 appId=${appId} 的全部记录。` : "返回全部记录。"
      }
    ]
  };

  const firstResp = await withHardTimeout(
    postJson(workflowUrl, payload, apiKey),
    FLOW_TIMEOUT_MS,
    `flow timeout after ${FLOW_TIMEOUT_MS}ms`
  );
  let resp = firstResp;
  let retriedByFallbackKey = false;

  if (
    (resp.statusCode === 401 || resp.statusCode === 403) &&
    fallbackApiKey &&
    fallbackApiKey !== apiKey
  ) {
    resp = await withHardTimeout(
      postJson(workflowUrl, payload, fallbackApiKey),
      FLOW_TIMEOUT_MS,
      `flow timeout after ${FLOW_TIMEOUT_MS}ms`
    );
    retriedByFallbackKey = true;
  }

  if (resp.statusCode < 200 || resp.statusCode >= 300) {
    return {
      ok: false,
      warning: `records workflow failed: ${resp.statusCode}${retriedByFallbackKey ? " (retried with FASTGPT_API_KEY)" : ""}`,
      detail: String(resp.body || "").slice(0, 400),
      requestUrl: workflowUrl
    };
  }

  const records = parseRecordsFromBody(resp.body).sort((a, b) => b.timestamp - a.timestamp);
  if (records.length === 0) {
    return {
      ok: false,
      warning: "records workflow returned empty list",
      detail: String(resp.body || "").slice(0, 400),
      requestUrl: workflowUrl
    };
  }

  return {
    ok: true,
    records,
    requestUrl: workflowUrl,
    retriedByFallbackKey
  };
}

async function callPaginationApi(baseUrl, apiKey, appId) {
  const requestUrl = buildPaginationUrl(baseUrl);
  if (!requestUrl) {
    return {
      ok: false,
      warning: "FASTGPT_BASE_URL missing, pagination api skipped",
      detail: "",
      requestUrl: ""
    };
  }

  if (!appId) {
    return {
      ok: false,
      warning: "FASTGPT_APP_ID missing, pagination api skipped",
      detail: "",
      requestUrl: ""
    };
  }

  const payload = {
    appId,
    offset: 0,
    pageNum: 1,
    pageSize: DEFAULT_PAGE_SIZE,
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
      ok: false,
      warning: `pagination api failed: ${resp.statusCode}`,
      detail: String(resp.body || "").slice(0, 400),
      requestUrl
    };
  }

  const records = parseRecordsFromBody(resp.body).sort((a, b) => b.timestamp - a.timestamp);
  if (records.length === 0) {
    return {
      ok: false,
      warning: "pagination api returned empty list",
      detail: String(resp.body || "").slice(0, 400),
      requestUrl
    };
  }

  return {
    ok: true,
    records,
    requestUrl
  };
}

exports.main = async (event = {}) => {
  const workflowUrl = normalizeWorkflowUrl(
    process.env.FASTGPT_RECORDS_WORKFLOW_URL ||
      process.env.FASTGPT_BASE_URL ||
      process.env.FASTGPT_WORKFLOW_URL ||
      ""
  );
  const baseUrl = normalizeBaseUrl(process.env.FASTGPT_BASE_URL || process.env.FASTGPT_WORKFLOW_URL || "");
  const recordsApiKey = process.env.FASTGPT_RECORDS_API_KEY || "";
  const defaultApiKey = process.env.FASTGPT_API_KEY || "";
  const apiKey = recordsApiKey || defaultApiKey;
  const appId = String(event?.appId || process.env.FASTGPT_APP_ID || "").trim();
  const warnings = [];

  if (!apiKey) {
    const records = buildFallback("缺少 API_KEY");
    return {
      ok: true,
      warning: "FASTGPT_RECORDS_API_KEY or FASTGPT_API_KEY missing",
      detail: "",
      source: "fallback",
      records,
      groups: buildGroups(records)
    };
  }

  try {
    if (workflowUrl) {
      const workflowResult = await callRecordsWorkflow(workflowUrl, apiKey, defaultApiKey, appId);
      if (workflowResult.ok) {
        return {
          ok: true,
          warning: "",
          detail: "",
          source: "records_workflow",
          requestUrl: workflowResult.requestUrl,
          retriedByFallbackKey: !!workflowResult.retriedByFallbackKey,
          records: workflowResult.records,
          groups: buildGroups(workflowResult.records)
        };
      }
      warnings.push(workflowResult.warning);
      if (workflowResult.detail) warnings.push(workflowResult.detail);
    }

    const paginationResult = await callPaginationApi(baseUrl, apiKey, appId);
    if (paginationResult.ok) {
      return {
        ok: true,
        warning: warnings.join(" | "),
        detail: "",
        source: "pagination_api",
        requestUrl: paginationResult.requestUrl,
        records: paginationResult.records,
        groups: buildGroups(paginationResult.records)
      };
    }

    if (paginationResult.warning) warnings.push(paginationResult.warning);
    if (paginationResult.detail) warnings.push(paginationResult.detail);
    const fallback = buildFallback("未从工作流或分页接口获取到记录");

    return {
      ok: true,
      warning: warnings.join(" | "),
      detail: "",
      source: "fallback",
      requestUrl: paginationResult.requestUrl || workflowUrl || "",
      records: fallback,
      groups: buildGroups(fallback)
    };
  } catch (error) {
    const records = buildFallback("调用异常");
    return {
      ok: true,
      warning: error.message || "unknown error",
      detail: "",
      source: "fallback",
      records,
      groups: buildGroups(records)
    };
  }
};
