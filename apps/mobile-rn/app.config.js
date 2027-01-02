// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Expo 动态配置(mobile-rn 端)。
 * 读取 app.json 的 extra 字段,注入 react-native-wechat-lib config plugin。
 *
 * 运行时(EAS Build / expo prebuild)会执行本文件,生成原生代码:
 *   - iOS Info.plist + AppDelegate 钩子
 *   - Android AndroidManifest + WXEntryActivity / WXPayEntryActivity
 */
const pkg = require('./package.json')
const { existsSync } = require('node:fs')

/**
 * 对外版本号的单一真源(2026-11-28 立,李总:"app 版本号多端全部统一为 1.28")。
 *
 * 真源在仓库根 `app-version.json`,RN / 小程序 / Web / 桌面 / 扩展 / Capacitor 六端
 * 全部由 `scripts/sync-app-version.mjs` 从这一份派生。这里读它而不是 pkg.version,
 * 是因为 package.json 版本要满足 semver 三段(1.28.0),而对外展示统一是两段(1.28)。
 *
 * 读不到(部分构建上下文只 COPY 了 apps 目录)时回落 pkg.version —— 与旧行为一致,
 * 不制造假失败。
 */
function readMarketingVersion() {
  try {
    const fs = require('node:fs')
    const path = require('node:path')
    const raw = fs.readFileSync(path.join(__dirname, '..', '..', 'app-version.json'), 'utf8')
    const value = JSON.parse(raw).version
    return typeof value === 'string' && /^\d+\.\d+(?:\.\d+)?$/.test(value.trim())
      ? value.trim()
      : null
  } catch {
    return null
  }
}

/**
 * 端侧模型原生依赖探测(2026-11-28 立)。
 *
 * llama.rn 是可选能力:没装时**不能**把这个 plugin 放进配置 —— Expo 在解析 plugins
 * 阶段会 require.resolve 它,装不上就直接让整次 prebuild / EAS 构建失败。
 * 装好之后再走这里,一次构建把 iOS Metal / Android OpenCL 面带上。
 */
function hasLlamaRn() {
  try {
    require.resolve('llama.rn/package.json')
    return true
  } catch {
    return false
  }
}

/**
 * 内部安装序号(android.versionCode / ios.buildNumber)的唯一来源(2026-12-16 立,
 * 李总定档「对内对外也都只有一个版本」):由对外版本号(仓库根 app-version.json,
 * 经 package.json 同步进来)按位换算,不再有第二套号段。
 *
 *   major*100000000 + minor*100000 + patch*1000 : 1.33.4 → 103304000
 *   1.33.5 → 103305000 · 1.34.0 → 103400000 · 2.0.0 → 200000000
 *
 * 为什么这样换:
 *   · 一份真源:对外展示 1.33.4、安装序号 103304000 是同一串的两种写法,没有"第二个版本";
 *   · 单调:版本号末位个位数规则(1.28.6 后必进 1.29.0)保证换算号只升不降;
 *   · 跨号段安全:103,304,000 高于历史遗留最大号(真机 30000256 / 线上 26160178),
 *     老装机覆盖安装不会被「防降级闸」拦死(2026-12-16 前用时间戳 YYMMDDHH 与手工
 *     覆盖口 IHUI_VERSION_CODE,号段漂成 26160xxx / 30000xxx 两套才把更新链搞哑);
 *   · ≤ 2100000000(Android/Play 的 versionCode 天花板)。
 *
 * 覆盖口 IHUI_VERSION_CODE 保留但只许填「同一枚换算值」:填别的数 = 又造第二个版本,抛错。
 * 与 scripts/app-version-code.mjs 的 versionToCode 同式(该脚本给 Web 构建号与发版脚本用;
 * 本文件必须内联 —— 守门 201 在 scratch 目录里单独求值 app.config.js,require 不到仓内脚本)。
 */
const VERSION_CODE_CEILING = 2100000000

function versionToBuildCode(version) {
  const m = /^(\d{1,2})\.(\d{1,3})\.(\d)$/.exec(
    String(version ?? '')
      .trim()
      .replace(/^v/, ''),
  )
  if (!m) {
    throw new Error(
      `[app.config] 版本号 ${JSON.stringify(version)} 不是「两点三段、末位个位数」形态(如 1.33.4),无法换算 versionCode`,
    )
  }
  const code = Number(m[1]) * 100000000 + Number(m[2]) * 100000 + Number(m[3]) * 1000
  if (code > VERSION_CODE_CEILING) {
    throw new Error(
      `[app.config] versionCode ${code} 超过 Android/Play 上限 ${VERSION_CODE_CEILING}`,
    )
  }
  return code
}

/** 对外版本号(来源同 displayVersion 未注入时的兜底:app-version.json → package.json)。 */
function resolveBuildNumber(baseVersion = readMarketingVersion() || pkg.version) {
  const code = versionToBuildCode(baseVersion)
  const override = process.env.IHUI_VERSION_CODE
  if (override !== undefined && override !== '') {
    if (!/^\d+$/.test(override) || Number(override) !== code) {
      throw new Error(
        `[app.config] IHUI_VERSION_CODE='${override}' 与版本号 ${baseVersion} 换算出的 ${code} 不一致 —— ` +
          '对内对外只有一个版本号,安装序号只能由它换算,不许另钉一个号',
      )
    }
  }
  return code
}

// 本版本对应的换算号(尾部再导出给守门 201 读:它的判据是 floor ≤ versionCode ≤ ceiling)。
const VERSION_CODE_FLOOR = versionToBuildCode(readMarketingVersion() || pkg.version)

/**
 * OTA 运行时桶(runtimeVersion)—— 必须与"每次构建自动涨的显示版本"解耦(2026-11-02 立)。
 *
 * 病灶是实测出来的,不是预防性的:旧形态是 app.json 里 `runtimeVersion.policy = "appVersion"`,
 * 它读的是 `expo.version`,而 2026-10-17 起 `expo.version` 被下面的 displayVersion 每次构建
 * 注入成 `<base>.<UTC YYYYMMDD>` ⇒ **桶随构建漂移**。取证(2026-11-02 `eas channel:list`):
 * preview 渠道里唯一一条 update 落在 runtime `0.0.8`,而线上登记的安卓最新包是 `0.0.9`
 * ⇒ 那条 OTA 对任何当前装机用户永久不可达。"发了更新但没人收得到"正是本函数的存在理由。
 *
 * 口径:桶 = **原生基座版本**(package.json 的 version),只在真正重打原生包并抬基座时变;
 * 显示版本继续每次涨(用户要能分辨包)。发 OTA 前若原生面已变而基座未抬,由
 * `scripts/release-mobile-rn.mjs` 的 preflight 判 blocked 并点名,不静默发不兼容包。
 * 覆盖口 IHUI_RUNTIME_VERSION 供"同一基座要分桶灰度"这类场景用。
 */
function resolveRuntimeVersion(pkgVersion = pkg.version) {
  const override = process.env.IHUI_RUNTIME_VERSION
  const value = override && override !== '' ? override : pkgVersion
  if (!/^[0-9][0-9A-Za-z._+-]{0,62}$/.test(String(value))) {
    throw new Error(
      `[app.config] runtimeVersion 非法:'${value}'(须以数字开头、长度 ≤63、字符集 [0-9A-Za-z._+-];` +
        '这是 Expo 对 runtimeVersion 的硬约束,构建期报错优于发出去收不到)',
    )
  }
  return String(value)
}

/**
 * google-services.json 里是否登记了这个包名(2026-11-30 立)。
 * 立因:FCM 的 client 表按包名索引,换包名做自测包时如果照样注入该文件,
 * :app:processReleaseGoogleServices 会以 "No matching client found for package name"
 * 直接让整个 release 构建失败。缺文件或解析失败一律按"不注入"处理(与旧行为同构)。
 */
function hasGoogleServicesClient(packageName) {
  if (!existsSync('./google-services.json')) return false
  try {
    const raw = JSON.parse(require('node:fs').readFileSync('./google-services.json', 'utf8'))
    const clients = Array.isArray(raw.client) ? raw.client : []
    return clients.some(
      (c) =>
        c &&
        c.client_info &&
        c.client_info.android_client_info &&
        c.client_info.android_client_info.package_name === packageName,
    )
  } catch {
    return false
  }
}

/**
 * 版本号双写一致性判据(2026-12-16 恢复随模块导出,守门镜像测试 P1 直接问它、不另抄一份):
 *   IHUI_MOBILE_VERSION(原生 versionName)与 EXPO_PUBLIC_IHUI_MOBILE_VERSION(JS bundle 的 APP_VERSION)
 *   必须成对注入且逐字一致;只给一侧或两侧不等 ⇒ 构建期抛错(否则端内「原生号 ≠ 界面号」,
 *   更新弹窗会把线上旧版判成有更新、自动拉起安装器卡死 installing)。
 *   两处都缺省 ⇒ 返回 null,调用方回落单一真源(readMarketingVersion → package.json)。
 */
function assertMobileVersionParity(nativeVer, bundleVer) {
  const a = typeof nativeVer === 'string' ? nativeVer.trim() : ''
  const b = typeof bundleVer === 'string' ? bundleVer.trim() : ''
  if (!a && !b) return null
  if (!a || !b || a !== b) {
    throw new Error(
      `[app.config] 版本号双写不一致:IHUI_MOBILE_VERSION='${nativeVer ?? ''}' / ` +
        `EXPO_PUBLIC_IHUI_MOBILE_VERSION='${bundleVer ?? ''}' —— 两侧必须成对注入且逐字一致。`,
    )
  }
  return a
}

module.exports = ({ config }) => {
  // 统一从 process.env 读取(单一数据源),fallback 到 app.json extra(向后兼容)
  // eslint 兼容 EAS:WX_APP_APPID 已在 eas.json production env 注入(非 EXPO_PUBLIC_ 前缀,
  // 仅构建机可见,不打包进 bundle)
  const appId =
    process.env.EXPO_PUBLIC_WECHAT_APP_ID || process.env.WX_APP_APPID || config.extra?.WX_APP_APPID
  const universalLink =
    process.env.EXPO_PUBLIC_WECHAT_UNIVERSAL_LINK || config.extra?.WX_UNIVERSAL_LINK
  // 2026-11-04:android.package 增加 env 覆盖口(与上面两个值同构)。
  // 立因:静态分析器(如 knip 的 expo 插件)会用一个 **dummy config context** 调用本函数
  // (getDummyConfigContext: staticConfigPath=null、config={plugins:[]}),里面结构上不含
  // android.package ⇒ 下面这道 fail-closed 守卫必然抛错、整个配置加载失败。给一个 env 口
  // 让"只做静态分析"的调用方显式供值,判据方向不变:三个值仍缺一即抛错,只是多了一条
  // 显式供值通路(EAS/真实构建继续读 app.json 的 zh.ai.sq,env 不设时行为与旧版逐字一致)。
  const androidPackage = process.env.WX_ANDROID_PACKAGE || config.android?.package

  if (!appId || !universalLink || !androidPackage) {
    throw new Error(
      '[app.config] 缺少微信支付配置:app.json 需包含 extra.WX_APP_APPID / extra.WX_UNIVERSAL_LINK / android.package',
    )
  }

  // 运营商一键登录(可选增强,未配置不阻断):闪验 appId + WebView/H5 SDK 地址(单一数据源:env)
  const carrierAppId = process.env.EXPO_PUBLIC_CARRIER_APP_ID || config.extra?.CARRIER_APP_ID
  const carrierWebSdkUrl =
    process.env.EXPO_PUBLIC_CARRIER_WEB_SDK_URL || config.extra?.CARRIER_WEB_SDK_URL

  // 版本号:android.versionCode 与 ios.buildNumber 同源(见 resolveBuildNumber 头注)。
  // prebuild 时分别写入 build.gradle 与 Info.plist;EAS(remote 源)不读这两个值。
  const buildNumber = resolveBuildNumber()
  // 显示版本号(2026-12-16 单一版本号):唯一真源 = 仓库根 app-version.json(经 readMarketingVersion 读入,
  // <base>.<UTC YYYYMMDD> 4 段派生命名已废止)。发版脚本注入的 IHUI_MOBILE_VERSION 必须与它逐字一致
  // (build-mobile-rn-release.ps1 的防版本倒挂闸),同名的 EXPO_PUBLIC_IHUI_MOBILE_VERSION 进入 JS bundle
  // (src/lib/config.ts),两端读同一串 ⇒ 不存在"原生号 ≠ 界面号"。
  const displayVersion =
    assertMobileVersionParity(
      process.env.IHUI_MOBILE_VERSION,
      process.env.EXPO_PUBLIC_IHUI_MOBILE_VERSION,
    ) ||
    readMarketingVersion() ||
    pkg.version

  return {
    ...config,
    version: displayVersion,
    // 把同一个显示版本号塞进 extra(2026-11-28):JS 侧 src/lib/config.ts 走 expo-constants
    // 读 extra.appVersion,于是「原生 versionName」与「界面显示号」在**任何构建形态**下都
    // 是同一串 —— 包括本地 gradlew 构建这种没有注入任何 env 的场景。此前本地包的界面号
    // 回落 package.json(0.0.12)、原生号却是另一个,同一个包两枚版本号。
    extra: {
      ...(config.extra ?? {}),
      appVersion: displayVersion,
      // Android Health Connect 8 项健康读权限用途说明(商店材料对账按
      // scripts/prepare-store-bundle.mjs 的 PERMISSION_EVIDENCE_KEYS 读这一键)。
      healthDataPermission:
        '健康数据:仅在您主动授权后通过系统 Health Connect 读取步数、心率、睡眠、体重、血压、血糖、血氧、体温,用于展示与您主动发起的健康分析',
    },
    // OTA 桶与显示版本解耦(见 resolveRuntimeVersion 头注)——policy:"appVersion" 会把
    // 每次自动涨的 displayVersion 当成桶,导致 OTA 对已装用户永久不可达。
    runtimeVersion: resolveRuntimeVersion(),
    // OTA 渠道钉死(2026-11-06):本地 gradlew 构建不经过 EAS CLI,不会把 channel 烤进包;
    // expo-updates 只从请求头 expo-channel-name 取渠道 ⇒ 不带就是空渠道,EAS 侧永远判"无更新"
    // (发了 OTA 没人收得到)。这里显式带上,与自动发版发布用的 --channel production 对齐。
    updates: {
      ...(config.updates ?? {}),
      // 2026-11-12: 显式钉死 ENABLED。@expo/config-plugins 的 getUpdatesEnabled(config)
      // 只在 updates.enabled 未定义时才回退到「updates.url 是否存在」的隐式判定;
      // 旧 prebuild 产物曾在求值面缺 url 时写出 ENABLED=false,端侧静默回退内嵌包,
      // 使 OTA 对任何装机用户永久不可达(发了更新没人收得到)。显式 true 让配置异常
      // 走 fail loud,而不是又一次静默失效。
      // 2026-11-29: 不在原生启动阶段自动检查/下载。checkOnLaunch=ALWAYS 会在 JS 起来之前
      // 就把更新拉到本地,用户的读条卡还没挂载、下载已经结束;慢网时更会出现「原生在后台
      // 默默下、界面毫无反馈」。改由 lib/ota-update.ts 在首屏后 3 秒统一检查并下载,
      // 读条卡才能从 0% 一路画到 100%。
      // 2026-12-29 隐私合规根治:官方键名是 checkAutomatically(旧稿误写成 checkOnLaunch,
      // Expo 不认这个键,生成的 EXPO_UPDATES_CHECK_ON_LAUNCH 仍是 ALWAYS ⇒ 原生在 JS 与
      // 隐私弹窗之前就向 u.expo.dev 发更新检查,被商店判为同意前收集设备信息/发起网络行为)。
      checkAutomatically: 'NEVER',
      enabled: true,
      requestHeaders: {
        ...((config.updates && config.updates.requestHeaders) ?? {}),
        'expo-channel-name': process.env.IHUI_OTA_CHANNEL || 'production',
      },
    },
    android: {
      ...config.android,
      // 包名与微信支付插件同源(2026-11-30 补):此前 env 口 WX_ANDROID_PACKAGE 只喂给
      // withWechat/withCarrier,applicationId 恒取 app.json 的 zh.ai.sq ⇒ 本地自测包装到
      // 装了商店版的手机上必然 INSTALL_FAILED_UPDATE_INCOMPATIBLE,只能卸载(本地数据全丢)。
      // 现在同一 env 口同时改 applicationId:设 zh.ai.sq.dev 即可与商店版并存、互不降级。
      package: androidPackage,
      versionCode: buildNumber,
      // FCM 客户端配置：本机由 scripts/mobile/fetch-firebase-android-config.mjs 从
      // Firebase Management API 生成（不进仓）。缺文件时不硬塞路径，避免 prebuild 直接崩；
      // 真正出带推送的原生包时由 scripts 先行生成，再把路径交给 expo prebuild/EAS。
      // 2026-11-30:再加一道包名匹配——FCM 的 client 表里只有商店包名，换包名(如
      // zh.ai.sq.dev)自测时强行塞文件会让 :app:processReleaseGoogleServices 直接失败
      // ("No matching client found for package name");不匹配就不注入,该变体没有推送属预期。
      ...(hasGoogleServicesClient(androidPackage)
        ? { googleServicesFile: './google-services.json' }
        : {}),
    },
    ios: { ...config.ios, buildNumber: String(buildNumber) },
    plugins: [
      'expo-secure-store',
      // 系统推送原生模块（2026-11-29）：此前 package.json autolinking exclude 把
      // expo-notifications 排除在原生包外，usePush 的 getExpoPushTokenAsync 必然失败，
      // 设备 token 永远为 0。现在恢复原生链接，并由本插件注入 Android 通知权限/渠道默认。
      'expo-notifications',
      // FCM 后台点击原生桥：android/ 不入仓，必须由 config plugin 在 prebuild 时生成。
      // 2026-11-30 从 c0f59ac 恢复：主分支曾漏合该提交，导致 clean build 会丢失原生桥。
      './plugins/withPushClick.cjs',
      // HMS Push：华为设备用 HMS token，其它 Android 保持 FCM；appId 不是 secret，
      // 不把应用级 Client Secret 写进仓库或 manifest。
      [
        './plugins/withHuaweiPush.cjs',
        { appId: process.env.EXPO_PUBLIC_HUAWEI_PUSH_APP_ID || '115751745' },
      ],
      // Gradle 内存:android/ 不入仓,1G 默认堆在 CI 两档 ABI 构建后会 OOM(2026-11-29 实测)。
      './plugins/withGradleMemory.cjs',
      // R8 压缩与资源收缩(2026-12-15):android/ 不入仓,直改 build.gradle 的 minify 开关与
      // proguard-rules.pro 会在下次 prebuild 被洗回默认 ⇒ 由插件写 gradle.properties 两个开关
      // 并按 PROGUARD 常量重放规则(反射/JNI/RN/Expo 六类 keep + 华为可选类 -dontwarn)。
      // 实测 30000092:APK 117.6MB→108MB,真机 2411DRN47C 启动无 FATAL。
      './plugins/withReleaseR8.cjs',
      // 共享包变更触发重打 JS bundle:createBundle*JsAndAssets 只跟踪 apps/mobile-rn 自身,
      // 改 packages/* 会命中 UP-TO-DATE 复用旧 bundle(2026-12-10 真机实证「我的」页整块缺失)。
      './plugins/withBundleInputs.cjs',
      // 屏幕方向桥 + 主 Activity 方向合法化（2026-12-11 立）：手写进 android/ 的
      // OrientationModule.kt、MainActivity=portrait、application debuggable=false 都在
      // .gitignore 的生成目录里，官方出包每次 prebuild --clean 会整目录重建 ⇒ 必须由插件重放。
      // 方向策略：app.json orientation=portrait（静态永久竖屏基线）+ 运行时原生桥（仅远控强制横屏）。
      './plugins/withScreenOrientationBridge.cjs',
      ...(config.plugins || []),
      ['./plugins/withWechat.cjs', { appId, universalLink, androidPackage }],
      // 运营商一键登录骨架(可选;未配置时 UI 隐藏该入口,走免费自动回填降级)
      [
        './plugins/withCarrier.cjs',
        {
          appId: carrierAppId,
          webSdkUrl: carrierWebSdkUrl,
          androidPackage,
          // 2026-11-01 安全强化:明文例外改成按域名开(旧形态是整 App usesCleartextTraffic=true)。
          // 闪验网关域名住在未入库的 .aar 里,静态拿不到 ⇒ 不猜清单,由部署方供值;
          // 没供值时基础档关死,一键登录失败会按既有设计降级到短信验证码,而不是退回整 App 明文。
          cleartextHosts: process.env.EXPO_PUBLIC_CARRIER_CLEARTEXT_HOSTS || '',
        },
      ],
      // debug 源集明文网络：main 的 nsc 把明文关死，debug 清单的 usesCleartextTraffic
      // 会被 nsc 盖掉，Metro 连不上就落 loadJSBundleFromAssets。此插件只给 debug
      // 放同名资源，release 仍走 main 的 false（2026-12-05 实测）。
      './plugins/withDebugNetworkSecurityConfig.cjs',
      './plugins/withExpoImportFix.cjs',
      // release 产物 API 基址回环闸(2026-12-12):android/ 整目录不入仓,直改 build.gradle 会被
      // 下次 `expo prebuild` 洗掉;本插件注入「判 release bundle 里是否内联了 localhost:<port>
      // 形态的 API 基址」,命中即让构建失败。实测 55s 拦截,替代原先「打完 5m25s、装到设备才发现」。
      './plugins/withReleaseApiBaseGuard.cjs',
      // Android 被控端（2026-12-05）：屏幕采集 + H.264 硬编 + WebSocket 推流 + 无障碍手势注入。
      // 让同账号的电脑/手机接管这台手机的画面；android/ 不入仓，必须由插件在 prebuild 生成。
      // 前台服务(mediaProjection 类型)权限用途文案：商店材料对账按 PERMISSION_EVIDENCE_KEYS 读这一键
      [
        './plugins/withRemoteHost.cjs',
        {
          mediaProjectionPermission: '远程协助:仅在您主动发起并授权后,采集本机屏幕画面推送给同账号设备用于远程操作',
        },
      ],
      // Android 开屏图 + 样式:未装 expo-splash-screen 时 prebuild 的 legacy 分支
      // 不会写 drawable 资源,原生目录里留的是模板灰白占位图(详见插件头注释)
      './plugins/withSplash.cjs',
      // 原生启动窗口状态栏明暗(2026-12-12):targetSdk 36 + Android 15 edge-to-edge 下
      // 主题 windowLightStatusBar 对启动窗口不可靠,纸白开屏会给白图标;必须在
      // MainActivity 拿到 window 后显式落一次。android/ 不入仓,故由插件重放。
      './plugins/withSplashStatusBar.cjs',
      // 窗口底色(2026-12-09):AppTheme 未写 windowBackground,深色系统下切屏首帧露系统深底
      // (真机实拍切 Tab 近纯黑)。本插件把 values / values-night 两档钉到与 tokens.css
      // --color-background 同值;android/ 不入仓,直改 xml 会被下次 prebuild 洗掉。
      './plugins/withWindowBackground.cjs',
      // 原生输入框 chrome:把 RN 模板那份恒画 9-patch 描边的 EditText 背景换成透明件,并钉死
      // AppTheme 的中性强调色(不钉 ⇒ colorControlActivated 回落系统强调色,HyperOS 实测橙)。
      // 必须走 plugin —— android/ 整目录在 .gitignore 内,直改 xml 不进仓、下次 prebuild 即被洗掉
      './plugins/withNativeInputChrome.cjs',
      // 溯源水印(2026-12-16):prebuild 的 colors/styles mods 会重写 values/colors.xml 与
      // styles.xml 并洗掉水印,本插件用 finalized mod 在全部 mod 落盘后从 scripts/watermark.mjs 单一真相源补回。
      './plugins/withProvenanceWatermark.cjs',
      // media3 钉版:react-native-video 6.19.2 期望 1.8.0,依赖图会解到 1.9.0 ⇒ 进播放器
      // NoSuchMethodError 闪退(2026-10-20 真机实测;当时全仓无入口到播放器,崩溃从未暴露)
      './plugins/withMedia3Pin.cjs',
      // 通知铃声 raw 音源:android/ 整目录在 .gitignore 内,裸放 res/raw 不入库、下次 prebuild
      // 即被洗掉;每次 prebuild 由本插件从 assets/sounds/ringtone-*.wav 重新生成 res/raw
      './plugins/withNotificationSounds.cjs',
      // ABI 拆包:release APK 按 reactNativeArchitectures 逐 ABI 产出,
      // 官网只发 arm64-v8a 那份;否则 universal 包把 x86_64 也塞进来(2026-12-06 现读 202.1MB)。
      './plugins/withAndroidAbiSplits.cjs',
      // 签名统一:debug 变体也用正式 keystore(IHUI_RELEASE_* 存在时),让一个应用身份只有一把 key ——
      // 否则 dev client 与 release 各持一把 key,互装不上,每次换包必须先卸载(2026-10-30 实测)
      './plugins/withAndroidSigning.cjs',
      // 危险权限摘除:SYSTEM_ALERT_WINDOW 在 manifest 里而全仓零引用(2026-11-03 实测),
      // 国内商店与工信部通报都按"声明即需说明"处理 ⇒ 摘掉,并以 tools:node=remove 防依赖库再带回
      './plugins/withPermissionPruning.cjs',
      // 应用内整包更新:补 android.permission.REQUEST_INSTALL_PACKAGES(Android 8+ 请求安装
      // 的调用方必须持有,缺了症状是"点了更新什么也不发生")。FileProvider 由 expo-file-system
      // 自带,原生意图由 expo-intent-launcher 提供,只有这条权限需要我们自己声明。
      // 刻意排在 withPermissionPruning 之后:那条只管摘除,本条的"增"要落在最后一步,
      // 万一将来有人误把 REQUEST_INSTALL_PACKAGES 加进摘除集,插件会显式告警而不是静默失效。
      [
        './plugins/withApkInstaller.cjs',
        {
          // 商店材料对账直接读这一键(scripts/prepare-store-bundle.mjs 的 PERMISSION_EVIDENCE_KEYS);
          // 用途事实与插件头注/预构建回执同源,不在这里另写一份不同的说法
          installPackagesPermission: '应用内更新:下载新版本 APK 后拉起系统安装器',
        },
      ],
      // 免点击安装(2026-11-05 立):系统安装器的确认键没有 API 可绕过(除 Device Owner/root/ADB),
      // 唯一合法自动化手段是 AccessibilityService —— 由用户一次性在系统设置启用,之后代点确认。
      // 服务只认安装器包名 + 界面出现本应用名,装别的 App 一律不碰(见插件头注的安全边界)。
      './plugins/withAutoInstaller.cjs',
      // 三方 SDK 隐私同意门(2026-12-29):同意前不自动初始化 Firebase/MLKit/HMS Push/AGConnect,
      // 同意后由原生模块 SdkConsentGateModule 再激活;同时向 app/build.gradle 注入编译期直用依赖。
      './plugins/withThirdPartySdkConsentGate.cjs',
      // 原生多路 Range APK 下载器(2026-12-23 立):数据不进 JS 桥,8~12 路独立连接把手机 Wi-Fi 吃满
      './plugins/withApkRangeDownloader.cjs',
      // 全局统一字体:HarmonyOS Sans SC 四档完整官方字库(Light/Regular/Medium/Bold)
      // iOS 走 infoPlist 字体注册;Android 走 expo-font 原生 XML 族(family + 精确字重 300/400/500/700)，
      // 避免 Android 仅靠 JS 注册时 500/700 命中 Regular 槽或合成加粗。
      [
        'expo-font',
        {
          ios: {
            fonts: [
              './assets/fonts/HarmonyOS_Sans_SC_Light.ttf',
              './assets/fonts/HarmonyOS_Sans_SC.ttf',
              './assets/fonts/HarmonyOS_Sans_SC_Medium.ttf',
              './assets/fonts/HarmonyOS_Sans_SC_Bold.ttf',
            ],
          },
          android: {
            fonts: [
              {
                fontFamily: 'HarmonyOS Sans SC',
                fontDefinitions: [
                  { path: './assets/fonts/HarmonyOS_Sans_SC_Light.ttf', weight: 300 },
                  { path: './assets/fonts/HarmonyOS_Sans_SC.ttf', weight: 400 },
                  { path: './assets/fonts/HarmonyOS_Sans_SC_Medium.ttf', weight: 500 },
                  { path: './assets/fonts/HarmonyOS_Sans_SC_Bold.ttf', weight: 700 },
                ],
              },
            ],
          },
        },
      ],
      // 端侧小模型(2026-11-28):llama.rn 已安装才挂 plugin;未安装时整段为空,
      // 现有构建面逐字节不变。模型文件与启用步骤见 docs/engineering/on-device-model-rn-2026-11-28.md
      ...(hasLlamaRn()
        ? [
            [
              'llama.rn',
              {
                enableEntitlements: true,
                entitlementsProfile: 'production',
                forceCxx20: true,
                enableOpenCL: true,
              },
            ],
          ]
        : []),
    ],
  }
}

// 号段边界随模块导出:守门 scripts/check-mobile-version-code.mjs 与上面的覆盖口检查
// **同读这两个值**,不写第二份(两处算同一件事必漂移,AGENTS §22c)。 Expo/EAS 只调用
// 上面的函数,附加属性对它们不可见;本仓守门经 createRequire 以 CJS 载入本模块后读取。
module.exports.VERSION_CODE_FLOOR = VERSION_CODE_FLOOR // 本版本对应的换算号(如 1.33.4 → 103304000;守门 201 读它当号段下限)
module.exports.VERSION_CODE_CEILING = VERSION_CODE_CEILING // Android/Play 的 versionCode 天花板
module.exports.assertMobileVersionParity = assertMobileVersionParity // 版本双写一致性判据(镜像测试 P1 读它)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
