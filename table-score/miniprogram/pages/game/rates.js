const patterns = require('../../utils/rules/mahjong-patterns')
const account = require('../../utils/account')
const key = 'tongzhuo.mahjong.jipinghu.rates.v1'
const groups = ['全部', '基础', '花色', '字牌', '特殊']
const defaults = patterns.map(p => String(p.rate))

function hand(groups) {
  const tiles = []
  for (const group of groups) {
    const suit = group.slice(-1)
    group.slice(0, -1).split('').forEach((n, index) => {
      const glyph = suit === 'z' ? '东南西北中發白'[n - 1] : '一二三四五六七八九'[n - 1]
      tiles.push({ glyph, suit, unit: { m: '万', s: '条', p: '筒' }[suit] || '', start: index === 0 })
    })
  }
  return tiles
}

function read() {
  let saved
  try { saved = wx.getStorageSync(account.key(key)) } catch (_) {}
  return patterns.map(p => {
    const custom = saved && saved[p.name]
    return { ...p, hand: hand(p.tiles), value: Number.isFinite(custom) && custom > 0 ? custom : p.rate }
  })
}

module.exports = {
  showRates() {
    const patterns = read()
    this.setData({
      rates: { patterns, groups, group: '全部', edit: false, help: false, custom: patterns.some(p => p.value !== p.rate) }
    })
  },
  closeRates() { this.setData({ rates: null }) },
  filterRates(e) { this.setData({ 'rates.group': e.currentTarget.dataset.group }) },
  toggleHelp() { this.setData({ 'rates.help': !this.data.rates.help }) },
  editRates() {
    this.setData({ 'rates.edit': true, 'rates.values': this.data.rates.patterns.map(p => String(p.value)) })
  },
  setRate(e) { this.setData({ ['rates.values[' + e.currentTarget.dataset.i + ']']: e.detail.value }) },
  resetRates() { this.setData({ 'rates.values': defaults.slice() }) },
  cancelRates() { this.setData({ 'rates.edit': false }) },
  saveRates() {
    const next = {}
    for (const [i, p] of patterns.entries()) {
      const value = Number(this.data.rates.values[i])
      if (!Number.isFinite(value) || value <= 0) {
        wx.showToast({ title: p.name + '的倍率需大于 0', icon: 'none' })
        return
      }
      next[p.name] = value
    }
    try {
      wx.setStorageSync(account.key(key), next)
    } catch (_) {
      wx.showToast({ title: '保存失败，请检查本机存储空间', icon: 'none' })
      return
    }
    this.showRates()
    wx.showToast({ title: '倍率已保存', icon: 'success' })
  }
}
