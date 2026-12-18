import { BOUNDS } from '../lib/landscape.ts'
import { INDEX_EVERY, LEVEL_START, LEVEL_STEP } from '../lib/levels.ts'
import { FADE, FOG, RELIEF } from '../lib/terrain.ts'

export interface TerrainSources {
  vertex: string
  depth: string
  fragment: string
}

export const GRID_STEP = 0.22
export const RIM_LEVEL = { from: 5, to: 7.2 } as const

function real(value: number): string {
  return value.toFixed(6)
}

function shared(modes: number): string {
  return `#version 300 es
precision highp float;

const int MODES = ${modes};
const float FLOOR = 1e-12;
const float RELIEF_SCALE = ${real(RELIEF.scale)};
const float RELIEF_CAP = ${real(RELIEF.cap)};
const float RELIEF_HEIGHT = ${real(RELIEF.scale * RELIEF.cap)};

uniform vec4 uPlace[MODES];
uniform vec4 uShape[MODES];

vec3 density(vec2 point) {
  float total = 0.0;
  vec2 slope = vec2(0.0);
  for (int index = 0; index < MODES; index++) {
    vec2 offset = point - uPlace[index].xy;
    float c = uPlace[index].z;
    float s = uPlace[index].w;
    float u = offset.x * c + offset.y * s;
    float v = offset.y * c - offset.x * s;
    float g = uShape[index].x * exp(-0.5 * (u * u * uShape[index].y + v * v * uShape[index].z));
    float gu = u * uShape[index].y;
    float gv = v * uShape[index].z;
    total += g;
    slope -= g * vec2(gu * c - gv * s, gu * s + gv * c);
  }
  return vec3(total, slope);
}
`
}

function vertex(modes: number): string {
  return `${shared(modes)}
layout(location = 0) in vec2 aWorld;
uniform mat4 uViewProjection;
out vec2 vWorld;

void main() {
  float loss = -log(max(density(aWorld).x, FLOOR));
  float height = RELIEF_HEIGHT * tanh(loss / RELIEF_CAP);
  vWorld = aWorld;
  gl_Position = uViewProjection * vec4(aWorld, height, 1.0);
}
`
}

function depth(): string {
  return `#version 300 es
precision highp float;
out vec4 outColor;

void main() {
  outColor = vec4(0.0);
}
`
}

function fragment(modes: number): string {
  return `${shared(modes)}
const float LEVEL_START = ${real(LEVEL_START)};
const float LEVEL_STEP = ${real(LEVEL_STEP)};
const float INDEX_EVERY = ${real(INDEX_EVERY)};
const float GRID_STEP = ${real(GRID_STEP)};
const vec2 HALF = vec2(${real(BOUNDS.halfWidth)}, ${real(BOUNDS.halfDepth)});
const float FADE_START = ${real(FADE.start)};
const float FADE_POWER = ${real(FADE.power)};
const float FOG_FLOOR = ${real(FOG.floor)};
const vec2 RIM = vec2(${real(RIM_LEVEL.from)}, ${real(RIM_LEVEL.to)});
const vec3 SUN = normalize(vec3(-0.45, -0.35, 0.82));

uniform vec3 uEye;
uniform vec2 uFog;
uniform vec3 uBackground;
uniform vec3 uLine;
uniform vec3 uHot;
uniform vec3 uText;

in vec2 vWorld;
out vec4 outColor;

float stroke(float level, float width) {
  float rate = fwidth(level);
  float distanceToLine = abs(fract(level - 0.5) - 0.5) / max(rate, 1e-5);
  float coverage = clamp(0.5 * width + 0.5 - distanceToLine, 0.0, 1.0);
  return coverage * (1.0 - smoothstep(0.28, 0.5, rate));
}

float edgeFade(vec2 point) {
  vec2 reach = pow(abs(point / HALF), vec2(FADE_POWER));
  float edge = pow(reach.x + reach.y, 1.0 / FADE_POWER);
  return 1.0 - smoothstep(FADE_START, 1.0, edge);
}

void main() {
  vec3 field = density(vWorld);
  float s = max(field.x, FLOOR);
  float loss = -log(s);
  vec2 lossSlope = -field.yz / s;
  float level = tanh(loss / RELIEF_CAP);
  float height = RELIEF_HEIGHT * level;
  vec2 heightSlope = RELIEF_SCALE * (1.0 - level * level) * lossSlope;
  vec3 normal = normalize(vec3(-heightSlope, 1.0));
  vec3 toEye = uEye - vec3(vWorld, height);
  float distanceToEye = length(toEye);
  vec3 view = toEye / distanceToEye;

  float lit = clamp(dot(normal, SUN), 0.0, 1.0);
  float well = exp(-max(loss, 0.0) * 0.9);
  float pool = exp(-max(loss, 0.0) * 0.42);
  float rim = pow(1.0 - clamp(dot(normal, view), 0.0, 1.0), 2.5);

  vec3 body = mix(uBackground, uLine, mix(0.1, 0.34, lit));
  body = mix(body, uHot, well * 0.3 + rim * 0.12);
  float bodyAlpha = clamp(mix(0.1, 0.5, lit) + well * 0.3 + rim * 0.2, 0.0, 0.92);

  float reach = 1.0 - smoothstep(RIM.x, RIM.y, loss);
  float minor = stroke((loss - LEVEL_START) / LEVEL_STEP, 0.95);
  float major = stroke((loss - LEVEL_START) / (LEVEL_STEP * INDEX_EVERY), 1.6);
  float contour = max(minor * 0.6, major) * reach;
  vec3 contourColor = mix(uLine, uHot, pool);
  float contourAlpha = contour * mix(0.3, 1.0, pool);

  float grid = max(stroke(vWorld.x / GRID_STEP, 0.8), stroke(vWorld.y / GRID_STEP, 0.8)) * reach * 0.16;

  vec3 color = body * bodyAlpha;
  float alpha = bodyAlpha;
  color = uText * grid + color * (1.0 - grid);
  alpha = grid + alpha * (1.0 - grid);
  color = color * (1.0 - contourAlpha) + contourColor * contourAlpha;
  alpha = contourAlpha + alpha * (1.0 - contourAlpha);

  float fog = mix(FOG_FLOOR, 1.0, 1.0 - smoothstep(uFog.x, uFog.y, distanceToEye));
  float visible = edgeFade(vWorld) * fog;
  outColor = vec4(color * visible, alpha * visible);
}
`
}

export function terrainSources(modes: number): TerrainSources {
  return { vertex: vertex(modes), depth: depth(), fragment: fragment(modes) }
}
