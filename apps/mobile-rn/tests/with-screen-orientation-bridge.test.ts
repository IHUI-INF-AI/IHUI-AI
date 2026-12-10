// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 屏幕方向桥 manifest 判据（2026-12-11，替代已删除的 with-sensor-landscape.test.ts）。
 *
 * 为什么不在真机上验：`android/` 是 prebuild 产物、不进 git，真机验只能证明"本机那份
 * AndroidManifest.xml 被手改过"，证明不了下次 `prebuild --clean` 还能生成对的值。
 * 这里直接钉住 plugin 的纯变更函数（唯一实现，plugin 与测试同源），断言：
 *   ① `.MainActivity` 的 screenOrientation 被钉成 unspecified（静态竖屏基线）；
 *   ② 历史错误值 `sensorLandscape` 会被覆盖回来（旧插件回潮防线）；
 *   ③ 同文件其他 activity 不被误改；
 *   ④ `<application>` 钉 debuggable=false 且 tools:ignore 含 HardcodedDebugMode；
 *   ⑤ 根节点缺 xmlns:tools 时补齐；
 *   ⑥ 异常形状不抛错。
 */
import { describe, expect, it } from 'vitest'

/* eslint-disable @typescript-eslint/no-require-imports -- plugin 是 CJS 配置模块,Expo 按 require 加载 */
const { applyOrientationManifest } = require('../plugins/withScreenOrientationBridge.cjs') as {
  applyOrientationManifest: (manifest: unknown) => unknown
}

type Activity = { $: Record<string, string> }
type Application = { $: Record<string, string>; activity: Activity[] }
type Manifest = { manifest: { $: Record<string, string>; application: Application[] } }

function apply(
  activities: Activity[],
  applicationAttrs: Record<string, string> = {},
  rootAttrs: Record<string, string> = {},
): Manifest {
  return applyOrientationManifest({
    manifest: {
      $: { ...rootAttrs },
      application: [{ $: { ...applicationAttrs }, activity: activities }],
    },
  }) as Manifest
}

describe('屏幕方向桥 manifest 变更判据', () => {
  it('把 .MainActivity 钉成 unspecified（竖屏基线）', () => {
    const out = apply([{ $: { 'android:name': '.MainActivity' } }])
    expect(out.manifest.application[0]?.activity[0]?.$['android:screenOrientation']).toBe(
      'unspecified',
    )
  })

  it('历史错误值 sensorLandscape 会被覆盖回来（旧插件回潮防线）', () => {
    const out = apply([
      { $: { 'android:name': '.MainActivity', 'android:screenOrientation': 'sensorLandscape' } },
    ])
    expect(out.manifest.application[0]?.activity[0]?.$['android:screenOrientation']).toBe(
      'unspecified',
    )
  })

  it('全名 zh.ai.sq.MainActivity 同样命中', () => {
    const out = apply([{ $: { 'android:name': 'zh.ai.sq.MainActivity' } }])
    expect(out.manifest.application[0]?.activity[0]?.$['android:screenOrientation']).toBe(
      'unspecified',
    )
  })

  it('同文件其他 activity 不被误改', () => {
    const out = apply([
      { $: { 'android:name': '.OtherActivity' } },
      { $: { 'android:name': '.MainActivity' } },
    ])
    expect(out.manifest.application[0]?.activity[0]?.$['android:screenOrientation']).toBeUndefined()
    expect(out.manifest.application[0]?.activity[1]?.$['android:screenOrientation']).toBe(
      'unspecified',
    )
  })

  it('application 钉 debuggable=false 且 tools:ignore 含 HardcodedDebugMode（幂等不叠加）', () => {
    const out = apply([{ $: { 'android:name': '.MainActivity' } }], {
      'tools:ignore': 'HardcodedDebugMode,UnusedAttribute',
    })
    expect(out.manifest.application[0]?.$['android:debuggable']).toBe('false')
    const ignore = String(out.manifest.application[0]?.$['tools:ignore'])
    expect(ignore.split(',').filter((s) => s === 'HardcodedDebugMode')).toHaveLength(1)
    expect(ignore).toContain('UnusedAttribute')
  })

  it('根节点缺 xmlns:tools 时补齐', () => {
    const out = apply([{ $: { 'android:name': '.MainActivity' } }])
    expect(out.manifest.$['xmlns:tools']).toBe('http://schemas.android.com/tools')
  })

  it('manifest 形状异常时不抛错（缺 application 静默放过）', () => {
    expect(() => applyOrientationManifest(undefined)).not.toThrow()
    expect(() => applyOrientationManifest({})).not.toThrow()
    expect(() => applyOrientationManifest({ manifest: {} })).not.toThrow()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
