// Draw the live snake in grid coordinates. Only the endpoints interpolate while
// turning, so the body follows the same corner as the head at any frame rate.
const angles = { right:0, down:Math.PI / 2, left:Math.PI, up:-Math.PI / 2 }
const mix = (a, b, t) => ({ x:a.x + (b.x - a.x) * t, y:a.y + (b.y - a.y) * t })
const tones = ['#ef537a', '#995dde', '#ef8638', '#2589de']

function circle(ctx, x, y, r, color) {
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.fillStyle = color
  ctx.fill()
}

function candy(ctx, p, color) {
  ctx.save()
  ctx.translate(p.x, p.y)
  ctx.rotate(-.42)
  circle(ctx, 0, 0, .5, '#ffe29a')
  circle(ctx, 0, 0, .45, '#fff9e0')
  for (const sign of [-1, 1]) {
    ctx.beginPath()
    ctx.moveTo(.13 * sign, 0)
    ctx.lineTo(.4 * sign, -.19)
    ctx.lineTo(.4 * sign, .19)
    ctx.fillStyle = color
    ctx.fill()
  }
  circle(ctx, 0, 0, .29, '#fffcef')
  circle(ctx, 0, 0, .25, color)
  circle(ctx, -.07, -.09, .07, '#fff6e4')
  ctx.restore()
}

function snake(ctx, points, direction, biting) {
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  for (const [width, offset, color] of [
    [.81, .075, 'rgba(135,81,18,.16)'], [.78, 0, '#529c4c'], [.69, 0, '#84d945'],
    [.46, -.07, '#a5ee6c'], [.13, -.19, '#dcffbc']
  ]) {
    ctx.beginPath()
    ctx.lineWidth = width
    ctx.strokeStyle = color
    ctx.moveTo(points[0].x + offset, points[0].y + offset)
    for (let i = 1; i < points.length - 1; i++) {
      const corner = points[i], end = mix(corner, points[i + 1], .5)
      ctx.quadraticCurveTo(corner.x + offset, corner.y + offset, end.x + offset, end.y + offset)
    }
    const tip = points[points.length - 1]
    ctx.lineTo(tip.x + offset, tip.y + offset)
    ctx.stroke()
  }
  const front = points[0]
  ctx.save()
  ctx.translate(front.x, front.y)
  ctx.rotate(angles[direction])
  circle(ctx, 0, 0, .44, '#579d48')
  circle(ctx, 0, 0, .4, '#9ce76c')
  for (const sign of [-1, 1]) {
    circle(ctx, .07, sign * .19, .125, '#fffdd9')
    circle(ctx, .1, sign * .19, .092, '#473730')
    circle(ctx, .13, sign * .16, .035, '#fff')
    circle(ctx, -.13, sign * .24, .065, '#ff9996')
  }
  circle(ctx, .33, 0, biting ? .125 : .07, '#8c4939')
  if (!biting) {
    ctx.strokeStyle = '#f25972'
    ctx.lineWidth = .055
    ctx.beginPath()
    ctx.moveTo(.34, 0)
    ctx.lineTo(.57, 0)
    ctx.stroke()
  }
  ctx.restore()
}

module.exports = function snakeCanvas({ node, width, height }, pixelRatio) {
  const ctx = node.getContext('2d')
  const scale = Math.min(pixelRatio || 1, 3)
  node.width = Math.round(width * scale)
  node.height = Math.round(height * scale)
  let frame
  function stop() {
    if (frame !== undefined) node.cancelAnimationFrame(frame)
    frame = undefined
  }
  function draw(state, tail, bite) {
    stop()
    const { cols, rows, body, food, direction, score } = state
    const start = Date.now()
    const duration = Math.max(125, 240 - Math.floor(score / 4) * 10)
    function paint() {
      const t = tail || bite ? Math.min(1, (Date.now() - start) / duration) : 1
      ctx.save()
      ctx.scale(node.width / cols, node.height / rows)
      ctx.fillStyle = '#fffdf3'
      ctx.fillRect(0, 0, cols, rows)
      ctx.fillStyle = '#fdf3d8'
      for (let y = 0; y < rows; y++) {
        for (let x = y % 2; x < cols; x += 2) ctx.fillRect(x, y, 1, 1)
      }
      ctx.translate(.5, .5)
      if (food) candy(ctx, food, tones[score % 4])
      const path = body.slice()
      if (t < 1) {
        path[0] = mix(body[1], body[0], t)
        if (tail) path.push(mix(tail, body[body.length - 1], t))
      }
      if (bite && t < .72) candy(ctx, body[0], tones[(score - 1) % 4])
      snake(ctx, path, direction, bite && t < .85)
      ctx.restore()
      if (t < 1) frame = node.requestAnimationFrame(paint)
    }
    paint()
  }
  return { draw, stop }
}
