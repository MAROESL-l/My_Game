const rooms = require('../../utils/rooms')
const model = require('./model')
const { validateRoles } = require('../../utils/rules/identity-rules')
const roomPage = '/pages/room/index'
const cover = { secrets: null, hand: [], rolling: false }
let soloHand = []

function message(title) {
  wx.showToast({ title, icon: 'none' })
}

function confirm(content) {
  return new Promise(resolve => wx.showModal({
    title: '同桌派对', content, confirmColor: '#d6456b',
    success: res => resolve(res.confirm), fail: () => resolve(false)
  }))
}

Page({
  data: {
    solo: false, rolled: false, host: true, code: '', name: '', error: '', busy: false,
    room: null, editing: false, inviting: false, rulesOpen: false, mismatch: '',
    numbers: [5, 6, 7, 8, 9, 10],
    modes: [
      { mode: 'mahjong', label: '麻将' }, { mode: 'skull', label: '骷髅王' },
      { mode: 'custom', label: '通用积分' }, { mode: 'brass', label: '伯明翰' }
    ],
    ...cover,
    ...model.entry('')
  },

  onLoad(query) {
    const mode = rooms.isMode(query.mode) ? query.mode : ''
    const code = rooms.isCode(query.code) ? query.code : ''
    const solo = mode === 'dice' && query.solo === '1'
    this.intent = { code, mode }
    this.setData({
      ...model.entry(mode), code, solo, rolled: soloHand.length > 0,
      host: !code && query.action !== 'join' && query.action !== 'scan'
    })
    this.setTitle(solo ? '单人骰盅' : this.data.title)
    if (query.action === 'scan') this.scan()
  },

  setTitle(title) {
    if (title === this.lastTitle) return
    this.lastTitle = title
    wx.setNavigationBarTitle({ title })
  },

  onShow() {
    this.visible = true
    if (!this.data.solo) {
      if (this.unsubscribe) this.unsubscribe()
      this.unsubscribe = rooms.subscribe((room, state) => this.render(room, state))
    }
  },

  onHide() {
    this.visible = false
    if (this.unsubscribe) this.unsubscribe()
    this.unsubscribe = null
    this.game = null
    this.version = -1
    clearTimeout(this.timer)
    this.setData({ ...cover, inviting: false })
  },

  onUnload() {
    this.visible = false
    if (this.unsubscribe) this.unsubscribe()
    this.game = null
    clearTimeout(this.timer)
  },

  render(room, state) {
    if (!room) {
      if (!this.data.room) return
      const { code, mode } = this.intent
      this.game = null
      this.version = -1
      this.setData({
        ...model.entry(mode), ...cover, room: null, board: null, table: null,
        people: [], lineup: [], phase: '', inviting: false, editing: false,
        mismatch: '', host: !code, code, error: ''
      })
      this.setTitle(this.data.title)
      return
    }
    const invited = this.intent.code
    const mismatch = invited && invited !== room.code ? invited : ''
    const banner = model.banner(room.mode)
    this.setTitle(banner.title)
    if (this.data.room && this.data.room.code === room.code && this.version === state.version && this.game === state.game) {
      this.setData({ room, mismatch })
      return
    }
    const { game } = state
    const old = this.game
    const changedRoles = old && game && JSON.stringify(old.roles) !== JSON.stringify(game.roles)
    if (changedRoles && !room.host) message('身份设置已更新，请重新准备')
    const changedPhase = !old || !game || old.phase !== game.phase || old.round !== game.round
    const patch = { room, mismatch, ...banner, ...model.view(room, state) }
    if (this.version !== state.version || changedPhase) Object.assign(patch, cover)
    if (changedPhase || changedRoles) patch.editing = false
    if (game && game.phase !== 'lobby') patch.inviting = false
    this.game = game
    this.version = state.version
    this.setData(patch)
  },

  async perform(operation) {
    if (this.data.busy) return
    this.setData({ busy: true, error: '' })
    try { await operation() }
    catch (error) {
      if (!this.visible) return
      if (this.data.room && !this.data.editing) message(error.message)
      else this.setData({ error: error.message })
    } finally {
      this.setData({ busy: false })
    }
  },

  setHost(event) {
    this.setData({ host: event.currentTarget.dataset.tab === 'create', error: '' })
  },

  type(event) {
    this.setData({ [event.currentTarget.dataset.field]: event.detail.value, error: '' })
  },

  scan() {
    rooms.scan(({ code, mode = '' }) => {
      const current = this.data.mode
      const target = mode || current
      this.intent = { code, mode: target }
      this.setData({ ...model.entry(target), code, host: false, error: '' })
      this.setTitle(this.data.title)
    })
  },

  setCapacity(event) {
    const { mode, capacity } = this.data
    const { number, step } = event.currentTarget.dataset
    const n = number ? Number(number) : Math.max(2, Math.min(10, capacity + Number(step)))
    this.setData({ capacity: n, preview: model.distribution(mode, n) })
  },

  editRoles() {
    if (!this.game) return
    const { roles, capacity } = this.game
    this.setData({ draft: model.roleDraft(capacity, roles.map(row => ({ ...row }))), editing: true, error: '' })
  },

  cancelEdit() {
    this.setData({ editing: false, error: '' })
  },

  changeRole(event) {
    const { action, index, step } = event.currentTarget.dataset
    let { capacity, roles } = this.data.draft
    roles = roles.slice()
    if (action === 'capacity') capacity = Math.min(32, Math.max(2, capacity + Number(step)))
    else if (action === 'remove' && roles.length > 1) roles.splice(index, 1)
    else if (action === 'add' && roles.length < 32) roles.push({ name: '', count: 1 })
    else if (action === 'count') {
      roles[index] = { ...roles[index], count: Math.min(32, Math.max(1, roles[index].count + Number(step))) }
    } else if (action === 'name') roles[index] = { ...roles[index], name: event.detail.value }
    this.setData({ draft: model.roleDraft(capacity, roles), error: '' })
  },

  connect() {
    const { host, code, mode, name, draft, capacity } = this.data
    this.perform(async () => {
      const fields = { host, name, code, mode, capacity }
      if (host && mode === 'roles') {
        fields.capacity = draft.capacity
        fields.roles = validateRoles(draft.capacity, draft.roles)
      }
      await rooms.connect(fields)
      this.intent = { mode, code: '' }
      this.setData({ code: '' })
    })
  },

  chooseScore(event) {
    const { room } = this.data
    if (!room || !room.host || room.mode || room.gameId) return
    wx.navigateTo({ url: '/pages/setup/index?mode=' + event.currentTarget.dataset.mode + '&room=' + room.code })
  },

  openGame() {
    const { gameId } = this.data.room
    if (!require('../../utils/book').getGame(gameId)) return message('本机找不到原对局，请重新开房')
    wx.navigateTo({ url: '/pages/game/index?id=' + encodeURIComponent(gameId) })
  },

  exit() {
    const { room, phase } = this.data
    if (!room) return
    const text = room.host ? (room.mode ? '关闭房间会结束本局，所有人将退出。' : '关闭房间会让大家退出，记分记录保留在本机。')
      : room.mode && phase !== 'lobby' ? '退出会结束本局，所有人将返回大厅。' : '确定退出当前房间？'
    this.perform(async () => {
      if (await confirm(text)) await rooms.exit()
    })
  },

  act(event) {
    const { action, name } = event.currentTarget.dataset
    const { game, version } = this
    if (!game) return
    const { table, draft, ready } = this.data
    this.perform(async () => {
      const payload = { action, round: game.round, version }
      if (action === 'remove') {
        if (!await confirm('将「' + name + '」移出房间？')) return
        payload.target = name
      }
      if (action === 'reset' && !await confirm('结束本局，返回大厅重新准备？')) return
      if (action === 'ready') payload.ready = !ready
      if (action === 'configure') {
        payload.capacity = draft.capacity
        payload.roles = validateRoles(draft.capacity, draft.roles)
      }
      if (action === 'bid') {
        payload.count = table.bid.count
        payload.face = table.bid.face
      }
      if (version !== this.version) return message('房间已更新，请重新确认')
      await rooms.act(payload)
      this.setData({ ...cover, editing: false })
    })
  },

  showRole() {
    if (!this.game || this.game.phase !== 'dealt') return
    const { role, gesture, target } = this.game
    this.setData({ secrets: { role, gesture: gesture || '', target: target || '' } })
  },

  hideRole() { this.setData(cover) },

  pickFace(event) {
    const { count, minimum } = this.data.table.bid
    const face = Number(event.currentTarget.dataset.face)
    this.setData({ 'table.bid': model.bid(this.game, face, count === minimum ? 0 : count) })
  },

  changeCount(event) {
    const { face, count } = this.data.table.bid
    this.setData({ 'table.bid': model.bid(this.game, face, count + Number(event.currentTarget.dataset.step)) })
  },

  peek() {
    if (this.data.rolling) return
    if (this.data.solo && !soloHand.length) return this.roll()
    const dice = this.data.solo ? soloHand : this.game && this.game.hand
    if (dice) this.setData({ hand: this.data.hand.length ? [] : dice.map(model.die) })
  },

  solo() {
    wx.navigateTo({ url: roomPage + '?mode=dice&solo=1' })
  },

  roll() {
    if (this.data.rolling) return
    soloHand = Array.from({ length: 5 }, () => 1 + Math.floor(Math.random() * 6))
    this.setData({ rolling: true, rolled: true, hand: [] })
    this.timer = setTimeout(() => this.setData({ rolling: false }), 600)
  },

  toggleRules() { this.setData({ rulesOpen: !this.data.rulesOpen }) },

  copy() {
    wx.setClipboardData({ data: this.data.room.code })
  },

  invite() {
    const { room, inviting } = this.data
    this.setData({ inviting: !inviting }, () => {
      if (!this.data.inviting) return
      wx.createSelectorQuery().in(this).select('#inviteQR').fields({ node: true }).exec(rect => {
        if (rect[0] && rect[0].node) model.drawInvitation(rect[0].node, room)
      })
    })
  },

  onShareAppMessage() {
    // Always use a static image so the share card cannot capture a secret role or dice.
    const { room, mode, solo, title, art } = this.data
    if (room && !solo) {
      return { title: '同桌派对 · 邀请你加入' + title + ' ' + room.code,
        path: rooms.roomPath(room.code, room.mode), imageUrl: art }
    }
    return { title: '同桌派对 · ' + title,
      path: roomPage + (mode ? '?mode=' + mode : '') + (solo ? '&solo=1' : ''), imageUrl: art }
  },

  home() {
    wx.reLaunch({ url: '/pages/home/index' })
  }
})
