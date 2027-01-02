// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Android 被控端 Expo Config Plugin（2026-12-05）。
 *
 * 让这台手机变成"可被同账号电脑接管"的设备：屏幕采集 + H.264 硬编 + WebSocket 推流 +
 * 无障碍手势注入。所有 Kotlin 源码住在 plugins/templates/remotehost/android/，
 * prebuild 时复制进 android/app/src/main/java/<pkg>/remotehost/。
 *
 * 为什么走 config plugin 而不是手改 android/：android/ 是 expo prebuild 生成物，
 * 手改下一次 prebuild 就没了（同 withCarrier 的既有约定）。
 *
 * 注入清单：
 *   - 权限：FOREGROUND_SERVICE、FOREGROUND_SERVICE_MEDIA_PROJECTION、POST_NOTIFICATIONS
 *   - 服务：RemoteHostService（前台、mediaProjection 类型）、RemoteControlService（无障碍）
 *   - res/xml/remote_control_service.xml + strings 描述
 *   - build.gradle：okhttp（WebSocket 客户端）
 *   - MainApplication：add(RemoteHostPackage())
 *
 * 全部幂等，重复 prebuild 不会叠加。
 */
const {
  withAndroidManifest,
  withDangerousMod,
  withAppBuildGradle,
  withMainApplication,
  withStringsXml,
} = require('expo/config-plugins')
const fs = require('fs')
const path = require('path')

const TEMPLATE_DIR = path.join(__dirname, 'templates', 'remotehost', 'android')
const KOTLIN_FILES = [
  'ScreenEncoder.kt',
  'RemoteHostClient.kt',
  'TouchInjector.kt',
  'RemoteHostService.kt',
  'RemoteHostModule.kt',
  'RemoteHostPrefs.kt',
  'ClipboardController.kt',
  'TerminalController.kt',
  'FileController.kt',
  'AudioController.kt',
  'RemotePreviewView.kt',
  'RemotePreviewViewManager.kt',
  'RemoteP2P.kt',
]

const PERMISSIONS = [
  'android.permission.FOREGROUND_SERVICE',
  'android.permission.FOREGROUND_SERVICE_MEDIA_PROJECTION',
  'android.permission.POST_NOTIFICATIONS',
  // 2026-12-31：荣耀隐私检测把任何带 BOOT_COMPLETED 的静态广播接收器判为“监听广播自启动”
  // （即使 receiver 声明 android:enabled="false" 也会命中），因此彻底不声明开机广播能力，
  // 也不申请 RECEIVE_BOOT_COMPLETED 权限；手机重启后由用户重新打开 App 进入远程控制页恢复。
]

/**
 * 清理开机权限声明，但保留 withPermissionPruning 写入的 tools:node="remove" 占位。
 * 若把 remove 占位也过滤掉，expo-notifications / HMS 等依赖库会在清单合并时把
 * RECEIVE_BOOT_COMPLETED 重新带回来，导致小米/荣耀隐私检测继续判自启动。
 */
function pruneBootPermissionDeclarations(perms) {
  return (perms || []).filter(
    (p) =>
      p?.$?.['android:name'] !== 'android.permission.RECEIVE_BOOT_COMPLETED' ||
      p?.$?.['tools:node'] === 'remove',
  )
}

function readTemplate(name, androidPackage) {
  const raw = fs.readFileSync(path.join(TEMPLATE_DIR, name), 'utf8')
  return raw.replace(/__PACKAGE__/g, androidPackage)
}

function withRemoteHostManifest(config) {
  return withAndroidManifest(config, (mod) => {
    const manifest = mod.modResults
    const application = manifest.manifest.application?.[0]
    if (!application) return mod

    // 保留 withPermissionPruning 写入的 tools:node="remove" 占位：expo-notifications / HMS
    // 等依赖库仍会在合并时带进 RECEIVE_BOOT_COMPLETED，只有 remove 指令才能从最终 APK 摘掉。
    // 这里只清理主清单里普通权限声明，不吞掉 remove 占位。
    const perms = pruneBootPermissionDeclarations(manifest.manifest['uses-permission'])
    const have = new Set(perms.map((p) => p.$?.['android:name']))
    for (const name of PERMISSIONS) {
      if (!have.has(name)) perms.push({ $: { 'android:name': name } })
    }
    manifest.manifest['uses-permission'] = perms

    if (!application.service) application.service = []
    const services = application.service
    const hasService = (name) => services.some((s) => s.$?.['android:name'] === name)

    if (!hasService('.remotehost.RemoteHostService')) {
      services.push({
        $: {
          'android:name': '.remotehost.RemoteHostService',
          'android:exported': 'false',
          'android:foregroundServiceType': 'mediaProjection',
        },
      })
    }

    if (!hasService('.remotehost.RemoteControlService')) {
      services.push({
        $: {
          'android:name': '.remotehost.RemoteControlService',
          'android:exported': 'true',
          'android:label': '@string/app_name',
          'android:permission': 'android.permission.BIND_ACCESSIBILITY_SERVICE',
        },
        'intent-filter': [
          {
            action: [
              { $: { 'android:name': 'android.accessibilityservice.AccessibilityService' } },
            ],
          },
        ],
        'meta-data': [
          {
            $: {
              'android:name': 'android.accessibilityservice',
              'android:resource': '@xml/remote_control_service',
            },
          },
        ],
      })
    }

    // 2026-12-31：清理历史版本遗留的开机广播接收器声明（含 enabled=false 形态），
    // 确保 prebuild 生成的清单里不再出现 BOOT_COMPLETED / QUICKBOOT_POWERON。
    application.receiver = (application.receiver || []).filter(
      (r) => r.$?.['android:name'] !== '.remotehost.RemoteHostBootReceiver',
    )
    return mod
  })
}

function withRemoteHostSource(config) {
  return withDangerousMod(config, [
    'android',
    (modConfig) => {
      const projRoot =
        modConfig._modSourcePath ||
        modConfig.platformProjectRoot ||
        modConfig.modRequest?.platformProjectRoot ||
        ''
      if (!projRoot) {
        console.warn('[withRemoteHost] 跳过源码生成：拿不到 Android 工程根')
        return modConfig
      }
      const pkg = modConfig.android?.package || 'zh.ai.sq'
      const pkgPath = pkg.replace(/\./g, '/')
      const destDir = path.join(projRoot, 'app', 'src', 'main', 'java', pkgPath, 'remotehost')
      fs.mkdirSync(destDir, { recursive: true })
      for (const file of KOTLIN_FILES) {
        const body = readTemplate(file, pkg)
        const dest = path.join(destDir, file)
        // 幂等：内容一致就不写，避免每次 prebuild 顶新 mtime 触发全量重编
        if (!fs.existsSync(dest) || fs.readFileSync(dest, 'utf8') !== body) {
          fs.writeFileSync(dest, body, 'utf8')
        }
      }

      const xmlDir = path.join(projRoot, 'app', 'src', 'main', 'res', 'xml')
      fs.mkdirSync(xmlDir, { recursive: true })
      const xmlBody = readTemplate('remote_control_service.xml', pkg)
      const xmlDest = path.join(xmlDir, 'remote_control_service.xml')
      if (!fs.existsSync(xmlDest) || fs.readFileSync(xmlDest, 'utf8') !== xmlBody) {
        fs.writeFileSync(xmlDest, xmlBody, 'utf8')
      }
      return modConfig
    },
  ])
}

function withRemoteHostGradle(config) {
  return withAppBuildGradle(config, (mod) => {
    let contents = mod.modResults.contents
    // okhttp 版本与 React Native 自带的一致，避免同包两份实现
    if (!contents.includes('com.squareup.okhttp3:okhttp')) {
      const depMatch = contents.match(/dependencies\s*\{/)
      if (depMatch) {
        const idx = contents.indexOf(depMatch[0]) + depMatch[0].length
        contents =
          contents.slice(0, idx) +
          "\n    implementation('com.squareup.okhttp3:okhttp:4.12.0')" +
          contents.slice(idx)
      }
    }
    mod.modResults.contents = contents
    return mod
  })
}

function withRemoteHostMainApplication(config) {
  return withMainApplication(config, (mod) => {
    let contents = mod.modResults.contents
    // 以插件收到的最终配置为准；mod.modConfig 在 withMainApplication 回调里为空，
    // 过去据此回落成 zh.ai.sq，导致 WX_ANDROID_PACKAGE=zh.ai.sq.dev 时源码在 dev 包路径、
    // MainApplication 却导入正式包路径（release 编译 Unresolved reference）。
    const pkg = config.android?.package || mod.modConfig?.android?.package || 'zh.ai.sq'
    const importLine = `import ${pkg}.remotehost.RemoteHostPackage;`

    if (!contents.includes(importLine)) {
      const lastImport = contents.lastIndexOf('\nimport ')
      if (lastImport >= 0) {
        const lineEnd = contents.indexOf('\n', lastImport + 1)
        const at = lineEnd >= 0 ? lineEnd : contents.length
        contents = contents.slice(0, at) + `\n${importLine}` + contents.slice(at)
      } else {
        contents = `${importLine}\n${contents}`
      }
    }

    if (!contents.includes('RemoteHostPackage()')) {
      const marker = '.packages.apply {'
      if (contents.includes(marker)) {
        const idx = contents.indexOf(marker) + marker.length
        contents =
          contents.slice(0, idx) + '\n          add(RemoteHostPackage())' + contents.slice(idx)
      } else {
        console.warn(
          '[withRemoteHost] 认不出 MainApplication 结构，请手动 add(RemoteHostPackage())',
        )
      }
    }

    mod.modResults.contents = contents
    return mod
  })
}

function withRemoteHostStrings(config) {
  return withStringsXml(config, (mod) => {
    const strings = mod.modResults?.resources?.string || []
    const has = strings.some((s) => s.$?.name === 'ihui_remote_control_desc')
    if (!has) {
      strings.push({
        $: { name: 'ihui_remote_control_desc' },
        _: '允许同账号的电脑接管这台手机的屏幕与手势；只注入触摸，不读取你的输入内容。',
      })
      mod.modResults.resources.string = strings
    }
    return mod
  })
}

module.exports = function withRemoteHost(config) {
  config = withRemoteHostManifest(config)
  config = withRemoteHostSource(config)
  config = withRemoteHostGradle(config)
  config = withRemoteHostMainApplication(config)
  config = withRemoteHostStrings(config)
  return config
}

module.exports.__test__ = { pruneBootPermissionDeclarations }
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
