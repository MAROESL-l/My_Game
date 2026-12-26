const { createBrassState } = require('../../utils/rules/brass')

function display(game, showDetails) {
  const { round, scores, rounds = [], order } = game.brass
  const cards = order.map(i => ({ seat: i, name: game.players[i], score: scores[i] }))
  if (!showDetails) return { cards, round, showDetails }
  const totals = scores.slice()
  rounds.forEach(row => row.scores.forEach((n, i) => { totals[i] += n }))
  return {
    cards, round, showDetails, totals,
    history: [{ round, scores }, ...rounds.slice().reverse()],
    earliest: rounds.length ? rounds[0].round : round
  }
}

function advance(state) {
  if (!state.rounds) state.rounds = []
  state.rounds.push({ round: state.round, scores: state.scores.slice() })
  // Equal scores retain the previous order even on engines without stable sort.
  const previous = state.order.slice()
  state.order.sort((a, b) => state.scores[a] - state.scores[b] || previous.indexOf(a) - previous.indexOf(b))
  state.round++
  state.scores.fill(0)
}

function restart(previous) {
  const state = createBrassState()
  const order = previous.order.slice()
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    const seat = order[i]
    order[i] = order[j]
    order[j] = seat
  }
  if (order.every((seat, i) => seat === previous.order[i])) order.push(order.shift())
  return { ...state, order }
}

module.exports = { display, advance, restart }
