// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { toast } from 'sonner'
import {
  dockedBrowserContainerCheckProxy,
  dockedBrowserContainerUpdate,
  getDockedBrowserContainers,
  type DockedBrowserContainer,
} from '@/lib/tauri-bridge'
import { DockContainersMenu } from '../dock-browser-menus'

vi.mock('sonner', () => ({
  toast: { error: vi.fn(), success: vi.fn() },
}))

vi.mock('@/lib/tauri-bridge', () => ({
  dockedBrowserContainerCheckProxy: vi.fn(async () => ({ result: null, error: null })),
  dockedBrowserContainerCreate: vi.fn(async () => null),
  dockedBrowserContainerDelete: vi.fn(async () => null),
  dockedBrowserContainerRename: vi.fn(async () => null),
  dockedBrowserContainerSelect: vi.fn(async () => null),
  dockedBrowserContainerUpdate: vi.fn(async () => null),
  getDockedBrowserContainers: vi.fn(async () => ({ active: 'default', containers: [] })),
}))

const t = (key: string, values?: Record<string, string | number>) =>
  values?.error ? `${key}:${values.error}` : key

const container: DockedBrowserContainer = {
  id: 'default',
  name: '默认身份',
  createdAt: 0,
  default: true,
  userAgent: 'Mozilla/5.0 (Windows NT 10.0) OldKit/1.0',
  timezone: 'Asia/Shanghai',
  locale: 'zh-CN',
}

function renderMenu() {
  return render(
    <DockContainersMenu
      t={t}
      x={0}
      y={0}
      containers={[container]}
      active="default"
      onClose={vi.fn()}
      onChanged={vi.fn()}
      onOpenTabIn={vi.fn()}
    />,
  )
}

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe('DockContainersMenu 环境指纹', () => {
  it('展开编辑并提交容器级 UA、时区与语言', async () => {
    vi.mocked(getDockedBrowserContainers).mockResolvedValue({
      active: 'default',
      containers: [container],
    })
    renderMenu()
    fireEvent.click(screen.getByRole('button', { name: 'dockContainerEnv: 默认身份' }))

    expect(screen.getByTestId('dock-container-env-default')).toBeTruthy()
    const ua = screen.getByLabelText('dockContainerUserAgent') as HTMLInputElement
    const tz = screen.getByLabelText('dockContainerTimezone') as HTMLInputElement
    const locale = screen.getByLabelText('dockContainerLocale') as HTMLInputElement
    expect(ua.value).toBe(container.userAgent)
    expect(tz.value).toBe('Asia/Shanghai')
    expect(locale.value).toBe('zh-CN')

    fireEvent.change(ua, { target: { value: '  Mozilla/5.0 (Macintosh) NewKit/2.0  ' } })
    fireEvent.change(tz, { target: { value: ' Asia/Tokyo ' } })
    fireEvent.change(locale, { target: { value: 'en-US' } })
    fireEvent.click(screen.getByRole('button', { name: 'dockContainerEnvSave' }))

    await waitFor(() => {
      expect(dockedBrowserContainerUpdate).toHaveBeenCalledWith('default', {
        userAgent: 'Mozilla/5.0 (Macintosh) NewKit/2.0',
        timezone: 'Asia/Tokyo',
        locale: 'en-US',
      })
    })
    expect(getDockedBrowserContainers).toHaveBeenCalled()
    expect(toast.success).toHaveBeenCalledWith('dockContainerEnvSaved')
  })

  it('清空环境指纹传入 clear 选项', async () => {
    renderMenu()
    fireEvent.click(screen.getByRole('button', { name: 'dockContainerEnv: 默认身份' }))
    fireEvent.click(screen.getByRole('button', { name: 'dockContainerEnvClear' }))

    await waitFor(() => {
      expect(dockedBrowserContainerUpdate).toHaveBeenCalledWith('default', { clear: true })
    })
    expect(screen.queryByTestId('dock-container-env-default')).toBeNull()
  })
})

describe('DockContainersMenu 自有代理节点 IP', () => {
  it('为容器配置 HTTP/SOCKS5 代理主机、端口与账号密码', async () => {
    const plain: DockedBrowserContainer = {
      id: 'work',
      name: '工作号',
      createdAt: 1,
      userAgent: null,
      timezone: null,
      locale: null,
      proxy: null,
    }
    vi.mocked(getDockedBrowserContainers).mockResolvedValue({
      active: 'default',
      containers: [plain],
    })
    render(
      <DockContainersMenu
        t={t}
        x={0}
        y={0}
        containers={[plain]}
        active="default"
        onClose={vi.fn()}
        onChanged={vi.fn()}
        onOpenTabIn={vi.fn()}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: 'dockContainerEnv: 工作号' }))

    fireEvent.change(screen.getByLabelText('dockContainerProxyProtocol'), {
      target: { value: 'socks5' },
    })
    fireEvent.change(screen.getByLabelText('dockContainerProxyHost'), {
      target: { value: ' 203.0.113.8 ' },
    })
    fireEvent.change(screen.getByLabelText('dockContainerProxyPort'), {
      target: { value: '1080' },
    })
    fireEvent.change(screen.getByLabelText('dockContainerProxyUsername'), {
      target: { value: ' alice ' },
    })
    fireEvent.change(screen.getByLabelText('dockContainerProxyPassword'), {
      target: { value: 's3cret' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'dockContainerEnvSave' }))

    await waitFor(() => {
      expect(dockedBrowserContainerUpdate).toHaveBeenCalledWith('work', {
        userAgent: '',
        timezone: '',
        locale: '',
        proxyProtocol: 'socks5',
        proxyHost: '203.0.113.8',
        proxyPort: 1080,
        proxyUsername: 'alice',
        proxyPassword: 's3cret',
      })
    })
    expect(toast.success).toHaveBeenCalledWith('dockContainerProxySaved')
  })

  it('已有代理密码时留空保持不变，并支持清除代理', async () => {
    const proxied: DockedBrowserContainer = {
      ...container,
      id: 'shop',
      name: '店铺号',
      proxy: {
        protocol: 'https',
        host: 'proxy.example.com',
        port: 8443,
        username: 'bob',
        hasPassword: true,
      },
    }
    vi.mocked(getDockedBrowserContainers).mockResolvedValue({
      active: 'default',
      containers: [proxied],
    })
    render(
      <DockContainersMenu
        t={t}
        x={0}
        y={0}
        containers={[proxied]}
        active="default"
        onClose={vi.fn()}
        onChanged={vi.fn()}
        onOpenTabIn={vi.fn()}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: 'dockContainerEnv: 店铺号' }))

    const host = screen.getByLabelText('dockContainerProxyHost') as HTMLInputElement
    const port = screen.getByLabelText('dockContainerProxyPort') as HTMLInputElement
    expect(host.value).toBe('proxy.example.com')
    expect(port.value).toBe('8443')
    expect(
      (screen.getByLabelText('dockContainerProxyPassword') as HTMLInputElement).placeholder,
    ).toBe('dockContainerProxyPasswordKeep')

    fireEvent.change(port, { target: { value: '9443' } })
    fireEvent.click(screen.getByRole('button', { name: 'dockContainerEnvSave' }))

    await waitFor(() => {
      expect(dockedBrowserContainerUpdate).toHaveBeenCalledWith('shop', {
        userAgent: 'Mozilla/5.0 (Windows NT 10.0) OldKit/1.0',
        timezone: 'Asia/Shanghai',
        locale: 'zh-CN',
        proxyProtocol: 'https',
        proxyHost: 'proxy.example.com',
        proxyPort: 9443,
        proxyUsername: 'bob',
      })
    })
    const savedPatch = vi.mocked(dockedBrowserContainerUpdate).mock.calls[0]![1]!
    expect('proxyPassword' in savedPatch).toBe(false)
  })

  it('点击清除代理调用 clearProxy；端口非法时拦截提交', async () => {
    const proxied: DockedBrowserContainer = {
      ...container,
      id: 'shop',
      name: '店铺号',
      proxy: { protocol: 'http', host: '1.2.3.4', port: 8080, hasPassword: false },
    }
    vi.mocked(getDockedBrowserContainers).mockResolvedValue({
      active: 'default',
      containers: [proxied],
    })
    render(
      <DockContainersMenu
        t={t}
        x={0}
        y={0}
        containers={[proxied]}
        active="default"
        onClose={vi.fn()}
        onChanged={vi.fn()}
        onOpenTabIn={vi.fn()}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: 'dockContainerEnv: 店铺号' }))
    fireEvent.change(screen.getByLabelText('dockContainerProxyPort'), {
      target: { value: '70000' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'dockContainerEnvSave' }))
    expect(toast.error).toHaveBeenCalledWith('dockContainerProxyPortInvalid')
    expect(dockedBrowserContainerUpdate).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: 'dockContainerProxyClear' }))
    await waitFor(() => {
      expect(dockedBrowserContainerUpdate).toHaveBeenCalledWith('shop', { clearProxy: true })
    })
  })

  it('检测代理使用当前表单值，留空时复用已存密码并展示出口 IP 与延迟', async () => {
    const proxied: DockedBrowserContainer = {
      ...container,
      id: 'shop',
      name: '店铺号',
      proxy: {
        protocol: 'http',
        host: '127.0.0.1',
        port: 18080,
        username: 'alice',
        hasPassword: true,
      },
    }
    vi.mocked(dockedBrowserContainerCheckProxy).mockResolvedValue({
      result: {
        ok: true,
        ip: '203.0.113.7',
        location: '中国 · 吉林 · 长春',
        latencyMs: 42,
        protocol: 'http',
        host: '127.0.0.1',
        port: 18080,
      },
      error: null,
    })
    render(
      <DockContainersMenu
        t={t}
        x={0}
        y={0}
        locale="zh-CN"
        containers={[proxied]}
        active="default"
        onClose={vi.fn()}
        onChanged={vi.fn()}
        onOpenTabIn={vi.fn()}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: 'dockContainerEnv: 店铺号' }))
    fireEvent.click(screen.getByRole('button', { name: 'dockContainerProxyCheck' }))

    await waitFor(() => {
      expect(dockedBrowserContainerCheckProxy).toHaveBeenCalledWith(
        'shop',
        { protocol: 'http', host: '127.0.0.1', port: 18080, username: 'alice' },
        'zh-CN',
      )
    })
    const result = await screen.findByTestId('dock-proxy-check-result')
    expect(result.textContent).toContain('dockContainerProxyCheckResult')
  })

  it('检测代理失败时在面板内展示错误，端口非法时拦截请求', async () => {
    const proxied: DockedBrowserContainer = {
      ...container,
      id: 'shop',
      name: '店铺号',
      proxy: { protocol: 'socks5', host: '1.2.3.4', port: 1080, hasPassword: false },
    }
    vi.mocked(dockedBrowserContainerCheckProxy).mockResolvedValue({
      result: null,
      error: '代理认证失败，请检查账号密码',
    })
    render(
      <DockContainersMenu
        t={t}
        x={0}
        y={0}
        containers={[proxied]}
        active="default"
        onClose={vi.fn()}
        onChanged={vi.fn()}
        onOpenTabIn={vi.fn()}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: 'dockContainerEnv: 店铺号' }))

    fireEvent.change(screen.getByLabelText('dockContainerProxyPort'), { target: { value: '0' } })
    fireEvent.click(screen.getByRole('button', { name: 'dockContainerProxyCheck' }))
    expect(screen.getByRole('alert').textContent).toContain('dockContainerProxyPortInvalid')
    expect(dockedBrowserContainerCheckProxy).not.toHaveBeenCalled()

    fireEvent.change(screen.getByLabelText('dockContainerProxyPort'), { target: { value: '1080' } })
    fireEvent.click(screen.getByRole('button', { name: 'dockContainerProxyCheck' }))
    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toContain('dockContainerProxyCheckFailed')
    expect(alert.textContent).toContain('代理认证失败')
  })
})

describe('DockContainersMenu 硬件指纹', () => {
  it('展示并提交 CPU 核心数、设备内存与 WebGL 厂商渲染器，非法值拦截保存', async () => {
    const hw: DockedBrowserContainer = {
      ...container,
      id: 'hw',
      name: '硬件号',
      cpuCores: 4,
      deviceMemory: 8,
      webglVendor: 'OldVendor',
      webglRenderer: 'OldRenderer',
    }
    vi.mocked(getDockedBrowserContainers).mockResolvedValue({
      active: 'default',
      containers: [hw],
    })
    render(
      <DockContainersMenu
        t={t}
        x={0}
        y={0}
        containers={[hw]}
        active="default"
        onClose={vi.fn()}
        onChanged={vi.fn()}
        onOpenTabIn={vi.fn()}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: 'dockContainerEnv: 硬件号' }))
    const cpu = screen.getByLabelText('dockContainerCpuCores') as HTMLInputElement
    const memory = screen.getByLabelText('dockContainerDeviceMemory') as HTMLInputElement
    const vendor = screen.getByLabelText('dockContainerWebglVendor') as HTMLInputElement
    const renderer = screen.getByLabelText('dockContainerWebglRenderer') as HTMLInputElement
    expect(cpu.value).toBe('4')
    expect(memory.value).toBe('8')
    expect(vendor.value).toBe('OldVendor')
    expect(renderer.value).toBe('OldRenderer')

    fireEvent.change(cpu, { target: { value: '0' } })
    fireEvent.click(screen.getByRole('button', { name: 'dockContainerEnvSave' }))
    expect(toast.error).toHaveBeenCalledWith('dockContainerCpuInvalid')
    expect(dockedBrowserContainerUpdate).not.toHaveBeenCalled()

    fireEvent.change(cpu, { target: { value: '8' } })
    fireEvent.change(memory, { target: { value: '16' } })
    fireEvent.change(vendor, { target: { value: ' Google Inc. ' } })
    fireEvent.change(renderer, { target: { value: ' ANGLE (IHUI) ' } })
    fireEvent.click(screen.getByRole('button', { name: 'dockContainerEnvSave' }))

    await waitFor(() => {
      expect(dockedBrowserContainerUpdate).toHaveBeenCalledWith('hw', {
        userAgent: 'Mozilla/5.0 (Windows NT 10.0) OldKit/1.0',
        timezone: 'Asia/Shanghai',
        locale: 'zh-CN',
        cpuCores: '8',
        deviceMemory: '16',
        webglVendor: 'Google Inc.',
        webglRenderer: 'ANGLE (IHUI)',
      })
    })
  })
})

describe('DockContainersMenu 屏幕与媒体指纹', () => {
  it('展示并提交屏幕分辨率、缩放与 Canvas/Audio 保护开关，非法分辨率拦截保存', async () => {
    const screenContainer: DockedBrowserContainer = {
      ...container,
      id: 'screen',
      name: '屏幕号',
      screenWidth: 1920,
      screenHeight: 1080,
      devicePixelRatio: 1.25,
      canvasNoise: true,
      audioNoise: false,
    }
    vi.mocked(getDockedBrowserContainers).mockResolvedValue({
      active: 'default',
      containers: [screenContainer],
    })
    render(
      <DockContainersMenu
        t={t}
        x={0}
        y={0}
        containers={[screenContainer]}
        active="default"
        onClose={vi.fn()}
        onChanged={vi.fn()}
        onOpenTabIn={vi.fn()}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: 'dockContainerEnv: 屏幕号' }))
    const width = screen.getByLabelText('dockContainerScreenWidth') as HTMLInputElement
    const height = screen.getByLabelText('dockContainerScreenHeight') as HTMLInputElement
    const dpr = screen.getByLabelText('dockContainerDevicePixelRatio') as HTMLInputElement
    expect(width.value).toBe('1920')
    expect(height.value).toBe('1080')
    expect(dpr.value).toBe('1.25')
    const canvasSwitch = screen.getByRole('switch', { name: 'dockContainerCanvasNoise' })
    const audioSwitch = screen.getByRole('switch', { name: 'dockContainerAudioNoise' })
    expect(canvasSwitch.getAttribute('aria-checked')).toBe('true')
    expect(audioSwitch.getAttribute('aria-checked')).toBe('false')

    fireEvent.change(width, { target: { value: '799' } })
    fireEvent.click(screen.getByRole('button', { name: 'dockContainerEnvSave' }))
    expect(toast.error).toHaveBeenCalledWith('dockContainerScreenInvalid')
    expect(dockedBrowserContainerUpdate).not.toHaveBeenCalled()

    fireEvent.change(width, { target: { value: '2560' } })
    fireEvent.change(height, { target: { value: '1440' } })
    fireEvent.change(dpr, { target: { value: '2' } })
    fireEvent.click(canvasSwitch)
    fireEvent.click(audioSwitch)
    fireEvent.click(screen.getByRole('button', { name: 'dockContainerEnvSave' }))

    await waitFor(() => {
      expect(dockedBrowserContainerUpdate).toHaveBeenCalledWith('screen', {
        userAgent: 'Mozilla/5.0 (Windows NT 10.0) OldKit/1.0',
        timezone: 'Asia/Shanghai',
        locale: 'zh-CN',
        screenWidth: '2560',
        screenHeight: '1440',
        devicePixelRatio: '2',
        canvasNoise: false,
        audioNoise: true,
      })
    })
  })

  it('屏幕缩放超出 0.5-4 时拦截提交', async () => {
    renderMenu()
    fireEvent.click(screen.getByRole('button', { name: 'dockContainerEnv: 默认身份' }))
    fireEvent.change(screen.getByLabelText('dockContainerDevicePixelRatio'), {
      target: { value: '4.5' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'dockContainerEnvSave' }))
    expect(toast.error).toHaveBeenCalledWith('dockContainerDprInvalid')
    expect(dockedBrowserContainerUpdate).not.toHaveBeenCalled()
  })
})

describe('DockContainersMenu 系统与网络指纹', () => {
  it('展示并提交系统平台与禁用 WebRTC 开关', async () => {
    const systemContainer: DockedBrowserContainer = {
      ...container,
      id: 'sys',
      name: '系统号',
      platform: 'Win32',
      disableWebRtc: false,
    }
    vi.mocked(getDockedBrowserContainers).mockResolvedValue({
      active: 'default',
      containers: [systemContainer],
    })
    render(
      <DockContainersMenu
        t={t}
        x={0}
        y={0}
        containers={[systemContainer]}
        active="default"
        onClose={vi.fn()}
        onChanged={vi.fn()}
        onOpenTabIn={vi.fn()}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: 'dockContainerEnv: 系统号' }))
    const platform = screen.getByLabelText('dockContainerPlatform') as HTMLSelectElement
    expect(platform.value).toBe('Win32')
    const rtcSwitch = screen.getByRole('switch', { name: 'dockContainerDisableWebRtc' })
    expect(rtcSwitch.getAttribute('aria-checked')).toBe('false')

    fireEvent.change(platform, { target: { value: 'MacIntel' } })
    fireEvent.click(rtcSwitch)
    fireEvent.click(screen.getByRole('button', { name: 'dockContainerEnvSave' }))

    await waitFor(() => {
      expect(dockedBrowserContainerUpdate).toHaveBeenCalledWith('sys', {
        userAgent: 'Mozilla/5.0 (Windows NT 10.0) OldKit/1.0',
        timezone: 'Asia/Shanghai',
        locale: 'zh-CN',
        platform: 'MacIntel',
        disableWebRtc: true,
      })
    })
  })

  it('展示并提交网络类型预设，非法值拦截保存', async () => {
    const netContainer: DockedBrowserContainer = {
      ...container,
      id: 'net',
      name: '网络号',
      connectionType: '3g',
    }
    vi.mocked(getDockedBrowserContainers).mockResolvedValue({
      active: 'default',
      containers: [netContainer],
    })
    render(
      <DockContainersMenu
        t={t}
        x={0}
        y={0}
        containers={[netContainer]}
        active="default"
        onClose={vi.fn()}
        onChanged={vi.fn()}
        onOpenTabIn={vi.fn()}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: 'dockContainerEnv: 网络号' }))
    const net = screen.getByLabelText('dockContainerNetworkType') as HTMLSelectElement
    expect(net.value).toBe('3g')
    expect(Array.from(net.options).map((o) => o.value)).toEqual(['', '4g', '3g', '2g', 'slow-2g'])
    fireEvent.change(net, { target: { value: '4g' } })
    fireEvent.click(screen.getByRole('button', { name: 'dockContainerEnvSave' }))
    await waitFor(() => {
      expect(dockedBrowserContainerUpdate).toHaveBeenCalledWith('net', {
        userAgent: 'Mozilla/5.0 (Windows NT 10.0) OldKit/1.0',
        timezone: 'Asia/Shanghai',
        locale: 'zh-CN',
        connectionType: '4g',
      })
    })
  })

  it('网络类型非法时拦截保存', () => {
    vi.mocked(getDockedBrowserContainers).mockResolvedValue({
      active: 'default',
      containers: [container],
    })
    renderMenu()
    fireEvent.click(screen.getByRole('button', { name: 'dockContainerEnv: 默认身份' }))
    const net = screen.getByLabelText('dockContainerNetworkType') as HTMLSelectElement
    const extra = document.createElement('option')
    extra.value = '5g'
    net.appendChild(extra)
    fireEvent.change(net, { target: { value: '5g' } })
    fireEvent.click(screen.getByRole('button', { name: 'dockContainerEnvSave' }))
    expect(toast.error).toHaveBeenCalledWith('dockContainerNetworkTypeInvalid')
    expect(dockedBrowserContainerUpdate).not.toHaveBeenCalled()
  })

  it('展示并提交硬件加速开关、局域网 IP 与系统字体列表，非法值拦截保存', async () => {
    const sys2: DockedBrowserContainer = {
      ...container,
      id: 'sys2',
      name: '网络与字体',
      disableGpu: true,
      lanIp: '10.0.0.8',
      fontProfile: 'macos',
    }
    vi.mocked(getDockedBrowserContainers).mockResolvedValue({
      active: 'default',
      containers: [sys2],
    })
    render(
      <DockContainersMenu
        t={t}
        x={0}
        y={0}
        containers={[sys2]}
        active="default"
        onClose={vi.fn()}
        onChanged={vi.fn()}
        onOpenTabIn={vi.fn()}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: 'dockContainerEnv: 网络与字体' }))
    const gpu = screen.getByRole('switch', { name: 'dockContainerDisableGpu' })
    const lan = screen.getByLabelText('dockContainerLanIp') as HTMLInputElement
    const font = screen.getByLabelText('dockContainerFontProfile') as HTMLSelectElement
    expect(gpu.getAttribute('aria-checked')).toBe('true')
    expect(lan.value).toBe('10.0.0.8')
    expect(Array.from(font.options).map((o) => o.value)).toEqual([
      '',
      'windows',
      'macos',
      'minimal',
    ])
    fireEvent.change(lan, { target: { value: '8.8.8.8' } })
    fireEvent.click(screen.getByRole('button', { name: 'dockContainerEnvSave' }))
    expect(toast.error).toHaveBeenCalledWith('dockContainerLanIpInvalid')
    expect(dockedBrowserContainerUpdate).not.toHaveBeenCalled()

    fireEvent.change(lan, { target: { value: '192.168.1.100' } })
    fireEvent.change(font, { target: { value: 'windows' } })
    fireEvent.click(gpu)
    fireEvent.click(screen.getByRole('button', { name: 'dockContainerEnvSave' }))
    await waitFor(() => {
      expect(dockedBrowserContainerUpdate).toHaveBeenCalledWith(
        'sys2',
        expect.objectContaining({
          disableGpu: false,
          lanIp: '192.168.1.100',
          fontProfile: 'windows',
        }),
      )
    })
  })

  it('展示并提交 WebRTC 公网 IP，内网与保留地址拦截保存', async () => {
    const pubContainer: DockedBrowserContainer = {
      ...container,
      id: 'pub',
      name: '公网号',
      webrtcPublicIp: '45.77.12.34',
    }
    vi.mocked(getDockedBrowserContainers).mockResolvedValue({
      active: 'default',
      containers: [pubContainer],
    })
    render(
      <DockContainersMenu
        t={t}
        x={0}
        y={0}
        containers={[pubContainer]}
        active="default"
        onClose={vi.fn()}
        onChanged={vi.fn()}
        onOpenTabIn={vi.fn()}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: 'dockContainerEnv: 公网号' }))
    const pub = screen.getByLabelText('dockContainerWebrtcPublicIp') as HTMLInputElement
    expect(pub.value).toBe('45.77.12.34')
    fireEvent.change(pub, { target: { value: '192.168.1.100' } })
    fireEvent.click(screen.getByRole('button', { name: 'dockContainerEnvSave' }))
    expect(toast.error).toHaveBeenCalledWith('dockContainerWebrtcPublicIpInvalid')
    expect(dockedBrowserContainerUpdate).not.toHaveBeenCalled()

    fireEvent.change(pub, { target: { value: '8.8.4.4' } })
    fireEvent.click(screen.getByRole('button', { name: 'dockContainerEnvSave' }))
    await waitFor(() => {
      expect(dockedBrowserContainerUpdate).toHaveBeenCalledWith(
        'pub',
        expect.objectContaining({ webrtcPublicIp: '8.8.4.4' }),
      )
    })
  })

  it('展示并提交 WebGPU 适配器档位，非法值拦截保存', async () => {
    const gpuContainer: DockedBrowserContainer = {
      ...container,
      id: 'gpu',
      name: '显卡号',
      webgpuProfile: 'nvidia-rtx3060',
    }
    vi.mocked(getDockedBrowserContainers).mockResolvedValue({
      active: 'default',
      containers: [gpuContainer],
    })
    render(
      <DockContainersMenu
        t={t}
        x={0}
        y={0}
        containers={[gpuContainer]}
        active="default"
        onClose={vi.fn()}
        onChanged={vi.fn()}
        onOpenTabIn={vi.fn()}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: 'dockContainerEnv: 显卡号' }))
    const gpu = screen.getByLabelText('dockContainerWebgpuProfile') as HTMLSelectElement
    expect(gpu.value).toBe('nvidia-rtx3060')
    expect(Array.from(gpu.options).map((o) => o.value)).toEqual([
      '',
      'nvidia-rtx3060',
      'amd-rx6700xt',
      'intel-iris-xe',
      'apple-m2',
      'disabled',
    ])
    const extra = document.createElement('option')
    extra.value = 'apple-m9'
    extra.textContent = 'apple-m9'
    gpu.appendChild(extra)
    fireEvent.change(gpu, { target: { value: 'apple-m9' } })
    fireEvent.click(screen.getByRole('button', { name: 'dockContainerEnvSave' }))
    expect(toast.error).toHaveBeenCalledWith('dockContainerWebgpuProfileInvalid')
    expect(dockedBrowserContainerUpdate).not.toHaveBeenCalled()

    fireEvent.change(gpu, { target: { value: 'apple-m2' } })
    fireEvent.click(screen.getByRole('button', { name: 'dockContainerEnvSave' }))
    await waitFor(() => {
      expect(dockedBrowserContainerUpdate).toHaveBeenCalledWith(
        'gpu',
        expect.objectContaining({ webgpuProfile: 'apple-m2' }),
      )
    })
  })

  it('无系统指纹的默认容器保存时不带 platform、disableWebRtc 与 connectionType 字段', async () => {
    renderMenu()
    fireEvent.click(screen.getByRole('button', { name: 'dockContainerEnv: 默认身份' }))
    fireEvent.click(screen.getByRole('button', { name: 'dockContainerEnvSave' }))
    await waitFor(() => {
      expect(dockedBrowserContainerUpdate).toHaveBeenCalledWith('default', {
        userAgent: 'Mozilla/5.0 (Windows NT 10.0) OldKit/1.0',
        timezone: 'Asia/Shanghai',
        locale: 'zh-CN',
      })
    })
    const patch = vi.mocked(dockedBrowserContainerUpdate).mock.calls[0]![1]!
    expect('platform' in patch).toBe(false)
    expect('disableWebRtc' in patch).toBe(false)
    expect('connectionType' in patch).toBe(false)
    expect('disableGpu' in patch).toBe(false)
    expect('lanIp' in patch).toBe(false)
    expect('webrtcPublicIp' in patch).toBe(false)
    expect('fontProfile' in patch).toBe(false)
    expect('speechVoices' in patch).toBe(false)
    expect('webgpuProfile' in patch).toBe(false)
    expect('keyboardLayout' in patch).toBe(false)
    expect('notificationPermission' in patch).toBe(false)
    expect('cameraPermission' in patch).toBe(false)
    expect('microphonePermission' in patch).toBe(false)
    expect('clipboardPermission' in patch).toBe(false)
  })
})

describe('DockContainersMenu 设备与外设指纹', () => {
  it('展示并提交触摸点数、DNT、插件列表与媒体设备数量', async () => {
    const devContainer: DockedBrowserContainer = {
      ...container,
      id: 'dev',
      name: '设备号',
      maxTouchPoints: 5,
      doNotTrack: '1',
      pluginsMode: 'pdf',
      cameraCount: 2,
      microphoneCount: 0,
      speakerCount: 1,
    }
    vi.mocked(getDockedBrowserContainers).mockResolvedValue({
      active: 'default',
      containers: [devContainer],
    })
    render(
      <DockContainersMenu
        t={t}
        x={0}
        y={0}
        containers={[devContainer]}
        active="default"
        onClose={vi.fn()}
        onChanged={vi.fn()}
        onOpenTabIn={vi.fn()}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: 'dockContainerEnv: 设备号' }))
    const touch = screen.getByLabelText('dockContainerMaxTouchPoints') as HTMLInputElement
    const dnt = screen.getByLabelText('dockContainerDoNotTrack') as HTMLSelectElement
    const plugins = screen.getByLabelText('dockContainerPluginsMode') as HTMLSelectElement
    const cam = screen.getByLabelText('dockContainerCameraCount') as HTMLInputElement
    const mic = screen.getByLabelText('dockContainerMicrophoneCount') as HTMLInputElement
    const spk = screen.getByLabelText('dockContainerSpeakerCount') as HTMLInputElement
    expect(touch.value).toBe('5')
    expect(dnt.value).toBe('1')
    expect(plugins.value).toBe('pdf')
    expect(cam.value).toBe('2')
    expect(mic.value).toBe('0')
    expect(spk.value).toBe('1')

    fireEvent.change(touch, { target: { value: '8' } })
    fireEvent.change(dnt, { target: { value: '0' } })
    fireEvent.change(plugins, { target: { value: 'none' } })
    fireEvent.change(cam, { target: { value: '0' } })
    fireEvent.change(mic, { target: { value: '3' } })
    fireEvent.change(spk, { target: { value: '2' } })
    fireEvent.click(screen.getByRole('button', { name: 'dockContainerEnvSave' }))

    await waitFor(() => {
      expect(dockedBrowserContainerUpdate).toHaveBeenCalledWith('dev', {
        userAgent: 'Mozilla/5.0 (Windows NT 10.0) OldKit/1.0',
        timezone: 'Asia/Shanghai',
        locale: 'zh-CN',
        maxTouchPoints: '8',
        doNotTrack: '0',
        pluginsMode: 'none',
        cameraCount: '0',
        microphoneCount: '3',
        speakerCount: '2',
      })
    })
  })

  it('展示并提交语音合成列表档位，非法值拦截保存', async () => {
    const voiceContainer: DockedBrowserContainer = {
      ...container,
      id: 'voice',
      name: '语音号',
      speechVoices: 'macos',
    }
    vi.mocked(getDockedBrowserContainers).mockResolvedValue({
      active: 'default',
      containers: [voiceContainer],
    })
    render(
      <DockContainersMenu
        t={t}
        x={0}
        y={0}
        containers={[voiceContainer]}
        active="default"
        onClose={vi.fn()}
        onChanged={vi.fn()}
        onOpenTabIn={vi.fn()}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: 'dockContainerEnv: 语音号' }))
    const voices = screen.getByLabelText('dockContainerSpeechVoices') as HTMLSelectElement
    expect(voices.value).toBe('macos')
    expect(Array.from(voices.options).map((o) => o.value)).toEqual([
      '',
      'windows',
      'macos',
      'silent',
    ])
    const extra = document.createElement('option')
    extra.value = 'linux'
    extra.textContent = 'linux'
    voices.appendChild(extra)
    fireEvent.change(voices, { target: { value: 'linux' } })
    fireEvent.click(screen.getByRole('button', { name: 'dockContainerEnvSave' }))
    expect(toast.error).toHaveBeenCalledWith('dockContainerSpeechVoicesInvalid')
    expect(dockedBrowserContainerUpdate).not.toHaveBeenCalled()

    fireEvent.change(voices, { target: { value: 'silent' } })
    fireEvent.click(screen.getByRole('button', { name: 'dockContainerEnvSave' }))
    await waitFor(() => {
      expect(dockedBrowserContainerUpdate).toHaveBeenCalledWith(
        'voice',
        expect.objectContaining({ speechVoices: 'silent' }),
      )
    })
  })

  it('展示并提交键盘布局档位，非法值拦截保存', async () => {
    const keyboardContainer: DockedBrowserContainer = {
      ...container,
      id: 'keyboard',
      name: '键盘号',
      keyboardLayout: 'us',
    }
    vi.mocked(getDockedBrowserContainers).mockResolvedValue({
      active: 'default',
      containers: [keyboardContainer],
    })
    render(
      <DockContainersMenu
        t={t}
        x={0}
        y={0}
        containers={[keyboardContainer]}
        active="default"
        onClose={vi.fn()}
        onChanged={vi.fn()}
        onOpenTabIn={vi.fn()}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: 'dockContainerEnv: 键盘号' }))
    const keyboard = screen.getByLabelText('dockContainerKeyboardLayout') as HTMLSelectElement
    expect(keyboard.value).toBe('us')
    expect(Array.from(keyboard.options).map((o) => o.value)).toEqual(['', 'us', 'uk', 'de', 'fr'])
    const extra = document.createElement('option')
    extra.value = 'jp'
    extra.textContent = 'jp'
    keyboard.appendChild(extra)
    fireEvent.change(keyboard, { target: { value: 'jp' } })
    fireEvent.click(screen.getByRole('button', { name: 'dockContainerEnvSave' }))
    expect(toast.error).toHaveBeenCalledWith('dockContainerKeyboardLayoutInvalid')
    expect(dockedBrowserContainerUpdate).not.toHaveBeenCalled()

    fireEvent.change(keyboard, { target: { value: 'de' } })
    fireEvent.click(screen.getByRole('button', { name: 'dockContainerEnvSave' }))
    await waitFor(() => {
      expect(dockedBrowserContainerUpdate).toHaveBeenCalledWith(
        'keyboard',
        expect.objectContaining({ keyboardLayout: 'de' }),
      )
    })
  })

  it('展示并提交显示偏好媒体查询，非法值拦截保存', async () => {
    const prefsContainer: DockedBrowserContainer = {
      ...container,
      id: 'prefs',
      name: '显示号',
      colorScheme: 'light',
      reducedMotion: 'no-preference',
      contrast: 'less',
      reducedTransparency: 'reduce',
      forcedColors: 'active',
      invertedColors: 'inverted',
      colorGamut: 'p3',
      dynamicRange: 'high',
      prefersReducedData: 'reduce',
    }
    vi.mocked(getDockedBrowserContainers).mockResolvedValue({
      active: 'default',
      containers: [prefsContainer],
    })
    render(
      <DockContainersMenu
        t={t}
        x={0}
        y={0}
        containers={[prefsContainer]}
        active="default"
        onClose={vi.fn()}
        onChanged={vi.fn()}
        onOpenTabIn={vi.fn()}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: 'dockContainerEnv: 显示号' }))
    const scheme = screen.getByLabelText('dockContainerColorScheme') as HTMLSelectElement
    const motion = screen.getByLabelText('dockContainerReducedMotion') as HTMLSelectElement
    const contrast = screen.getByLabelText('dockContainerContrast') as HTMLSelectElement
    const transparency = screen.getByLabelText('dockContainerReducedTransparency') as HTMLSelectElement
    const forced = screen.getByLabelText('dockContainerForcedColors') as HTMLSelectElement
    const inverted = screen.getByLabelText('dockContainerInvertedColors') as HTMLSelectElement
    const gamut = screen.getByLabelText('dockContainerColorGamut') as HTMLSelectElement
    const dynamicRange = screen.getByLabelText('dockContainerDynamicRange') as HTMLSelectElement
    const reducedData = screen.getByLabelText(
      'dockContainerPrefersReducedData',
    ) as HTMLSelectElement
    expect(scheme.value).toBe('light')
    expect(Array.from(scheme.options).map((o) => o.value)).toEqual(['', 'light', 'dark'])
    expect(motion.value).toBe('no-preference')
    expect(Array.from(motion.options).map((o) => o.value)).toEqual([
      '',
      'reduce',
      'no-preference',
    ])
    expect(contrast.value).toBe('less')
    expect(Array.from(contrast.options).map((o) => o.value)).toEqual([
      '',
      'more',
      'less',
      'no-preference',
    ])
    expect(transparency.value).toBe('reduce')
    expect(Array.from(transparency.options).map((o) => o.value)).toEqual([
      '',
      'reduce',
      'no-preference',
    ])
    expect(forced.value).toBe('active')
    expect(Array.from(forced.options).map((o) => o.value)).toEqual(['', 'active', 'none'])
    expect(inverted.value).toBe('inverted')
    expect(Array.from(inverted.options).map((o) => o.value)).toEqual(['', 'inverted', 'none'])
    expect(gamut.value).toBe('p3')
    expect(Array.from(gamut.options).map((o) => o.value)).toEqual(['', 'srgb', 'p3', 'rec2020'])
    expect(dynamicRange.value).toBe('high')
    expect(Array.from(dynamicRange.options).map((o) => o.value)).toEqual(['', 'standard', 'high'])
    expect(reducedData.value).toBe('reduce')
    expect(Array.from(reducedData.options).map((o) => o.value)).toEqual(['', 'reduce', 'no-preference'])
    const extra = document.createElement('option')
    extra.value = 'sepia'
    extra.textContent = 'sepia'
    scheme.appendChild(extra)
    fireEvent.change(scheme, { target: { value: 'sepia' } })
    fireEvent.click(screen.getByRole('button', { name: 'dockContainerEnvSave' }))
    expect(toast.error).toHaveBeenCalledWith('dockContainerColorSchemeInvalid')
    expect(dockedBrowserContainerUpdate).not.toHaveBeenCalled()

    fireEvent.change(scheme, { target: { value: 'dark' } })
    fireEvent.change(motion, { target: { value: 'reduce' } })
    fireEvent.change(contrast, { target: { value: 'more' } })
    fireEvent.change(transparency, { target: { value: 'no-preference' } })
    fireEvent.change(forced, { target: { value: 'none' } })
    fireEvent.change(inverted, { target: { value: 'none' } })
    fireEvent.change(gamut, { target: { value: 'rec2020' } })
    fireEvent.change(dynamicRange, { target: { value: 'standard' } })
    fireEvent.change(reducedData, { target: { value: 'no-preference' } })
    fireEvent.click(screen.getByRole('button', { name: 'dockContainerEnvSave' }))
    await waitFor(() => {
      expect(dockedBrowserContainerUpdate).toHaveBeenCalledWith(
        'prefs',
        expect.objectContaining({
          colorScheme: 'dark',
          reducedMotion: 'reduce',
          contrast: 'more',
          reducedTransparency: 'no-preference',
          forcedColors: 'none',
          invertedColors: 'none',
          colorGamut: 'rec2020',
          dynamicRange: 'standard',
          prefersReducedData: 'no-preference',
        }),
      )
    })
  })

  it('展示并提交音频采样率，非法值拦截保存', async () => {
    const audioContainer: DockedBrowserContainer = {
      ...container,
      id: 'audio',
      name: '音频号',
      audioSampleRate: 48000,
      mediaCodecProfile: 'extended',
    }
    vi.mocked(getDockedBrowserContainers).mockResolvedValue({
      active: 'default',
      containers: [audioContainer],
    })
    render(
      <DockContainersMenu
        t={t}
        x={0}
        y={0}
        containers={[audioContainer]}
        active="default"
        onClose={vi.fn()}
        onChanged={vi.fn()}
        onOpenTabIn={vi.fn()}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: 'dockContainerEnv: 音频号' }))
    const rate = screen.getByLabelText('dockContainerAudioSampleRate') as HTMLSelectElement
    const mediaCodec = screen.getByLabelText('dockContainerMediaCodecProfile') as HTMLSelectElement
    expect(mediaCodec.value).toBe('extended')
    expect(Array.from(mediaCodec.options).map((o) => o.value)).toEqual([
      '',
      'standard',
      'extended',
      'minimal',
    ])
    expect(rate.value).toBe('48000')
    expect(Array.from(rate.options).map((o) => o.value)).toEqual(['', '44100', '48000'])
    const extra = document.createElement('option')
    extra.value = '96000'
    extra.textContent = '96000'
    rate.appendChild(extra)
    fireEvent.change(rate, { target: { value: '96000' } })
    fireEvent.click(screen.getByRole('button', { name: 'dockContainerEnvSave' }))
    expect(toast.error).toHaveBeenCalledWith('dockContainerAudioSampleRateInvalid')
    expect(dockedBrowserContainerUpdate).not.toHaveBeenCalled()

    fireEvent.change(rate, { target: { value: '44100' } })
    fireEvent.change(mediaCodec, { target: { value: 'minimal' } })
    fireEvent.click(screen.getByRole('button', { name: 'dockContainerEnvSave' }))
    await waitFor(() => {
      expect(dockedBrowserContainerUpdate).toHaveBeenCalledWith(
        'audio',
        expect.objectContaining({ audioSampleRate: '44100', mediaCodecProfile: 'minimal' }),
      )
    })
  })

  it('展示并提交存储配额，非法值拦截保存', async () => {
    const quotaContainer: DockedBrowserContainer = {
      ...container,
      id: 'quota',
      name: '配额号',
      storageQuotaMb: 2048,
    }
    vi.mocked(getDockedBrowserContainers).mockResolvedValue({
      active: 'default',
      containers: [quotaContainer],
    })
    render(
      <DockContainersMenu
        t={t}
        x={0}
        y={0}
        containers={[quotaContainer]}
        active="default"
        onClose={vi.fn()}
        onChanged={vi.fn()}
        onOpenTabIn={vi.fn()}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: 'dockContainerEnv: 配额号' }))
    const quota = screen.getByLabelText('dockContainerStorageQuota') as HTMLSelectElement
    expect(quota.value).toBe('2048')
    expect(Array.from(quota.options).map((o) => o.value)).toEqual([
      '',
      '512',
      '1024',
      '2048',
      '4096',
      '8192',
    ])
    const extra = document.createElement('option')
    extra.value = '16384'
    extra.textContent = '16384'
    quota.appendChild(extra)
    fireEvent.change(quota, { target: { value: '16384' } })
    fireEvent.click(screen.getByRole('button', { name: 'dockContainerEnvSave' }))
    expect(toast.error).toHaveBeenCalledWith('dockContainerStorageQuotaInvalid')
    expect(dockedBrowserContainerUpdate).not.toHaveBeenCalled()

    fireEvent.change(quota, { target: { value: '512' } })
    fireEvent.click(screen.getByRole('button', { name: 'dockContainerEnvSave' }))
    await waitFor(() => {
      expect(dockedBrowserContainerUpdate).toHaveBeenCalledWith(
        'quota',
        expect.objectContaining({ storageQuotaMb: '512' }),
      )
    })
  })

  it('触摸点数或媒体设备数量非法时拦截提交', async () => {
    renderMenu()
    fireEvent.click(screen.getByRole('button', { name: 'dockContainerEnv: 默认身份' }))
    fireEvent.change(screen.getByLabelText('dockContainerMaxTouchPoints'), {
      target: { value: '11' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'dockContainerEnvSave' }))
    expect(toast.error).toHaveBeenCalledWith('dockContainerTouchInvalid')
    expect(dockedBrowserContainerUpdate).not.toHaveBeenCalled()

    vi.mocked(toast.error).mockClear()
    fireEvent.change(screen.getByLabelText('dockContainerMaxTouchPoints'), {
      target: { value: '5' },
    })
    fireEvent.change(screen.getByLabelText('dockContainerCameraCount'), {
      target: { value: '9' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'dockContainerEnvSave' }))
    expect(toast.error).toHaveBeenCalledWith('dockContainerMediaCountInvalid')
    expect(dockedBrowserContainerUpdate).not.toHaveBeenCalled()
  })

  it('无设备指纹的默认容器保存时不带新增字段', async () => {
    renderMenu()
    fireEvent.click(screen.getByRole('button', { name: 'dockContainerEnv: 默认身份' }))
    fireEvent.click(screen.getByRole('button', { name: 'dockContainerEnvSave' }))
    await waitFor(() => {
      expect(dockedBrowserContainerUpdate).toHaveBeenCalled()
    })
    const patch = vi.mocked(dockedBrowserContainerUpdate).mock.calls[0]![1]!
    expect('maxTouchPoints' in patch).toBe(false)
    expect('doNotTrack' in patch).toBe(false)
    expect('pluginsMode' in patch).toBe(false)
    expect('cameraCount' in patch).toBe(false)
    expect('microphoneCount' in patch).toBe(false)
    expect('speakerCount' in patch).toBe(false)
    expect('keyboardLayout' in patch).toBe(false)
  })
})

describe('DockContainersMenu 位置与状态指纹', () => {
  const geoContainer: DockedBrowserContainer = {
    ...container,
    id: 'geo',
    name: '位置号',
    geoLatitude: 39.9042,
    geoLongitude: 116.4074,
    geoAccuracy: 25,
    batteryLevel: 73,
    batteryCharging: true,
    disableSensors: true,
  }

  it('展示并提交经纬度、定位精度、电池状态与屏蔽运动传感器', async () => {
    vi.mocked(getDockedBrowserContainers).mockResolvedValue({
      active: 'default',
      containers: [geoContainer],
    })
    render(
      <DockContainersMenu
        t={t}
        x={0}
        y={0}
        containers={[geoContainer]}
        active="default"
        onClose={vi.fn()}
        onChanged={vi.fn()}
        onOpenTabIn={vi.fn()}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: 'dockContainerEnv: 位置号' }))
    const lat = screen.getByLabelText('dockContainerGeoLatitude') as HTMLInputElement
    const lon = screen.getByLabelText('dockContainerGeoLongitude') as HTMLInputElement
    const acc = screen.getByLabelText('dockContainerGeoAccuracy') as HTMLInputElement
    const battery = screen.getByLabelText('dockContainerBatteryLevel') as HTMLInputElement
    const charging = screen.getByLabelText('dockContainerBatteryCharging') as HTMLSelectElement
    const sensors = screen.getByRole('switch', { name: 'dockContainerDisableSensors' })
    expect(lat.value).toBe('39.9042')
    expect(lon.value).toBe('116.4074')
    expect(acc.value).toBe('25')
    expect(battery.value).toBe('73')
    expect(charging.value).toBe('1')
    expect(sensors.getAttribute('aria-checked')).toBe('true')

    fireEvent.change(lat, { target: { value: '31.2304' } })
    fireEvent.change(lon, { target: { value: '121.4737' } })
    fireEvent.change(acc, { target: { value: '15' } })
    fireEvent.change(battery, { target: { value: '40' } })
    fireEvent.change(charging, { target: { value: '0' } })
    fireEvent.click(sensors)
    fireEvent.click(screen.getByRole('button', { name: 'dockContainerEnvSave' }))

    await waitFor(() => {
      expect(dockedBrowserContainerUpdate).toHaveBeenCalledWith('geo', {
        userAgent: 'Mozilla/5.0 (Windows NT 10.0) OldKit/1.0',
        timezone: 'Asia/Shanghai',
        locale: 'zh-CN',
        geoLatitude: '31.2304',
        geoLongitude: '121.4737',
        geoAccuracy: '15',
        batteryLevel: '40',
        batteryCharging: false,
        disableSensors: false,
      })
    })
  })

  it('清空经纬度与电池电量时一并清除精度和充电状态', async () => {
    vi.mocked(getDockedBrowserContainers).mockResolvedValue({
      active: 'default',
      containers: [geoContainer],
    })
    render(
      <DockContainersMenu
        t={t}
        x={0}
        y={0}
        containers={[geoContainer]}
        active="default"
        onClose={vi.fn()}
        onChanged={vi.fn()}
        onOpenTabIn={vi.fn()}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: 'dockContainerEnv: 位置号' }))
    fireEvent.change(screen.getByLabelText('dockContainerGeoLatitude'), { target: { value: '' } })
    fireEvent.change(screen.getByLabelText('dockContainerGeoLongitude'), { target: { value: '' } })
    fireEvent.change(screen.getByLabelText('dockContainerBatteryLevel'), { target: { value: '' } })
    fireEvent.click(screen.getByRole('button', { name: 'dockContainerEnvSave' }))

    await waitFor(() => {
      expect(dockedBrowserContainerUpdate).toHaveBeenCalled()
    })
    const patch = vi.mocked(dockedBrowserContainerUpdate).mock.calls[0]![1]!
    expect(patch.geoLatitude).toBe('')
    expect(patch.geoLongitude).toBe('')
    expect(patch.batteryLevel).toBe('')
    expect('geoAccuracy' in patch).toBe(false)
    expect('batteryCharging' in patch).toBe(false)
    expect(patch.disableSensors).toBe(true)
  })

  it('经纬度、定位精度或电池状态非法时拦截提交', async () => {
    renderMenu()
    fireEvent.click(screen.getByRole('button', { name: 'dockContainerEnv: 默认身份' }))
    const lat = screen.getByLabelText('dockContainerGeoLatitude')
    const lon = screen.getByLabelText('dockContainerGeoLongitude')
    const acc = screen.getByLabelText('dockContainerGeoAccuracy')
    fireEvent.change(lat, { target: { value: '95' } })
    fireEvent.change(lon, { target: { value: '116.4' } })
    fireEvent.click(screen.getByRole('button', { name: 'dockContainerEnvSave' }))
    expect(toast.error).toHaveBeenCalledWith('dockContainerGeoInvalid')
    expect(dockedBrowserContainerUpdate).not.toHaveBeenCalled()

    vi.mocked(toast.error).mockClear()
    fireEvent.change(lat, { target: { value: '39.9042' } })
    fireEvent.change(acc, { target: { value: '0' } })
    fireEvent.click(screen.getByRole('button', { name: 'dockContainerEnvSave' }))
    expect(toast.error).toHaveBeenCalledWith('dockContainerGeoAccuracyInvalid')
    expect(dockedBrowserContainerUpdate).not.toHaveBeenCalled()

    vi.mocked(toast.error).mockClear()
    fireEvent.change(acc, { target: { value: '50' } })
    const battery = screen.getByLabelText('dockContainerBatteryLevel')
    const charging = screen.getByLabelText('dockContainerBatteryCharging')
    fireEvent.change(battery, { target: { value: '80' } })
    fireEvent.click(screen.getByRole('button', { name: 'dockContainerEnvSave' }))
    expect(toast.error).toHaveBeenCalledWith('dockContainerBatteryInvalid')
    expect(dockedBrowserContainerUpdate).not.toHaveBeenCalled()

    vi.mocked(toast.error).mockClear()
    fireEvent.change(battery, { target: { value: '101' } })
    fireEvent.change(charging, { target: { value: '1' } })
    fireEvent.click(screen.getByRole('button', { name: 'dockContainerEnvSave' }))
    expect(toast.error).toHaveBeenCalledWith('dockContainerBatteryInvalid')
    expect(dockedBrowserContainerUpdate).not.toHaveBeenCalled()
  })

  it('展示并提交通知权限状态，非法值拦截保存', async () => {
    const notifContainer: DockedBrowserContainer = {
      ...container,
      id: 'notif',
      name: '通知号',
      notificationPermission: 'denied',
    }
    vi.mocked(getDockedBrowserContainers).mockResolvedValue({
      active: 'default',
      containers: [notifContainer],
    })
    render(
      <DockContainersMenu
        t={t}
        x={0}
        y={0}
        containers={[notifContainer]}
        active="default"
        onClose={vi.fn()}
        onChanged={vi.fn()}
        onOpenTabIn={vi.fn()}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: 'dockContainerEnv: 通知号' }))
    const notif = screen.getByLabelText(
      'dockContainerNotificationPermission',
    ) as HTMLSelectElement
    expect(notif.value).toBe('denied')
    expect(Array.from(notif.options).map((o) => o.value)).toEqual([
      '',
      'granted',
      'denied',
      'default',
    ])
    const extra = document.createElement('option')
    extra.value = 'prompt'
    extra.textContent = 'prompt'
    notif.appendChild(extra)
    fireEvent.change(notif, { target: { value: 'prompt' } })
    fireEvent.click(screen.getByRole('button', { name: 'dockContainerEnvSave' }))
    expect(toast.error).toHaveBeenCalledWith('dockContainerNotificationPermissionInvalid')
    expect(dockedBrowserContainerUpdate).not.toHaveBeenCalled()

    fireEvent.change(notif, { target: { value: 'granted' } })
    fireEvent.click(screen.getByRole('button', { name: 'dockContainerEnvSave' }))
    await waitFor(() => {
      expect(dockedBrowserContainerUpdate).toHaveBeenCalledWith(
        'notif',
        expect.objectContaining({ notificationPermission: 'granted' }),
      )
    })
  })

  it('展示并提交摄像头、麦克风与剪贴板权限，非法值拦截保存', async () => {
    const permContainer: DockedBrowserContainer = {
      ...container,
      id: 'perm',
      name: '权限号',
      cameraPermission: 'granted',
      microphonePermission: 'denied',
      clipboardPermission: 'default',
    }
    vi.mocked(getDockedBrowserContainers).mockResolvedValue({
      active: 'default',
      containers: [permContainer],
    })
    render(
      <DockContainersMenu
        t={t}
        x={0}
        y={0}
        containers={[permContainer]}
        active="default"
        onClose={vi.fn()}
        onChanged={vi.fn()}
        onOpenTabIn={vi.fn()}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: 'dockContainerEnv: 权限号' }))
    const camera = screen.getByLabelText('dockContainerCameraPermission') as HTMLSelectElement
    const mic = screen.getByLabelText('dockContainerMicrophonePermission') as HTMLSelectElement
    const clip = screen.getByLabelText('dockContainerClipboardPermission') as HTMLSelectElement
    expect(camera.value).toBe('granted')
    expect(mic.value).toBe('denied')
    expect(clip.value).toBe('default')
    const extra = document.createElement('option')
    extra.value = 'prompt'
    extra.textContent = 'prompt'
    camera.appendChild(extra)
    fireEvent.change(camera, { target: { value: 'prompt' } })
    fireEvent.click(screen.getByRole('button', { name: 'dockContainerEnvSave' }))
    expect(toast.error).toHaveBeenCalledWith('dockContainerCameraPermissionInvalid')
    expect(dockedBrowserContainerUpdate).not.toHaveBeenCalled()

    fireEvent.change(camera, { target: { value: 'denied' } })
    fireEvent.change(mic, { target: { value: 'granted' } })
    fireEvent.change(clip, { target: { value: 'granted' } })
    fireEvent.click(screen.getByRole('button', { name: 'dockContainerEnvSave' }))
    await waitFor(() => {
      expect(dockedBrowserContainerUpdate).toHaveBeenCalledWith(
        'perm',
        expect.objectContaining({
          cameraPermission: 'denied',
          microphonePermission: 'granted',
          clipboardPermission: 'granted',
        }),
      )
    })
  })

  it('无位置与状态指纹的默认容器保存时不带新增字段', async () => {
    renderMenu()
    fireEvent.click(screen.getByRole('button', { name: 'dockContainerEnv: 默认身份' }))
    fireEvent.click(screen.getByRole('button', { name: 'dockContainerEnvSave' }))
    await waitFor(() => {
      expect(dockedBrowserContainerUpdate).toHaveBeenCalled()
    })
    const patch = vi.mocked(dockedBrowserContainerUpdate).mock.calls[0]![1]!
    expect('geoLatitude' in patch).toBe(false)
    expect('geoLongitude' in patch).toBe(false)
    expect('geoAccuracy' in patch).toBe(false)
    expect('batteryLevel' in patch).toBe(false)
    expect('batteryCharging' in patch).toBe(false)
    expect('disableSensors' in patch).toBe(false)
    expect('notificationPermission' in patch).toBe(false)
    expect('cameraPermission' in patch).toBe(false)
    expect('microphonePermission' in patch).toBe(false)
    expect('clipboardPermission' in patch).toBe(false)
  })
})

describe('DockContainersMenu 图形与测量噪声', () => {
  const noiseContainer: DockedBrowserContainer = {
    ...container,
    id: 'noise',
    name: '噪声号',
    screenWidth: 1920,
    screenHeight: 1080,
    devicePixelRatio: 1.25,
    screenColorDepth: 24,
    canvasNoise: true,
    textMetricsNoise: true,
    audioNoise: false,
    webglNoise: true,
    clientRectsNoise: true,
  }

  function renderNoiseMenu() {
    render(
      <DockContainersMenu
        t={t}
        x={0}
        y={0}
        containers={[noiseContainer]}
        active="default"
        onClose={vi.fn()}
        onChanged={vi.fn()}
        onOpenTabIn={vi.fn()}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: 'dockContainerEnv: 噪声号' }))
  }

  it('展示并提交屏幕色深与 WebGL、元素测量保护开关', async () => {
    vi.mocked(getDockedBrowserContainers).mockResolvedValue({
      active: 'default',
      containers: [noiseContainer],
    })
    renderNoiseMenu()
    const depth = screen.getByLabelText('dockContainerScreenColorDepth') as HTMLSelectElement
    const canvas = screen.getByRole('switch', { name: 'dockContainerCanvasNoise' })
    const textMetrics = screen.getByRole('switch', { name: 'dockContainerTextMetricsNoise' })
    const audio = screen.getByRole('switch', { name: 'dockContainerAudioNoise' })
    const webgl = screen.getByRole('switch', { name: 'dockContainerWebglNoise' })
    const rects = screen.getByRole('switch', { name: 'dockContainerClientRectsNoise' })
    expect(depth.value).toBe('24')
    expect(Array.from(depth.options).map((o) => o.value)).toEqual(['', '16', '24', '30', '32'])
    expect(canvas.getAttribute('aria-checked')).toBe('true')
    expect(textMetrics.getAttribute('aria-checked')).toBe('true')
    expect(audio.getAttribute('aria-checked')).toBe('false')
    expect(webgl.getAttribute('aria-checked')).toBe('true')
    expect(rects.getAttribute('aria-checked')).toBe('true')

    fireEvent.change(depth, { target: { value: '32' } })
    fireEvent.click(canvas)
    fireEvent.click(textMetrics)
    fireEvent.click(audio)
    fireEvent.click(webgl)
    fireEvent.click(screen.getByRole('button', { name: 'dockContainerEnvSave' }))

    await waitFor(() => {
      expect(dockedBrowserContainerUpdate).toHaveBeenCalledWith('noise', {
        userAgent: 'Mozilla/5.0 (Windows NT 10.0) OldKit/1.0',
        timezone: 'Asia/Shanghai',
        locale: 'zh-CN',
        screenWidth: '1920',
        screenHeight: '1080',
        devicePixelRatio: '1.25',
        screenColorDepth: '32',
        canvasNoise: false,
        textMetricsNoise: false,
        audioNoise: true,
        webglNoise: false,
        clientRectsNoise: true,
      })
    })
  })

  it('清空屏幕色深并关闭保护开关时提交空值与 false', async () => {
    vi.mocked(getDockedBrowserContainers).mockResolvedValue({
      active: 'default',
      containers: [noiseContainer],
    })
    renderNoiseMenu()
    fireEvent.change(screen.getByLabelText('dockContainerScreenColorDepth'), {
      target: { value: '' },
    })
    fireEvent.click(screen.getByRole('switch', { name: 'dockContainerCanvasNoise' }))
    fireEvent.click(screen.getByRole('switch', { name: 'dockContainerTextMetricsNoise' }))
    fireEvent.click(screen.getByRole('switch', { name: 'dockContainerWebglNoise' }))
    fireEvent.click(screen.getByRole('switch', { name: 'dockContainerClientRectsNoise' }))
    fireEvent.click(screen.getByRole('button', { name: 'dockContainerEnvSave' }))

    await waitFor(() => {
      expect(dockedBrowserContainerUpdate).toHaveBeenCalled()
    })
    const patch = vi.mocked(dockedBrowserContainerUpdate).mock.calls[0]![1]!
    expect(patch.screenColorDepth).toBe('')
    expect(patch.canvasNoise).toBe(false)
    expect(patch.textMetricsNoise).toBe(false)
    expect(patch.webglNoise).toBe(false)
    expect(patch.clientRectsNoise).toBe(false)
    expect(patch.audioNoise).toBe(false)
  })

  it('屏幕色深不在 16/24/30/32 时拦截提交', async () => {
    renderNoiseMenu()
    const depth = screen.getByLabelText('dockContainerScreenColorDepth') as HTMLSelectElement
    const extra = document.createElement('option')
    extra.value = '20'
    depth.appendChild(extra)
    fireEvent.change(depth, { target: { value: '20' } })
    fireEvent.click(screen.getByRole('button', { name: 'dockContainerEnvSave' }))
    expect(toast.error).toHaveBeenCalledWith('dockContainerScreenColorDepthInvalid')
    expect(dockedBrowserContainerUpdate).not.toHaveBeenCalled()
  })

  it('无图形与测量噪声的默认容器保存时不带新增字段', async () => {
    renderMenu()
    fireEvent.click(screen.getByRole('button', { name: 'dockContainerEnv: 默认身份' }))
    fireEvent.click(screen.getByRole('button', { name: 'dockContainerEnvSave' }))
    await waitFor(() => {
      expect(dockedBrowserContainerUpdate).toHaveBeenCalled()
    })
    const patch = vi.mocked(dockedBrowserContainerUpdate).mock.calls[0]![1]!
    expect('screenColorDepth' in patch).toBe(false)
    expect('textMetricsNoise' in patch).toBe(false)
    expect('webglNoise' in patch).toBe(false)
    expect('clientRectsNoise' in patch).toBe(false)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
