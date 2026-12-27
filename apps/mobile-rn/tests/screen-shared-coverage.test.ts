// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * 端内同名屏必须复用共享屏。
 *
 * 判据:`packages/app/src/features/<域>/<X>Screen.tsx` 存在的同名屏,若
 * `apps/mobile-rn/src/screens/<X>Screen.tsx` 也存在,则后者必须从 `@ihui/rn-app`
 * (根导出或子路径)取共享组件 —— 允许薄壳(传 t / colorScheme / onBack / 数据回调),
 * 但展示层不得自写第二份。
 *
 * 立因:2026-12-13 实测 `PatrolScreen` 端内 501 行自带列表/表单/历史渲染,而共享版
 * 早就有 908 行的同源实现(还多编辑/prompt/结构化 rrule/会话深链) —— 两份靠人肉对齐,
 * 端内那份只少不多,已收编为 170 行宿主壳。本测试把「同名屏不许再自写一份」钉住。
 *
 * 判据口径(2026-12-13 收紧):必须取到**同名**共享组件的具名导出,而不是「import 过
 * `@ihui/rn-app`」。松口径实测漏掉 3 例 —— DevicesScreen(916 行)/ RepoWikiScreen(278 行)/
 * TeamKnowledgeScreen(551 行)都 import 了 `TextField` 或 `DEVICE_TASK_STATUS_KEY`,
 * 却仍在自写整屏;三个屏已各自收编为宿主壳。名字确实不同的两处走 ALIAS 显式登记。
 *
 * 基线 = 0:同名屏对当前全部已接共享;新增同名屏却自写一份即失败。
 *
 * 已核查的「合理例外」(2026-12-13 全量核查,不必重复扫):
 *  · 端内 >=400 行且**零** `@ihui/rn-app` 引用的屏共 4 个 —— PublishAccountsScreen /
 *    LearnReviewScreen / SubagentsScreen / AgentCategoriesScreen。共享包内没有它们的同名
 *    实现(web 侧是 Next.js 页面,技术栈不同无法共用) ⇒ 它们是「唯一实现」而不是「第二份
 *    实现」,不属本守卫射程。其余 >=400 行的零引用文件都是导航器/弹层/端内底座
 *    (RootNavigator / BottomPops / TabBar / UserInfoCard 等),不是屏。
 *  · hooks / lib 同名 2 个:`use-clipboard` 是共享工厂 `createUseClipboard` + 端内注入平台
 *    实现(正确形态,不是重复);`lib/on-device/redact` 做的是**出站 PII**(身份证/银行卡,
 *    带 Luhn 校验)脱敏,与 `@ihui/shared/utils/redact` 的**出库凭据**(API key/私钥/JWT)
 *    脱敏规则集不重叠,职责不同,不合并 —— 合并会造出一个"什么都管"的巨模块。
 */

const REPO = fs.existsSync(path.join(process.cwd(), 'apps', 'mobile-rn'))
  ? process.cwd()
  : path.resolve(process.cwd(), '..', '..')

const SHARED_FEATURES = path.join(REPO, 'packages/app/src/features')
const RN_SCREENS = path.join(REPO, 'apps/mobile-rn/src/screens')

/** basename -> 共享侧相对路径(同名取第一个;`packages/app` 内同名属历史分域,不影响判据) */
function sharedScreens(): Map<string, string> {
  const out = new Map<string, string>()
  if (!fs.existsSync(SHARED_FEATURES)) return out
  for (const dir of fs.readdirSync(SHARED_FEATURES)) {
    const full = path.join(SHARED_FEATURES, dir)
    if (!fs.statSync(full).isDirectory()) continue
    for (const f of fs.readdirSync(full)) {
      if (!f.endsWith('Screen.tsx')) continue
      if (!out.has(f)) out.set(f, `features/${dir}/${f}`)
    }
  }
  return out
}

/**
 * 端内屏名 → 共享组件名,仅「名字确实不同」的两处显式登记。
 * 未登记就按同名判:端内 `XScreen.tsx` 必须从 `@ihui/rn-app` 取到 `XScreen` 本身。
 * 不登记 = 不算已接 —— 判据要能区分「取了共享屏」与「只顺手 import 了 TextField」。
 */
const ALIAS: Record<string, string> = {
  // 讲师列表:共享侧导出名带 Live 前缀(同一屏,命名沿革)
  'LecturerListScreen.tsx': 'LiveLecturerListScreen',
  // 法务文档:端内是「文档浏览」入口,共享侧是「法务文档 Hub」(含分类),同一屏的 Hub 形态
  'LegalDocScreen.tsx': 'LegalDocsHubScreen',
}

/**
 * 具名导入/再导出里必须命中目标组件名。
 *
 * 只判 `from '@ihui/rn-app...'` 不够:端内大量壳会顺手 `import { TextField } from '@ihui/rn-app'`,
 * 那样能骗过「有没有 import 共享包」的松判据,却仍在自写整屏(2026-12-13 实测 3 例:
 * DevicesScreen / RepoWikiScreen / TeamKnowledgeScreen 都是这种假绿)。
 */
function takesSharedScreen(src: string, file: string): boolean {
  const want = ALIAS[file] ?? file.replace(/\.tsx$/, '')
  const imported = new RegExp(
    `import\\s*\\{[^}]*\\b${want}\\b[^}]*\\}\\s*from\\s*'@ihui\\/rn-app(\\/[^']*)?'`,
    's',
  )
  const reexported = new RegExp(
    `export\\s*\\{[^}]*\\b${want}\\b[^}]*\\}\\s*from\\s*'@ihui\\/rn-app(\\/[^']*)?'`,
    's',
  )
  return imported.test(src) || reexported.test(src)
}

function unrouted(): { file: string; shared: string }[] {
  const bad: { file: string; shared: string }[] = []
  if (!fs.existsSync(RN_SCREENS)) return bad
  const shared = sharedScreens()
  for (const f of fs.readdirSync(RN_SCREENS)) {
    if (!f.endsWith('Screen.tsx')) continue
    const sharedPath = shared.get(f)
    if (!sharedPath) continue
    const src = fs.readFileSync(path.join(RN_SCREENS, f), 'utf8')
    if (!takesSharedScreen(src, f)) bad.push({ file: `screens/${f}`, shared: sharedPath })
  }
  return bad
}

describe('端内同名屏必须复用共享屏(不要自写第二份)', () => {
  it('扫描面非空:共享屏与端内屏都取得到(判据没跑空)', () => {
    expect(sharedScreens().size).toBeGreaterThan(200)
    const rnCount = fs.readdirSync(RN_SCREENS).filter((f) => f.endsWith('Screen.tsx')).length
    expect(rnCount).toBeGreaterThan(300)
  })

  it('同名屏对全部 import 共享,未接基线为 0', () => {
    const bad = unrouted()
    const detail = bad.map((b) => `${b.file} 应复用 ${b.shared}`).join('\n')
    expect(bad, detail).toHaveLength(0)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
