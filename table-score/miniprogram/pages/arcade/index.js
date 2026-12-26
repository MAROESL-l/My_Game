const { SIZE, createSnake, turnSnake, stepSnake } = require('../../utils/rules/snake-rules')
const { createMerge, canMove, moveMerge } = require('../../utils/rules/merge-rules')
const { COLS, ROWS, createDrops, dropDistance, lockDrop, moveDrop, rotateDrop } = require('../../utils/rules/drops-rules')
const snakeCanvas = require('./snake-canvas')
const account = require('../../utils/account')

const names = { snake: '贪吃蛇', merge: '软糖 2048', drops: '软糖方块' }
const hints = {
  snake: '滑动棋盘转向，避开墙壁和自己的尾巴',
  merge: '上下左右滑动，合并相同数字，凑出 2048',
  drops: '横滑移动 · 轻点旋转 · 长按下移 · 下滑直落'
}
const arrows = [
  { key:'left', icon:'←', label:'左移' }, { key:'up', icon:'↑', label:'向上' },
  { key:'down', icon:'↓', label:'下移' }, { key:'right', icon:'→', label:'右移' }
]
const actions = { ready:'开始游戏', paused:'继续游戏', playing:'暂停游戏', ended:'再来一局' }
const results = { wall:'撞到墙了', self:'咬到自己了', won:'吃满棋盘啦', over:'游戏结束' }
const roundKey = 'tongzhuo.merge.round.v1'

function read(key) {
  try { return wx.getStorageSync(account.key(key)) } catch (_) { return null }
}
function write(key, value) {
  try { wx.setStorageSync(account.key(key), value) } catch (_) { /* 不支持缓存时仍可在当前页面游玩。 */ }
}
function restoreMerge() {
  const saved = read(roundKey)
  if (saved && Array.isArray(saved.cells) && saved.cells.length === 16 && saved.cells.some(Boolean) &&
      saved.cells.every(n => n === 0 || (Number.isSafeInteger(n) && n >= 2 && Number.isInteger(Math.log2(n)))) &&
      Number.isSafeInteger(saved.score) && saved.score >= 0) {
    return { cells:saved.cells, score:saved.score, continued:!!saved.continued }
  }
  return createMerge()
}

function gesture(start, end) {
  const dx = end.clientX - start.clientX, dy = end.clientY - start.clientY
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 14) return 'tap'
  return Math.abs(dx) > Math.abs(dy) ? dx > 0 ? 'right' : 'left' : dy > 0 ? 'down' : 'up'
}
function tile(id, at, value, effect) {
  return { id, at, value, effect, color:Math.min(11, Math.log2(value)), digits:String(value).length }
}
function blocks(piece, x, y) {
  return piece.cells.map(([dx, dy], id) => ({ id, x:x + dx, y:y + dy, color:piece.color }))
}

Page({
  data: {
    mode:'', score:0, best:0, phase:'ready', action:'开始游戏', gains:[],
    sockets:Array.from({ length:16 }, (_, i) => i),
    boardWidth:280, boardHeight:280, overlay:'', secondary:''
  },

  onLoad(options) {
    const mode = Object.prototype.hasOwnProperty.call(names, options.mode) ? options.mode : 'snake'
    this.bestKey = 'tongzhuo.' + mode + '.best.v1'
    const best = Number(read(this.bestKey))
    wx.setNavigationBarTitle({ title:names[mode] })
    this.setData({ mode, title:names[mode], hint:hints[mode], keys:mode === 'drops' ? [] : arrows,
      best:Number.isSafeInteger(best) && best > 0 ? best : 0 })
    if (mode === 'merge') {
      this.serial = 0
      this.state = restoreMerge()
      this.renderMerge()
    } else {
      this.reset()
      this.setPhase('ready')
    }
  },

  onReady() { wx.nextTick(() => this.measure()) },
  onResize() {
    this.pause()
    wx.nextTick(() => this.measure())
  },
  onHide() { this.pause() },
  onUnload() {
    this.closed = true
    this.stopTimers()
    if (this.painter) this.painter.stop()
    if (this.audio) this.audio.close()
  },

  measure() {
    if (this.closed) return
    const query = this.createSelectorQuery()
    query.select('.stage').boundingClientRect()
    if (this.data.mode === 'snake') query.select('#snake').fields({ node:true, size:true })
    query.exec(([stage, canvas]) => {
      if (this.closed || !stage || !stage.height) return
      const { mode } = this.data
      if (mode === 'snake') {
        if (this.painter) this.painter.stop()
        if (!canvas || !canvas.node) {
          this.setData({ missingCanvas:true })
          return
        }
        if (this.data.phase === 'ready') {
          const cell = Math.max(20, Math.min(42, Math.min(canvas.width, canvas.height) / SIZE))
          this.state = createSnake(Math.max(9, Math.round(canvas.width / cell)), Math.max(9, Math.round(canvas.height / cell)))
        }
        const system = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync()
        this.painter = snakeCanvas(canvas, system.pixelRatio)
        this.painter.draw(this.state)
        return
      }
      // 棋盘外框每侧有 7px 内边距和 1px 边线。
      const cols = mode === 'drops' ? COLS : 1
      const rows = mode === 'drops' ? ROWS : 1
      const cell = Math.min((stage.width - 16) / cols, (stage.height - 16) / rows)
      if (cell > 0) this.setData({ boardWidth:cell * cols + 16, boardHeight:cell * rows + 16 })
    })
  },

  updateScore(initial) {
    const score = this.state.score
    if (score === this.data.score) return
    const delta = score - this.data.score
    const best = Math.max(this.data.best, score)
    if (best > this.data.best) write(this.bestKey, best)
    this.setData({ score, best, gains:!initial && delta > 0 ? [{ id:score, delta }] : [] })
  },

  touchStart(e) {
    this.touchCancel()
    this.origin = e.touches.length === 1 ? e.touches[0] : null
  },
  touchMove(e) {
    if (!this.origin || this.data.mode !== 'snake' || !e.touches.length) return
    const direction = gesture(this.origin, e.touches[0])
    if (direction === 'tap') return
    this.command(direction)
    this.origin = e.touches[0]
  },
  touchEnd(e) {
    const from = this.origin, to = e.changedTouches[0]
    this.touchCancel()
    if (!from || !to) return
    const dir = gesture(from, to)
    if (this.data.mode === 'drops') {
      if (dir === 'tap' || dir === 'up') this.command('rotate')
      else if (dir === 'down') this.command('drop')
      else this.command(dir, Math.max(1, Math.round(Math.abs(to.clientX - from.clientX) * COLS / (this.data.boardWidth - 16))))
    } else if (dir !== 'tap') this.command(dir)
  },
  touchCancel() {
    this.origin = null
    clearTimeout(this.hold)
  },
  keyTap(e) { this.command(e.currentTarget.dataset.key) },
  softDrop() {
    if (this.data.mode !== 'drops' || !this.origin || this.data.phase !== 'playing') return
    this.origin = null // 长按松手时不再触发旋转或直落。
    const repeat = () => {
      const piece = this.state.active
      this.command('down')
      if (this.state.active === piece && this.data.phase === 'playing') this.hold = setTimeout(repeat, 85)
    }
    repeat()
  },
  command(key, steps = 1) {
    const { mode, phase } = this.data
    if (mode === 'merge') return this.slide(key)
    if (phase === 'ended') return
    if (mode === 'snake') {
      if (phase === 'ready' && key === 'left') return
      if (!turnSnake(this.state, key) && key !== this.state.direction) return
      if (phase !== 'playing') this.setPhase('playing')
    } else {
      if (phase === 'ready') this.setPhase('playing')
      if (this.data.phase === 'playing') this.shift(key, steps)
    }
  },

  // Snake and drops only run in the foreground. A paused game never starts on its own.
  stopTimers() {
    this.touchCancel()
    clearTimeout(this.tick)
  },
  pause() {
    if (this.data.mode !== 'merge' && this.data.phase === 'playing') this.setPhase('paused')
    else this.stopTimers()
  },
  reset() {
    if (this.data.mode === 'snake') {
      const old = this.state
      this.state = old ? createSnake(old.cols, old.rows) : createSnake()
      if (this.painter) this.painter.draw(this.state)
    } else {
      this.state = createDrops()
      this.renderDrops([])
    }
    this.updateScore()
  },
  setPhase(phase, reason) {
    this.stopTimers()
    const label = { ready:this.data.title, playing:'', paused:'已暂停', ended:results[reason] }
    this.setData({ phase, action:actions[phase], overlay:label[phase], secondary:phase === 'paused' ? '重新开始' : '' })
    if (phase === 'playing') this.schedule()
    else if (this.painter) this.painter.draw(this.state)
  },
  schedule() {
    clearTimeout(this.tick)
    if (this.data.phase !== 'playing') return
    const { score, level } = this.state
    if (this.data.mode === 'snake') {
      this.tick = setTimeout(() => this.advanceSnake(), Math.max(125, 240 - Math.floor(score / 4) * 10))
    } else {
      this.tick = setTimeout(() => {
        if (!moveDrop(this.state, 0, 1)) return this.land()
        this.renderMoving()
        this.schedule()
      }, Math.max(150, 830 - 65 * (level - 1)))
    }
  },
  toggle() {
    if (this.data.mode === 'merge') {
      if (this.data.phase === 'won') return this.continueMerge()
      if (this.data.phase === 'ended') return this.restart()
      wx.showModal({
        title:'重新开始？', content:'当前棋盘将清空，最高分会保留。', confirmText:'重新开始',
        success:res => { if (res.confirm && !this.closed) this.restart() }
      })
      return
    }
    if (this.data.phase === 'playing') return this.pause()
    if (this.data.phase === 'ended') return this.restart()
    // 进入页面的过渡动画可能改变可用高度，按最终格宽换算横滑距离。
    if (this.data.mode === 'drops') this.measure()
    this.setPhase('playing')
  },
  secondaryAction() {
    if (this.data.mode === 'merge' && this.data.phase === 'ended') {
      this.setData({ overlay:'' })
      return
    }
    this.restart()
  },
  restart() {
    if (this.data.mode === 'merge') {
      this.state = createMerge()
      this.renderMerge()
    } else {
      this.reset()
      this.setPhase('playing')
    }
  },
  advanceSnake() {
    const state = this.state
    const tail = state.body[state.body.length - 1]
    const result = stepSnake(state)
    if (result === 'wall' || result === 'self' || result === 'won') {
      this.updateScore()
      this.setPhase('ended', result)
      return
    }
    if (this.painter) this.painter.draw(state, result === 'move' ? tail : null, result === 'eat')
    this.updateScore()
    this.schedule()
  },

  // Send the fixed block layer only at lock time, keeping gravity and touch updates small.
  renderMoving() {
    const { active, over } = this.state
    const distance = dropDistance(this.state)
    this.setData({
      active:over ? [] : blocks(active, active.x, active.y),
      ghost:distance ? blocks(active, active.x, active.y + distance) : []
    })
  },
  renderDrops(cleared) {
    const { board, next, lines, level, score } = this.state
    const settled = []
    board.forEach((row, y) => row.forEach((color, x) => {
      if (color) settled.push({ id:y * COLS + x, x, y, color })
    }))
    const offset = axis => (2 - Math.max(...next.cells.map(cell => cell[axis]))) / 2
    this.setData({ lines, level, settled, next:blocks(next, offset(0), offset(1)),
      flashes:cleared.map(y => ({ id:score + '-' + y, y })) })
    this.renderMoving()
  },
  shift(key, steps) {
    if (key === 'drop') {
      moveDrop(this.state, 0, dropDistance(this.state))
      return this.land()
    }
    if (key === 'rotate') rotateDrop(this.state)
    else if (key === 'down') {
      if (!moveDrop(this.state, 0, 1)) return this.land()
    } else {
      for (let i = 0; i < steps; i++) {
        if (!moveDrop(this.state, key === 'left' ? -1 : 1, 0)) break
      }
    }
    this.renderMoving()
  },
  land() {
    this.touchCancel()
    const cleared = lockDrop(this.state)
    this.renderDrops(cleared)
    this.updateScore()
    if (this.state.over) this.setPhase('ended', 'over')
    else this.schedule()
  },

  slide(direction) {
    if (this.data.overlay) return
    if (!canMove(this.state.cells)) return this.renderMerge()
    const move = moveMerge(this.state, direction)
    if (!move.changed) return
    this.state = { cells:move.cells, score:move.score, continued:!!this.state.continued }
    this.renderMerge(move)
  },
  continueMerge() {
    this.state.continued = true
    this.renderMerge()
  },
  renderMerge(move) {
    const { cells, score, continued } = this.state
    write(roundKey, { cells, score, continued:!!continued })
    this.updateScore(!move)
    const tiles = []
    // Preserve tile keys while sliding. Both old tiles converge before the sum appears.
    if (move) {
      for (const { from, to, value } of move.slides) {
        const source = this.data.tiles.find(t => t.at === from && t.effect !== 'leaving')
        tiles.push(tile(source.id, to, value, move.merged.includes(to) ? 'leaving' : ''))
      }
      for (const at of move.merged) tiles.push(tile(++this.serial, at, cells[at], 'bump'))
      tiles.push(tile(++this.serial, move.spawned, cells[move.spawned], 'spawn'))
      if (move.merged.length) this.chime(Math.max(...move.merged.map(i => cells[i])))
    } else {
      cells.forEach((n, i) => { if (n) tiles.push(tile(++this.serial, i, n, '')) })
    }
    const peak = Math.max(...cells)
    const win = !continued && peak >= 2048
    const playable = canMove(cells)
    this.setData({ tiles, peak,
      overlay:win ? '合成 2048 啦！' : playable ? '' : '没有可合并的数字了',
      phase:!playable ? 'ended' : win ? 'won' : 'playing',
      action:!playable ? '再来一局' : win ? '继续挑战' : '重新开始',
      secondary:!playable ? '查看棋盘' : win ? '再来一局' : '' })
  },
  chime(value) {
    if (!wx.createWebAudioContext) return
    try {
      const audio = this.audio || (this.audio = wx.createWebAudioContext())
      const tone = audio.createOscillator(), gain = audio.createGain()
      const frequency = [330,392,440,523,587,659,784,880,1047,1175][Math.min(9, Math.log2(value) - 2)]
      const t = audio.currentTime + .1
      tone.frequency.setValueAtTime(frequency * .6, t)
      tone.frequency.exponentialRampToValueAtTime(frequency, t + .03)
      gain.gain.setValueAtTime(.08, t)
      gain.gain.exponentialRampToValueAtTime(.0001, t + .19)
      tone.connect(gain)
      gain.connect(audio.destination)
      tone.start(t)
      tone.stop(t + .2)
    } catch (_) { /* 部分基础库只支持播放音频文件。 */ }
  }
})
