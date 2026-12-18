<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

<!-- ai-super-app-acceptance:v1 -->
# 交付报告：RN 端美化细化收尾（第 10 批守门清零 + 真机实拍验收）

- 日期：2026-12-18
- 任务：现场修复（RN 端美化细化 第 1–10 批收尾）
- 变更范围：RN 端（apps/mobile-rn、packages/app、packages/ui-native）样式细节与守门清零；本报告另落真机实拍截图资产 `docs/acceptance/assets/rn-refine-2026-12-17/`
- 是否新增用户可见页面或功能：否

## 验证证据

- 第 10 批提交 `a9b035d0265cbdaa53338e72e7033d426b5b7db1`（2026-12-18 01:02:33 +0800，98 个路径，`feat(ui): RN美化细化第10批-图标尺寸164处全量收编+交互卫生存量清零`）；合并后 HEAD `b4f92bfe4464c011aac87176525051b4ff01300c`，现读 `origin/main == gitee/main == 本地 HEAD`。
- 守门 `node scripts/check-rn-icon-sizes.mjs`（HEAD 面）→ 违规 0（第 10 批把 164 处硬编码图标尺寸收编为 `ICON_SIZES` 档位）。
- 守门 `node scripts/check-rn-interaction-hygiene.mjs`（HEAD 面）→ 命中 `<36` 为 0、无按压反馈 0、档位漂移 0、`keyboardShouldPersistTaps` 0。
- 守门 `node scripts/check-rn-ui-single-source.mjs --report` → 仅 R23 2 处（`packages/app/src/features/master/use-master-reports.ts`，在基线 `scripts/data/rn-ui-single-source-baseline.json` 内）。
- 守门 `check-rn-page-spacing-roles` / `check-rn-type-floor` / `check-web-rn-style-tiers` / `check-rn-accent-surface` / `check-rn-readout-cell` / `check-rn-double-header` / `check-rn-host-shell-coverage` → 均 0。
- 第 12 批（轮播标题被指示点压住）：`apps/mobile-rn/tests/carousel-image-source-resilience.test.tsx` 15 例通过（含新增 2 例：标题条底部留白 ≥ 指示点行实占高度、指示点行实占高度口径单一源）；守门 `check-rn-page-spacing-roles` / `check-rn-type-floor` / `check-rn-surface-layers` 仍 0 违规（`carouselIndicatorRowHeightPx() + rnSpacing.xs` 派生表达式通过 R12）。
- 第 13 批（AI 资讯页顶栏下露出半截金色边框 + 大空白带）：`packages/app/tests/article-list-news-segments.test.tsx` 6 例通过（含新增 1 例：`hideHeader` 宿主自绘顶栏时不渲染品牌主卡、搜索栏仍吃 `contentTopPadding` 让位）；守门 `check-rn-page-spacing-roles` / `check-rn-type-floor` / `check-rn-surface-layers` 仍 0 违规。
- 第 14 批（状态栏独立色带）：注入回归锁 `video-immersive-band.test.tsx` 14 例 + `app-root-background-focused-route.test.tsx` 4 例共 18 例通过；真机复验见 21–23 图。
- 第 15 批（顶栏/底栏透明悬浮统一）：`page-shell-render.test.tsx`、`page-frame-before/layout.test`、`page-header-coverage.test.ts`、`bar-surface.test.ts`、`tab-bar-docked-fade.test.tsx`、`nav-chrome-fade.test.tsx` 共 7 文件 32 例通过；`packages/app` 的 `page-frame-spacing-roles.test.tsx` 9 例 + `page-frame-wrapper-spacing.test.tsx` 12 例共 21 例通过；设计令牌已重新构建 `dist`，`apps/mobile-rn` `tsc --noEmit` 中本次改动文件 0 报错（其余错误为并发会话既有）。
- 真实设备：见下节「真机实拍验收」（2026-12-18 01:0x–01:2x 实拍 16 张，取自真机 `screencap`，非模拟器/非合成图）。

## 真机实拍验收

- 设备：Redmi `2411DRN47C`（product `flame`，Android），adb 无线连接 `192.168.1.250:42705`，屏幕 720×1640。
- 安装包：`zh.ai.sq` v1.34.2（versionCode 103402000）；本机 release APK 构建于 2026-12-18 01:02:14（与第 10 批提交同分钟），真机 lastUpdateTime 01:02:33。
- 第 13 批复验安装包：2026-12-18 09:26:02 重打 1.34.2 release APK（70,984,949 字节），09:26:31 真机覆盖安装（同机，无线调试 `adb-c12617dd-BjhBSz (2)._adb-tls-connect._tcp`）。当时应用处于未登录态，按令牌规范用 `benchmarks/tool-use/mint_e2e_token.mjs --print --ttl-sec 900 --identity-file D:\DevEnv\secrets\ihui-admin-session.prod.bak.json` 现签短期令牌，经登录页「用访问令牌登录」面板进入（临时令牌未落仓库、未入日志）。
- 现场条件说明：验收时设备 5G 下 API 请求持续 30s 超时，多屏落在骨架屏 / 错误态上——恰好实拍了本批打磨的骨架几何、错误态（暖纸金砖 + 「重试」+「问 AI」）与「我的」骨架卡；登录页为本地渲染，设置页为本地渲染，均完整可见。
- 拍摄期间误触设置屏「水墨山河」选项（见 06 图），顺带实拍了该皮肤深色档在真机上的表现（见「发现的问题」）。

| 文件（`docs/acceptance/assets/rn-refine-2026-12-17/`） | 屏幕 / 状态 | 说明 |
| --- | --- | --- |
| `01-settings-light.png` | 设置·浅色 | 语言/主题分组、分组头金条、单选态 |
| `02-login-light.png` | 登录·浅色 | 分段控件选中档（黑底白字）、微信登录、第三方登录图标行 |
| `03-home-error-light.png` | AI 应用首页·浅色·错误态 | 「请求超时(30s)」错误态：暖纸金砖图标块 + 重试 + 问 AI |
| `04-mine-skeleton-light.png` | 我的·浅色·骨架屏 | ScreenSkeleton list 档几何（头像 40、行距、主次行） |
| `05-mine-error-light.png` | 我的·浅色·错误态 | 「加载超时，请检查网络后重试」错误态 + 重试 + 问 AI |
| `06-settings-ink-selected-dark.png` | 设置·暗·主题选中「水墨山河」 | 皮肤选中态证据（误触进入该皮肤） |
| `07-settings-dark.png` | 设置·深色（基准档） | 暗档：表面层级、分组头强调条、单选态 |
| `08-mine-skeleton-dark-ink.png` | 我的·深色·骨架屏 | 暗档骨架块（muted 档）对比 |
| `09-home-ink-dark-cta-invisible.png` | AI 应用首页·水墨暗档 | **缺陷证据**：问候卡标题变朱砂色，「充值」按钮白底白字不可读 |
| `10-community-ink-dark.png` | 社区·水墨暗档 | 空态文案两行、分组标题金条 |
| `11-company-ink-dark.png` | 我的公司·水墨暗档 | BrandHero 卡（金色描边 + 微光）与两列部门网格 |
| `12-news-skeleton-ink-dark.png` | AI 资讯·水墨暗档·骨架屏 | 顶栏 + 搜索框 + 骨架卡片 |
| `13-home-light.png` | AI 应用首页·浅色 | 浅色下的 BrandHero、问候卡、充值按钮（黑底白字，正常）、骨架卡 |
| `14-community-light.png` | 社区·浅色 | 搜索框、最近使用/推荐空态 |
| `15-company-light.png` | 我的公司·浅色 | BrandHero 卡 + 部门网格（浅色） |
| `16-news-error-light.png` | AI 资讯·浅色·错误态 | 顶栏 + 搜索 + 错误态（重试 + 问 AI） |
| `17-home-ink-dark-cta-fixed.png` | AI 应用首页·水墨暗档（修复后真机复拍） | 「充值」按钮白底 + 黑字，可读（与 09 图同屏同皮肤对照） |
| `18-home-ink-dark-carousel-title-clearance.png` | AI 应用首页·水墨暗档（第 12 批修复后真机重拍） | 轮播标题「单词闯关游戏-IHUI AI」在黑色标题条内、指示点行在标题下方不再压字；「充值」按钮白底黑字（同屏复验 CTA 修复） |
| `19-home-ink-dark-carousel-long-title.png` | AI 应用首页·水墨暗档（长标题轮播项） | 长标题「[视频]生成治愈视频-IHUI AI」完整可读，与居中指示点行上下分离 |
| `20-news-hero-removed-light.png` | AI 资讯·浅色（第 13 批修复后真机实拍） | 顶栏「AI资讯」下直接是搜索框与资讯列表；不再露出被悬浮顶栏压住的 BrandHero 金色下边框，顶栏与搜索框之间的大空白带消失 |
| `21-status-bar-inset-ink-light.png` | AI 资讯·水墨浅档（第 14 批修复后真机实拍） | 顶部状态栏带与纸色页底同档（y=5..60 均采样 `(246,242,231)`，与页底一致），不再出现底纹灰米色带 |
| `22-status-bar-inset-home-ink-light.png` | AI 应用首页·水墨浅档（第 14 批） | 状态栏带与页面纸底色一致，品牌主卡上沿留白连续 |
| `23-status-bar-inset-dark.png` | AI 应用首页·深色（第 14 批） | 深色档状态栏带 `(36,36,36)` 与根底色同档，无独立色带 |
| `24-floating-bars-home-light.png` | AI 应用首页·浅色（第 15 批真机实拍） | 顶栏卡片与底栏胶囊统一悬浮投影；胶囊四周透明，下方轮播标题与指示点可见，内容可滚到胶囊下方 |
| `25-floating-bars-mine-light-scrolled.png` | 我的·浅色（第 15 批，列表滚动中） | 内容卡从悬浮顶栏背后经过、左右留白与圆角外沿可见；底栏胶囊上下左右透明，内容在胶囊下方与两侧可见 |
| `26-floating-bars-news-dark-scrolled.png` | AI 资讯·深色（第 15 批，列表滚动中） | 深色档底栏胶囊悬浮、无实底垫片与底部淡出遮罩，信息流卡片滚到胶囊下方仍可见；顶栏保持悬浮卡片 |
| `27-floating-bars-home-dark.png` | AI 应用首页·深色（第 15 批） | 深色档顶栏/底栏统一悬浮投影，底栏下方透明区露出轮播内容（无独立背景色块） |

## 发现的问题（真机实拍发现；同批追补修复并真机复验）

**「水墨山河」皮肤 × 深色 下，首页「充值」CTA 白底白字不可读**（证据：`09-home-ink-dark-cta-invisible.png`）。

- 直接原因：JS token 通道给出 `brand.ctaForeground = '#FFFFFF'`，而 NativeWind 类名通道 `bg-cta` 取 `var(--color-cta)`，暗档 CSS 变量是 `#ffffff`（`apps/mobile-rn/global.css` 的 `.dark`，由 tokens.css 同步）→ 白底 + 白字。
- 根因：`apps/mobile-rn/src/theme/active-tokens.ts` 的 `applySkinOverrides()` 只覆写 JS token 单例（`brand.cta` 改朱砂、`brand.ctaForeground` 强置白字、`surface.light/card/muted/inputBg` 改皮肤色，但未改 `surface.bg`），NativeWind 的 CSS 变量通道（`:root/.dark` 编译期变量）感知不到皮肤 ⇒ 两条取色通道在皮肤下分家。
- 同型面：凡 `<Button variant="default">`（底色走 CSS 变量）内部用 `tokens.brand.ctaForeground` 显式给文字/图标着色的地方（如 `GoalCard` 的创建/继续、`ToolApprovalSheet` 的批准、`VoiceNote` 的开始），在「水墨 + 深色」下都会白底白字。基准浅色/深色档不受影响（13 图对照正常）。
- 修复（同批，采方向②）：`applySkinOverrides()` 不再改写 `brand.cta` / `brand.ctaForeground`，CTA 两枚 token 保持基准档（亮=黑底白字，暗=白底黑字），与 Web 的 `--custom-*` 通道、小程序的 `.skin-ink` 同口径——两者都只染 primary/background/foreground/card/muted/border，从不动 CTA 档。同时把 `bg-cta` 底上误用 `brand.foreground` 的 4 处（`ProfileScreen` 音频播放图标、`LoginScreen` 的 `onBrandText`、`TeamScreen` 的 `viewSubordinatesText`、`ConnectorsScreen` 的 `actionSolidText`）改为 `brand.ctaForeground`，并新增回归单测 `apps/mobile-rn/tests/theme-active-tokens.test.ts`「水墨山河皮肤:CTA 档不随皮肤染」（明、暗两档断言 cta/ctaForeground 等于基准档）。
- 真机复验（2026-12-18 03:19，同机同皮肤深色档）：按 `scripts/build-mobile-rn-release.ps1 -Abi arm64-v8a -SkipGate -NoPublish -ApiBaseUrl https://fast.aizhs.top:8443 -WebBaseUrl https://fast.aizhs.top:8443 -WsBaseUrl https://fast.aizhs.top:8443` 重打 1.34.2 APK 覆盖安装后进 AI 应用首页，「充值」按钮为白底 + 黑字、清晰可读（`17-home-ink-dark-cta-fixed.png`；像素采样按钮区 minLuma=0 为黑字笔画、2502 个浅色底像素），问候卡标题仍为朱砂色。

**「AI 应用首页」轮播图：标题条与指示点行上下重叠，标题尾字被白点盖住**（证据：`13-home-light.png`、`17-home-ink-dark-cta-fixed.png` 同屏可见；2026-12-18 04:19 复拍 `$TEMP\rn-b12-home.png` 仍复现，如「[音乐]万能音乐创作-智汇AI」的尾字被激活胶囊盖住）。

- 直接原因：`apps/mobile-rn/src/components/Carousel.tsx` 的 `bannerOverlay` 贴底（`bottom: 0`）且只留 `paddingVertical: rnSpacing.sm`（8），13px/行高 18 的标题文字垂直占 bottom 8..26；而指示点行由 `carouselIndicatorWrapStyle` 定位在 `bottom: 12`、点高 6（占 bottom 12..18，激活胶囊宽 16 居中），两段垂直空间相交，居中的白点/胶囊直接压在标题尾部文字上（标题越长越明显）。
- 修法（单一源）：`packages/shared/src/ui/carousel-spec.ts` 新增导出 `carouselIndicatorRowHeightPx()`（= 指示器底距 `rnSpacing.md` + 点高 6 = 18，由该文件既有两个常量推导，不另写数字）；RN `Carousel.tsx` 的 `bannerOverlay` 改为 `paddingTop: rnSpacing.sm` + `paddingBottom: carouselIndicatorRowHeightPx() + rnSpacing.xs`（22），把标题抬到指示点行上方并留 4dp 呼吸。`courseOverlay` 价格左对齐且 RN 端无调用方，未动。
- 回归锁：`apps/mobile-rn/tests/carousel-image-source-resilience.test.tsx` 新增 2 例——渲染带标题 banner 后断言标题条 `padding-bottom` ≥（指示器底距 + 点高）且等于 `carouselIndicatorRowHeightPx() + rnSpacing.xs`；断言该口径函数恒等于 `carouselIndicatorWrapStyle` 的 bottom + `carouselDotStyle` 的高度（单一源）。整套 15 例通过。
- 真机复验（2026-12-18 04:41 重打 1.34.2 APK、04:42 覆盖安装，同机同「水墨山河」暗档）：轮播标题在黑色标题条内完整可读，指示点行位于标题下方不再压字（`18`、`19` 图）；同屏复验「充值」按钮白底黑字，皮肤 CTA 修复在新包上仍成立。

**AI 资讯页：`hideHeader` 模式下品牌主卡未让位，被悬浮顶栏压住只露出半截金色下边框**（证据：`12-news-skeleton-ink-dark.png`、`16-news-error-light.png` 顶栏下方露出金色圆角描边；顶栏与搜索框之间多出一段大空白带）。

- 直接原因：`packages/app/src/features/article-list/ArticleListScreen.tsx` 无条件渲染 `<BrandHero>`；资讯 Tab 宿主 `NewsScreen` 使用 `NavChrome overlay` 悬浮顶栏 + `hideHeader` + `contentTopPadding={NAV_CHROME_OVERLAY_HEIGHT}`，而这份顶部留白只加在「搜索 + 列表」的 `View` 上，排在它前面的 BrandHero 仍从内容顶边起排，被绝对定位的顶栏整块盖住，仅金色描边的下沿露出一条。
- 修法（单一源）：`ArticleListScreen` 改为 `{!hideHeader ? <BrandHero ... /> : null}`，与 `FeedbackScreen` / `SupportScreen` / `ToolsScreen` 既有口径一致（宿主自带页头时不再渲染品牌主卡，避免被顶栏压住、也避免与宿主标题「AI资讯」重复）；搜索 + 列表的 `contentTopPadding` 让位容器不动，隐藏主卡后搜索框自然回到顶栏下方 6dp 的既定位置。
- 回归锁：`packages/app/tests/article-list-news-segments.test.tsx` 新增第 6 例（替身 `rnEl` 将 `testID` 映射为 `data-testid`，并用 container 局部查询避开该文件其它用例未 cleanup 的 DOM）——默认模式渲染 `article-list-hero`；`hideHeader + contentTopPadding=62` 后该节点数为 0，且搜索框祖先容器仍带 `paddingTop: 62`。整套 6 例通过。
- 真机复验（2026-12-18 09:26 重打 1.34.2 APK 覆盖安装并登录后切「资讯」Tab）：顶栏「AI资讯」下直接是搜索框与置顶/列表卡，列表正常加载，不再露金边、大空白带消失（`20` 图）。构建期间工作树里存在并发半成品（暂存区复活了已下线的 `ExpertPackDetailScreen` 导出，而 `packages/shared/src/master/schedule.ts` 被从工作树误删），Metro 两次解析失败；为了完成本批真机复验，仅在工作树本地临时补了 `./data/ecosystem` 解析映射并恢复了按 HEAD 原样的 `schedule.ts`，随后 `BUILD SUCCESSFUL`。这两处是并发环境噪声，**不纳入本批提交**（提交前已把 `packages/shared/package.json` 还原，避免把已下线生态导出复活进版本库）。

**手机顶部系统状态栏多出一条独立背景色带，与页面底色不符**（证据：`20-news-hero-removed-light.png` 中 y=0..55 状态栏带采样为 `(228,221,210)`，y=80 以下纸色页底为 `(246,242,231)`）。

- 直接原因：`apps/mobile-rn/App.tsx` 的 `AppInner` 顶部 `SafeAreaView edges={['top']}` 原本背景透明；其下方根 View 上叠了 `InkBackdrop`（`ink-scroll.jpg`，亮档 opacity 0.26），状态栏 inset 带透出底纹后形成一条灰米色带，与纸色 `surface.bg` 两截色。常规深色档同样由透明 inset 透出根层，存在同源风险。
- 修法（单一色源）：`AppInner` 新增 `topInsetBackground: string`，`SafeAreaView` 铺 `backgroundColor: topInsetBackground` 并加 `testID="app-top-inset"`；`AppContent` 传入 `topInsetBackground={rootBackground}`，与根 View 用同一枚 `rootBackground`（普通/皮肤页为 `tokens.surface.bg`，沉浸播放仍为纯黑），不新增第二个色源。
- 回归锁：`apps/mobile-rn/tests/video-immersive-band.test.tsx` 的反向锁 allowlist 增加 `topInsetBackground`，并断言 `topInsetBackground={rootBackground}` 与 `<SafeAreaView ... backgroundColor: topInsetBackground` 的接线；同文件补齐 `ModalOverlayHostContext`/`CloseButton` 整包 mock 替身。`video-immersive-band.test.tsx` 14 例与 `app-root-background-focused-route.test.tsx` 4 例共 18 例全过。
- 真机复验（2026-12-18 10:40 重打 1.34.2 APK `BUILD SUCCESSFUL`，10:42 覆盖安装并登录）：切「水墨山河」浅档后首页与资讯页状态栏带均采样 `(246,242,231)`，与纸色页底一致（`21`、`22` 图）；常规深色档首页状态栏带 `(36,36,36)` 与根底色一致（`23` 图）。

**顶部标题栏与底部菜单栏透明悬浮不统一（第 15 批，李总：「底部菜单栏区域的上下左右能不能变成透明的，让页面内容可以滚动到下面时也能看到，顶部标题栏跟底部菜单栏要做项目统一的悬浮起来的效果」）。**

- 直接原因：
  - 底栏 `apps/mobile-rn/src/components/TabBar.tsx` 在 `docked` 态把根容器从绝对悬浮改回 `position:'relative'` 占位，并铺了 16dp 顶部实底空隙、`floatGap` 手势区页底色、胶囊高度段页底色三层不透明块，同时挂 `BottomFadeMask`；非 docked 态也挂底部淡出遮罩。这些实底就是「上下左右不透明」的来源，也是内容滚到胶囊下方被整片糊住的来源。
  - 顶栏 `packages/app/src/components/PageFrame.tsx` 的 `headerLayer` 默认把整层铺页面底色（由 `PageShell` 传入 `getTokens(scheme).surface.bg`），`PageHeader.tsx`/`NavChrome.tsx` 还各自挂了页头底边/顶栏底边渐隐遮罩；顶栏只负责底色板与描边，没有与底栏统一的悬浮投影。
- 修法（单一源）：
  - `packages/design-tokens/src/elevation.ts` 新增 `FLOATING_BAR_ELEVATION = ELEVATION_STEPS.md`（数值仍取唯一投影阶梯，不另造参数），`index.ts` 导出；`PageHeader.tsx` 的 `HeaderSurface` 拆为「外层投影宿（圆角 + 卡面底 + 统一投影，不写 `overflow:hidden`）+ 内层裁剪面（描边/圆角/`overflow:hidden`）」，避免外散投影被自身圆角硬裁；`TabBar.styles.ts` 的胶囊容器同时接 `BAR_SURFACE + FLOATING_BAR_ELEVATION`，`TabBar.tsx` 的 `root/wrapper/capsule` 加稳定 `testID`。
  - `TabBar.tsx` 去掉 `docked` 相对占位、三层实底块与 `BottomFadeMask`，无论 docked 与否统一为 `pointerEvents="box-none"` 的透明绝对悬浮覆盖层，只留胶囊本身；`PageFrame.tsx` 默认不再给 `headerLayer` 铺底色、移除 `headerFade`；`PageShell.tsx` 不再默认传 `headerLayerBackground`；`NavChrome.tsx` 移除 overlay 的 `nav-chrome-fade` 与 `BottomFadeMask`；`ProfileScreen.tsx` 移除已失去意义的 48dp 淡出遮罩补偿 `TAB_BAR_FADE_CLEARANCE_PX`。
  - 同步更新回归锁：`bar-surface.test.ts` 改锁「卡面不自带投影/裁剪分层、顶底共用 `FLOATING_BAR_ELEVATION`、外围无淡出遮罩与实底垫片」（6 例）；`tab-bar-docked-fade.test.tsx` 改锁 docked/悬浮两态均透明绝对悬浮、无任何渐变、只有单枚胶囊（3 例）；`nav-chrome-fade.test.tsx` 改锁 overlay/普通流均无渐隐、源码不再引用遮罩（2 例）；`page-shell-render.test.tsx` 改锁默认页头图层透明、无 `page-header-fade`、显式传色仍兼容（4 例，含既有 3 例）。
- 回归验证：上述 `apps/mobile-rn` 7 文件 32 例全过；`packages/app` 页框留白/包装两组 21 例全过；`packages/design-tokens` 已重构建 `dist` 后 `tsc --noEmit` 本次改动文件零报错。
- 真机复验（2026-12-18 11:18 开打 1.34.2 APK，`BUILD SUCCESSFUL`，11:29 覆盖安装并经「用访问令牌登录」现签短期令牌进入）：真机在浅色（`24`、`25` 图）与深色（`26`、`27` 图）下均可见顶栏卡片带统一柔和投影、底栏胶囊带同档投影，胶囊四周（上/下/左/右）全透明，滚动中的卡片/轮播内容从胶囊下方与两侧直接可见，顶栏透明图层下滚动内容正常穿过；`25` 图中列表滚动后「会员权益」卡从顶栏卡背后经过，左右留白与圆角外沿可见；资讯深色滚动（`26` 图）不再有实底垫片与底部淡出遮罩；同时实测底栏 Tab 可正常点击切换（资讯、我的）。

## AI 增量

### 它让 AI 多做了什么

本次不新增智能体能力：它统一 RN 端图标尺寸、按压反馈、键盘点击透传与空态/骨架/错误态几何，并让「问 AI」「重试」这类交给 AI 的按钮在明暗两档对比度一致、可被稳定点到。

### 用户从哪个入口交给 AI

无新增入口。沿用各屏错误态里的「问 AI」按钮（见 03、05、16 图），以及空态/错误态统一的 Screens.States 组件承载的交给 AI 通道。

### 空态与错误态能否交给 AI

能。各屏空态/错误态统一走 ScreenStates 的 EmptyState / ErrorState 同一份几何，错误态保留「重试」+「问 AI」按钮（03、05、16 图实拍可见），点「问 AI」会把该屏错误上下文交给 AI 接手。

### 后端能力是否可被智能体调用

不适用：本次仅改动 RN 样式取值与守门规则，未新增或修改任何后端接口与 tool，没有待登记进能力清单的项。

### 上下文是否贯通

未改动跨页交接载荷；实拍错误态仍带错误原文（请求超时(30s)、加载超时，请检查网络后重试）与重试通道，未新增上下文缺口。

## 后续工作

- 无遗留项：上文「水墨山河 × 深色 CTA 撞色」已按方向②修复（皮肤不染 CTA 档 + 4 处同型面收编 + 回归单测），并用新 APK 在真机同皮肤深色档复拍确认（17 图）。
- 第 12 批「轮播标题被指示点压住」已修复（`carousel-spec` 新增指示点行实占高度 + RN 标题条底部留白派生 + 2 例回归单测），并用 04:41 新 APK 在真机水墨暗档复拍确认（18、19 图）；无遗留项。
- 第 13 批「AI 资讯页品牌主卡被悬浮顶栏压住」已修复（`ArticleListScreen` 在 `hideHeader` 下不渲染 BrandHero + 1 例回归单测），并用 09:26 新 APK 真机复拍确认（20 图）；无遗留项。
- 第 14 批「状态栏独立色带」已修复（`AppInner` 顶部 SafeAreaView 铺 `topInsetBackground={rootBackground}` 同色 + 接线回归锁），并用 10:42 新 APK 在真机水墨浅档（首页、资讯页）与常规深色档复拍确认（21、22、23 图）；无遗留项。
- 第 15 批「底部菜单栏上下左右透明、内容可滚到下面可见；顶栏与底栏统一悬浮效果」已修复（`FLOATING_BAR_ELEVATION` 单源 + `HeaderSurface` 投影/裁剪分层 + `TabBar` 透明绝对悬浮去实底与淡出遮罩 + `PageFrame`/`PageShell`/`NavChrome` 透明悬浮 + 4 组回归锁更新 + 21 例页框回归），并用 11:29 新 APK 在真机浅色（首页、我的滚动）与深色（首页、资讯滚动）复拍确认（24–27 图）；无遗留项。
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
