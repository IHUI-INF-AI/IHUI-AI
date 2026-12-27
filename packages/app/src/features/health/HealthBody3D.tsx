// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// AI 健康 · RN 端 3D 人体模型（纯 react-native-svg + 3D 投影，不依赖 WebView / expo-gl）。
// 支持单指拖动旋转、自动旋转、视角重置、图层开关与点选结构；与 Web 共享同一份经络 / 筋膜与筋骨 / 器官数据。

import { useEffect, useMemo, useRef, useState } from 'react'
import { PanResponder, StyleSheet, Text, View } from 'react-native'
import Svg, { Circle, Ellipse, Path } from 'react-native-svg'
import { OptionChip } from '@ihui/ui-native'
import { FONT_WEIGHTS, rnRadius, rnSpacing, rnType } from '@ihui/design-tokens'
import {
  ANATOMY_ACTIVE_COLOR,
  ANATOMY_BOARD_BG,
  ANATOMY_BODY_COLOR,
  ANATOMY_MERIDIAN_COLOR,
  ANATOMY_ORGAN_COLOR,
  ANATOMY_SCHEMATIC_COLOR,
  ANATOMY_STROKE_COLOR,
  ANATOMY_WIRE_COLOR,
  FASCIA_CATEGORY_COLOR,
  FASCIA_LINES,
  FASCIA_STRUCTURES,
  MERIDIANS,
  type AnatomySelection,
  type FasciaCategory,
  type Vec3,
} from '@ihui/shared/health'
import type { HealthStyles } from './health-styles'

interface HealthBody3DProps {
  t: (key: string, values?: Record<string, string | number>) => string
  styles: HealthStyles
  selection: AnatomySelection | null
  briefName: string
  onSelect: (selection: AnatomySelection) => void
}

const VIEW_W = 340
const VIEW_H = 440
const CX = 170
const CY = 210
const SCALE = 228

interface P2 {
  x: number
  y: number
  z: number
}

function rotatePoint([x, y, z]: Vec3, yaw: number, pitch: number): P2 {
  const cy = Math.cos(yaw)
  const sy = Math.sin(yaw)
  const rx = x * cy - z * sy
  const rz = x * sy + z * cy
  const cp = Math.cos(pitch)
  const sp = Math.sin(pitch)
  const ry = (y - 0.9) * cp - rz * sp
  const z2 = (y - 0.9) * sp + rz * cp
  return { x: CX + rx * SCALE, y: CY - ry * SCALE, z: z2 }
}

function pathD(points: Vec3[], yaw: number, pitch: number): { d: string; z: number } {
  const pts = points.map((p) => rotatePoint(p, yaw, pitch))
  const avgZ = pts.reduce((sum, p) => sum + p.z, 0) / Math.max(1, pts.length)
  return {
    d: pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' '),
    z: avgZ,
  }
}

const FASCIA_CATEGORY_COLOR_RN: Record<FasciaCategory, string> = FASCIA_CATEGORY_COLOR

// 人体体块截面：沿高度方向用椭圆截面描述头颈、胸腹、骨盆与四肢，
// 旋转后按投影轮廓拼成连续的人体剪影，比稀疏横环更接近真实体态。
interface BodyRing {
  y: number
  cx: number
  rx: number
  rz: number
}

const TORSO_RINGS: BodyRing[] = [
  { y: 1.7, cx: 0, rx: 0.032, rz: 0.04 },
  { y: 1.68, cx: 0, rx: 0.074, rz: 0.086 },
  { y: 1.64, cx: 0, rx: 0.093, rz: 0.102 },
  { y: 1.59, cx: 0, rx: 0.09, rz: 0.102 },
  { y: 1.55, cx: 0, rx: 0.072, rz: 0.086 },
  { y: 1.51, cx: 0, rx: 0.052, rz: 0.062 },
  { y: 1.47, cx: 0, rx: 0.05, rz: 0.058 },
  { y: 1.44, cx: 0, rx: 0.11, rz: 0.076 },
  { y: 1.41, cx: 0, rx: 0.2, rz: 0.09 },
  { y: 1.37, cx: 0, rx: 0.218, rz: 0.1 },
  { y: 1.3, cx: 0, rx: 0.2, rz: 0.105 },
  { y: 1.22, cx: 0, rx: 0.178, rz: 0.1 },
  { y: 1.14, cx: 0, rx: 0.155, rz: 0.094 },
  { y: 1.06, cx: 0, rx: 0.146, rz: 0.09 },
  { y: 1.0, cx: 0, rx: 0.158, rz: 0.094 },
  { y: 0.94, cx: 0, rx: 0.176, rz: 0.1 },
  { y: 0.9, cx: 0, rx: 0.17, rz: 0.1 },
  { y: 0.86, cx: 0, rx: 0.12, rz: 0.078 },
  { y: 0.83, cx: 0, rx: 0.045, rz: 0.05 },
]

const LEG_RINGS: BodyRing[] = [
  { y: 0.86, cx: 0.072, rx: 0.078, rz: 0.086 },
  { y: 0.78, cx: 0.074, rx: 0.071, rz: 0.08 },
  { y: 0.68, cx: 0.074, rx: 0.064, rz: 0.072 },
  { y: 0.58, cx: 0.072, rx: 0.057, rz: 0.064 },
  { y: 0.48, cx: 0.07, rx: 0.052, rz: 0.058 },
  { y: 0.43, cx: 0.07, rx: 0.053, rz: 0.06 },
  { y: 0.36, cx: 0.069, rx: 0.049, rz: 0.056 },
  { y: 0.27, cx: 0.068, rx: 0.045, rz: 0.052 },
  { y: 0.17, cx: 0.067, rx: 0.035, rz: 0.04 },
  { y: 0.1, cx: 0.067, rx: 0.033, rz: 0.038 },
  { y: 0.06, cx: 0.068, rx: 0.042, rz: 0.062 },
  { y: 0.025, cx: 0.068, rx: 0.045, rz: 0.072 },
]

const ARM_RINGS: BodyRing[] = [
  { y: 1.41, cx: 0.208, rx: 0.052, rz: 0.06 },
  { y: 1.35, cx: 0.232, rx: 0.05, rz: 0.056 },
  { y: 1.27, cx: 0.25, rx: 0.045, rz: 0.051 },
  { y: 1.19, cx: 0.268, rx: 0.04, rz: 0.046 },
  { y: 1.11, cx: 0.284, rx: 0.037, rz: 0.042 },
  { y: 1.03, cx: 0.297, rx: 0.034, rz: 0.038 },
  { y: 0.95, cx: 0.307, rx: 0.032, rz: 0.035 },
  { y: 0.89, cx: 0.315, rx: 0.032, rz: 0.035 },
  { y: 0.82, cx: 0.325, rx: 0.034, rz: 0.037 },
  { y: 0.77, cx: 0.327, rx: 0.024, rz: 0.028 },
]

function mirrorBodyRings(rings: BodyRing[], sign: number): BodyRing[] {
  return rings.map((ring) => ({ ...ring, cx: ring.cx * sign }))
}

const BODY_SILHOUETTES: BodyRing[][] = [
  mirrorBodyRings(ARM_RINGS, -1),
  mirrorBodyRings(ARM_RINGS, 1),
  mirrorBodyRings(LEG_RINGS, -1),
  mirrorBodyRings(LEG_RINGS, 1),
  TORSO_RINGS,
]

const BODY_WIRE_RINGS: BodyRing[] = [
  TORSO_RINGS[3]!,
  TORSO_RINGS[8]!,
  TORSO_RINGS[11]!,
  TORSO_RINGS[14]!,
  TORSO_RINGS[16]!,
  LEG_RINGS[4]!,
  LEG_RINGS[8]!,
]

function ringPoints(ring: BodyRing, yaw: number, pitch: number, segments = 16): P2[] {
  const pts: P2[] = []
  for (let i = 0; i < segments; i += 1) {
    const a = (i / segments) * Math.PI * 2
    pts.push(
      rotatePoint([ring.cx + Math.cos(a) * ring.rx, ring.y, Math.sin(a) * ring.rz], yaw, pitch),
    )
  }
  return pts
}

function silhouettePath(rings: BodyRing[], yaw: number, pitch: number): string {
  const left: P2[] = []
  const right: P2[] = []
  for (const ring of rings) {
    const pts = ringPoints(ring, yaw, pitch)
    let l = pts[0]!
    let r = pts[0]!
    for (const p of pts) {
      if (p.x < l.x) l = p
      if (p.x > r.x) r = p
    }
    left.push(l)
    right.push(r)
  }
  const ordered = [...left, ...right.reverse()]
  return `${ordered.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ')} Z`
}

function wireRingPath(ring: BodyRing, yaw: number, pitch: number, mirror = false): string {
  const sign = mirror ? -1 : 1
  const pts = ringPoints({ ...ring, cx: ring.cx * sign }, yaw, pitch)
  return `${pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ')} Z`
}

const ORGAN_NODES: Array<{
  key: string
  id: string
  p: Vec3
  r: number
  color: string
}> = [
  {
    key: 'cerebrum',
    id: 'cerebrum',
    p: [0, 1.64, 0.01],
    r: 0.055,
    color: ANATOMY_ORGAN_COLOR.cerebrum,
  },
  {
    key: 'cerebellum',
    id: 'cerebellum',
    p: [0, 1.57, -0.055],
    r: 0.03,
    color: ANATOMY_ORGAN_COLOR.cerebellum,
  },
  {
    key: 'brainstem',
    id: 'brainstem',
    p: [0, 1.5, -0.03],
    r: 0.018,
    color: ANATOMY_ORGAN_COLOR.brainstem,
  },
  {
    key: 'trachea',
    id: 'trachea',
    p: [0, 1.4, 0.035],
    r: 0.014,
    color: ANATOMY_ORGAN_COLOR.trachea,
  },
  {
    key: 'heart',
    id: 'heart',
    p: [0.03, 1.26, 0.035],
    r: 0.05,
    color: ANATOMY_ORGAN_COLOR.heart,
  },
  {
    key: 'lung-l',
    id: 'lungs',
    p: [-0.085, 1.29, 0.01],
    r: 0.065,
    color: ANATOMY_ORGAN_COLOR.lung,
  },
  {
    key: 'lung-r',
    id: 'lungs',
    p: [0.085, 1.29, 0.01],
    r: 0.065,
    color: ANATOMY_ORGAN_COLOR.lung,
  },
  {
    key: 'oesophagus',
    id: 'oesophagus',
    p: [0.008, 1.34, -0.025],
    r: 0.012,
    color: ANATOMY_ORGAN_COLOR.oesophagus,
  },
  {
    key: 'liver',
    id: 'liver',
    p: [0.065, 1.16, 0.05],
    r: 0.062,
    color: ANATOMY_ORGAN_COLOR.liver,
  },
  {
    key: 'gallbladder',
    id: 'gallbladder',
    p: [0.05, 1.1, 0.07],
    r: 0.022,
    color: ANATOMY_ORGAN_COLOR.gallbladder,
  },
  {
    key: 'stomach',
    id: 'stomach',
    p: [-0.055, 1.13, 0.055],
    r: 0.055,
    color: ANATOMY_ORGAN_COLOR.stomach,
  },
  {
    key: 'spleen',
    id: 'spleen',
    p: [-0.1, 1.2, -0.02],
    r: 0.032,
    color: ANATOMY_ORGAN_COLOR.spleen,
  },
  {
    key: 'pancreas',
    id: 'pancreas',
    p: [0, 1.09, -0.005],
    r: 0.028,
    color: ANATOMY_ORGAN_COLOR.pancreas,
  },
  {
    key: 'kidney-l',
    id: 'kidneys',
    p: [-0.075, 1.04, -0.05],
    r: 0.032,
    color: ANATOMY_ORGAN_COLOR.kidney,
  },
  {
    key: 'kidney-r',
    id: 'kidneys',
    p: [0.075, 1.04, -0.05],
    r: 0.032,
    color: ANATOMY_ORGAN_COLOR.kidney,
  },
  {
    key: 'bladder',
    id: 'bladder',
    p: [0, 0.92, 0.05],
    r: 0.032,
    color: ANATOMY_ORGAN_COLOR.bladder,
  },
]

const MERIDIAN_ITEMS = MERIDIANS.map((m) => ({
  id: m.id,
  paths: [m.path],
  color: ANATOMY_MERIDIAN_COLOR,
  category: undefined as FasciaCategory | undefined,
}))

function ellipsePoints(y: number, cx: number, rx: number, rz: number, segments = 18): Vec3[] {
  const pts: Vec3[] = []
  for (let i = 0; i < segments; i += 1) {
    const a = (i / segments) * Math.PI * 2
    pts.push([cx + Math.cos(a) * rx, y, Math.sin(a) * rz])
  }
  pts.push(pts[0]!)
  return pts
}

interface SchematicLayer {
  key: string
  id: string
  labelKey: string
  color: string
  width: number
  paths: Vec3[][]
}

// 其余系统的 3D 示意线框：与 Web 端 11 个系统图层对齐，点选可查看对应系统科普。
const SCHEMATIC_LAYERS: SchematicLayer[] = [
  {
    key: 'skeletal',
    id: 'skeletal',
    labelKey: 'health.layer.skeletal',
    color: ANATOMY_SCHEMATIC_COLOR.skeletal,
    width: rnSpacing['2xs'] * 1.5,
    paths: [
      [
        [0, 1.5, -0.04],
        [0, 1.2, -0.06],
        [0, 0.9, -0.07],
      ],
      ellipsePoints(1.68, 0, 0.06, 0.07),
      ellipsePoints(1.63, 0, 0.078, 0.088),
      [
        [-0.18, 1.39, 0],
        [0.18, 1.39, 0],
      ],
      ellipsePoints(1.34, 0, 0.13, 0.08),
      ellipsePoints(1.26, 0, 0.15, 0.09),
      ellipsePoints(1.18, 0, 0.13, 0.085),
      ellipsePoints(0.9, 0, 0.15, 0.09),
      [
        [0.21, 1.38, 0],
        [0.25, 1.21, 0],
        [0.29, 1.05, 0],
      ],
      [
        [-0.21, 1.38, 0],
        [-0.25, 1.21, 0],
        [-0.29, 1.05, 0],
      ],
      [
        [0.29, 1.04, 0],
        [0.3, 0.9, 0],
        [0.31, 0.78, 0],
      ],
      [
        [-0.29, 1.04, 0],
        [-0.3, 0.9, 0],
        [-0.31, 0.78, 0],
      ],
      [
        [0.07, 0.87, 0],
        [0.07, 0.66, 0],
        [0.065, 0.47, 0],
      ],
      [
        [-0.07, 0.87, 0],
        [-0.07, 0.66, 0],
        [-0.065, 0.47, 0],
      ],
      [
        [0.065, 0.46, 0],
        [0.06, 0.25, 0],
        [0.06, 0.06, 0],
      ],
      [
        [-0.065, 0.46, 0],
        [-0.06, 0.25, 0],
        [-0.06, 0.06, 0],
      ],
    ],
  },
  {
    key: 'muscular',
    id: 'muscular',
    labelKey: 'health.layer.muscular',
    color: ANATOMY_SCHEMATIC_COLOR.muscular,
    width: rnSpacing['xs-loose'],
    paths: [
      [
        [0.2, 1.36, 0.01],
        [0.24, 1.2, 0.02],
        [0.28, 1.05, 0.01],
      ],
      [
        [-0.2, 1.36, 0.01],
        [-0.24, 1.2, 0.02],
        [-0.28, 1.05, 0.01],
      ],
      [
        [0.285, 1.04, 0.01],
        [0.3, 0.9, 0.02],
        [0.31, 0.79, 0.01],
      ],
      [
        [-0.285, 1.04, 0.01],
        [-0.3, 0.9, 0.02],
        [-0.31, 0.79, 0.01],
      ],
      [
        [0.075, 0.85, 0.02],
        [0.07, 0.65, 0.02],
        [0.065, 0.48, 0.02],
      ],
      [
        [-0.075, 0.85, 0.02],
        [-0.07, 0.65, 0.02],
        [-0.065, 0.48, 0.02],
      ],
      [
        [0.065, 0.45, 0.01],
        [0.06, 0.28, 0.01],
        [0.06, 0.08, 0.01],
      ],
      [
        [-0.065, 0.45, 0.01],
        [-0.06, 0.28, 0.01],
        [-0.06, 0.08, 0.01],
      ],
      [
        [0.11, 1.38, 0.05],
        [0.15, 1.2, 0.08],
        [0.1, 1.04, 0.09],
      ],
      [
        [-0.11, 1.38, 0.05],
        [-0.15, 1.2, 0.08],
        [-0.1, 1.04, 0.09],
      ],
    ],
  },
  {
    key: 'arterial',
    id: 'cardiovascular',
    labelKey: 'health.layer.vascular',
    color: ANATOMY_SCHEMATIC_COLOR.arterial,
    width: rnSpacing['2xs'] * 1.5,
    paths: [
      [
        [0.025, 1.25, 0.03],
        [0.01, 1.1, 0.01],
        [0, 0.95, 0.02],
        [0, 0.88, 0.01],
      ],
      [
        [0, 0.9, 0.01],
        [0.07, 0.84, 0.01],
        [0.07, 0.5, 0.01],
        [0.06, 0.1, 0.01],
      ],
      [
        [0, 0.9, 0.01],
        [-0.07, 0.84, 0.01],
        [-0.07, 0.5, 0.01],
        [-0.06, 0.1, 0.01],
      ],
      [
        [0.02, 1.3, 0.02],
        [0.16, 1.33, 0.02],
        [0.23, 1.25, 0.02],
        [0.28, 1.05, 0.01],
        [0.31, 0.8, 0.01],
      ],
      [
        [0.02, 1.3, 0.02],
        [-0.16, 1.33, 0.02],
        [-0.23, 1.25, 0.02],
        [-0.28, 1.05, 0.01],
        [-0.31, 0.8, 0.01],
      ],
      [
        [0.01, 1.32, 0.02],
        [0, 1.45, 0.0],
        [0, 1.6, 0.01],
      ],
    ],
  },
  {
    key: 'nervous',
    id: 'nervous',
    labelKey: 'health.layer.nervous',
    color: ANATOMY_SCHEMATIC_COLOR.nervous,
    width: rnSpacing['2xs'],
    paths: [
      [
        [0, 1.52, -0.03],
        [0, 1.25, -0.05],
        [0, 0.95, -0.06],
      ],
      [
        [0, 0.95, -0.06],
        [0.07, 0.86, -0.03],
        [0.07, 0.55, -0.03],
        [0.06, 0.25, -0.02],
        [0.06, 0.08, -0.01],
      ],
      [
        [0, 0.95, -0.06],
        [-0.07, 0.86, -0.03],
        [-0.07, 0.55, -0.03],
        [-0.06, 0.25, -0.02],
        [-0.06, 0.08, -0.01],
      ],
      [
        [0, 1.38, -0.03],
        [0.16, 1.36, -0.02],
        [0.24, 1.22, -0.01],
        [0.29, 1.04, 0],
        [0.31, 0.8, 0.01],
      ],
      [
        [0, 1.38, -0.03],
        [-0.16, 1.36, -0.02],
        [-0.24, 1.22, -0.01],
        [-0.29, 1.04, 0],
        [-0.31, 0.8, 0.01],
      ],
    ],
  },
  {
    key: 'lymphatic',
    id: 'lymphatic',
    labelKey: 'health.layer.lymphatic',
    color: ANATOMY_SCHEMATIC_COLOR.lymphatic,
    width: rnSpacing['2xs'],
    paths: [
      [
        [0, 1.42, -0.01],
        [0, 1.15, -0.04],
        [0, 0.9, -0.03],
      ],
      [
        [0, 0.9, -0.03],
        [0.1, 0.84, 0.01],
        [0.12, 0.5, 0.02],
        [0.08, 0.12, 0.02],
      ],
      [
        [0, 0.9, -0.03],
        [-0.1, 0.84, 0.01],
        [-0.12, 0.5, 0.02],
        [-0.08, 0.12, 0.02],
      ],
      [
        [0, 1.42, -0.01],
        [0.08, 1.34, 0.02],
        [0.18, 1.34, 0.01],
        [0.24, 1.2, 0.01],
      ],
      [
        [0, 1.42, -0.01],
        [-0.08, 1.34, 0.02],
        [-0.18, 1.34, 0.01],
        [-0.24, 1.2, 0.01],
      ],
    ],
  },
]
const FASCIA_ITEMS = [
  ...FASCIA_LINES.map((f) => ({
    id: f.id,
    paths: [f.path],
    color: FASCIA_CATEGORY_COLOR_RN.chain,
    category: 'chain' as FasciaCategory,
  })),
  ...FASCIA_STRUCTURES.map((s) => ({
    id: s.id,
    paths: s.paths,
    color: FASCIA_CATEGORY_COLOR_RN[s.category],
    category: s.category,
  })),
]

const local = StyleSheet.create({
  board: {
    height: rnSpacing['2xs'] * 224,
    borderRadius: rnRadius.lg,
    backgroundColor: ANATOMY_BOARD_BG,
    overflow: 'hidden',
  },
  boardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: rnSpacing.sm,
    paddingTop: rnSpacing.xs,
    gap: rnSpacing.xs,
  },
  hint: {
    fontSize: rnType.caption.size,
    lineHeight: rnType.caption.lineHeight,
  },
  selected: {
    fontSize: rnType.caption.size,
    lineHeight: rnType.caption.lineHeight,
    fontWeight: FONT_WEIGHTS.semibold,
  },
})

export function HealthBody3D({ t, styles, selection, briefName, onSelect }: HealthBody3DProps) {
  const [rotation, setRotation] = useState({ yaw: 0.14, pitch: 0.04 })
  const rotationRef = useRef(rotation)
  const startRef = useRef(rotation)
  const [autoRotate, setAutoRotate] = useState(false)
  const [showMeridians, setShowMeridians] = useState(true)
  const [showFascia, setShowFascia] = useState(false)
  const [showOrgans, setShowOrgans] = useState(true)
  const [schematics, setSchematics] = useState<Record<string, boolean>>({})

  const applyRotation = (next: { yaw: number; pitch: number }) => {
    rotationRef.current = next
    setRotation(next)
  }

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => false,
        onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) + Math.abs(g.dy) > 6,
        onPanResponderGrant: () => {
          startRef.current = rotationRef.current
        },
        onPanResponderMove: (_, g) => {
          applyRotation({
            yaw: startRef.current.yaw + g.dx * 0.012,
            pitch: Math.max(-0.85, Math.min(0.85, startRef.current.pitch + g.dy * 0.008)),
          })
        },
        onPanResponderRelease: () => {
          startRef.current = rotationRef.current
        },
      }),
    [],
  )

  useEffect(() => {
    if (!autoRotate) return
    const timer = setInterval(() => {
      const next = { ...rotationRef.current, yaw: rotationRef.current.yaw + 0.04 }
      rotationRef.current = next
      setRotation(next)
    }, 70)
    return () => clearInterval(timer)
  }, [autoRotate])

  useEffect(() => {
    if (selection?.kind === 'fascia') setShowFascia(true)
    if (selection?.kind === 'meridian') setShowMeridians(true)
    if (selection?.kind === 'anatomy') {
      if (SCHEMATIC_LAYERS.some((l) => l.id === selection.id)) {
        const key = SCHEMATIC_LAYERS.find((l) => l.id === selection.id)?.key
        if (key) setSchematics((prev) => ({ ...prev, [key]: true }))
      } else {
        setShowOrgans(true)
      }
    }
  }, [selection])

  const selectedFasciaMid = useMemo<Vec3 | null>(() => {
    if (selection?.kind !== 'fascia') return null
    const s = FASCIA_STRUCTURES.find((x) => x.id === selection.id)
    if (s) return s.path[Math.floor(s.path.length / 2)] ?? null
    const l = FASCIA_LINES.find((x) => x.id === selection.id)
    return l?.path[Math.floor(l.path.length / 2)] ?? null
  }, [selection])

  const selectedOrgan =
    selection?.kind === 'anatomy' ? ORGAN_NODES.find((n) => n.id === selection.id) : null

  return (
    <View style={{ gap: rnSpacing.sm }}>
      <View style={styles.wrap}>
        <OptionChip
          label={t('health.category.meridians')}
          selected={showMeridians}
          onPress={() => setShowMeridians((v) => !v)}
          variant="soft"
        />
        <OptionChip
          label={t('health.category.fascia')}
          selected={showFascia}
          onPress={() => setShowFascia((v) => !v)}
          variant="soft"
        />
        <OptionChip
          label={t('health.layer.organs')}
          selected={showOrgans}
          onPress={() => setShowOrgans((v) => !v)}
          variant="soft"
        />
        {SCHEMATIC_LAYERS.map((layer) => (
          <OptionChip
            key={layer.key}
            label={t(layer.labelKey)}
            selected={Boolean(schematics[layer.key])}
            onPress={() => setSchematics((prev) => ({ ...prev, [layer.key]: !prev[layer.key] }))}
            variant="soft"
          />
        ))}
      </View>

      <View style={local.board} {...panResponder.panHandlers}>
        <View style={local.boardHeader}>
          <Text style={[styles.muted, local.hint]}>{t('health.layer.rotateHint')}</Text>
          <View style={styles.wrap}>
            <OptionChip
              label={autoRotate ? t('health.layer.stopRotate') : t('health.layer.autoRotate')}
              selected={autoRotate}
              onPress={() => setAutoRotate((v) => !v)}
              variant="soft"
            />
            <OptionChip
              label={t('health.layer.reset')}
              onPress={() => {
                setAutoRotate(false)
                applyRotation({ yaw: 0.14, pitch: 0.04 })
              }}
              variant="outline"
            />
          </View>
        </View>

        <Svg width="100%" height={VIEW_H - 34} viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}>
          {BODY_SILHOUETTES.map((rings, idx) => (
            <Path
              key={`body-${idx}`}
              d={silhouettePath(rings, rotation.yaw, rotation.pitch)}
              fill={ANATOMY_BODY_COLOR}
              fillOpacity={idx === BODY_SILHOUETTES.length - 1 ? 0.17 : 0.12}
              stroke={ANATOMY_BODY_COLOR}
              strokeWidth={idx === BODY_SILHOUETTES.length - 1 ? 1.35 : 1}
              strokeOpacity={0.68}
              strokeLinejoin="round"
            />
          ))}

          {BODY_WIRE_RINGS.flatMap((ring, idx) => {
            const variants = ring.cx === 0 ? [false] : [false, true]
            return variants.map((mirror) => (
              <Path
                key={`wire-${idx}-${mirror ? 'l' : 'r'}`}
                d={wireRingPath(ring, rotation.yaw, rotation.pitch, mirror)}
                fill="none"
                stroke={ANATOMY_WIRE_COLOR}
                strokeWidth={0.75}
                strokeOpacity={0.42}
              />
            ))
          })}

          {SCHEMATIC_LAYERS.map((layer) => {
            if (!schematics[layer.key]) return null
            const active = selection?.kind === 'anatomy' && selection.id === layer.id
            return layer.paths.map((path, pIdx) => {
              const { d, z } = pathD(path, rotation.yaw, rotation.pitch)
              return (
                <Path
                  key={`schematic-${layer.key}-${pIdx}`}
                  d={d}
                  fill="none"
                  stroke={active ? ANATOMY_ACTIVE_COLOR : layer.color}
                  strokeWidth={active ? layer.width + 1.4 : layer.width}
                  strokeOpacity={active ? 1 : z > 0 ? 0.72 : 0.32}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  onPress={() => onSelect({ kind: 'anatomy', id: layer.id })}
                />
              )
            })
          })}

          {showMeridians
            ? MERIDIAN_ITEMS.map((item) => {
                const active = selection?.kind === 'meridian' && selection.id === item.id
                return item.paths.map((path, pIdx) => {
                  const { d, z } = pathD(path, rotation.yaw, rotation.pitch)
                  return (
                    <Path
                      key={`meridian-${item.id}-${pIdx}`}
                      d={d}
                      fill="none"
                      stroke={active ? ANATOMY_ACTIVE_COLOR : item.color}
                      strokeWidth={active ? 3.2 : 2}
                      strokeOpacity={active ? 1 : z > 0 ? 0.9 : 0.42}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      onPress={() => onSelect({ kind: 'meridian', id: item.id })}
                    />
                  )
                })
              })
            : null}

          {showFascia
            ? FASCIA_ITEMS.map((item) => {
                const active = selection?.kind === 'fascia' && selection.id === item.id
                return item.paths.map((path, pIdx) => {
                  const { d, z } = pathD(path, rotation.yaw, rotation.pitch)
                  return (
                    <Path
                      key={`fascia-${item.id}-${pIdx}`}
                      d={d}
                      fill="none"
                      stroke={active ? ANATOMY_ACTIVE_COLOR : item.color}
                      strokeWidth={active ? 3.4 : item.category === 'chain' ? 2.2 : 1.8}
                      strokeOpacity={active ? 1 : z > 0 ? 0.92 : 0.38}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      onPress={() => onSelect({ kind: 'fascia', id: item.id })}
                    />
                  )
                })
              })
            : null}

          {showOrgans
            ? ORGAN_NODES.map((o) => ({ o, p: rotatePoint(o.p, rotation.yaw, rotation.pitch) }))
                .sort((a, b) => a.p.z - b.p.z)
                .map(({ o, p }) => {
                  const active = selection?.kind === 'anatomy' && selection.id === o.id
                  const tall =
                    o.id === 'lungs'
                      ? 1.35
                      : o.id === 'kidneys'
                        ? 1.2
                        : o.id === 'trachea'
                          ? 1.5
                          : 0.9
                  const wide = o.id === 'liver' ? 1.35 : o.id === 'lungs' ? 0.82 : 1
                  const rx = o.r * SCALE * wide * (0.55 + 0.45 * Math.abs(Math.cos(rotation.yaw)))
                  const ry = o.r * SCALE * tall
                  return (
                    <Ellipse
                      key={`organ-${o.key}`}
                      cx={p.x}
                      cy={p.y}
                      rx={rx}
                      ry={ry}
                      fill={o.color}
                      fillOpacity={p.z > -0.02 ? 0.62 : 0.3}
                      stroke={active ? ANATOMY_ACTIVE_COLOR : ANATOMY_STROKE_COLOR}
                      strokeWidth={active ? 2.4 : 0.8}
                      strokeOpacity={0.92}
                      onPress={() => onSelect({ kind: 'anatomy', id: o.id })}
                    />
                  )
                })
            : null}

          {selectedFasciaMid
            ? (() => {
                const p = rotatePoint(selectedFasciaMid, rotation.yaw, rotation.pitch)
                return (
                  <Circle
                    cx={p.x}
                    cy={p.y}
                    r={5}
                    fill={ANATOMY_ACTIVE_COLOR}
                    stroke={ANATOMY_STROKE_COLOR}
                    strokeWidth={1.5}
                  />
                )
              })()
            : null}
          {selectedOrgan
            ? (() => {
                const p = rotatePoint(selectedOrgan.p, rotation.yaw, rotation.pitch)
                return (
                  <Circle
                    cx={p.x}
                    cy={p.y}
                    r={selectedOrgan.r * SCALE + 4}
                    fill="none"
                    stroke={ANATOMY_ACTIVE_COLOR}
                    strokeWidth={2}
                  />
                )
              })()
            : null}
        </Svg>
      </View>

      {briefName ? (
        <Text style={[styles.bodyText, local.selected]}>{t('health.layer.selected', { name: briefName })}</Text>
      ) : null}
    </View>
  )
}