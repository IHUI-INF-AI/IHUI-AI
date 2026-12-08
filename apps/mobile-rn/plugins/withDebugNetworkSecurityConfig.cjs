// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * debug 源集明文网络配置插件（mobile-rn）。
 *
 * 背景（2026-12-05 实测）：
 * - `plugins/withCarrier.cjs` 把 main 的 `network_security_config.xml` 写成
 *   `base-config cleartextTrafficPermitted="false"`，这是生产安全收口。
 * - Android 的 `networkSecurityConfig` 优先级高于 manifest 的
 *   `android:usesCleartextTraffic`，因此 debug 清单里那句 `true` 被它盖掉，
 *   Metro（http://localhost:8081）连不上，应用落到
 *   `loadJSBundleFromAssets` 并报 `Unable to load script`。
 *
 * 出路不是放宽 main，而是给 debug 源集放一份同名资源：
 * `app/src/debug/res/xml/network_security_config.xml`。
 * Android 资源合并时 debug 覆盖 main，release 仍取 main 的 false，互不影响。
 *
 * `android/` 整目录不入仓，手写会被下次 prebuild 洗掉，所以由本插件生成。
 */
const { withDangerousMod } = require('expo/config-plugins')
const fs = require('fs')
const path = require('path')

const DEBUG_NSC = `<?xml version="1.0" encoding="utf-8"?>
<!-- 仅 debug 源集覆盖：允许 Metro / 本地 adb reverse 的明文回环；release 仍走 main 的 base=false。 -->
<network-security-config>
    <base-config cleartextTrafficPermitted="true" />
</network-security-config>
`

function withDebugNetworkSecurityConfig(config) {
  return withDangerousMod(config, [
    'android',
    (modConfig) => {
      const projRoot =
        modConfig._modSourcePath ||
        modConfig.platformProjectRoot ||
        modConfig.modRequest?.platformProjectRoot ||
        ''
      if (!projRoot) {
        console.warn('[withDebugNetworkSecurityConfig] 跳过：无法获取 Android 项目根')
        return modConfig
      }
      const dir = path.join(projRoot, 'app', 'src', 'debug', 'res', 'xml')
      const file = path.join(dir, 'network_security_config.xml')
      try {
        fs.mkdirSync(dir, { recursive: true })
        if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== DEBUG_NSC) {
          fs.writeFileSync(file, DEBUG_NSC, 'utf8')
        }
      } catch (e) {
        console.warn('[withDebugNetworkSecurityConfig] 写入失败（不阻断 prebuild）:', e)
      }
      return modConfig
    },
  ])
}

module.exports = withDebugNetworkSecurityConfig
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
