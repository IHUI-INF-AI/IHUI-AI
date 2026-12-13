// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Expo Config Plugin:把官方开屏图写进 Android 原生资源,并修正 splash 样式。
 *
 * 为什么必须自己写(均为实测结论,非推测):
 *   mobile-rn 未安装 expo-splash-screen,prebuild 走 @expo/prebuild-config 的 legacy 分支
 *   (createLegacyPlugin 的 fallback)。该分支**不会生成**
 *   res/drawable-* /splashscreen_logo.png —— 原生目录里留的是 Android 模板自带的灰白占位图。
 *   证据:把 assets/splash-icon.png 临时换成品红圆后重跑 prebuild,产物像素纹丝不动。
 *   同时模板 styles.xml 里
 *     <item name="android:windowBackground">@drawable/splashscreen_logo</item>
 *   直接指向那张 png,BitmapDrawable 默认 FILL 会把它拉伸填满整屏,图形会变形。
 *
 * 本插件做五件事:
 *   1. 把 assets/splash/drawable-{density}/splashscreen_logo.png 复制进原生 res(亮档,
 *      仅保留资源兼容,当前原生层不再引用它);
 *   2. 把 assets/splash/drawable-night-{density}/splashscreen_logo.png 复制进
 *      res/drawable-night-*(暗档,同样仅保留兼容);
 *   3. 写 res/drawable/ic_launcher_background.xml(纯色 layer-list,不再放 bitmap;
 *      2026-12-13 机主定案:原生开屏只做纯色过渡,品牌画面只由 JS LaunchScreen 表达);
 *   4. 把 Theme.App.SplashScreen 的 windowBackground 指向该 layer-list,
 *      并把 splashscreen_background 定为亮档纸白 / 暗档墨黑 —— 亮色写 values/colors.xml,
 *      暗色写 values-night/colors.xml(night 限定符优先级高于 version,API ≤ 30 与 31+ 同时生效);
 *   5. 写 res/values-v31/styles.xml 补齐 Android 12+(API 31+)的系统 SplashScreen:
 *      windowSplashScreenBackground 用品牌底色,windowSplashScreenAnimatedIcon 用
 *      res/drawable/splashscreen_transparent.xml 全透明 shape —— 系统不再显示第二枚 logo。
 *
 * 画布配色单一来源(2026-12-13 同一纸色收口):亮档 #F5F5F5(= tokens.surface.bg)、
 * 暗档 #242424(= tokens.surface.bg),与 app.json splash.dark 及 JS 启动屏
 * src/components/LaunchScreen.tsx 的 paletteFor() 逐值一致 —— 改一处必须四处同改,
 * 否则原生图与 JS 首帧之间会闪一条色差。
 *
 * 暗档不再用 #0A0A0C:JS 启动屏淡出后是登录页/主应用的 surface.bg #242424,
 * 开屏若仍是墨黑,真机上会看到「黑一下再灰一下」的第二道拼贴。
 *
 * 源图由 scripts/regen-app-icons.py 生成,换 logo 后重跑脚本 + 重新出包即可。
 */
const fs = require('fs')
const path = require('path')

const {
  withDangerousMod,
  withAndroidStyles,
  withAndroidColors,
  withAndroidColorsNight,
  AndroidConfig,
} = require('expo/config-plugins')

const SPLASH_SOURCE_DIR = path.join('assets', 'splash')
const DENSITIES = ['mdpi', 'hdpi', 'xhdpi', 'xxhdpi', 'xxxhdpi']
const STYLE_NAME = 'Theme.App.SplashScreen'
// 2026-10-27 机主否决**整屏黑**开屏("你是用户你会愿意看?"):亮色设备上不压黑底,
// 品牌飘带直接落在与页面同色的纸白上,由浅紫→浅蓝的柔光衬出层次。
// 2026-12-13 同一纸色收口:亮档取 App 页面底 #F5F5F5(不再用纯白 —— 纯白与页面浅灰之间
// 会闪一条边);暗档同样取 App 页面底 #242424,由 values-night/colors.xml 切换,
// 与 JS 启动屏 paletteFor() 的暗档同值。三处同值见头注。
const SPLASH_COLOR = '#F5F5F5'
const SPLASH_COLOR_DARK = '#242424'

// 2026-12-13 机主定案:原生层只做纯色过渡,不再画品牌标。
// 用户点图标后到 JS 首帧之间,系统启动窗口只铺纸白/墨黑,避免"小标 → 完整页"两段式;
// 品牌画面只由 JS LaunchScreen 表达,原生不再出现第二枚 logo。
const LAYER_LIST = `<?xml version="1.0" encoding="utf-8"?>
<layer-list xmlns:android="http://schemas.android.com/apk/res/android">
    <item android:drawable="@color/splashscreen_background" />
</layer-list>
`

// Android 12+ 的系统 SplashScreen 必须给一个 icon 资源。这里用全透明 shape,
// 让系统只画 windowSplashScreenBackground,不再把品牌标裁成圆盘。
const TRANSPARENT_ICON = `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
  <solid android:color="@android:color/transparent" />
  <size android:width="1dp" android:height="1dp" />
</shape>
`

// API 31+ 的系统 SplashScreen 主题:windowBackground 保留(启动窗口撤下后 Activity
// 先铺这张图,与开屏无缝衔接),另两条才是系统真正读取的品牌色与开屏图标。
const V31_STYLES = `<?xml version="1.0" encoding="utf-8"?>
<resources>
  <style name="Theme.App.SplashScreen" parent="AppTheme">
    <item name="android:windowBackground">@drawable/ic_launcher_background</item>
    <item name="android:windowSplashScreenBackground">@color/splashscreen_background</item>
    <item name="android:windowSplashScreenAnimatedIcon">@drawable/splashscreen_transparent</item>
    <item name="android:windowLightStatusBar">@bool/splash_status_bar_light</item>
  </style>
</resources>
`

/**
 * 系统启动窗口的状态栏图标明暗(2026-12-12 模拟器亮档冷启实测补)。
 *
 * 症状:纸白原生开屏上,时间/电量/信号是白色,几乎不可见;等 JS 首帧把 barStyle
 * 设成 dark 才恢复。原生开屏发生在 JS 之前,只能由主题决定初始外观。
 *
 * 用 bool 资源而不是两份 styles.xml:values-night/ 一旦出现 styles.xml,会按 night
 * 限定符整体盖掉 values-v31 的同名样式(本文件头注已记),Android 12+ 的品牌开屏
 * 反而丢失。bool 资源走 night 限定符只换值,样式引用不变。
 */
const BOOLS_LIGHT = `<?xml version="1.0" encoding="utf-8"?>
<resources>
  <bool name="splash_status_bar_light">true</bool>
</resources>
`
const BOOLS_NIGHT = `<?xml version="1.0" encoding="utf-8"?>
<resources>
  <bool name="splash_status_bar_light">false</bool>
</resources>
`

/**
 * 暗档整份覆写:Theme.App.SplashScreen 的 windowLightStatusBar 在亮档用了字面量 true,
 * 夜里必须显式改回 false,否则墨黑开屏配深色图标(等于看不见)。night 限定符会整体
 * 盖掉同名样式,所以这里把该样式在亮档的全部 item 逐条重写,不能只写一行。
 * 另补 values-night-v31:Android 12+ 的系统 SplashScreen 三条属性不能丢。
 */
const LEGACY_NIGHT_STYLES = `<?xml version="1.0" encoding="utf-8"?>
<resources>
  <style name="Theme.App.SplashScreen" parent="AppTheme">
    <item name="android:windowBackground">@drawable/ic_launcher_background</item>
    <item name="android:windowLightStatusBar">false</item>
  </style>
</resources>
`
const V31_NIGHT_STYLES = `<?xml version="1.0" encoding="utf-8"?>
<resources>
  <style name="Theme.App.SplashScreen" parent="AppTheme">
    <item name="android:windowBackground">@drawable/ic_launcher_background</item>
    <item name="android:windowSplashScreenBackground">@color/splashscreen_background</item>
    <item name="android:windowSplashScreenAnimatedIcon">@drawable/splashscreen_transparent</item>
    <item name="android:windowLightStatusBar">false</item>
  </style>
</resources>
`

const withSplashDrawables = (config) =>
  withDangerousMod(config, [
    'android',
    async (cfg) => {
      const resDir = path.join(cfg.modRequest.platformProjectRoot, 'app', 'src', 'main', 'res')
      const srcDir = path.join(cfg.modRequest.projectRoot, SPLASH_SOURCE_DIR)
      if (!fs.existsSync(srcDir)) {
        throw new Error(
          `[withSplash] 缺少 ${SPLASH_SOURCE_DIR}/,请先执行 scripts/regen-app-icons.py`,
        )
      }

      for (const density of DENSITIES) {
        const from = path.join(srcDir, `drawable-${density}`, 'splashscreen_logo.png')
        const toDir = path.join(resDir, `drawable-${density}`)
        await fs.promises.mkdir(toDir, { recursive: true })
        await fs.promises.copyFile(from, path.join(toDir, 'splashscreen_logo.png'))

        // 暗档:系统深色模式按 night 限定符自动取 drawable-night-*,不用运行时判断
        const nightFrom = path.join(srcDir, `drawable-night-${density}`, 'splashscreen_logo.png')
        const nightToDir = path.join(resDir, `drawable-night-${density}`)
        await fs.promises.mkdir(nightToDir, { recursive: true })
        await fs.promises.copyFile(nightFrom, path.join(nightToDir, 'splashscreen_logo.png'))

        // Android 12+ 专用透明图标:带底色画布会被系统裁成一块圆盘(实测亮档灰圆),
        // v31 样式只引用这一张;legacy layer-list 仍用上面的带底色画布。
        const iconFrom = path.join(srcDir, `drawable-${density}`, 'splashscreen_icon.png')
        await fs.promises.copyFile(iconFrom, path.join(toDir, 'splashscreen_icon.png'))
        const nightIconFrom = path.join(
          srcDir,
          `drawable-night-${density}`,
          'splashscreen_icon.png',
        )
        await fs.promises.copyFile(nightIconFrom, path.join(nightToDir, 'splashscreen_icon.png'))
      }

      const drawableDir = path.join(resDir, 'drawable')
      await fs.promises.mkdir(drawableDir, { recursive: true })
      await fs.promises.writeFile(
        path.join(drawableDir, 'ic_launcher_background.xml'),
        LAYER_LIST,
        'utf8',
      )
      await fs.promises.writeFile(
        path.join(drawableDir, 'splashscreen_transparent.xml'),
        TRANSPARENT_ICON,
        'utf8',
      )

      const v31Dir = path.join(resDir, 'values-v31')
      await fs.promises.mkdir(v31Dir, { recursive: true })
      await fs.promises.writeFile(path.join(v31Dir, 'styles.xml'), V31_STYLES, 'utf8')

      // 原生启动窗口的状态栏图标明暗:亮档深色图标、暗档浅色图标。
      const valuesDir = path.join(resDir, 'values')
      await fs.promises.mkdir(valuesDir, { recursive: true })
      await fs.promises.writeFile(path.join(valuesDir, 'bools.xml'), BOOLS_LIGHT, 'utf8')
      const valuesNightDir = path.join(resDir, 'values-night')
      await fs.promises.mkdir(valuesNightDir, { recursive: true })
      await fs.promises.writeFile(path.join(valuesNightDir, 'bools.xml'), BOOLS_NIGHT, 'utf8')
      await fs.promises.writeFile(
        path.join(valuesNightDir, 'styles.xml'),
        LEGACY_NIGHT_STYLES,
        'utf8',
      )
      const v31NightDir = path.join(resDir, 'values-night-v31')
      await fs.promises.mkdir(v31NightDir, { recursive: true })
      await fs.promises.writeFile(
        path.join(v31NightDir, 'styles.xml'),
        V31_NIGHT_STYLES,
        'utf8',
      )
      return cfg
    },
  ])

const withSplashWindowBackground = (config) =>
  withAndroidStyles(config, (cfg) => {
    // 模板里已有 Theme.App.SplashScreen,先摘掉旧 windowBackground 再写,避免重复项
    const styles = cfg.modResults.resources.style || []
    const target = styles.find((style) => style.$?.name === STYLE_NAME)
    if (target) {
      target.item = (target.item || []).filter(
        (item) =>
          item.$?.name !== 'android:windowBackground' &&
          item.$?.name !== 'android:windowLightStatusBar',
      )
    }
    cfg.modResults = AndroidConfig.Styles.assignStylesValue(cfg.modResults, {
      add: true,
      parent: { name: STYLE_NAME, parent: 'AppTheme' },
      name: 'android:windowBackground',
      value: '@drawable/ic_launcher_background',
    })
    cfg.modResults = AndroidConfig.Styles.assignStylesValue(cfg.modResults, {
      add: true,
      parent: { name: STYLE_NAME, parent: 'AppTheme' },
      name: 'android:windowLightStatusBar',
      // 启动窗口主题必须用**字面量**:Android 15 的 starting window 不解析 @bool 引用,
      // 实测 @bool/splash_status_bar_light=true 仍给白图标,改成 true 才生效。
      // 暗档由 values-night/styles.xml + values-night-v31/styles.xml 整份覆写为 false。
      value: 'true',
    })
    // AppTheme 的窗口底同样换成开屏 layer-list(2026-12-11 实测):
    // 系统开屏撤下后、JS 首帧画出来之前,Hermes 冷启动还有约 1s 只看得见窗口底;
    // 原来这里是纯色 app_window_background(暗档 #242424),表现为一块灰屏。
    // 换成品牌图后,系统开屏 → 窗口底 → JS 启动屏三段同图同色,全程不露灰。
    const appTheme = styles.find((style) => style.$?.name === 'AppTheme')
    if (appTheme) {
      appTheme.item = (appTheme.item || []).filter(
        (item) =>
          item.$?.name !== 'android:windowBackground' &&
          item.$?.name !== 'android:windowLightStatusBar',
      )
    }
    cfg.modResults = AndroidConfig.Styles.assignStylesValue(cfg.modResults, {
      add: true,
      parent: { name: 'AppTheme' },
      name: 'android:windowBackground',
      value: '@drawable/ic_launcher_background',
    })
    // Activity 常驻主题也钉同一份 bool:系统开屏撤下后、RN 首帧前,窗口仍按 AppTheme
    // 画状态栏;只给 SplashScreen 主题会在换主题的一瞬回白。
    cfg.modResults = AndroidConfig.Styles.assignStylesValue(cfg.modResults, {
      add: true,
      parent: { name: 'AppTheme' },
      name: 'android:windowLightStatusBar',
      value: '@bool/splash_status_bar_light',
    })
    return cfg
  })

const withSplashBackgroundColor = (config) =>
  withAndroidColors(config, (cfg) => {
    cfg.modResults = AndroidConfig.Colors.assignColorValue(cfg.modResults, {
      name: 'splashscreen_background',
      value: SPLASH_COLOR,
    })
    // ReactRootView 的默认底色取 app_window_background(模板原值亮档 #F5F5F5 / 暗档 #242424):
    // 暗档那块灰正是它 —— 系统开屏撤下后、JS 首帧上屏前,以及 Nav 换树的一瞬都会露出来。
    // 拉成开屏同色后,这些缝隙与启动画布连成一片,只剩"暗一下"而不是"灰一下"。
    cfg.modResults = AndroidConfig.Colors.assignColorValue(cfg.modResults, {
      name: 'app_window_background',
      value: SPLASH_COLOR,
    })
    return cfg
  })

/**
 * 暗档开屏底色(2026-12-11):写 values-night/colors.xml,与亮档同名同键。
 * 供 legacy layer-list 与 API31 的 windowSplashScreenBackground 共用 —— 两处都引用
 * @color/splashscreen_background,系统按 night 限定符自动换值,不需要第二份 styles.xml
 * (多写 values-night/styles.xml 会盖掉 values-v31,深色 Android 12+ 反而退回无品牌开屏)。
 */
const withSplashBackgroundColorNight = (config) =>
  withAndroidColorsNight(config, (cfg) => {
    cfg.modResults = AndroidConfig.Colors.assignColorValue(cfg.modResults, {
      name: 'splashscreen_background',
      value: SPLASH_COLOR_DARK,
    })
    cfg.modResults = AndroidConfig.Colors.assignColorValue(cfg.modResults, {
      name: 'app_window_background',
      value: SPLASH_COLOR_DARK,
    })
    return cfg
  })

module.exports = (config) =>
  withSplashBackgroundColorNight(
    withSplashBackgroundColor(withSplashWindowBackground(withSplashDrawables(config))),
  )
