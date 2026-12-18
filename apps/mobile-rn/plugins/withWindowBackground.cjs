// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 2026-12-09 立:把 AppTheme 的窗口底色钉住,消除"切屏露系统深色底"。
//
// 为什么必须走 plugin 而不是直改 xml:`apps/mobile-rn/android/` 整目录在 .gitignore 内
// (Expo prebuild 生成物),直改既不进仓、也会被下一次 prebuild 洗回 DayNight 默认
// —— AppTheme 继承 Theme.AppCompat.DayNight 且模板不写 windowBackground,
// 深色系统下 RN 视图重新挂载的瞬间露出的就是系统深色底(真机实拍:切 Tab 首帧近纯黑)。
//
// 三件事:
//   1. values/colors.xml        追加 app_window_background = #F5F5F5
//   2. values-night/colors.xml  追加 app_window_background = #242424
//      (两值与 packages/design-tokens/src/styles/tokens.css 的 --color-background 同值,
//       不新造中间色;改 token 时这里要同步)
//   3. values/styles.xml 的 AppTheme 追加 android:windowBackground=@color/app_window_background
//      (先摘旧项再写,避免重复项)
//
// 与 withSplash.cjs 的分工:那一份只管 Theme.App.SplashScreen(启动窗口),
// 本份只管 AppTheme(启动后 Activity 常驻主题)。两者互不覆盖。
const fs = require('fs')
const path = require('path')

const { withDangerousMod, withAndroidStyles, withAndroidColors, AndroidConfig } = require(
  'expo/config-plugins',
)

const STYLE_NAME = 'AppTheme'
const COLOR_NAME = 'app_window_background'
const LIGHT = '#F5F5F5'
const DARK = '#242424'

const withLightColor = (config) =>
  withAndroidColors(config, (cfg) => {
    cfg.modResults = AndroidConfig.Colors.assignColorValue(cfg.modResults, {
      name: COLOR_NAME,
      value: LIGHT,
    })
    return cfg
  })

const withAppThemeWindowBackground = (config) =>
  withAndroidStyles(config, (cfg) => {
    const styles = cfg.modResults.resources.style || []
    const target = styles.find((style) => style.$?.name === STYLE_NAME)
    if (target) {
      target.item = (target.item || []).filter((item) => item.$?.name !== 'android:windowBackground')
    }
    cfg.modResults = AndroidConfig.Styles.assignStylesValue(cfg.modResults, {
      add: true,
      parent: { name: STYLE_NAME },
      name: 'android:windowBackground',
      value: `@color/${COLOR_NAME}`,
    })
    return cfg
  })

// values-night 只放一条颜色:本目录若出现 styles.xml 会按 night 限定符整体覆盖同名样式
// (withSplash.cjs 头注已记这条平台行为),所以这里刻意只写 colors.xml。
const withDarkColor = (config) =>
  withDangerousMod(config, [
    'android',
    async (cfg) => {
      const resDir = path.join(cfg.modRequest.platformProjectRoot, 'app', 'src', 'main', 'res')
      const nightDir = path.join(resDir, 'values-night')
      await fs.promises.mkdir(nightDir, { recursive: true })
      const file = path.join(nightDir, 'colors.xml')

      let body = '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n</resources>\n'
      if (fs.existsSync(file)) body = await fs.promises.readFile(file, 'utf8')

      // 已存在同名条目就就地替换,否则插到 </resources> 之前 —— 幂等,重复 prebuild 不会堆叠
      const line = `  <color name="${COLOR_NAME}">${DARK}</color>`
      const existing = new RegExp(`\\s*<color name="${COLOR_NAME}">[^<]*</color>`, 'g')
      if (existing.test(body)) {
        body = body.replace(existing, `\n${line}`)
      } else {
        body = body.replace('</resources>', `${line}\n</resources>`)
      }
      await fs.promises.writeFile(file, body, 'utf8')
      return cfg
    },
  ])

module.exports = (config) => withDarkColor(withAppThemeWindowBackground(withLightColor(config)))
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
