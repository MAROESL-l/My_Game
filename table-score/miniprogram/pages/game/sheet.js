// Keep the same draft and saved-round formats as the web scorebook.
const {
  everyonePays, hasMahjongWin, mahjongScores, otherSeats, parseMahjongRound, selectReceiver
} = require('../../utils/rules/mahjong-rules')
const { settlementTransfers } = require('../../utils/rules/mahjong-settlement')

const units = { mahjong: '局', custom: '笔', skull: '轮' }
const signed = n => n === null ? '—' : n > 0 ? '+' + n : String(n).replace('-', '−')
const transfer = () => ({ from: [], to: null, amount: '' })
const draftOf = sheet => sheet.editing ? sheet.editing.draft : sheet.draft

function blank(game) {
  if (game.mode === 'mahjong') return { ...transfer(), gangs: [] }
  if (game.mode === 'skull') return { scores: game.players.map(() => 0) }
  return { item: 0, amounts: game.players.map(() => ''), signs: game.players.map(() => 1) }
}

function init(game) {
  if (game.mode !== 'brass' && !game.sheet) {
    game.sheet = { rounds: [], draft: blank(game), panel: 'entry' }
  }
}

function pending(game) {
  const d = game.sheet.draft
  return game.mode === 'mahjong'
    ? !!(d.draw || hasMahjongWin(d) || d.gangs.length)
    : game.mode === 'custom' && d.amounts.some(n => n !== '')
}

function edit(game, index) {
  const state = game.sheet
  const round = state.rounds[index]
  if (!round || state.editing) return
  let draft
  if (game.mode === 'mahjong') {
    const copy = t => ({ from: [...t.from], to: t.to, amount: String(t.amount) })
    draft = round.to == null ? transfer() : copy(round)
    draft.gangs = (round.gangs || []).map(copy)
    if (round.draw) draft.draw = true
    if (round.extraWins) draft.extraWins = round.extraWins.map(w => ({ to: w.to, amount: String(w.amount) }))
  } else if (game.mode === 'skull') {
    draft = { scores: [...round.scores] }
  } else {
    draft = {
      item: round.item,
      amounts: round.scores.map(n => n === null ? '' : String(Math.abs(n))),
      signs: round.scores.map(n => n < 0 ? -1 : 1)
    }
  }
  // Leave the next unsaved hand alone when correcting an earlier one.
  state.editing = { index, draft, returnToEntry: state.panel !== 'history' && game.status !== 'finished' }
}

function stopEditing(state) {
  if (!state.editing) return
  state.panel = state.editing.returnToEntry ? 'entry' : 'history'
  delete state.editing
}

function parse(game, draft) {
  if (game.mode === 'mahjong') return parseMahjongRound(game, draft)
  const round = {}
  if (game.mode === 'skull') {
    round.scores = draft.scores.map(n => n == null ? 0 : n)
  } else {
    if (!draft.amounts.some(n => n !== '')) throw Error('请至少填写一位玩家的得分。')
    round.scores = draft.amounts.map((n, i) => n === '' ? null : Number(n) * draft.signs[i])
    round.item = draft.item
    round.itemName = game.items[draft.item] || '得分'
  }
  if (round.scores.some(n => n !== null && !Number.isSafeInteger(n))) throw Error('请输入整数分数。')
  const next = game.sheet.rounds.slice()
  next[game.sheet.editing ? game.sheet.editing.index : next.length] = round
  const totals = game.players.map(() => 0)
  for (const r of next) {
    r.scores.forEach((n, i) => { totals[i] += n || 0 })
    if (!totals.every(Number.isSafeInteger)) throw Error('累计得分过大，请检查分数。')
  }
  return round
}

function finish(game) {
  game.status = 'finished'
  game.finishedAt = Date.now()
  game.sheet.panel = 'history'
  game.sheet.draft = blank(game)
}

function commit(game, settle = false) {
  const state = game.sheet
  if (state.editing) {
    state.rounds[state.editing.index] = parse(game, state.editing.draft)
    stopEditing(state)
    return '修改已保存'
  }
  if (game.status === 'finished' || (game.mode === 'skull' && state.rounds.length >= 9)) return
  state.rounds.push(parse(game, state.draft))
  if (settle || (game.mode === 'skull' && state.rounds.length === 9)) {
    finish(game)
    return '对局已结算'
  }
  state.draft = blank(game)
  return '得分已保存'
}

// Match the source rules' indexes: -1 first winner, -2 and up additional
// winners (in descending order), 0 and up kong transfers.
function at(draft, id) {
  return id === -1 ? draft : id >= 0 ? draft.gangs[id] : draft.extraWins[-id - 2]
}

function setAmount(game, id, value) {
  const d = draftOf(game.sheet)
  const custom = game.mode === 'custom'
  const input = value.trim()
  const valid = custom ? /^[-+]?\d*$/.test(input) : /^\d*$/.test(input)
  const amount = input.replace(/^[-+]/, '')
  if (!valid || !Number.isSafeInteger(Number(amount))) throw Error('请输入有效的整数分数。')
  if (custom) {
    if (/^[-+]/.test(input)) d.signs[id] = input[0] === '-' ? -1 : 1
    d.amounts[id] = amount
  } else at(d, id).amount = amount
  return amount
}

function canAddWinner(d, count) {
  const extras = d.extraWins || []
  return !d.draw && d.to != null && d.from.length === 1 &&
    extras.length < count - 2 && extras.every(w => w.to != null)
}

function change(game, action, id, value) {
  const d = draftOf(game.sheet)
  if (action === 'item') d.item = id
  else if (action === 'sign') d.signs[id] *= -1
  else if (action === 'step') {
    const score = (d.scores[id] || 0) + value
    if (!Number.isSafeInteger(score)) throw Error('分数超出可记录范围。')
    d.scores[id] = score
  } else if (action === 'draw') d.draw = !d.draw
  else if (action === 'add-gang') d.gangs.push(transfer())
  else if (action === 'add-win') {
    if (!canAddWinner(d, game.players.length)) return
    if (!d.extraWins) d.extraWins = []
    d.extraWins.push({ to: null, amount: d.amount })
  } else if (action === 'remove') {
    if (id >= 0) d.gangs.splice(id, 1)
    else if (id < -1) d.extraWins.splice(-id - 2, 1)
  } else {
    const t = at(d, id)
    if (action === 'receiver') selectReceiver(game, t, value)
    if (action === 'payer') {
      if (t.to === value) return
      delete t.allPay
      if (t === d && d.extraWins && d.extraWins.length) t.from = [value]
      else t.from = t.from.includes(value) ? t.from.filter(i => i !== value) : t.from.concat(value)
    }
    if (action === 'all') {
      t.allPay = !everyonePays(game, t)
      t.from = t.allPay ? otherSeats(game, t.to) : []
    }
    if (action === 'quick') setAmount(game, id, String(Number(t.amount) + value))
  }
}

function recentAmounts(rounds, gang) {
  const recent = new Set()
  for (let i = rounds.length - 1; i >= 0 && recent.size < 2; i--) {
    const r = rounds[i]
    for (const t of gang ? r.gangs || [] : [r, ...(r.extraWins || [])]) {
      if (Number.isInteger(t.amount) && t.amount > 0 && t.amount <= 9999) recent.add(t.amount)
      if (recent.size === 2) break
    }
  }
  return [...new Set([1, 2, 5, 10, ...recent])]
}

function describe(game, from, to, amount) {
  return from.map(i => game.players[i]).join('、') +
    (from.length === 1 ? ' 付给 ' : ' 各付给 ') + game.players[to] + ' ' + amount + ' 分'
}

function mahjongEditor(game, d) {
  const extras = d.extraWins || []
  const multi = extras.length > 0
  const wins = recentAmounts(game.sheet.rounds, false)
  const kongs = recentAmounts(game.sheet.rounds, true)
  function field(id) {
    const t = at(d, id)
    const extra = id < -1
    const from = extra ? d.from : t.from
    const waiting = !!(t.allPay && t.to == null)
    const label = id >= 0 ? '杠分 ' + (id + 1) : extra ? '胡牌分 ' + -id : '胡牌分'
    const players = game.players.map((name, i) => ({
      name, receiver: t.to === i, payer: from.includes(i),
      noReceive: id < 0 && multi && (d.from.includes(i) || (extra && d.to === i) ||
        extras.some((w, j) => j !== -id - 2 && w.to === i)),
      noPay: waiting || t.to === i || (id === -1 && multi && extras.some(w => w.to === i))
    }))
    const amount = t.amount
    const preview = mahjongScores(game, { ...t, from })
    return {
      id, label, players, amount, extra, waiting,
      draw: id === -1 && !!d.draw, multi: id === -1 && multi,
      showAll: id >= 0 || (id === -1 && !multi && !d.draw),
      allPay: !extra && !!everyonePays(game, t),
      quick: id >= 0 ? kongs : wins,
      preview: preview ? describe(game, from, t.to, amount) : ''
    }
  }
  const fields = [field(-1)]
  if (!d.draw) extras.forEach((_, i) => fields.push(field(-2 - i)))
  fields[fields.length - 1].addWin = canAddWinner(d, game.players.length)
  d.gangs.forEach((_, i) => fields.push(field(i)))
  let net = []
  try {
    net = parseMahjongRound(game, d).scores.map((n, i) => ({ name: game.players[i], score: signed(n), n }))
  } catch { /* Partial hands have no net score. Commit shows the validation message. */ }
  return { fields, net }
}

function detail(game, round) {
  if (game.mode === 'custom') return [round.itemName || '得分']
  if (game.mode !== 'mahjong') return []
  const lines = []
  if (round.draw) lines.push('流局')
  else if (round.to != null) {
    const label = round.extraWins && round.extraWins.length ? '一炮多响' :
      everyonePays(game, round) ? '自摸' : round.from.length === 1 ? '点炮' : '胡牌分'
    for (const w of [round, ...(round.extraWins || [])]) {
      lines.push(label + ' · ' + describe(game, round.from, w.to, w.amount))
    }
  }
  ;(round.gangs || []).forEach((g, i) => lines.push('杠分 ' + (i + 1) + ' · ' + describe(game, g.from, g.to, g.amount)))
  return lines
}

function scoreRows(game, totals, open, offset) {
  const rounds = game.sheet.rounds
  const end = Math.max(0, rounds.length - offset)
  const start = Math.max(0, end - 12)
  const current = game.players.map(() => 0)
  for (let i = 0; i <= open && i < end; i++) {
    rounds[i].scores.forEach((n, seat) => { current[seat] += n || 0 })
  }
  const rows = rounds.slice(start, end).map((r, i) => ({
    id: start + i, lines: detail(game, r),
    scores: start + i !== open ? [] : r.scores.map((n, seat) => ({
      name: game.players[seat], n, score: signed(n), sum: current[seat]
    }))
  })).reverse()
  const payments = game.mode === 'mahjong' && game.status === 'finished' ? settlementTransfers(totals) : []
  return { rows, payments, hasOlder: start > 0, hasNewer: offset > 0 }
}

function build(game, totals, open, offset) {
  const state = game.sheet
  const count = state.rounds.length
  const finished = game.status === 'finished'
  const editing = !!state.editing
  const ledger = !editing && (finished || state.panel === 'history')
  const d = draftOf(state)
  const skull = game.mode === 'skull'
  const solo = skull && game.skullScoring === 'solo'
  const unit = units[game.mode]
  const line = editing ? state.editing.index + 1 : count + 1
  const ranking = game.players.map((name, seat) => ({ name, seat, total: totals[seat] }))
    .sort((a, b) => b.total - a.total || a.seat - b.seat)
  ranking.forEach((r, i) => {
    r.place = i && ranking[i - 1].total === r.total ? ranking[i - 1].place : i + 1
    r.leading = r.place === 1 && r.total !== ranking[ranking.length - 1].total
  })
  const result = {
    unit, count, finished, editing, ledger, solo, ranking,
    canFinish: !finished && !editing && !skull,
    label: (editing ? '修改第 ' : '第 ') + line + ' ' + unit,
    commitLabel: editing ? '保存修改' : skull && count === 8 ? '保存第 9 轮并结算' :
      game.mode === 'mahjong' ? '保存本局收付' : skull ? '保存本轮得分' : '保存本笔得分'
  }
  if (skull) {
    result.track = Array.from({ length: 9 }, (_, i) => i < count ? 'done' : i === count ? 'next' : '')
    result.leader = ranking.filter(p => p.place === 1).map(p => p.name).join('、')
    if (solo) result.soloScores = state.rounds.map(r => signed(r.scores[0]))
  }
  if (ledger) return { ...result, ...scoreRows(game, totals, open, offset) }
  if (game.mode === 'mahjong') return { ...result, ...mahjongEditor(game, d) }
  if (!skull) {
    result.items = game.items.length ? game.items : ['得分']
    result.selected = d.item
  }
  result.entries = game.players.map((name, i) => skull
    ? { name, score: signed(d.scores[i] || 0), n: d.scores[i] || 0, total: totals[i] }
    : { name, amount: d.amounts[i], negative: d.signs[i] < 0, total: totals[i] })
  return result
}

module.exports = { init, pending, edit, stopEditing, commit, finish, setAmount, change, build, draftOf, at }
