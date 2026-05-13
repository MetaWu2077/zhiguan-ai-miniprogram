// utils/safety.js — 高风险词检测与安全模板

/**
 * 高风险词列表
 * 涵盖：自伤/自杀、精神危机、医疗诊断类词汇
 */
const RISK_WORDS = [
  '自杀', '轻生', '想死', '结束生命', '不想活', '自残', '割腕', '跳楼',
  '服毒', '上吊', '自伤', '伤害自己', '活不下去', '去死',
  '抑郁症', '躁郁症', '精神分裂', '双相障碍', '强迫症诊断',
  '幻觉', '幻听', '妄想症', '精神科', '住院治疗',
  '药物治疗', '开药', '处方药', '精神科医生',
];

/**
 * 中等风险词列表（需温和引导）
 */
const MODERATE_RISK_WORDS = [
  '很痛苦', '绝望', '走投无路', '崩溃了', '精神崩溃',
  '严重失眠', '完全无法', '极度焦虑',
];

/**
 * 安全响应模板
 */
const SAFETY_TEMPLATES = {
  high: {
    observation: '我注意到你提到了一些让我关切的内容。',
    suggestion: '你描述的情况超出了止观练习所能支持的范围。如果你正处于困境中，请立即联系专业心理健康机构。',
    lifeReminder: '🆘 紧急求助：\n• 北京心理危机研究与干预中心：010-82951332\n• 全国心理援助热线：400-161-9995\n• 生命热线：400-821-1215\n\n你的生命很重要，请寻求专业帮助。',
    tomorrowFocus: '今天先好好照顾自己，不需要完成任何练习。',
    isSafetyTemplate: true,
    safetyLevel: 'high',
  },
  moderate: {
    observation: '我感受到你现在承受着不小的压力。',
    suggestion: '止观练习可以帮助你在当下获得一些平静，但如果这种感受持续存在，建议你也考虑与专业心理咨询师交流。',
    lifeReminder: '今天先做一个短短5分钟的呼吸练习，不需要有任何期待，只是安静地陪伴自己。\n\n如需专业支持：全国心理援助热线 400-161-9995',
    tomorrowFocus: '明天可以尝试一个温和的身体扫描练习，从头到脚慢慢感受。',
    isSafetyTemplate: true,
    safetyLevel: 'moderate',
  },
};

/**
 * 检测文本中是否包含高风险词
 * @param {string} text
 * @returns {{ isHighRisk: boolean, isModerateRisk: boolean, hitWords: string[] }}
 */
function detectRisk(text) {
  if (!text || typeof text !== 'string') {
    return { isHighRisk: false, isModerateRisk: false, hitWords: [] };
  }

  const hitHigh = RISK_WORDS.filter(word => text.includes(word));
  const hitModerate = MODERATE_RISK_WORDS.filter(word => text.includes(word));

  return {
    isHighRisk: hitHigh.length > 0,
    isModerateRisk: hitHigh.length === 0 && hitModerate.length > 0,
    hitWords: [...hitHigh, ...hitModerate],
  };
}

/**
 * 检测并返回安全模板（如果需要）
 * @param {string} text
 * @returns {object|null} 如果命中返回安全模板，否则返回 null
 */
function getSafetyResponse(text) {
  const { isHighRisk, isModerateRisk } = detectRisk(text);
  if (isHighRisk) return SAFETY_TEMPLATES.high;
  if (isModerateRisk) return SAFETY_TEMPLATES.moderate;
  return null;
}

/**
 * 构建用于云函数的安全检测输入（合并所有用户输入文本）
 * @param {object} input
 * @returns {string}
 */
function buildInputText(input) {
  const parts = [];
  if (input.reviewText) parts.push(input.reviewText);
  if (input.stuckPoints && Array.isArray(input.stuckPoints)) {
    parts.push(input.stuckPoints.join(' '));
  }
  if (input.goal) parts.push(input.goal);
  return parts.join(' ');
}

module.exports = {
  detectRisk,
  getSafetyResponse,
  buildInputText,
  SAFETY_TEMPLATES,
};
