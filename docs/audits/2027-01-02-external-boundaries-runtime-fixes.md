# 2027-01-02 外部边界真实运行时取证与两处真缺陷修复

> 范围：RN 真机独立开发包（`zh.ai.sq.dev`）与小程序微信开发者工具真实运行时取证；发现缺陷当场修复、回归测试、重建并在真机/模拟器复验。

## 1. 环境与取证方式

- RN 真机：JLG-AN00 / Android 14 / 720×1612；只安装独立开发包 `zh.ai.sq.dev` v1.52.3（sha256 `A965A923E7045601042342E65986E67440758CD4DD483EA012C5686C895C7740`，76,809,119 字节），未触碰正式版 `zh.ai.sq` 与生产客户端。
- RN 登录：后台现签短期令牌走登录页「访问令牌登录」，不落盘、不回显。
- 小程序：微信开发者工具真实运行时（项目 `apps/miniapp-taro`，appid `wx27028e276ffdbc5d`），`build:weapp` 生产环境变量 `TARO_APP_API_BASE_URL=https://api.aizhs.top/api` 重建成功（exit 0，主包 2,088,664 B / 上限 2,097,152 B）。

## 2. 真缺陷一：RN/小程序团队转交卡整块文案显示「文案暂不可用」

- 现象：真机打开「总管 → 更多 → 智能体协作团队 → 总管四边界验收组」，产物转交卡的标题、说明、输入框占位、提交按钮全部显示「文案暂不可用」。修复前截图：`assets/2027-01-02-external-fixes/rn-team-handoff-before.png`。
- 根因：共享屏 `packages/app/src/features/agent-teams/AgentTeamsScreen.tsx` 与 `use-agent-teams.ts` 使用了 Web 独占文案键 `agentTeams.handoff*`；共享文案库 `packages/i18n/messages/shared/*.json` 的 `agentTeamBoard` 块没有这 9 个键，RN 与小程序运行时兜底到「文案暂不可用」。
- 修复：共享屏与 hook 统一改用 `agentTeamBoard.handoff*`；在 shared 五语言（zh-CN / zh-TW / en / ja / ko）补齐 9 个转交文案键，值对齐 Web 现有文案；同步修正测试中的键名。
- 复验：重建开发包安装真机后重新进入同一团队页，标题「转交产物」、说明「把真实产物路径投递给队内智能体，可附 SHA-256 校验防止内容被改动。」、两个占位与按钮全部正常显示。修复后截图：`assets/2027-01-02-external-fixes/rn-team-handoff-fixed.png`。

## 3. 真缺陷二：小程序资讯详情直接显示原始 HTML 源码

- 现象：小程序「AI资讯」列表点进详情，正文直接展示 `<!-- data-ihui-news-source:"aihot" --><article data-aihot-id=...><p><h2>延伸阅读</h2>...` 源码。修复前截图：`assets/2027-01-02-external-fixes/mp-news-detail-before-raw-html.png`。
- 根因：共享文章详情屏 `packages/app/src/features/article-detail/ArticleDetailScreen.tsx` 直接 `<Text>{item.content}</Text>` 输出原始内容，未走资讯正文清洗与段落转换。
- 修复：文章详情改为复用 `@ihui/shared/news` 的 `sanitizeNewsArticleContent` 脱敏 + `htmlToParagraphs` 拆段 + 新增共享 `cleanNewsMarkdownLine` 去行首 markdown 标记；资讯详情屏 `NewsArticleScreen.tsx` 原局部清洗函数收敛到同一份共享实现；新增 `ArticleDetailScreen.test.tsx` 钉住「不显示原始 HTML/隐藏注释、按段落显示清洗正文」。
- 复验：重建小程序产物后在微信开发者工具打开第二条资讯详情，正文显示清洗后的段落（22%/37% 等正文数据、「延伸阅读」「信息来源」「查看原文」），无 HTML 标签。修复后截图：`assets/2027-01-02-external-fixes/mp-news-detail-fixed.png`。

## 4. 定向测试与真实运行时截图清单

- 定向单测：`pnpm --filter @ihui/rn-app exec vitest run src/features/article-detail/__tests__/ArticleDetailScreen.test.tsx src/features/agent-teams/__tests__/agent-teams-handoff-screen.test.tsx src/features/agent-teams/__tests__/use-agent-teams.test.tsx` → 3 files / 9 tests 全过。
- RN 真机真实截图（`assets/2027-01-02-external-fixes/`）：
  - `rn-master-final.png`：总管首屏（今日总账/状态/输入区）
  - `rn-tasks-retry.png`：我的任务失败 12 条与「原样重试 / 换人重跑 / 改要求 / 复盘」
  - `rn-teams-list.png`：协作团队列表（总管四边界验收组 2 名成员）
  - `rn-team-handoff-fixed.png`：团队产物转交卡修复后
  - `rn-toolpack.png`：总管工作台 → 工具包（code/search/content/document 包与工具数）
  - `rn-memory.png`：我的记忆（交互记忆/长期记忆、真实记忆条目）
- 小程序真实截图：
  - `mp-news-list.png`：AI资讯列表真实数据与自定义 tabbar
  - `mp-news-detail-before-raw-html.png`：修复前原始 HTML 缺陷
  - `mp-news-detail-fixed.png`：修复后清洗段落正文
  - `mp-market.png`：AI应用（智能体市场真实列表）
  - `mp-community.png`：社区（智汇AI 真实社区首页）
  - `mp-company.png`：我的公司（10 部门入口真实列表）
  - `mp-user.png`：我的（远程控制电脑入口、会员中心与创作区）
- 说明：旧 `dist`（2027-01-01 19:22 构建）里 `pkg-mirror2` 分包页出现白屏与模拟器 console `Minified React error #130`；本轮按 `build:weapp` 完整重建（含 sync-mobile-rn-image-assets 下沉图片、重新 patch-entry-chunks）后，五个主 Tab 与资讯详情均真实渲染，旧白屏不再复现。

### 外部边界复核与剩余项

- **RP-21 / RP-22 / RP-23 已关闭**：依据 `docs/audits/2026-12-29-remote-closeout-report.md` 第 91–94 行（2027-01-01 销项复核），RP-21 真实扫码配对（李总个人安卓手机已实际扫码配对成功）、RP-22 真机布局截图与历史组件走查（`docs/audits/assets/2026-12-29-closeout/` 真机实拍覆盖设备列表/实时预览/电源/扫码页）、RP-23 Linux 内核 `tc netem` 弱网复测（GitHub Actions Ubuntu runner 独立网络命名空间 12 组合均有读数）均已补齐证据。`PROJECT_PLAN.md` 中 RP-21/RP-22/RP-23 三行属于未清理的旧台账行，本轮已在计划清理提交中删除，仅保留真实未完成的 AT6-P3-03。
- `AT6-P3-03` 六万席位 24 小时稳定性/泄漏压测验收：需真实 24 小时连续挂机与多进程临时编排；旧 run 因主机硬重启中断后已按李总 2027-01-01 指示暂缓并清理测试数据，本轮未伪造 24 小时读数。
- 远程被控端电源能力（RP-59～RP-67）已完成开发与生产模拟灰度（`IHUI_REMOTE_POWER_SERVER=1`、被控端 `PowerMode=simulate`）；真实关机/重启/睡眠/锁屏、真实跨机 WOL 与多引擎安全软件扫描需按手册逐项人工确认与硬件条件，本轮未执行真实电源动作。
