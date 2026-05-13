// utils/content.js — 练习内容、路径数据、默认模板

/**
 * 7天入门路径
 */
const PATH_7DAY = [
  {
    day: 1,
    title: '初识呼吸',
    desc: '学会把注意力轻柔地放在呼吸上，感受空气进出的感觉。',
    durationMin: 5,
    scriptId: 'breath_basic',
    tag: '止',
  },
  {
    day: 2,
    title: '数息安定',
    desc: '随呼吸默数1到10，训练注意力的稳定性。',
    durationMin: 7,
    scriptId: 'breath_counting',
    tag: '止',
  },
  {
    day: 3,
    title: '觉察飘散',
    desc: '注意心思何时离开呼吸，温和地引导回来，不批评自己。',
    durationMin: 7,
    scriptId: 'mind_wandering',
    tag: '观',
  },
  {
    day: 4,
    title: '身体扫描',
    desc: '从头到脚依次觉察身体各部位的感受，放松紧绷。',
    durationMin: 10,
    scriptId: 'body_scan',
    tag: '止',
  },
  {
    day: 5,
    title: '情绪观察',
    desc: '注意此刻有什么情绪，用好奇而非评判的眼光观察它。',
    durationMin: 8,
    scriptId: 'emotion_observe',
    tag: '观',
  },
  {
    day: 6,
    title: '止与观',
    desc: '先用呼吸安定，再开放地觉察当下所有的感受和想法。',
    durationMin: 10,
    scriptId: 'zhi_guan',
    tag: '止观',
  },
  {
    day: 7,
    title: '一周回顾',
    desc: '回顾这一周的练习，看看自己有什么变化和发现。',
    durationMin: 10,
    scriptId: 'week_review',
    tag: '观',
  },
];

/**
 * 21天基础路径（前7天与入门路径相同，8-21天为进阶）
 */
const PATH_21DAY = [
  ...PATH_7DAY,
  {
    day: 8,
    title: '开放觉察',
    desc: '不锁定任何对象，让觉知自然开放，观察什么在出现。',
    durationMin: 12,
    scriptId: 'open_awareness',
    tag: '观',
  },
  {
    day: 9,
    title: '声音观察',
    desc: '以声音作为觉察对象，练习不被声音带走，只是听。',
    durationMin: 10,
    scriptId: 'sound_awareness',
    tag: '观',
  },
  {
    day: 10,
    title: '想法如云',
    desc: '把想法想象成天空中的云，你是天空，看着云来云去。',
    durationMin: 12,
    scriptId: 'thoughts_as_clouds',
    tag: '观',
  },
  {
    day: 11,
    title: '慈悲静心',
    desc: '向自己和他人送出善意，练习慈悲心。',
    durationMin: 12,
    scriptId: 'loving_kindness',
    tag: '止',
  },
  {
    day: 12,
    title: '困难情绪',
    desc: '学会与困难的情绪在一起，不逃避，也不被淹没。',
    durationMin: 12,
    scriptId: 'difficult_emotions',
    tag: '观',
  },
  {
    day: 13,
    title: '行走止观',
    desc: '在行走中练习，觉察每一步的感受。',
    durationMin: 10,
    scriptId: 'walking_meditation',
    tag: '止观',
  },
  {
    day: 14,
    title: '两周反思',
    desc: '回顾两周变化，发现自己的进步和还需练习的方面。',
    durationMin: 12,
    scriptId: 'two_week_review',
    tag: '观',
  },
  {
    day: 15,
    title: '专注深化',
    desc: '延长单次专注时间，体验更深的止定状态。',
    durationMin: 15,
    scriptId: 'deep_focus',
    tag: '止',
  },
  {
    day: 16,
    title: '无评判',
    desc: '练习对所有出现的事物不加评判，只是觉察。',
    durationMin: 12,
    scriptId: 'non_judgment',
    tag: '观',
  },
  {
    day: 17,
    title: '放下控制',
    desc: '感受什么是放下——不去控制呼吸，不去追逐安静。',
    durationMin: 15,
    scriptId: 'letting_go',
    tag: '止观',
  },
  {
    day: 18,
    title: '当下全然',
    desc: '在日常活动中保持觉察，把止观带入生活。',
    durationMin: 12,
    scriptId: 'everyday_awareness',
    tag: '观',
  },
  {
    day: 19,
    title: '内在宁静',
    desc: '寻找在所有变化之下，始终存在的那份静。',
    durationMin: 15,
    scriptId: 'inner_stillness',
    tag: '止',
  },
  {
    day: 20,
    title: '整合练习',
    desc: '综合运用止和观的技巧，灵活应对当下的状态。',
    durationMin: 15,
    scriptId: 'integration',
    tag: '止观',
  },
  {
    day: 21,
    title: '21天庆贺',
    desc: '恭喜完成21天！回顾整个旅程，为自己的坚持喝彩。',
    durationMin: 15,
    scriptId: 'day21_celebration',
    tag: '止观',
  },
];

/**
 * 练习脚本（引导词）
 * 每个脚本分多个阶段（phases），适合分段朗读/展示
 */
const PRACTICE_SCRIPTS = {
  breath_basic: {
    id: 'breath_basic',
    title: '初识呼吸',
    durationMin: 5,
    intro: '找一个舒适的坐姿，让身体自然安放。轻轻闭上眼睛，或者目光柔和地落在前方一点。',
    phases: [
      {
        duration: 30,
        text: '先做几次深呼吸，让身体知道：现在是练习时间了。',
      },
      {
        duration: 60,
        text: '把注意力轻轻放在呼吸上。感受空气从鼻腔流入，腹部随之起伏，再缓缓呼出。\n\n不需要控制呼吸，只是观察它自然发生。',
      },
      {
        duration: 120,
        text: '继续跟随呼吸。\n\n如果心思溜走了，没关系——轻轻把它带回来。\n每一次带回来，都是一次练习。',
      },
      {
        duration: 60,
        text: '还剩一分钟。继续安住在呼吸中，感受每一次呼吸带来的细微感觉。',
      },
      {
        duration: 30,
        text: '慢慢准备结束。深吸一口气，轻轻呼出。活动一下手指，缓缓睁开眼睛。',
      },
    ],
    ending: '很好。你完成了今天的练习。',
  },

  breath_counting: {
    id: 'breath_counting',
    title: '数息安定',
    durationMin: 7,
    intro: '坐好，闭眼，让身体安静下来。',
    phases: [
      {
        duration: 30,
        text: '调整一下坐姿，感受座椅支撑着你的身体。',
      },
      {
        duration: 90,
        text: '把注意力放在呼吸上。\n\n每次呼出时，在心里默数：一……二……三……\n数到十，再从一开始。\n\n如果数错了或者忘记数到哪里了，温和地从一重新开始。',
      },
      {
        duration: 150,
        text: '继续数息……\n\n吸气，呼气——一。\n吸气，呼气——二。\n\n让数字像锚一样，把注意力稳稳固定在呼吸上。',
      },
      {
        duration: 60,
        text: '还剩最后一分钟。\n保持数息，感受心的慢慢安定。',
      },
      {
        duration: 30,
        text: '放下数字，只是感受呼吸。\n深吸一口气……轻轻呼出。\n缓缓睁开眼睛。',
      },
    ],
    ending: '练习结束。数息法可以随时用来安定心神。',
  },

  body_scan: {
    id: 'body_scan',
    title: '身体扫描',
    durationMin: 10,
    intro: '坐好或者平躺，闭上眼睛，让全身放松。',
    phases: [
      {
        duration: 30,
        text: '先做三次深呼吸，每次呼气时想象身体在沉降、放松。',
      },
      {
        duration: 90,
        text: '把注意力带到头顶。感受那里的感觉——温度、紧绷还是放松，不需要改变什么，只是觉察。\n\n慢慢移向额头、眉心、眼睛……感受眼睛周围的肌肉。',
      },
      {
        duration: 90,
        text: '继续向下——颈部、肩膀。\n\n很多人的压力积累在肩膀里。只需觉察，如果愿意，可以轻轻地呼出那份紧绷。',
      },
      {
        duration: 90,
        text: '来到胸口和腹部。\n\n感受胸腔随呼吸的起伏，感受腹部的温暖。',
      },
      {
        duration: 90,
        text: '移向手臂、手掌、指尖。\n\n然后是背部、腰部……',
      },
      {
        duration: 90,
        text: '来到腿部——大腿、膝盖、小腿、脚踝、脚底、脚趾。\n\n感受整个身体从头到脚。',
      },
      {
        duration: 30,
        text: '现在，让觉察扩展到整个身体。\n感受身体作为一个整体安静地在这里。\n\n慢慢活动，缓缓睁开眼睛。',
      },
    ],
    ending: '身体扫描结束。你可以随时用这个方法放松身体。',
  },

  emotion_observe: {
    id: 'emotion_observe',
    title: '情绪观察',
    durationMin: 8,
    intro: '坐好，闭眼，先用几次呼吸安定下来。',
    phases: [
      {
        duration: 60,
        text: '先用呼吸安定心神，数五次呼吸。',
      },
      {
        duration: 120,
        text: '现在，问问自己：此刻有什么情绪在这里？\n\n不用命名它，只是感受身体里有什么感觉——胸口有压迫感吗？肚子有些什么？喉咙呢？',
      },
      {
        duration: 120,
        text: '带着好奇心看这个情绪。\n\n它在身体哪个位置？有多大？什么颜色？什么质地？\n\n你不必喜欢它，只是用好奇的眼光看着它。',
      },
      {
        duration: 120,
        text: '继续陪伴这个情绪。\n\n它有没有在变化？有没有变小、变淡，或者只是在那里？',
      },
      {
        duration: 60,
        text: '感谢这个情绪带给你的信息。\n慢慢回到呼吸，深吸一口，缓缓呼出。\n轻轻睁开眼睛。',
      },
    ],
    ending: '情绪不是敌人，它在告诉你一些事情。',
  },

  zhi_guan: {
    id: 'zhi_guan',
    title: '止与观',
    durationMin: 10,
    intro: '找一个舒适的坐姿，闭上眼睛。',
    phases: [
      {
        duration: 60,
        text: '先用三分钟的数息法让心安定下来。\n\n随呼吸默数，吸气，呼气——一……',
      },
      {
        duration: 120,
        text: '继续数息，让心越来越稳……\n\n每当心思飘走，温和地把它带回到数字上。',
      },
      {
        duration: 60,
        text: '放下数字。\n\n现在，开放地觉察此刻发生的一切——声音、身体感觉、想法……像站在河边看水流，不跳进去，只是看。',
      },
      {
        duration: 120,
        text: '让觉知保持开放。\n\n无论什么出现——想法、感受、声音——都让它自然来去。\n你是那个觉察，而不是被觉察的事物。',
      },
      {
        duration: 120,
        text: '止与观同在。\n\n心是稳定的，同时又是开放的。\n这就是止观的本质。',
      },
      {
        duration: 30,
        text: '慢慢收摄，回到呼吸。\n深吸一口气，轻轻呼出。\n缓缓睁开眼睛。',
      },
    ],
    ending: '止观合一，这是今日的练习。',
  },

  week_review: {
    id: 'week_review',
    title: '一周回顾',
    durationMin: 10,
    intro: '找一个安静的地方坐下，闭上眼睛，调整呼吸。',
    phases: [
      {
        duration: 60,
        text: '先用呼吸安定。感受坐在这里的自己。',
      },
      {
        duration: 120,
        text: '回想这一周的练习。\n\n哪一天最顺畅？哪一天最难以专注？\n只是回想，不评判。',
      },
      {
        duration: 120,
        text: '这一周里，你注意到自己有什么变化吗？\n\n也许是一个小小的不同——对某件事的反应，睡前的状态，某个习惯性的想法……',
      },
      {
        duration: 120,
        text: '有什么是你想继续练习的？\n有什么让你感到困难？\n\n带着善意地看待这一周的自己。',
      },
      {
        duration: 60,
        text: '默默感谢自己这一周的坚持。\n无论多少，都是珍贵的。\n\n深呼吸，缓缓睁眼。',
      },
    ],
    ending: '一周完成。你的观察力和专注力正在慢慢成长。',
  },
};

// 为没有详细脚本的路径添加简单默认脚本
const _defaultScript = (item) => ({
  id: item.scriptId,
  title: item.title,
  durationMin: item.durationMin,
  intro: item.desc,
  phases: [
    { duration: 30, text: '坐好，闭上眼睛，调整呼吸。' },
    { duration: (item.durationMin * 60) - 60, text: item.desc + '\n\n保持觉察，随顺呼吸。' },
    { duration: 30, text: '慢慢回来，深呼吸，缓缓睁眼。' },
  ],
  ending: `${item.title}练习结束。`,
});

// 补全其他路径的默认脚本
PATH_21DAY.forEach(item => {
  if (!PRACTICE_SCRIPTS[item.scriptId]) {
    PRACTICE_SCRIPTS[item.scriptId] = _defaultScript(item);
  }
});

/**
 * 根据ID获取练习脚本
 * @param {string} scriptId
 * @returns {object|null}
 */
function getScript(scriptId) {
  return PRACTICE_SCRIPTS[scriptId] || null;
}

/**
 * 根据用户日可用时间获取推荐脚本ID
 * @param {number} minutes
 */
function getRecommendedScriptId(minutes) {
  if (minutes <= 5) return 'breath_basic';
  if (minutes <= 7) return 'breath_counting';
  if (minutes <= 10) return 'body_scan';
  return 'zhi_guan';
}

/**
 * 获取今日推荐练习（根据用户进度）
 * @param {number} totalDays 用户已练习总天数
 * @param {number} dailyMinutes 每日可用分钟
 */
function getTodayRecommendedScript(totalDays, dailyMinutes) {
  const pathDay = Math.min(totalDays + 1, 21);
  const pathItem = PATH_21DAY[pathDay - 1] || PATH_21DAY[0];
  return PRACTICE_SCRIPTS[pathItem.scriptId] || PRACTICE_SCRIPTS[getRecommendedScriptId(dailyMinutes)];
}

/**
 * 默认AI建议模板（当AI不可用时使用）
 */
const DEFAULT_SUGGESTIONS = [
  {
    observation: '你今天完成了练习，这本身就是一件值得肯定的事。',
    suggestion: '继续保持规律的练习节奏。每天固定的时间和地点，有助于形成习惯。',
    lifeReminder: '今天可以在吃饭前做一次三次深呼吸，在这个小小的停顿里感受当下。',
    tomorrowFocus: '明天的练习，可以特别注意自己的呼吸节奏，感受它和今天有什么不同。',
  },
  {
    observation: '觉察到心思飘散是练习进步的标志——你开始"看见"自己的心了。',
    suggestion: '当心思飘走时，每次温和地带回来，不批评自己——这个"带回来"的动作，就是止观的核心。',
    lifeReminder: '在等待（等电梯、等红灯）时，试着感受脚踩在地上的感觉，让这成为生活中的微练习。',
    tomorrowFocus: '明天练习时，注意呼吸最清晰的地方是鼻端还是腹部，找到你最容易感受到呼吸的位置。',
  },
  {
    observation: '今天的状态已如实记录。每一次真实的觉察都有价值。',
    suggestion: '练习不追求感觉"好"，而是培养与当下的诚实接触。即使今天状态不理想，坐下来本身就是练习。',
    lifeReminder: '今晚睡前，试着进行五分钟的身体扫描，帮助身体放松进入睡眠。',
    tomorrowFocus: '明天可以用"数息"的方式开始练习——随每次呼气默数1到10，反复进行。',
  },
];

/**
 * 获取随机默认建议
 */
function getDefaultSuggestion() {
  const idx = Math.floor(Math.random() * DEFAULT_SUGGESTIONS.length);
  return DEFAULT_SUGGESTIONS[idx];
}

/**
 * 卡点选项列表
 */
const STUCK_POINT_OPTIONS = [
  '心思不断飘散',
  '昏沉想睡觉',
  '身体不舒适',
  '时间感觉很长',
  '情绪波动大',
  '对练习有抵触',
  '脑中想法很多',
  '找不到感觉',
  '容易烦躁',
  '外界干扰',
];

/**
 * 体验选项（练后状态）
 */
const POST_STATE_OPTIONS = [
  { key: 'calm', label: '平静' },
  { key: 'clear', label: '清明' },
  { key: 'tired', label: '疲倦' },
  { key: 'restless', label: '烦躁' },
  { key: 'sleepy', label: '昏沉' },
  { key: 'relaxed', label: '放松' },
  { key: 'neutral', label: '平常' },
  { key: 'distracted', label: '散漫' },
];

module.exports = {
  PATH_7DAY,
  PATH_21DAY,
  PRACTICE_SCRIPTS,
  getScript,
  getRecommendedScriptId,
  getTodayRecommendedScript,
  getDefaultSuggestion,
  DEFAULT_SUGGESTIONS,
  STUCK_POINT_OPTIONS,
  POST_STATE_OPTIONS,
};
