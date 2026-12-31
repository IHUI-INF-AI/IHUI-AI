// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { readdirSync, readFileSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const SRC = resolve(__dirname, '../src')
const HOST_COMPAT = 'rn-compat/primitives.tsx'
const HOST_CAPABILITY_SHELLS: Record<string, string> = {
  Button: 'platform/focus-field.tsx',
  Picker: 'platform/focus-field.tsx',
}

function listSource(dir: string): string[] {
  const out: string[] = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name === 'dist') continue
      out.push(...listSource(full))
    } else if (/\.(ts|tsx)$/.test(entry.name) && !entry.name.includes('.test.')) {
      out.push(full)
    }
  }
  return out
}

describe('小程序表单控件单一实现回归锁(2026-12-28)', () => {
  it('Button / Input / Textarea / Switch / Picker 统一走共享实现或宿主能力壳，仅宿主层可直取 Taro 原生控件', () => {
    const violations: string[] = []
    for (const file of listSource(SRC)) {
      const rel = relative(SRC, file).replace(/\\/g, '/')
      if (rel === HOST_COMPAT) continue
      const text = readFileSync(file, 'utf8')
      for (const name of ['Button', 'Input', 'Textarea', 'Switch', 'Picker']) {
        if (HOST_CAPABILITY_SHELLS[name] === rel) continue
        const importRe = new RegExp(
          `import\\s+\\{[^}]*\\b${name}\\b[^}]*\\}\\s+from\\s+['"]@tarojs/components['"]`,
        )
        if (importRe.test(text)) violations.push(`${rel} -> ${name}`)
      }
    }
    expect(violations).toEqual([])
  })

  it('FormPicker 作为选择器唯一宿主导出收在 FocusField，三个调用点统一经它渲染原生 Picker', () => {
    const focusField = readFileSync(resolve(SRC, 'platform/focus-field.tsx'), 'utf8')
    expect(focusField).toContain('Picker as TaroPicker')
    expect(focusField).toContain('<TaroPicker {...props} />')
    expect(focusField).toContain('export function FormPicker')
    for (const rel of [
      'pages/study/publish/index.tsx',
      'pkg-ai/business-card-edit/index.tsx',
      'pkg-user/edu-mgmt-attendance/day-bar.tsx',
    ]) {
      const page = readFileSync(resolve(SRC, rel), 'utf8')
      expect(page).toContain("from '@/components/FocusField'")
      expect(page).not.toContain('components/FormPicker')
      expect(page).not.toMatch(
        /import\s+\{[^}]*\bPicker\b[^}]*\}\s+from\s+['"]@tarojs\/components['"]/,
      )
    }
  })

  it('原生 openType 按钮收在 FocusField 宿主适配壳，复用共享 buttonVariants，业务不再引第二套按钮壳', () => {
    const focusField = readFileSync(resolve(SRC, 'platform/focus-field.tsx'), 'utf8')
    expect(focusField).toContain('Button as TaroButton')
    expect(focusField).toContain('buttonVariants')
    expect(focusField).toContain('export function OpenTypeButton')
    for (const rel of [
      'app.tsx',
      'components/LoginPopUp.tsx',
      'pages/distribution/host-overlays.tsx',
      'pkg-ai/ai/ChatMessageItem.tsx',
      'pkg-ai/ai/image.tsx',
      'pkg-ai/ai/video.tsx',
      'pkg-ai/business-card/index.tsx',
    ]) {
      const page = readFileSync(resolve(SRC, rel), 'utf8')
      expect(page, rel).not.toContain('components/OpenTypeButton')
      expect(page, rel).toMatch(/from ['"](?:@\/|\.\/)components\/FocusField['"]/)
    }
  })

  it('LineIcon 实现收在 FocusField 统一适配壳，旧目录仅保留无实现的 .ts 转出与图标数据', () => {
    const focusField = readFileSync(resolve(SRC, 'platform/focus-field.tsx'), 'utf8')
    expect(focusField).toContain('export function LineIcon')
    expect(focusField).toContain('export function isIconName')
    expect(focusField).toContain('ICONS')
    const facade = readFileSync(resolve(SRC, 'components/LineIcon/index.ts'), 'utf8')
    expect(facade).toContain("from '../FocusField'")
    expect(facade).not.toMatch(/\bfunction\s+LineIcon\b/)
  })

  it('SearchBar 收在 FocusField 唯一适配壳，三个直接消费方与 barrel 统一从新宿主导出', () => {
    const focusField = readFileSync(resolve(SRC, 'platform/focus-field.tsx'), 'utf8')
    expect(focusField).toContain('export function SearchBar')
    expect(focusField).toContain('SearchInput')
    const barrel = readFileSync(resolve(SRC, 'components/index.ts'), 'utf8')
    expect(barrel).toContain("export { SearchBar } from './FocusField'")
    for (const rel of [
      'pkg-ai/developer/index.tsx',
      'pkg-ai/ranking/index.tsx',
      'pkg-user/following/index.tsx',
    ]) {
      const page = readFileSync(resolve(SRC, rel), 'utf8')
      expect(page, rel).toContain("import { SearchBar } from '@/components/FocusField'")
      expect(page, rel).not.toContain('components/SearchBar')
    }
  })

  it('components/FocusField.ts 仅保留无实现的兼容转出口，实现位于平台适配层', () => {
    const facade = readFileSync(resolve(SRC, 'components/FocusField.ts'), 'utf8')
    expect(facade).toContain("from '../platform/focus-field'")
    expect(facade).not.toMatch(/\bfunction\s+FocusInput\b/)
    expect(facade).not.toContain("from '@ihui/ui-native'")
  })

  it('FocusField 作为小程序表单唯一适配壳，内部渲染共享 Input 而不是第二套 Taro 输入', () => {
    const focusField = readFileSync(resolve(SRC, 'platform/focus-field.tsx'), 'utf8')
    expect(focusField).toContain('import { Input as SharedInput')
    expect(focusField).toContain("from '@ihui/ui-native'")
    expect(focusField).not.toMatch(
      /import\s+\{[^}]*\b(Input|Textarea)\b[^}]*\}\s+from\s+['"]@tarojs\/components['"]/,
    )
  })

  it('协议勾选与支付单选复用共享 Checkbox / Radio，不再自绘方框/圆点', () => {
    const agree = readFileSync(resolve(SRC, 'pages/register/agreement-row.tsx'), 'utf8')
    expect(agree).toContain("import { Button, Checkbox } from '@ihui/ui-native'")
    expect(agree).toContain('<Checkbox')
    expect(agree).not.toContain('<LineIcon')

    const login = readFileSync(resolve(SRC, 'components/LoginPopUp.tsx'), 'utf8')
    expect(login).toContain("Checkbox } from '@ihui/ui-native'")
    expect(login).toMatch(/<Checkbox\s+checked=\{agreeChecked\}/)
    expect(login).not.toContain('rounded-md border border-line-container border-solid')

    const pay = readFileSync(resolve(SRC, 'pkg-shop/pay/index.tsx'), 'utf8')
    expect(pay).toContain("import { Button as SharedButton, Radio } from '@ihui/ui-native'")
    expect(pay).toMatch(/<Radio checked=\{payMethod === '(?:wechat|alipay|balance)'\} \/>/)
    expect(pay).not.toContain('radioBase')

    const modelConfig = readFileSync(resolve(SRC, 'components/ModelConfigDialog.tsx'), 'utf8')
    expect(modelConfig).toContain("import { Button, Switch } from '@ihui/ui-native'")
    expect(modelConfig).toContain('onCheckedChange={(next) => update({ knowledgeContext: next })}')
    expect(modelConfig).toContain('onCheckedChange={(next) => setConfigValue(item.name, next)}')
    expect(modelConfig).not.toContain('mcd-switch')
  })

  it('通知设置与开发者订阅开关使用共享 Switch 的 checked / onCheckedChange 契约', () => {
    const notification = readFileSync(resolve(SRC, 'components/NotificationSettings.tsx'), 'utf8')
    const subscribe = readFileSync(resolve(SRC, 'pkg-ai/developer/subscribe.tsx'), 'utf8')
    expect(notification).toContain("import { Switch } from '@ihui/ui-native'")
    expect(notification).toContain('onCheckedChange')
    expect(subscribe).toContain("import { Switch } from '@ihui/ui-native'")
    expect(subscribe).toContain('onCheckedChange={setNotifyNew}')
    expect(subscribe).toContain('onCheckedChange={setNotifyUpdate}')
  })
})
