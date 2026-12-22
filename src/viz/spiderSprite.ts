import { ABDOMEN, HEAD, legs, type Gait } from '../lib/spider.ts'
import { FULL_TURN } from '../lib/geometry.ts'
import { withAlpha, type Palette } from './palette.ts'

export interface SpriteStyle {
  limbs: string
  body: string
  head: string
  width: number
}

export function spriteStyle(palette: Palette, agent: boolean): SpriteStyle {
  return {
    limbs: withAlpha(palette.text, agent ? 0.95 : 0.85),
    body: withAlpha(palette.text, 0.95),
    head: palette.accent,
    width: agent ? 1.5 : 1.05,
  }
}

export function drawSpiderSprite(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  heading: number,
  size: number,
  pose: Gait,
  style: SpriteStyle,
): void {
  const cos = Math.cos(heading)
  const sin = Math.sin(heading)
  const at = (forward: number, side: number) => ({
    x: x + (cos * forward - sin * side) * size,
    y: y + (sin * forward + cos * side) * size,
  })

  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.lineWidth = style.width
  ctx.strokeStyle = style.limbs
  ctx.beginPath()
  for (const leg of legs(pose.phase, pose.reach)) {
    const hip = at(leg.hip.x, leg.hip.y)
    const knee = at(leg.knee.x, leg.knee.y)
    const foot = at(leg.foot.x, leg.foot.y)
    ctx.moveTo(hip.x, hip.y)
    ctx.lineTo(knee.x, knee.y)
    ctx.lineTo(foot.x, foot.y)
  }
  ctx.stroke()

  const abdomen = at(ABDOMEN.centre, 0)
  ctx.fillStyle = style.body
  ctx.beginPath()
  ctx.ellipse(abdomen.x, abdomen.y, ABDOMEN.length * size, ABDOMEN.breadth * size, heading, 0, FULL_TURN)
  ctx.fill()

  const head = at(HEAD.centre, 0)
  ctx.fillStyle = style.head
  ctx.beginPath()
  ctx.arc(head.x, head.y, HEAD.radius * size, 0, FULL_TURN)
  ctx.fill()
}
