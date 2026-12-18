import { viewProjection, type Camera } from '../lib/camera.ts'
import { BOUNDS, MODE_SPECS, type Kernel } from '../lib/landscape.ts'
import { FOG } from '../lib/terrain.ts'
import { linkProgram, locate } from './gl.ts'
import type { Palette } from './palette.ts'
import { terrainSources } from './terrainShader.ts'

export interface TerrainDraw {
  camera: Camera
  field: readonly Kernel[]
  palette: Palette
}

export interface TerrainView {
  resize: (width: number, height: number, ratio: number) => void
  draw: (input: TerrainDraw) => void
  dispose: () => void
}

const COLUMNS = 168
const ROWS = 108
const UNIFORMS = [
  'uViewProjection',
  'uPlace',
  'uShape',
  'uEye',
  'uFog',
  'uBackground',
  'uLine',
  'uHot',
  'uText',
] as const

type Uniforms = Record<(typeof UNIFORMS)[number], WebGLUniformLocation | null>

interface Resources {
  color: WebGLProgram
  depth: WebGLProgram
  uniforms: Uniforms
  depthUniforms: Uniforms
  array: WebGLVertexArrayObject
  positions: WebGLBuffer
  indices: WebGLBuffer
  count: number
}

function meshPositions(): Float32Array {
  const positions = new Float32Array((COLUMNS + 1) * (ROWS + 1) * 2)
  for (let row = 0; row <= ROWS; row += 1) {
    for (let column = 0; column <= COLUMNS; column += 1) {
      const at = (row * (COLUMNS + 1) + column) * 2
      positions[at] = -BOUNDS.halfWidth + (2 * BOUNDS.halfWidth * column) / COLUMNS
      positions[at + 1] = -BOUNDS.halfDepth + (2 * BOUNDS.halfDepth * row) / ROWS
    }
  }
  return positions
}

function meshIndices(): Uint16Array {
  const indices = new Uint16Array(COLUMNS * ROWS * 6)
  let at = 0
  for (let row = 0; row < ROWS; row += 1) {
    for (let column = 0; column < COLUMNS; column += 1) {
      const first = row * (COLUMNS + 1) + column
      const second = first + 1
      const third = first + COLUMNS + 1
      const fourth = third + 1
      indices.set([first, second, third, second, fourth, third], at)
      at += 6
    }
  }
  return indices
}

function build(gl: WebGL2RenderingContext): Resources {
  const sources = terrainSources(MODE_SPECS.length)
  const color = linkProgram(gl, sources.vertex, sources.fragment)
  const depth = linkProgram(gl, sources.vertex, sources.depth)
  const array = gl.createVertexArray()
  const positions = gl.createBuffer()
  const indices = gl.createBuffer()
  if (!array || !positions || !indices) throw new Error('The mesh buffers could not be created')
  gl.bindVertexArray(array)
  gl.bindBuffer(gl.ARRAY_BUFFER, positions)
  gl.bufferData(gl.ARRAY_BUFFER, meshPositions(), gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indices)
  const mesh = meshIndices()
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh, gl.STATIC_DRAW)
  gl.bindVertexArray(null)
  return {
    color,
    depth,
    uniforms: locate(gl, color, UNIFORMS),
    depthUniforms: locate(gl, depth, UNIFORMS),
    array,
    positions,
    indices,
    count: mesh.length,
  }
}

function release(gl: WebGL2RenderingContext, resources: Resources): void {
  gl.deleteProgram(resources.color)
  gl.deleteProgram(resources.depth)
  gl.deleteVertexArray(resources.array)
  gl.deleteBuffer(resources.positions)
  gl.deleteBuffer(resources.indices)
}

export function createTerrainView(canvas: HTMLCanvasElement): TerrainView | null {
  const gl = canvas.getContext('webgl2', {
    alpha: true,
    antialias: true,
    depth: true,
    premultipliedAlpha: true,
  })
  if (!gl) return null

  let resources: Resources
  try {
    resources = build(gl)
  } catch {
    return null
  }

  const places = new Float32Array(MODE_SPECS.length * 4)
  const shapes = new Float32Array(MODE_SPECS.length * 4)
  const matrix = new Float32Array(16)
  let lost = false

  const onLost = (event: Event) => {
    event.preventDefault()
    lost = true
  }
  const onRestored = () => {
    try {
      resources = build(gl)
      lost = false
    } catch {
      lost = true
    }
  }
  canvas.addEventListener('webglcontextlost', onLost)
  canvas.addEventListener('webglcontextrestored', onRestored)

  const upload = (uniforms: Uniforms, input: TerrainDraw) => {
    const { camera, field, palette } = input
    field.forEach((kernel, index) => {
      places.set([kernel.x, kernel.y, kernel.cos, kernel.sin], index * 4)
      shapes.set([kernel.weight, kernel.invX, kernel.invY, 0], index * 4)
    })
    gl.uniformMatrix4fv(uniforms.uViewProjection, false, matrix)
    gl.uniform4fv(uniforms.uPlace, places)
    gl.uniform4fv(uniforms.uShape, shapes)
    gl.uniform3f(uniforms.uEye, camera.eye.x, camera.eye.y, camera.eye.z)
    gl.uniform2f(uniforms.uFog, camera.distance + FOG.near, camera.distance + FOG.far)
    gl.uniform3fv(uniforms.uBackground, palette.rgb.background)
    gl.uniform3fv(uniforms.uLine, palette.rgb.line)
    gl.uniform3fv(uniforms.uHot, palette.rgb.hot)
    gl.uniform3fv(uniforms.uText, palette.rgb.text)
  }

  return {
    resize(width, height, ratio) {
      canvas.width = Math.max(1, Math.round(width * ratio))
      canvas.height = Math.max(1, Math.round(height * ratio))
    },

    draw(input) {
      if (lost || gl.isContextLost()) return
      viewProjection(input.camera, matrix)
      gl.viewport(0, 0, canvas.width, canvas.height)
      gl.clearColor(0, 0, 0, 0)
      gl.clearDepth(1)
      gl.disable(gl.BLEND)
      gl.enable(gl.DEPTH_TEST)
      gl.bindVertexArray(resources.array)

      gl.colorMask(false, false, false, false)
      gl.depthMask(true)
      gl.depthFunc(gl.LESS)
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
      gl.useProgram(resources.depth)
      upload(resources.depthUniforms, input)
      gl.drawElements(gl.TRIANGLES, resources.count, gl.UNSIGNED_SHORT, 0)

      gl.colorMask(true, true, true, true)
      gl.depthMask(false)
      gl.depthFunc(gl.LEQUAL)
      gl.useProgram(resources.color)
      upload(resources.uniforms, input)
      gl.drawElements(gl.TRIANGLES, resources.count, gl.UNSIGNED_SHORT, 0)

      gl.depthMask(true)
      gl.bindVertexArray(null)
    },

    dispose() {
      canvas.removeEventListener('webglcontextlost', onLost)
      canvas.removeEventListener('webglcontextrestored', onRestored)
      if (!gl.isContextLost()) release(gl, resources)
    },
  }
}
