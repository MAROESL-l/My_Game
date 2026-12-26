const { roomModes } = require('../../utils/rules/room-modes')
const { roleCounts, validateRoles } = require('../../utils/rules/identity-rules')
const { minCount } = require('../../utils/rules/dice-rules')
const { generate, correction } = require('../../utils/rules/qr')
const { apiBase } = require('../../utils/config')

const descriptions = {
  dice: '单人摇骰 · 2–10 人联机',
  killer: '5–10 人 · 面对面推理',
  roles: '2–32 人 · 自定身份与张数',
  sgs: '5–10 人 · 标准身份局'
}

function banner(mode) {
  return {
    mode,
    title: mode ? roomModes[mode].title : '联机房间',
    subtitle: descriptions[mode] || '一人记分，全桌同步',
    art: mode ? '/art/catalog-' + mode + '.png' : '/art/hero.webp'
  }
}

function roleDraft(capacity, roles) {
  const total = roles.reduce((sum, role) => sum + role.count, 0)
  let reason = ''
  try { validateRoles(capacity, roles) }
  catch (error) { reason = error.message }
  return { capacity, roles, total, reason }
}

function distribution(mode, capacity) {
  if (mode !== 'sgs' && mode !== 'killer') return []
  const counts = roleCounts(mode, capacity)
  return Object.keys(counts).map(name => ({ name, count: counts[name] }))
}

function entry(mode) {
  const capacity = mode === 'roles' ? 6 : mode === 'dice' ? 4 : 8
  return Object.assign(banner(mode), {
    capacity,
    preview: distribution(mode, capacity),
    draft: roleDraft(6, [{ name: '侦探', count: 1 }, { name: '卧底', count: 1 }, { name: '平民', count: 4 }])
  })
}

const pips = [[], [4], [0,8], [0,4,8], [0,2,6,8], [0,2,4,6,8], [0,2,3,5,6,8]]
function die(face) {
  return { face, dots: pips[face] }
}

function bid(game, face, count) {
  const minimum = minCount(game.capacity, game.bids, face)
  const max = 5 * game.capacity
  return { count: Math.min(max, Math.max(count || 0, minimum)), face, minimum }
}

function table(game, me) {
  const { capacity, bids, result, turn, wild } = game
  const last = bids[bids.length - 1] || null
  const max = capacity * 5
  const hands = result ? game.hands.map(({ name, dice }) => {
    const hit = n => n === last.face || wild && n === 1
    return { name, hits: dice.filter(hit).length, dice: dice.map(n => Object.assign(die(n), { hit: hit(n) })) }
  }) : []
  return {
    last, max, wild, result: result || null, hands,
    mine: me === turn, turn, full: !!last && last.count === max && last.face === 6,
    history: bids.slice().reverse(),
    faces: [1,2,3,4,5,6].map(n => Object.assign(die(n), { blocked: minCount(capacity, bids, n) > max })),
    bid: bid(game, last && last.face < 6 ? last.face + 1 : 2)
  }
}

// Make a new public view instead of copying the server's private role or dice into setData.
function view(room, state) {
  const { names, game, board } = state
  const people = (names.length ? names : [room.name]).map((name, index) => ({
    name, host: index === 0 && (names.length > 0 || room.host), me: name === room.name,
    ready: !!game && game.ready.indexOf(name) >= 0
  }))
  const info = {
    people, board: null, table: null, phase: room.mode ? 'loading' : 'score',
    lineup: [], round: 0, ready: false, occupied: 0, missing: 0, waiting: 0
  }
  if (board) {
    info.board = Object.assign({}, board, {
      rounds: board.rounds.map((row, i) => ({ id: i + 1, scores: row })).reverse()
    })
  }
  if (!game) return info
  return Object.assign(info, {
    phase: game.phase, round: game.round, occupied: game.capacity,
    ready: game.ready.indexOf(room.name) >= 0,
    missing: game.capacity - names.length, waiting: names.length - game.ready.length,
    lineup: game.roles || distribution(room.mode, game.capacity),
    table: game.bids ? table(game, room.name) : null
  })
}

function drawInvitation(canvas, room) {
  const base = apiBase.replace(/\/+$/, '')
  const text = room.mode && /^https:\/\//.test(base)
    ? base + '/#' + roomModes[room.mode].path + '/' + room.code : room.code
  const qr = generate(text, { minCorrectionLevel: correction.M })
  const size = (qr.size + 8) * 10
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, size, size)
  ctx.fillStyle = '#47253b'
  for (let y = 0; y < qr.size; y++) {
    for (let x = 0; x < qr.size; x++) {
      if (qr.get(x, y)) ctx.fillRect((x + 4) * 10, (y + 4) * 10, 10, 10)
    }
  }
}

module.exports = { banner, entry, roleDraft, distribution, bid, die, view, drawInvitation }
