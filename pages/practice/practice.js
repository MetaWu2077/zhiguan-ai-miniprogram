// pages/practice/practice.js
const storage = require('../../utils/storage');
const content = require('../../utils/content');

Page({
  data: {
    script: {},
    scriptId: '',
    // 计时器
    elapsedSec: 0,
    timerDisplay: '00:00',
    isRunning: false,
    isFinished: false,
    // 引导词
    phaseIndex: 0,
    currentPhaseText: '',
    phaseElapsed: 0,
    // 动画
    breatheState: 'inhale',
    bgColor: '#f0f6f4',
  },

  _timer: null,
  _breatheTimer: null,
  _startTimestamp: 0,
  _pausedSec: 0,
  _preScore: null,

  onLoad(options) {
    const scriptId = options.scriptId || 'breath_basic';
    const script = content.getScript(scriptId);
    if (!script) {
      wx.showToast({ title: '练习内容未找到', icon: 'none' });
      wx.navigateBack();
      return;
    }

    // 读取练前评分（由 review 回传或从临时存储读）
    this._preScore = wx.getStorageSync('zg_pre_score') || {};

    this.setData({
      scriptId,
      script,
      currentPhaseText: script.intro || (script.phases[0] && script.phases[0].text) || '',
    });

    // 自动开始
    setTimeout(() => this._startTimer(), 800);
  },

  onUnload() {
    this._clearTimers();
  },

  _startTimer() {
    if (this._timer) return;
    this._startTimestamp = Date.now() - (this._pausedSec * 1000);
    this.setData({ isRunning: true });

    this._timer = setInterval(() => {
      const elapsed = Math.floor((Date.now() - this._startTimestamp) / 1000);
      this.setData({
        elapsedSec: elapsed,
        timerDisplay: this._formatTime(elapsed),
      });
      this._updatePhase(elapsed);
    }, 1000);

    this._startBreatheAnim();
  },

  _pauseTimer() {
    this._pausedSec = this.data.elapsedSec;
    clearInterval(this._timer);
    clearInterval(this._breatheTimer);
    this._timer = null;
    this._breatheTimer = null;
    this.setData({ isRunning: false });
  },

  _clearTimers() {
    clearInterval(this._timer);
    clearInterval(this._breatheTimer);
    this._timer = null;
    this._breatheTimer = null;
  },

  _startBreatheAnim() {
    let phase = 'inhale';
    this.setData({ breatheState: phase });
    this._breatheTimer = setInterval(() => {
      phase = phase === 'inhale' ? 'exhale' : 'inhale';
      this.setData({ breatheState: phase });
    }, 4000);
  },

  _updatePhase(elapsed) {
    const { script } = this.data;
    const phases = script.phases || [];
    let cumulative = 0;
    for (let i = 0; i < phases.length; i++) {
      cumulative += phases[i].duration;
      if (elapsed < cumulative) {
        if (this.data.phaseIndex !== i) {
          this.setData({ phaseIndex: i, currentPhaseText: phases[i].text });
        }
        return;
      }
    }
    // 所有阶段完成
    if (!this.data.isFinished) {
      this._onPracticeComplete();
    }
  },

  _onPracticeComplete() {
    this._clearTimers();
    this.setData({
      isRunning: false,
      isFinished: true,
      currentPhaseText: this.data.script.ending || '练习结束。',
    });
    wx.vibrateShort({ type: 'light' });
  },

  _formatTime(sec) {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  },

  onTogglePause() {
    if (this.data.isRunning) {
      this._pauseTimer();
    } else {
      this._startTimer();
    }
  },

  onFinish() {
    const { elapsedSec, scriptId, script } = this.data;
    // 保存临时练习数据供 review 使用
    wx.setStorageSync('zg_pending_record', {
      scriptId,
      scriptTitle: script.title,
      durationSec: elapsedSec,
      date: storage.getToday(),
    });
    this._clearTimers();
    wx.redirectTo({ url: '/pages/review/review' });
  },
});
