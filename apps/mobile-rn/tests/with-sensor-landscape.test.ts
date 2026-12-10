// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 横屏锁定判据(2026-12-10)。
 *
 * 为什么不在真机上验:`android/` 是 prebuild 产物、不进 git,真机验只能证明"本机那份
 * AndroidManifest.xml 被手改过",证明不了下次 prebuild 还能生成对的值。这里直接钉住
 * plugin 依赖的纯变更函数(唯一实现,plugin 与测试同源),断言:
 *   ① `.MainActivity` 的 screenOrientation 被写成 sensorLandscape;
 *   ② 模板原值为 unspecified 时照样覆盖(真机旧包竖屏的那一档);
 *   ③ 同文件其他 activity 不被误改(不许把整份 manifest 一刀切)。
 */
import { describe, expect, it } from 'vitest'

/* eslint-disable @typescript-eslint/no-require-imports -- plugin 是 CJS 配置模块,Expo 按 require 加载 */
const { setSensorLandscape } = require('../plugins/sensor-landscape-manifest.cjs') as {
  setSensorLandscape: (manifest: unknown) => unknown
}

type Activity = { $: Record<string, string> }
type Manifest = { application: Array<{ activity: Activity[] }> }

function applyPlugin(activities: Activity[]): Activity[] {
  const manifest = setSensorLandscape({ application: [{ activity: activities }] }) as Manifest
  return manifest.application[0]?.activity ?? []
}

describe('横屏锁定 manifest 变更判据', () => {
  it('把 .MainActivity 写成 sensorLandscape', () => {
    const activities = applyPlugin([{ $: { 'android:name': '.MainActivity' } }])
    expect(activities[0]?.$['android:screenOrientation']).toBe('sensorLandscape')
  })

  it('模板原值为 unspecified 时照样覆盖(真机旧包竖屏那一档)', () => {
    const activities = applyPlugin([
      { $: { 'android:name': '.MainActivity', 'android:screenOrientation': 'unspecified' } },
    ])
    expect(activities[0]?.$['android:screenOrientation']).toBe('sensorLandscape')
  })

  it('同文件其他 activity 不被误改', () => {
    const activities = applyPlugin([
      { $: { 'android:name': '.OtherActivity' } },
      { $: { 'android:name': '.MainActivity' } },
    ])
    expect(activities[0]?.$['android:screenOrientation']).toBeUndefined()
    expect(activities[1]?.$['android:screenOrientation']).toBe('sensorLandscape')
  })

  it('manifest 形状异常时不抛错(缺 application/activity 一律静默放过)', () => {
    expect(() => setSensorLandscape(undefined)).not.toThrow()
    expect(() => setSensorLandscape({})).not.toThrow()
    expect(() => setSensorLandscape({ application: [{}] })).not.toThrow()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
