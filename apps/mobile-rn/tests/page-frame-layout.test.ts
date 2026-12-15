// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { globSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * 统一页头布局锁(2026-12-06,二级页统一组件第三刀)。
 *
 * 用户实报“192 个页面一个个调要开发到猴年”。材质层此前已统一到 PageHeader,
 * 但各页仍各自传 padding / 字号 / 是否换行,视觉继续漂。这里锁三件事:
 * 1) PageHeader 自己决定布局和标题字号,调用方 style 不再参与;
 * 2) PageFrame 把页头改成悬浮层,并只给滚动子节点补页头高度;
 * 3) 共享屏的 PageHeader 调用量没有回退,简单页已开始套 PageFrame。
 */
const ROOT = join(import.meta.dirname, '..')
const REPO = join(ROOT, '..', '..')
const read = (rel: string): string => readFileSync(join(REPO, rel), 'utf8')

describe('统一页头布局', () => {
  it('页头布局只由 PageHeader 决定,调用方连 style 都传不进来', () => {
    const src = read('packages/app/src/components/PageHeader.tsx')
    expect(src).toMatch(/export function PageHeader\(\{[\s\S]*?\}: PageHeaderProps\)/)
    // 页头左右内缩与页面留白同档(2026-12-14 改判):原先 10dp 是玻璃悬浮层的内缩,
// 纯色化后不再有"悬浮 chrome"这层语义,页头卡片必须与内容卡片同一条边线。
    expect(src).toMatch(/HEADER_INSET_PX = rnSpacingFor\.pagePadX/)
    expect(src).toMatch(/inset = HEADER_INSET_PX/)
    expect(src).toMatch(/styles\.host/)
    expect(src).toMatch(/HEADER_HEIGHT_PX = 56/)
    expect(src).toMatch(/minHeight: HEADER_HEIGHT_PX/)
    expect(src).toMatch(/paddingHorizontal: rnSpacingFor\.pagePadX/)
    expect(src).toMatch(/gap: rnSpacing\.md/)
    expect(src).not.toMatch(/mergeHeaderStyle/)
    expect(src).not.toMatch(/headerRadiusOf/)
    const props = src.match(/export interface PageHeaderProps[\s\S]*?\n\}/)?.[0] ?? ''
    expect(props).not.toMatch(/\bstyle\??:/)

    // 2026-12-14 判据修:原 `[^>]*` 会跨过子标签一直吃到 children 里的 style=
    // (AiWorld 的 <PageShell.Header footer={<ScrollView style=.../>}> 被误判成页头自己传 style)。
    // 页头标签的属性区不含 `<`,用 [^<>]* 才锁的是"页头自己这一层的 style"。
    const offenders = globSync('packages/app/src/features/**/*.tsx', {
      cwd: join(import.meta.dirname, '..', '..', '..'),
    }).filter((file) => /<Glass(?:Page\.Header|Header)[^<>]*\sstyle=/s.test(read(file)))
    expect(offenders).toEqual([])
  })

  it('标题与副标题收进中间列,不再各页写字号', () => {
    const src = read('packages/app/src/components/PageHeader.tsx')
    expect(src).toMatch(/function normalizeHeaderChildren/)
    expect(src).toMatch(/key="page-header-text"/)
    expect(src).toMatch(/fontSize: rnType\.subtitle\.size/)
    expect(src).toMatch(/fontWeight: FONT_WEIGHTS\.semibold/)
    expect(src).toMatch(/fontSize: rnType\.label\.size/)
    expect(src).toMatch(/marginTop: rnSpacing\['2xs'\]/)
    expect(src).toMatch(/numberOfLines: title\.props\.numberOfLines \?\? 1/)
    // NativeWind 的 css-interop 把 Text 包成 CssInterop.Text(displayName 带前缀)。
    // 只比 `node.type === Text` 会让标题退回行内布局、永远靠左;这里锁按后缀识别。
    expect(src).toContain('CssInterop.Text')
    expect(src).toContain('/(^|\\.)Text$/')
    // 标题被页面包进 View(图标 + 标题、标题 + 副标题)时,也必须收进中心列;
    // 带 onPress 的返回键/动作组不能误当标题容器。
    expect(src).toContain('isTitleContainer')
    expect(src).toContain('containsPress')
    expect(src).toContain('centerTitleTexts')
    expect(src).toContain('styles.titleContainer')
    // 标题/副标题不能合并页面 style:页面残留的 flex:1 会把标题压成 0 宽,
    // 旧品牌色会把它染成与玻璃同色(Publish 实测只有返回键、没有标题)。
    expect(src).not.toMatch(/title\.props\.style/)
    expect(src).not.toMatch(/subtitle\.props\.style/)
    // 2026-12-14 纯色化:页头改成不透明纯色面,取样源/模糊注入已连根摘除,不得回潮。
    expect(src).not.toMatch(/renderBackdropSource|usePageFrameSource|PageFrameSourceContext|backdropSource/)
    expect(src).toMatch(/surface\.card|surface\.bg/)
  })

  it('PageFrame 页头绝对悬浮并按实测高度给滚动内容补内边距', () => {
    const src = read('packages/app/src/components/PageFrame.tsx')
    expect(src).toMatch(/position: 'absolute'/)
    expect(src).toMatch(/onLayout=\{onHeaderLayout\}/)
    expect(src).toMatch(/paddingTop: baseTop \+ extraTop/)
    // 逐字锁「让位 = 实测页头高度 + 补足到 headerGap(自带不足 20 才补差额),且无页头不补」。
    // 旧口径 `baseTop > 0 ? 0 : headerGap` 已废:它让设置页这类带 12dp 的屏只剩 2dp 呼吸。
    // 注意源码里 `?` 与 `: 0` 都另起一行,正则必须放行换行,否则断言会假红。
    expect(src).toMatch(
      /before\.length === 0 && hasHeader\s*\?\s*effectiveHeaderHeight \+ Math\.max\(0, headerGap - baseTop\)\s*:\s*0/,
    )
    // 条件页头(沉浸播放/宿主已带导航栏)传 null 时不能凭 56 预留出一条空白。
    expect(src).toMatch(/const hasHeader = header !== null/)
    expect(src).toMatch(/const effectiveHeaderHeight = hasHeader \? headerHeight : 0/)
    // 只写 paddingVertical 的页也要保留原来的上内边距,不能被统一组件吃掉。
    expect(src).toMatch(/flat\.paddingVertical/)
    expect(src).toMatch(/node\.type !== ScrollView && node\.type !== FlatList/)
    // 横向标签条不是页面主滚动体:误判会把它拉成 flex:1 并给标签栏补页头高度。
    expect(src).toMatch(/horizontal !== true/)
    // 页头与主滚动体之间还夹着搜索条/标签条的页面,固定顶部区整体下移,
    // 不能被绝对定位的页头盖住。
    expect(src).toMatch(/before\.length > 0/)
    expect(src).toContain('styles.fixedTop')
    expect(src).toMatch(/styles\.scroll/)
    // 纯色化后不得回潮:取样源 context / 模糊 target 注入一律不存在。
    expect(src).not.toMatch(/renderBackdropSource|PageFrameSourceContext|export function usePageFrameSource/)
  })

  it('所有有页头的页面只走 PageShell,页面不再直接 import PageFrame/PageHeader', () => {
    const screens = globSync('packages/app/src/features/**/*Screen.tsx', { cwd: REPO })
    const normalized = screens.map((file) => file.replaceAll('\\', '/'))
    const glassPages = normalized.filter((file) => read(file).includes('<PageShell'))
    // 覆盖数是"收编进度",语义只增不减:精确等于会随每一次新增屏(2026-12-09 新增
    // Master 审批/产物等 3 屏)误红,把正常进展判成违规。锚点取 2026-12-06 收口时的
    // 258,只拦"有人把已收编的屏退回自绘"这唯一方向。
    expect(glassPages.length).toBeGreaterThanOrEqual(258)

    const headerCalls = glassPages.reduce(
      (count, file) => count + (read(file).match(/<PageShell\.Header/g)?.length ?? 0),
      0,
    )
    // 标准形态已配置化成 title/subtitle/onBack/actions;保留的是图标标题、右侧动作、
    // 条件页头等真正需要自定义节点的页面。EduNotes 随 web 页下线后基准回到 140;除此之外只许继续下降，不许回弹到 269。
    expect(headerCalls).toBeLessThanOrEqual(140)

    const directImports = normalized.filter((file) =>
      /import\s*\{[^}]*Glass(?:Screen|Header|HeaderSurface)[^}]*\}\s*from/.test(read(file)),
    )
    expect(directImports).toEqual([])

    // 页面级入口不能只包主 return:loading / error / empty 分支如果还把页头塞在
    // 普通 View / ScrollView 里,该分支就没有 PageFrame 的取样源与正文让位。
    const branchHeaders = normalized.filter((file) =>
      /<(?:View|ScrollView)[^>]*>\s*(?:\{header\}|<PageShell\.Header)/s.test(read(file)),
    )
    expect(branchHeaders).toEqual([])

    const directTags = normalized.filter((file) =>
      /<Glass(?:Screen|Header|HeaderSurface)(?=[\s/>])/.test(read(file)),
    )
    expect(directTags).toEqual([])

    // 这 30 页不是漏迁:14 个 Tab 根页/NavChrome、4 个宿主 NavBar、10 个嵌入流程或无页头页,
    // 外加总管两屏(2026-12-09 在途:宿主已传 onBack、屏内页头由总管会话收编,本批不代改;
    // 复核 2026-12-16,收编后必须从本表移除,否则本表即腐烂)。
    const noPageHeader = normalized.filter((file) => !read(file).includes('<PageShell'))
    expect(noPageHeader.sort()).toEqual(
      [
        'packages/app/src/features/api-keys/ApiKeysScreen.tsx',
        'packages/app/src/features/automations/AutomationsScreen.tsx',
        'packages/app/src/features/change-phone/ChangePhoneScreen.tsx',
        'packages/app/src/features/chat/ChatScreen.tsx',
        'packages/app/src/features/chat/ConversationHistoryScreen.tsx',
        'packages/app/src/features/community-home/CommunityHomeScreen.tsx',
        'packages/app/src/features/conversation-import/ConversationImportScreen.tsx',
        'packages/app/src/features/course-detail/CourseDetailScreen.tsx',
        'packages/app/src/features/course-tab/CourseTabScreen.tsx',
        'packages/app/src/features/dashboard/DashboardScreen.tsx',
        'packages/app/src/features/developer/DeveloperScreen.tsx',
        'packages/app/src/features/groups/GroupsScreen.tsx',
        'packages/app/src/features/home-dashboard/HomeDashboardScreen.tsx',
        'packages/app/src/features/home/HomeScreen.tsx',
        'packages/app/src/features/live-detail/LiveDetailScreen.tsx',
        'packages/app/src/features/login/LoginScreen.tsx',
        'packages/app/src/features/master/MasterApprovalsScreen.tsx',
        'packages/app/src/features/master/MasterTasksScreen.tsx',
        'packages/app/src/features/plaza/PlazaScreen.tsx',
        'packages/app/src/features/privacy/PrivacyScreen.tsx',
        'packages/app/src/features/profile/ProfileScreen.tsx',
        'packages/app/src/features/ranking-detail/RankingDetailScreen.tsx',
        'packages/app/src/features/recruitment/RecruitmentScreen.tsx',
        'packages/app/src/features/repo-wiki/RepoWikiScreen.tsx',
        'packages/app/src/features/settings/SettingsScreen.tsx',
        'packages/app/src/features/study-index/StudyIndexScreen.tsx',
        'packages/app/src/features/study-publish/StudyPublishScreen.tsx',
        'packages/app/src/features/team-knowledge/TeamKnowledgeScreen.tsx',
        'packages/app/src/features/workflows/WorkflowsScreen.tsx',
      ].sort(),
    )

    for (const file of [
      'packages/app/src/features/about/AboutScreen.tsx',
      'packages/app/src/features/my-agents/MyAgentsScreen.tsx',
      'packages/app/src/features/ai-assistant/AiAssistantScreen.tsx',
      'packages/app/src/features/exam-history/ExamHistoryScreen.tsx',
    ]) {
      const src = read(file)
      expect(src).toMatch(/import \{ PageShell \}/)
      expect(src).toMatch(/<PageShell[\s\S]*?(?:<PageShell\.Header|title=)/)
      expect(src).toMatch(/<\/PageShell>/)
    }
  })

  it('RN 本端 screens 的自绘页头也收进 PageShell', () => {
    const files = globSync('apps/mobile-rn/src/screens/*Screen.tsx', { cwd: REPO })
    const offenders = files.filter((file) => /<PageHeader/.test(read(file)))
    expect(offenders).toEqual([])
    const pages = files.filter((file) => /<PageShell/.test(read(file)))
    expect(pages.length).toBeGreaterThanOrEqual(10)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
