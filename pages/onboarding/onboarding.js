// pages/onboarding/onboarding.js
const storage = require('../../utils/storage');

Page({
  data: {
    step: 1,
    totalSteps: 4,
    form: {
      goal: '',
      experience: '',
      dailyMinutes: 0,
      baseline: {
        stress: 0,
        fatigue: 0,
        focus: 0,
        irritability: 0,
        drowsiness: 0,
      },
    },
    goalOptions: [
      { label: '减轻压力，更放松', value: '减压放松' },
      { label: '提升专注力，思维更清晰', value: '提升专注' },
      { label: '改善睡眠质量', value: '改善睡眠' },
      { label: '调节情绪，不易烦躁', value: '情绪调节' },
      { label: '纯粹好奇，想了解止观', value: '探索了解' },
      { label: '建立日常练习习惯', value: '建立习惯' },
    ],
    experienceOptions: [
      { label: '完全没有', value: 'none', sub: '第一次听说正念冥想' },
      { label: '很少', value: 'little', sub: '尝试过几次，没有坚持' },
      { label: '有一些', value: 'some', sub: '断断续续练习过几个月' },
      { label: '较有经验', value: 'experienced', sub: '有规律练习半年以上' },
    ],
    timeOptions: [
      { label: '5分钟以内', value: 5 },
      { label: '5-10分钟', value: 7 },
      { label: '10-15分钟', value: 12 },
      { label: '15分钟以上', value: 20 },
    ],
    scoreFields: [
      { key: 'stress', label: '压力' },
      { key: 'fatigue', label: '疲劳' },
      { key: 'focus', label: '专注' },
      { key: 'irritability', label: '烦躁' },
      { key: 'drowsiness', label: '昏沉' },
    ],
    canNext: false,
  },

  onLoad() {},

  onSelect(e) {
    const { field, value } = e.currentTarget.dataset;
    const form = { ...this.data.form, [field]: value };
    this.setData({ form });
    this._checkCanNext(form);
  },

  onScoreSelect(e) {
    const { field, score } = e.currentTarget.dataset;
    const baseline = { ...this.data.form.baseline, [field]: score };
    const form = { ...this.data.form, baseline };
    this.setData({ form });
    this._checkCanNext(form);
  },

  _checkCanNext(form) {
    const { step } = this.data;
    let canNext = false;
    if (step === 1) canNext = !!form.goal;
    else if (step === 2) canNext = !!form.experience;
    else if (step === 3) canNext = form.dailyMinutes > 0;
    else if (step === 4) {
      const b = form.baseline;
      canNext = b.stress > 0 && b.fatigue > 0 && b.focus > 0 && b.irritability > 0 && b.drowsiness > 0;
    }
    this.setData({ canNext });
  },

  onNext() {
    const { step, totalSteps, form } = this.data;
    if (!this.data.canNext) return;

    if (step < totalSteps) {
      this.setData({ step: step + 1 });
      this._checkCanNext(form);
    } else {
      // 保存用户画像
      storage.saveUserProfile({
        goal: form.goal,
        experience: form.experience,
        dailyMinutes: form.dailyMinutes,
        baseline: form.baseline,
        onboardedAt: Date.now(),
      });
      // 更新全局状态
      const app = getApp();
      app.globalData.hasOnboarded = true;
      // 跳转到今日页
      wx.switchTab({ url: '/pages/today/today' });
    }
  },

  onBack() {
    const { step } = this.data;
    if (step > 1) {
      this.setData({ step: step - 1, canNext: true });
    } else {
      wx.navigateBack();
    }
  },
});
