// A single session and a single long poll are shared by the scorer and the room page.
// Leave the member token in the service. Neither page data nor invitations need it.
const { apiBase } = require('./config')
const account = require('./account')
const { roomModes } = require('./rules/room-modes')
const base = apiBase.replace(/\/+$/, '')
const roomKey = () => account.key('tongzhuo.room.v1')
const isCode = value => typeof value === 'string' && /^[1-9]\d{5}$/.test(value)
const isMode = mode => typeof mode === 'string' && Object.prototype.hasOwnProperty.call(roomModes, mode)

let session = null
let state = emptyState()
let active = false
let task = null
let retry = null
let pending = null
let connecting = false
let attempt = null
let leaving = false
const subscribers = new Set()

function emptyState() {
  return { version: -1, status: '连接中', names: [], game: null, board: null }
}

function getRoom() {
  if (!session) return null
  const { code, name, host, mode, gameId } = session
  return { code, name, host, mode, gameId, status: state.status }
}

function notify() {
  subscribers.forEach(fn => fn(getRoom(), state))
}

function subscribe(fn) {
  subscribers.add(fn)
  fn(getRoom(), state)
  return () => subscribers.delete(fn)
}

function restore() {
  try {
    const saved = wx.getStorageSync(roomKey())
    if (saved && saved.base === base && isCode(saved.code) && /^[a-f0-9]{64}$/.test(saved.token)
      && typeof saved.name === 'string' && (!saved.mode || isMode(saved.mode))) session = saved
  } catch (_) { /* Local storage will be checked before creating a new room. */ }
}

function newToken() {
  return new Promise((resolve, reject) => {
    const fail = () => reject(new Error('无法取得安全随机数，请升级微信后再试'))
    if (typeof wx.getRandomValues !== 'function') return fail()
    wx.getRandomValues({
      length: 32,
      success({ randomValues }) {
        if (!randomValues || randomValues.byteLength !== 32) return fail()
        resolve(Array.from(new Uint8Array(randomValues), n => ('0' + n.toString(16)).slice(-2)).join(''))
      },
      fail
    })
  })
}

function request(data, handle) {
  return new Promise((resolve, reject) => {
    const fail = () => reject(new Error('连接失败，请检查网络和房间服务'))
    const requestTask = wx.request({
      url: base + '/api/room',
      method: 'POST',
      header: { 'Content-Type': 'application/json' },
      data,
      timeout: data.action === 'watch' ? 30000 : 12000,
      success({ statusCode, data: result }) {
        if (statusCode === 200 && result && typeof result === 'object') return resolve(result)
        const message = (result && result.error) || '房间服务暂不可用'
        reject(Object.assign(new Error(message), { status: statusCode }))
      },
      fail
    })
    if (handle) handle.request = requestTask
  })
}

function cancel() {
  clearTimeout(retry)
  const old = task
  task = null
  if (old && old.request) old.request.abort()
}

function reset(message) {
  cancel()
  session = pending = null
  state = emptyState()
  try { wx.removeStorageSync(roomKey()) } catch (_) { /* A stale room is rejected by watch. */ }
  notify()
  if (message) wx.showToast({ title: message, icon: 'none' })
}

function schedule(delay = 0) {
  clearTimeout(retry)
  if (active && session && !task && !leaving) retry = setTimeout(sync, delay)
}

async function sync() {
  if (!active || task || !session || leaving) return
  const outgoing = state.version >= 0 && pending
  const handle = { writing: !!outgoing }
  task = handle
  const { code, token, mode } = session
  let delay = 0
  try {
    const data = { code, token, version: state.version, action: outgoing ? 'publish' : 'watch' }
    if (outgoing) data.board = outgoing
    const result = await request(data, handle)
    if (task !== handle) return
    if (!Number.isInteger(result.version)) throw new Error('房间服务返回异常')
    if (outgoing) {
      state.board = outgoing
      if (pending === outgoing) pending = null
    } else {
      if (!Array.isArray(result.names)) throw new Error('房间成员列表异常')
      state.names = result.names
      state.game = mode ? result[mode] : null
      if ('board' in result) state.board = result.board
      if (result.host !== session.host) {
        session.host = !!result.host
        if (!session.host) pending = null
      }
    }
    state.version = result.version
    state.status = pending ? '同步中' : '已连接'
  } catch (error) {
    if (task !== handle) return
    if (error.status === 410) return reset(error.message)
    if (error.status === 409) {
      state.version = -1
      state.status = '重新同步中'
    } else {
      state.status = error.status === 413 ? '记录过长，暂停同步' : '正在重连'
      delay = error.status === 413 ? 60000 : 3000
    }
  } finally {
    if (task === handle) {
      task = null
      schedule(delay)
      notify()
    }
  }
}

// Only committed public rows may cross the network. Never spread a book or a draft.
function scoreboard(game, hostName) {
  const { gameTotals, gameProgress } = require('./book')
  const rows = game.brass ? game.brass.rounds.concat(game.brass) : (game.sheet && game.sheet.rounds) || []
  const totals = game.brass
    ? game.players.map((_, i) => rows.reduce((sum, row) => sum + row.scores[i], 0))
    : gameTotals(game)
  return {
    title: game.title, progress: gameProgress(game), finished: game.status === 'finished',
    players: game.skullScoring === 'solo' && game.players[0] === '我' ? [hostName] : game.players.slice(),
    unit: game.mode === 'mahjong' ? '局' : game.mode === 'custom' ? '笔' : '轮',
    first: game.firstPlayer && game.firstPlayer.winner || '',
    totals: totals.slice(), rounds: rows.map(row => row.scores.slice())
  }
}

function publish(game) {
  if (!session || !session.host || session.mode || !session.gameId) return
  if (!game) game = require('./book').getGame(session.gameId)
  if (!game || session.gameId !== game.id) return
  const next = scoreboard(game, session.name)
  if (JSON.stringify(next) === JSON.stringify(pending || state.board)) return
  pending = next
  state.status = '同步中'
  // Never cancel a write in flight. Let it finish, then submit the newest snapshot.
  if (task && !task.writing) cancel()
  schedule(120)
  notify()
}

function attach(gameId) {
  if (!session || !session.host || session.mode || session.gameId || !gameId) return false
  const updated = Object.assign({}, session, { gameId })
  wx.setStorageSync(roomKey(), updated)
  session = updated
  publish()
  return true
}

function onHide() {
  active = false
  cancel()
  state.game = null
  state.version = -1
  state.status = '连接中'
  notify()
}

function onShow() {
  if (!session) restore()
  if (active && task) return
  active = true
  if (!session) return
  publish()
  schedule()
  notify()
}

// 切换账号只暂停旧连接，原身份下次进入时可恢复尚未关闭的房间。
function switchAccount() {
  cancel()
  session = pending = attempt = null
  state = emptyState()
  if (active) onShow()
}

async function connect({ host, name, code, mode, capacity, roles }) {
  if (session || connecting) throw new Error('请先退出原房间')
  name = name.trim()
  if (!name || name.length > 12) throw new Error('请填写昵称，最多 12 个字')
  if (!host && !isCode(code)) throw new Error('请输入 6 位房间号')
  if (mode && !isMode(mode)) throw new Error('不支持的房间类型')
  connecting = true
  const storageKey = roomKey()
  try {
    const data = { name, action: host ? 'create' : 'join' }
    if (!host) data.code = code
    if (mode) data.mode = mode
    if (mode && host) data.capacity = capacity
    if (host && mode === 'roles') data.roles = roles
    const key = JSON.stringify(data)
    // A timed-out POST may have reached the server. Retry the same intent with its original token.
    if (!attempt || attempt.key !== key) attempt = { key, token: await newToken() }
    if (storageKey !== roomKey()) {
      attempt = null
      throw new Error('账号已切换，请重新进入房间')
    }
    data.token = attempt.token
    try {
      wx.setStorageSync(storageKey + '.test', data.token)
      wx.removeStorageSync(storageKey + '.test')
    } catch (_) { throw new Error('无法保存房间，请检查微信存储空间') }
    const result = await request(data)
    if (!isCode(result.code) || (result.mode && !isMode(result.mode))) throw new Error('房间信息异常，请稍后重试')
    const next = { code: result.code, mode: result.mode || '', host, name, token: data.token, base, gameId: '' }
    try { wx.setStorageSync(storageKey, next) }
    catch (_) { throw new Error('保存房间失败，请清理存储后重试') }
    attempt = null
    if (storageKey !== roomKey()) return null
    session = next
    state = emptyState()
    schedule()
    notify()
    return getRoom()
  } finally {
    connecting = false
  }
}

async function act(body) {
  if (!session || !session.mode || leaving) throw new Error('请先进入房间')
  const current = session
  try {
    const result = await request(Object.assign({}, body, { token: current.token, code: current.code }))
    // A valid action may be a no-op (e.g. saving an unchanged role list).
    if (session === current && result.version > state.version) {
      cancel()
      schedule()
    }
  } catch (error) {
    if (session === current && error.status === 410) reset()
    throw error
  }
}

async function exit() {
  if (!session || leaving) return
  const current = session
  leaving = true
  cancel()
  try {
    await request({ action: session.host ? 'close' : 'leave', token: session.token, code: session.code })
    if (session === current) reset()
  } catch (error) {
    if (session !== current) return
    if (error.status === 410) reset()
    else throw error
  } finally {
    leaving = false
    schedule()
  }
}

function roomPath(code, mode) {
  return '/pages/room/index?code=' + code + (isMode(mode) ? '&mode=' + mode : '')
}

// A QR scan is data, never a URL to follow. Accept only our own invitation formats.
function invitation(text) {
  if (typeof text !== 'string') return null
  if (isCode(text)) return { code: text }
  const match = /^\/?pages\/room\/index\?code=([1-9]\d{5})(?:&mode=([a-z]+))?$/.exec(text)
  if (match && (!match[2] || isMode(match[2]))) return { code: match[1], mode: match[2] || '' }
  for (const mode of Object.keys(roomModes)) {
    const prefix = base + '/#' + roomModes[mode].path + '/'
    if (text.indexOf(prefix) === 0 && isCode(text.slice(prefix.length))) {
      return { code: text.slice(prefix.length), mode }
    }
  }
  return null
}

function scan(callback) {
  wx.scanCode({
    scanType: ['qrCode'],
    success(res) {
      const invite = invitation(res.path || res.result)
      if (!invite) return wx.showToast({ title: '请扫描同桌派对房间码', icon: 'none' })
      if (typeof callback === 'function') callback(invite)
      else wx.navigateTo({ url: roomPath(invite.code, invite.mode) })
    },
    fail(err) {
      if (!/cancel/i.test(err.errMsg)) wx.showToast({ title: '无法扫码，可手动输入房间号', icon: 'none' })
    }
  })
}

module.exports = {
  getRoom, subscribe, attach, publish, onShow, onHide, switchAccount, connect, act, exit,
  scan, invitation, roomPath, isMode, isCode
}
