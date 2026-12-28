// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 完整工作台入口回归（2026-12-14 改）。
 *
 * 历史:移动端曾用 WebView 打开 web `/chat/workbench` 的桌面深水区。
 * 2026-12-14 李总定案:App 内不再内嵌 Web 页面,完整工作台按钮从 RN 宿主移除;
 * 本测试钉住“宿主不再接线 WebView / Web 入口”。
 */
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { relative, resolve, sep } from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = resolve(process.cwd())
const SRC = resolve(ROOT, 'src')

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = resolve(dir, name)
    return statSync(path).isDirectory() ? walk(path) : /\.(ts|tsx)$/.test(name) ? [path] : []
  })
}

const sourceFiles = walk(SRC)
const rel = (path: string) => relative(SRC, path).split(sep).join('/')

describe('完整工作台不再走 WebView', () => {
  it('RN 宿主不再传 onOpenWebWorkbench，也不导航 WebView', () => {
    const host = readFileSync(resolve(ROOT, 'src/screens/ChatWorkbenchScreen.tsx'), 'utf8')
    expect(host).not.toContain('onOpenWebWorkbench')
    expect(host).not.toContain('buildChatWorkbenchWebUrl')
    expect(host).not.toMatch(/navigation\.navigate\('WebView'/)
  })

  it('共享屏仍保留可选入口（其他宿主可按需接线），但不强制', () => {
    const shared = readFileSync(
      resolve(ROOT, '../../packages/app/src/features/chat-workbench/ChatWorkbenchScreen.tsx'),
      'utf8',
    )
    expect(shared).toContain('onOpenWebWorkbench?: () => void')
  })

  it('通用 WebView 路由已摘除，只留远控专用屏', () => {
    const nav = readFileSync(resolve(ROOT, 'src/navigation/RootNavigator.tsx'), 'utf8')
    expect(nav).not.toContain('name="WebView"')
    expect(nav).toContain('name="RemoteControl"')
    const generated = readFileSync(resolve(ROOT, 'src/constants/ui-routes.generated.ts'), 'utf8')
    expect(generated).not.toContain("name: 'WebView'")
    expect(generated).toContain("name: 'RemoteControl'")
  })

  /**
   * 直接使用 react-native-webview 的白名单（新增即红）：
   * - WebViewScreen：手机远控电脑画面的唯一承载，只接固定 /remote；
   * - LoginScreen：运营商一键登录 H5（第三方授权页，登录完成即关）；
   * - ArtifactPreviewScreen：HTML 产物沙箱预览；
   * - LiveVideoWebView：HLS/直播视频播放。
   * 任何业务页都不许绕过 WebViewScreen 直接内嵌自有 Web 页。
   */
  it('WebViewScreen 只有远控一个消费方，直接 WebView 只允许四类专用面', () => {
    const consumers = sourceFiles
      .filter((path) => path !== resolve(SRC, 'screens/WebViewScreen.tsx'))
      .filter((path) => /from\s+['"][^'"]*WebViewScreen['"]/.test(readFileSync(path, 'utf8')))
      .map(rel)
    expect(consumers).toEqual(['screens/RemoteControlScreen.tsx'])

    const direct = sourceFiles
      .filter((path) => /from\s+['"]react-native-webview['"]/.test(readFileSync(path, 'utf8')))
      .map(rel)
      .sort()
    expect(direct).toEqual([
      'components/LiveVideoWebView.tsx',
      'screens/ArtifactPreviewScreen.tsx',
      'screens/LoginScreen.tsx',
      'screens/WebViewScreen.tsx',
    ])
  })

  it('远控 URL 只由设备列表拼接，画面屏只接 fixedUrl', () => {
    const remote = readFileSync(resolve(SRC, 'screens/RemoteScreen.tsx'), 'utf8')
    expect(remote).toContain('/remote?device=${encodeURIComponent(device.deviceId)}')
    const screen = readFileSync(resolve(SRC, 'screens/RemoteControlScreen.tsx'), 'utf8')
    expect(screen).toContain('<WebViewScreen fixedUrl={url}')
    expect(screen).toContain('fixedImmersive')
  })

  it('远控画面进入即强制横屏，离开才恢复竖屏', () => {
    const webview = readFileSync(resolve(SRC, 'screens/WebViewScreen.tsx'), 'utf8')
    expect(webview).toContain('useFocusEffect(')
    expect(webview).toContain("AppState.addEventListener('change'")
    expect(webview).toContain('windowWidth < windowHeight')
    expect(webview).toContain('lockRemoteLandscape()')
    const handleBack = webview.slice(
      webview.indexOf('const handleBack ='),
      webview.indexOf('const closeAfterPayment ='),
    )
    expect(handleBack).not.toContain('restorePortraitOrientation()')

    const remote = readFileSync(resolve(SRC, 'screens/RemoteScreen.tsx'), 'utf8')
    expect(remote.indexOf('lockRemoteLandscape()')).toBeGreaterThan(-1)
    expect(remote.indexOf('lockRemoteLandscape()')).toBeLessThan(
      remote.indexOf("navigation.navigate('RemoteControl'"),
    )

    const helper = readFileSync(resolve(SRC, 'lib/remote-orientation.ts'), 'utf8')
    expect(helper).toContain('NativeModules.IHUIOrientation')
    expect(helper).toContain('orientationBridge?.lockLandscape()')
    expect(helper).toContain('orientationBridge.lockPortrait()')

    const kotlin = readFileSync(
      resolve(ROOT, 'plugins/templates/orientation/android/OrientationModule.kt'),
      'utf8',
    )
    const lockBody = kotlin.slice(
      kotlin.indexOf('fun lockLandscape()'),
      kotlin.indexOf('fun lockPortrait()'),
    )
    expect(lockBody).toContain('SCREEN_ORIENTATION_SENSOR_LANDSCAPE')
    expect(lockBody).not.toContain('SCREEN_ORIENTATION_PORTRAIT')
    expect(lockBody).not.toContain('SCREEN_ORIENTATION_UNSPECIFIED')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
