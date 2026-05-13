const cloud = require("wx-server-sdk");
const https = require("https");
const { URL } = require("url");

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const HTTP_TIMEOUT_MS = Number(process.env.FASTGPT_HTTP_TIMEOUT_MS || 9000);
const FLOW_TIMEOUT_MS = Number(process.env.FASTGPT_FLOW_TIMEOUT_MS || 10000);

function normalizeWorkflowUrl(rawUrl) {
  const url = (rawUrl || "").trim();
  if (!url) return "";
  if (/\/v\d+\/chat\/completions\/?$/.test(url)) return url;
  if (/\/api\/?$/.test(url)) return `${url.replace(/\/+$/, "")}/v1/chat/completions`;
  if (/^https?:\/\/[^/]+\/?$/.test(url)) return `${url.replace(/\/+$/, "")}/api/v1/chat/completions`;
  return url;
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

exports.main = async (event) => {
  const payload = event?.payload;
  const eventChatId = String(event?.chatId || "").trim();
  const appId = String(event?.appId || "").trim();
  const submitChatId = eventChatId || String(payload?.chatId || "").trim();
  if (!submitChatId) {
    return {
      ok: false,
      error: "chatId is required"
    };
  }

  const apiUrl = normalizeWorkflowUrl(process.env.FASTGPT_BASE_URL || process.env.FASTGPT_SUBMIT_WORKFLOW_URL || "");
  const apiKey = process.env.FASTGPT_API_KEY || "";
  if (!apiUrl || !apiKey) {
    return {
      ok: false,
      error: "FASTGPT_BASE_URL or FASTGPT_API_KEY missing"
    };
  }

  const safeCaseId = String(payload?.caseId || `case-${submitChatId}`).trim();
  const safeReview = payload?.teacherReviewDraft || {};
  const mergedPayload = {
    ...(payload || {}),
    chatId: submitChatId,
    caseId: safeCaseId,
    teacherReviewDraft: {
      status: safeReview.status || "submitted",
      accuracy: safeReview.accuracy || "法师已评阅",
      teacherComment: safeReview.teacherComment || "",
      revisedSuggestion: safeReview.revisedSuggestion || safeReview.teacherComment || "",
      shouldSaveToKb: !!safeReview.shouldSaveToKb
    }
  };

  const requestPayload = {
    chatId: submitChatId,
    stream: false,
    detail: false,
    variables: {
      chatId: submitChatId,
      caseId: safeCaseId,
      appId,
      teacherComment: mergedPayload.teacherReviewDraft.teacherComment,
      revisedSuggestion: mergedPayload.teacherReviewDraft.revisedSuggestion,
      teacherReviewDraft: mergedPayload.teacherReviewDraft,
      caseCard: mergedPayload,
      payload: mergedPayload
    },
    messages: [
      {
        role: "system",
        content: "你是法师纠偏提交助手，返回 JSON 结果。"
      },
      {
        role: "user",
        content: JSON.stringify(
          {
            action: "submit_teacher_annotation",
            chatId: submitChatId,
            caseId: safeCaseId,
            teacherComment: mergedPayload.teacherReviewDraft.teacherComment,
            revisedSuggestion: mergedPayload.teacherReviewDraft.revisedSuggestion
          },
          null,
          2
        )
      }
    ]
  };

  try {
    const resp = await withHardTimeout(
      postJson(apiUrl, requestPayload, apiKey),
      FLOW_TIMEOUT_MS,
      `flow timeout after ${FLOW_TIMEOUT_MS}ms`
    );
    if (resp.statusCode < 200 || resp.statusCode >= 300) {
      return {
        ok: false,
        error: `submit request failed: ${resp.statusCode}`,
        detail: String(resp.body || "").slice(0, 400)
      };
    }

    return {
      ok: true,
      data: tryParseJson(resp.body)
    };
  } catch (error) {
    return {
      ok: false,
      error: error.message || "unknown error"
    };
  }
};
