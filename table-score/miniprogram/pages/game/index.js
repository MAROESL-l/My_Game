const book = require('../../utils/book')
const rooms = require('../../utils/rooms')
const sheet = require('./sheet')
const brass = require('./brass')
const rates = require('./rates')

const toast = title => wx.showToast({ title, icon: 'none' })
const toTop = () => wx.pageScrollTo({ scrollTop: 0, duration: 180 })

Page({
  data: {
    room: null, rates: null, view: null, missing: false, error: '',
    brassSteps: [1, -1, 5, 10], skullSteps: [10, 20, -10, -20]
  },
  ...rates,
  onLoad(options) {
    this.id = options.id
    this.offset = 0
    this.details = false
  },
  onShow() {
    const game = book.getGame(this.id)
    if (!game) {
      this.setData({ missing: true })
      return
    }
    this.game = game
    sheet.init(game)
    if (game.sheet && this.open === undefined) this.open = game.sheet.rounds.length - 1
    wx.setNavigationBarTitle({ title: game.title || '记分台' })
    this.setData({ mode: game.mode, title: game.title, missing: false })
    this.render()
    if (this.unsubscribe) this.unsubscribe()
    this.unsubscribe = rooms.subscribe(room => {
      const mine = room && room.host && room.gameId === this.id
      const value = mine ? { code: room.code, status: room.status } : null
      if (JSON.stringify(value) !== JSON.stringify(this.data.room)) this.setData({ room: value })
    })
  },
  onHide() {
    if (this.unsubscribe) this.unsubscribe()
    this.unsubscribe = null
  },
  onUnload() { this.onHide() },
  render() {
    const g = this.game
    const view = g.mode === 'brass'
      ? brass.display(g, this.details)
      : sheet.build(g, book.gameTotals(g), this.open, this.offset)
    this.setData({
      players: g.players.slice(), progress: book.gameProgress(g), view, error: '',
      first: g.firstPlayer && g.firstPlayer.winner || ''
    })
  },
  save(message) {
    const saved = book.saveGame(this.game)
    this.render()
    if (saved !== false && message) toast(message)
  },
  home() { wx.reLaunch({ url: '/pages/home/index' }) },
  firstPlayer() { wx.navigateTo({ url: '/pages/first/index?id=' + encodeURIComponent(this.id) }) },
  openRoom() {
    const pages = getCurrentPages()
    const index = pages.map(p => p.route).lastIndexOf('pages/room/index')
    if (index >= 0) wx.navigateBack({ delta: pages.length - index - 1 })
    else wx.navigateTo({ url: '/pages/room/index' })
  },
  renameReceiver(e) { this.editName(Number(e.currentTarget.dataset.value)) },
  rename(e) { this.editName(Number(e.currentTarget.dataset.i)) },
  editName(i) {
    const g = this.game
    const original = g.players[i]
    wx.showModal({
      title: '修改玩家名字', editable: true, content: original, placeholderText: '输入玩家名字',
      confirmText: '保存', confirmColor: '#a03b59',
      success: res => {
        if (!res.confirm) return
        const name = (res.content || '').trim()
        if (name === original) return
        if (!name || name.length > 24) return toast('请输入 1 至 24 个字符')
        if (g.players.includes(name)) return toast('本局已有同名玩家')
        g.players[i] = name
        if (g.firstPlayer && g.firstPlayer.winner === original) g.firstPlayer.winner = name
        const favorites = book.getData().favorites
        if (!/^玩家\s*\d+$/.test(name) && !favorites.includes(name)) { favorites.push(name); book.persist() }
        this.save('玩家名字已更新')
      }
    })
  },
  panel(e) {
    this.game.sheet.panel = e.currentTarget.dataset.panel
    this.save()
  },
  toggle(e) {
    const i = Number(e.currentTarget.dataset.i)
    this.open = this.open === i ? -1 : i
    this.render()
  },
  pageHistory(e) {
    this.offset = Math.max(0, this.offset + Number(e.currentTarget.dataset.step))
    this.open = this.game.sheet.rounds.length - this.offset - 1
    this.render()
    toTop()
  },
  edit(e) {
    sheet.edit(this.game, Number(e.currentTarget.dataset.i))
    this.save()
    toTop()
  },
  cancelEdit() {
    sheet.stopEditing(this.game.sheet)
    this.save()
    toTop()
  },
  change(e) {
    const { action, i, value } = e.currentTarget.dataset
    try {
      sheet.change(this.game, action, Number(i), Number(value))
    } catch (err) {
      return toast(err.message)
    }
    this.save()
  },
  inputAmount(e) {
    const i = Number(e.currentTarget.dataset.i)
    const game = this.game
    let raw
    try {
      raw = sheet.setAmount(game, i, e.detail.value)
    } catch (err) {
      toast(err.message)
      const d = sheet.draftOf(game.sheet)
      return game.mode === 'custom' ? d.amounts[i] : sheet.at(d, i).amount
    }
    this.save()
    return raw
  },
  commit() { this.submit(false) },
  submit(settle) {
    const g = this.game
    const editing = g.sheet.editing
    let message
    try {
      message = sheet.commit(g, settle)
    } catch (err) {
      if (settle) {
        g.sheet.panel = 'entry'
        this.render()
      }
      this.setData({ error: err.message, issue: err.transfer == null ? null : err.transfer }, () => {
        if (err.transfer != null) wx.pageScrollTo({ selector: '#part-' + err.transfer, duration: 180 })
      })
      if (err.transfer == null) toast(err.message)
      return
    }
    if (!message) return
    if (!editing) this.offset = 0
    this.open = editing ? editing.index : g.sheet.rounds.length - 1
    this.save(message)
    toTop()
  },
  finish() {
    const game = this.game
    const dirty = sheet.pending(game)
    const confirm = () => wx.showModal({
      title: '结束这场对局？',
      content: dirty ? '本次尚未提交的分数将被舍弃。' : '结算后仍可以在明细中修改分数。',
      confirmText: dirty ? '舍弃结算' : '确认结算', confirmColor: '#a03b59',
      success: res => {
        if (!res.confirm) return
        sheet.finish(game)
        this.offset = 0
        this.open = game.sheet.rounds.length - 1
        this.save('对局已结算')
        toTop()
      }
    })
    if (!dirty) return confirm()
    wx.showActionSheet({
      itemList: ['保存本次得分并结算', '舍弃草稿并结算'],
      success: res => res.tapIndex === 0 ? this.submit(true) : confirm()
    })
  },
  toggleBrass() {
    this.details = !this.details
    this.render()
    toTop()
  },
  adjust(e) {
    const { seat, step } = e.currentTarget.dataset
    const state = this.game.brass
    const value = state.scores[seat] + Number(step)
    if (!Number.isSafeInteger(value)) return toast('分数超出可记录范围')
    state.scores[seat] = value
    this.save()
  },
  nextBrass() {
    brass.advance(this.game.brass)
    this.save('已进入第 ' + this.game.brass.round + ' 轮')
  },
  restartBrass() {
    wx.showModal({
      title: '重新开始？', content: '清空本局分数和明细，并随机排列新顺序。',
      confirmText: '确认重开', confirmColor: '#a03b59',
      success: res => {
        if (!res.confirm) return
        this.game.brass = brass.restart(this.game.brass)
        this.details = false
        this.save('已重新开始')
        toTop()
      }
    })
  }
})
