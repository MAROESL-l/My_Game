const account = require('../../utils/account');
const {toast} = require('../../utils/ui');
const {
  crystalColors, crystalHundreds, crystalSteps, crystalTrack, maxCrystals, createPool, updatePool, stealInfo
} = require('../../utils/rules/seasons-rules');

Page({
  data:{
    colors:crystalColors, hundreds:crystalHundreds, steps:crystalSteps,
    track:crystalTrack.map((value, index) => ({index, value})),
    limit:maxCrystals, selected:0, scores:crystalColors.map(() => 0), units:{}, bases:{}
  },
  onLoad() {
    this.storageKey = account.key('tongzhuo.seasons.pool.v1');
    let saved;
    try { saved = wx.getStorageSync(this.storageKey); }
    catch (_) {
      this.storageKey = '';
      toast('读取失败，本次水晶数仅在当前页面保留');
    }
    this.pool = createPool(saved);
    this.render();
  },
  render() {
    const {selected, scores, history} = this.pool;
    const units = {}, bases = {};
    scores.forEach((score, index) => {
      const n = score % 100, base = score - n;
      if (!units[n]) units[n] = [];
      if (!bases[base]) bases[base] = [];
      units[n].push(crystalColors[index].id);
      bases[base].push(crystalColors[index].id);
    });
    const unit = scores[selected] % 100;
    this.setData({selected, scores, units, bases, unit, base:scores[selected] - unit, steal:stealInfo(this.pool),
      canUndo:history.length > 0, canClear:history.length > 0 || scores.some(Boolean)});
  },
  change(e) {
    const {action, value} = e.currentTarget.dataset;
    this.apply(action, value);
  },
  apply(action, value) {
    const next = updatePool(this.pool, action, value);
    if (next === this.pool) return;
    this.pool = next;
    this.render();
    if (!this.storageKey) return;
    try { wx.setStorageSync(this.storageKey, next); }
    catch (_) { toast('水晶数未保存，请检查本机存储空间'); }
  },
  reset() {
    wx.showModal({
      title:'清空水晶池？', content:'所有颜色的水晶数将归零，清空后无法撤销。',
      confirmText:'确认清空', confirmColor:'#a03b59',
      success:res => { if (res.confirm) this.apply('reset'); }
    });
  }
});
