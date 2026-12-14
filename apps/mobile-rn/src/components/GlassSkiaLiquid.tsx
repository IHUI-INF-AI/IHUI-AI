// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { StyleSheet, View } from 'react-native'
import { GLASS_LIGHTING } from '@ihui/design-tokens'

/**
 * Skia 是**原生模块**,而且初始化会碰原生侧。
 * 顶层 require + 碰原生对象会在启动瞬间阻塞/抛错(实测整屏黑,进程活着但界面不渲染),
 * 所以推迟到首帧之后、用 effect 里试 —— 拿不到就当没有,整块折射层退化成 null,
 * 由 `GlassHeaderBackdrop` 里的 expo-blur 继续兜底。
 */
type SkiaModule = typeof import('@shopify/react-native-skia')
let cached: SkiaModule | null | undefined
function loadSkia(): SkiaModule | null {
  if (cached !== undefined) return cached
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const m = require('@shopify/react-native-skia') as SkiaModule
    void m.Skia.Paint()
    cached = m
    return m
  } catch {
    cached = null
    return null
  }
}

/**
 * 液态玻璃的**真折射**实现(2026-12-14 李总第 N 轮「你这现在也不像」)。
 *
 * 此前 `GlassBarLighting` 是十几层半透明矩形往上叠:径向光斑 + 斜向白 + 四圈同心
 * 描边。那是「画一张玻璃的图」,不是玻璃 —— 中间会被叠成一块均匀的浅灰,
 * 边缘没有把背景压缩,色散只是描了一圈渐变,所以李总怎么看都「不像」。
 *
 * 真玻璃的物理只有三件事,靠叠色永远做不出来:
 *  1. **折射**:靠近边缘的像素,视线被玻璃法线掰弯,采到的是**别处**的背景;
 *  2. **色散**:红绿蓝三通道掰弯的角度略有差别,边缘出现青/品红细边;
 *  3. **菲涅尔反射**:视线越贴着玻璃面,反射越强,所以边缘一圈发亮。
 *
 * 这里用 Skia 的 `makeImageFromView` 取正文真实像素,`RuntimeShader`(SkSL)对每个
 * 像素做圆角矩形 SDF、法线、位移采样和菲涅尔加权 —— 是**真采样位移**,不是渐变。
 *
 * 受光方向/边缘厚度/色散量仍取 `GLASS_LIGHTING` 这一个 token,与 SVG 层同源。
 */

/**
 * SkSL。`xy` 是玻璃自身坐标系(左上角为 0,0)。
 * `image.eval()` 采的是 ImageShader 铺好的正文截图,坐标系由调用方用 rect 对齐。
 */
const SKSL = `
uniform shader image;
uniform float2 res;
uniform float radius;
uniform float edge;
uniform float2 light;
uniform float blurStep;

// 圆角矩形有向距离场:内部为负、边界为 0、外部为正
float sdRB(float2 p, float2 b, float r) {
  float2 q = abs(p) - b + r;
  return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r;
}

// 3×3 高斯(权重固定,避免逐像素 exp):玻璃要先糊再折射
half4 blurAt(float2 uv, float r) {
  half4 acc = half4(0.0);
  acc += image.eval(uv) * 0.25;
  acc += image.eval(uv + float2(r, 0.0)) * 0.125;
  acc += image.eval(uv - float2(r, 0.0)) * 0.125;
  acc += image.eval(uv + float2(0.0, r)) * 0.125;
  acc += image.eval(uv - float2(0.0, r)) * 0.125;
  acc += image.eval(uv + float2(r, r)) * 0.0625;
  acc += image.eval(uv + float2(-r, r)) * 0.0625;
  acc += image.eval(uv + float2(r, -r)) * 0.0625;
  acc += image.eval(uv - float2(r, r)) * 0.0625;
  return acc;
}

half4 main(float2 xy) {
  float2 c = res * 0.5;
  float2 p = xy - c;
  float2 b = max(c - 1.5, float2(0.0));
  float d = sdRB(p, b, radius);

  // t: 0 = 正中心, 1 = 边缘
  float t = clamp(-d / edge, 0.0, 1.0);
  float t2 = t * t;

  // 数值梯度当法线:圆角矩形的解析梯度在角上会退化,数值差分更稳
  float h = 0.75;
  float dx = sdRB(p + float2(h, 0.0), b, radius) - sdRB(p - float2(h, 0.0), b, radius);
  float dy = sdRB(p + float2(0.0, h), b, radius) - sdRB(p - float2(0.0, h), b, radius);
  float2 n = normalize(float2(dx, dy) + float2(0.00001, 0.00001));

  // 折射位移:边缘把背景往里拉,形成真实的「透镜压缩」
  float2 offset = -n * t2 * edge * 2.6;

  // 色散:三通道掰弯量略有差别(模糊后再位移,才是玻璃里的景)
  half4 cr = blurAt(xy + offset * 1.06, blurStep);
  half4 cg = blurAt(xy + offset, blurStep);
  half4 cb = blurAt(xy + offset * 0.94, blurStep);
  half4 col = half4(cr.r, cg.g, cb.b, 1.0);

  // 菲涅尔:视线越贴面越亮;镜面高光按法线与光方向
  float fres = pow(t, 3.0);
  float spec = pow(max(dot(n, -light), 0.0), 9.0);
  col.rgb += fres * 0.24 + spec * 0.55;

  // 厚度吸收:边缘略暗一档,读得出玻璃有多厚
  col.rgb *= mix(1.0, 0.92, t2);

  return col;
}
`

export interface GlassSkiaLiquidProps {
  /** 正文容器的 ref:真实像素从它截 */
  blurTarget?: RefObject<unknown>
  /** 玻璃圆角(px),必须与宿主一致 */
  radius?: number
  /** 覆盖率:没有取样源时直接不画,交给上层回退 */
  enabled?: boolean
}

/**
 * 真折射玻璃面。必须铺在一个 `position:absolute` 的圆角容器里。
 * 原生 Skia 模块缺失时**整块退成 null**,不抛错、不影响上层 BlurView 兜底。
 */
export function GlassSkiaLiquid(props: GlassSkiaLiquidProps) {
  const [S, setS] = useState<SkiaModule | null>(null)
  useEffect(() => {
    let alive = true
    // 等首帧画完再碰原生:启动期不阻塞,拿不到就永远回退
    const t = setTimeout(() => {
      const m = loadSkia()
      if (alive) setS(m)
    }, 400)
    return () => {
      alive = false
      clearTimeout(t)
    }
  }, [])
  if (!S) return null
  return <GlassSkiaInner S={S} {...props} />
}

function GlassSkiaInner({
  S,
  blurTarget,
  radius = 0,
  enabled = true,
}: GlassSkiaLiquidProps & { S: SkiaModule }) {
  const hostRef = useRef<View>(null)
  const [snapshot, setSnapshot] = useState<unknown>(null)
  const [geo, setGeo] = useState({ w: 0, h: 0, ox: 0, oy: 0, tw: 0, th: 0 })
  const aliveRef = useRef(true)

  const effect = useMemo(() => {
    try {
      return S.Skia.RuntimeEffect.Make(SKSL)
    } catch {
      return null
    }
  }, [S])

  const capture = useCallback(async () => {
    const target = blurTarget?.current as unknown as View | null
    if (!target || !hostRef.current) return
    hostRef.current.measureInWindow((gx, gy, gw, gh) => {
      target.measureInWindow((tx, ty, tw, th) => {
        if (!aliveRef.current) return
        setGeo({ w: gw, h: gh, ox: tx - gx, oy: ty - gy, tw, th })
      })
    })
    try {
      const snap = await S.makeImageFromView(blurTarget as RefObject<View>)
      if (snap && aliveRef.current) setSnapshot(snap)
    } catch {
      // 截图失败(权限/时序)就保持上一帧,不炸
    }
  }, [S, blurTarget])

  useEffect(() => {
    aliveRef.current = true
    if (!enabled) return () => { aliveRef.current = false }
    let timer: ReturnType<typeof setTimeout> | null = null
    const loop = async () => {
      if (!aliveRef.current) return
      await capture()
      if (!aliveRef.current) return
      // 400ms 一跳:截图是全屏离屏渲染,60ms 会把主线程压死(实测评测黑屏);
      // 400ms 在视觉上仍是「实时跟着滚」,因为玻璃本身是糊的
      timer = setTimeout(loop, 400)
    }
    loop()
    return () => {
      aliveRef.current = false
      if (timer) clearTimeout(timer)
    }
  }, [capture, enabled])

  if (!enabled || !snapshot || !effect || geo.w <= 0 || geo.h <= 0) return null

  // 受光方向取 token 的 33°:光从左上进来,法线与光反向点积时才亮
  const rad = (GLASS_LIGHTING.angleDeg * Math.PI) / 180
  const light: [number, number] = [-Math.cos(rad), -Math.sin(rad)]
  const { Canvas, Fill, ImageShader, RuntimeShader } = S

  return (
    <View
      ref={hostRef}
      pointerEvents="none"
      onLayout={(e) => {
        const { width, height } = e.nativeEvent.layout
        setGeo((g) => (g.w === width && g.h === height ? g : { ...g, w: width, h: height }))
      }}
      style={[StyleSheet.absoluteFill, { borderRadius: radius, overflow: 'hidden' }]}
    >
      <Canvas style={StyleSheet.absoluteFill}>
        <Fill>
          <RuntimeShader
            source={effect}
            uniforms={{
              res: [geo.w, geo.h],
              radius,
              edge: Math.max(18, Math.min(geo.h * 0.42, 30)),
              light,
              blurStep: 5,
            }}
          >
            {/* rect 用负偏移把「屏幕坐标」搬到「玻璃局部坐标」:
                玻璃左上角在屏幕上 (gx,gy),正文左上角在 (tx,ty),
                于是正文图要画在 (tx-gx, ty-gy) 处才对得上。 */}
            <ImageShader
              image={snapshot as never}
              fit="fill"
              rect={{ x: geo.ox, y: geo.oy, width: geo.tw, height: geo.th }}
            />
          </RuntimeShader>
        </Fill>
      </Canvas>
    </View>
  )
}

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​​​‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠