// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 原生启动窗口的状态栏图标明暗(2026-12-12 模拟器亮档冷启实测补)。
 *
 * 症状:纸白原生开屏(系统 splash + windowBackground)上,时间/电量/信号是白色,
 * 几乎不可见;等 JS 首帧把 barStyle 设成 dark 才恢复。
 *
 * 为什么主题里已经写了 windowLightStatusBar 还不够:
 * targetSdk 36 + Android 15 强制 edge-to-edge,Activity 启动窗口阶段该主题属性不再
 * 可靠(APK 里 0x010104e0 确实编译进 Theme.App.SplashScreen,模拟器仍给白图标)。
 * 唯一稳的时机是 Activity 真正拿到 window 之后 —— 在 super.onCreate 之后显式调
 * WindowInsetsControllerCompat,按当前系统深浅色落一次;之后 JS 的 <StatusBar>
 * 继续接管,二者不冲突。
 *
 * android/ 整目录在 .gitignore 内,手改 MainActivity 下次 prebuild 即被洗掉,所以
 * 必须由本插件重放。注入点:
 *   ① imports:android.content.res.Configuration、androidx.core.view.WindowCompat;
 *   ② super.onCreate(...) 之后调用 applyLaunchStatusBarAppearance();
 *   ③ 类内补一个 private fun,按 uiMode 的 night 位决定 isAppearanceLightStatusBars。
 */
const { withMainActivity } = require('expo/config-plugins')

const CALL = 'applyLaunchStatusBarAppearance()'
const METHOD = `  /**
   * Android 15(edge-to-edge 强制)起,主题里的 android:windowLightStatusBar 对启动窗口
   * 不再可靠:纸白原生开屏上仍给白色时间/电量(模拟器冷启实测)。在 super.onCreate
   * 之后按系统深浅色再显式落一次,覆盖原生开屏与 JS 首帧之间的窗口。
   */
  private fun applyLaunchStatusBarAppearance() {
    val night =
      (resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK) ==
        Configuration.UI_MODE_NIGHT_YES
    WindowCompat.getInsetsController(window, window.decorView).isAppearanceLightStatusBars = !night
  }

`

function ensureImport(contents, line) {
  if (contents.includes(line)) return contents
  // 插在第一个空行后的 import 区块末尾:锚点用 Expo 模板必有的 expo.modules 导入
  const anchor = 'import expo.modules.ReactActivityDelegateWrapper'
  if (contents.includes(anchor)) return contents.replace(anchor, `${anchor}\n${line}`)
  return `${line}\n${contents}`
}

module.exports = (config) =>
  withMainActivity(config, (cfg) => {
    let contents = cfg.modResults.contents
    contents = ensureImport(contents, 'import android.content.res.Configuration')
    contents = ensureImport(contents, 'import androidx.core.view.WindowCompat')

    if (!contents.includes(CALL)) {
      contents = contents.replace(
        /(super\.onCreate\((?:null|savedInstanceState)\))/,
        `$1\n    ${CALL}`,
      )
    }

    if (!contents.includes('private fun applyLaunchStatusBarAppearance()')) {
      const anchor = '  override fun getMainComponentName(): String = "main"'
      if (contents.includes(anchor)) {
        contents = contents.replace(anchor, `${METHOD}${anchor}`)
      }
    }

    cfg.modResults.contents = contents
    return cfg
  })
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
