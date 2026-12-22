import { describe, expect, it } from 'vitest'
import { sampleFleet } from '../lib/fleet.ts'
import { planSway } from '../lib/sway.ts'
import { bandFace } from '../lib/world.ts'
import { AXIS_SAMPLES, EDGE_SAMPLES, EDGE_WEIGHT, LABEL_WEIGHT, POD_WEIGHT, TICK_WEIGHT, TIP_WEIGHT, VECTOR_SAMPLES, obstaclesOf } from './obstacles.ts'
import { place } from './pods.ts'

const margins = { left: 30, right: 36, top: 30, bottom: 30 }
const camera = planSway({ width: 620, height: 620, margins })(9.5)
const pods = place({ camera }, sampleFleet(9.5).pods)
const wide = { camera, compact: false }
const compact = { camera, compact: true }

describe('obstaclesOf', () => {
  it('weighs each pod where it is drawn, and no other point as much', () => {
    const heavy = obstaclesOf(wide, pods).filter((obstacle) => obstacle.weight === POD_WEIGHT)
    expect(heavy).toHaveLength(pods.length)
    for (const entry of pods) {
      expect(heavy.some((obstacle) => obstacle.x === entry.at.x && obstacle.y === entry.at.y)).toBe(true)
    }
    for (const obstacle of obstaclesOf(wide, pods)) expect(obstacle.weight).toBeLessThanOrEqual(POD_WEIGHT)
  })

  it('gives each pod the reach of its cube and each axis name the reach of its text, and nothing else any', () => {
    for (const obstacle of obstaclesOf(wide, pods)) {
      if (obstacle.weight === POD_WEIGHT) expect(obstacle.radius).toBeGreaterThan(10)
      else if (obstacle.weight === LABEL_WEIGHT) expect(obstacle.radius).toBeGreaterThan(0)
      else expect(obstacle.radius ?? 0).toBe(0)
    }
  })

  it('holds one obstacle for the name of each axis', () => {
    expect(obstaclesOf(compact, []).filter((obstacle) => obstacle.weight === LABEL_WEIGHT)).toHaveLength(3)
  })

  it('traces the four edges of every lit face of the band, and none when nothing is lit', () => {
    const edges = (lit: readonly number[]) => obstaclesOf(compact, [], lit).filter((obstacle) => obstacle.weight === EDGE_WEIGHT)
    expect(edges([])).toHaveLength(0)
    expect(edges([bandFace(1, true)])).toHaveLength(4 * EDGE_SAMPLES)
    expect(edges([bandFace(1, true), bandFace(0, false)])).toHaveLength(8 * EDGE_SAMPLES)
  })

  it('samples the three axes and the vector of every pod with light points', () => {
    const light = obstaclesOf(compact, pods).filter((obstacle) => obstacle.weight === 1)
    expect(light).toHaveLength(3 * (AXIS_SAMPLES - 1) + pods.length * (VECTOR_SAMPLES - 1))
  })

  it('marks the tip of each axis', () => {
    expect(obstaclesOf(compact, []).filter((obstacle) => obstacle.weight === TIP_WEIGHT)).toHaveLength(3)
  })

  it('adds the labels of the marks only on a wide stage', () => {
    const marks = (view: typeof wide) => obstaclesOf(view, []).filter((obstacle) => obstacle.weight === TICK_WEIGHT)
    expect(marks(wide)).toHaveLength(9)
    expect(marks(compact)).toHaveLength(0)
  })

  it('has nothing but the axes for an empty fleet', () => {
    expect(obstaclesOf(compact, [])).toHaveLength(3 * (AXIS_SAMPLES - 1) + 3 + 3)
  })

  it('stays near the stage', () => {
    for (const obstacle of obstaclesOf(wide, pods)) {
      expect(obstacle.x).toBeGreaterThan(-60)
      expect(obstacle.x).toBeLessThan(680)
      expect(obstacle.y).toBeGreaterThan(-60)
      expect(obstacle.y).toBeLessThan(680)
    }
  })
})
