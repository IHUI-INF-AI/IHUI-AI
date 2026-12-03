<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

<!-- ai-super-app-acceptance:v1 -->
# 四端一致性最终核验与「最强 AI App」差距盘点（2026-12-04）

## 元信息

- 任务：现场修复（四维判据复跑 + 空态 AI 接手补齐 + 双远端同源收口）
- 交付人：主线 agent（李总授权「穷尽执行」）
- 状态：工程面穷尽，产品面留一项产品决策
- 取材面：工作树与远端现读（`node scripts/sync-cross-end-cascade.mjs --json`、`git rev-parse HEAD|origin/main|gitee/main`、`apps/web/tests/ai-assist.test.tsx`、`apps/api/tests/ai-assist-diagnose.test.ts`）

## 一、四端一致性：判据与读数

四维判据全部由 `scripts/sync-cross-end-cascade.mjs` 一次跑完，共 27 段：

| 维度 | 代表段 | 状态 |
| --- | --- | --- |
| 样式一致 | derive-tokens / land-web / land-rn / land-miniapp / verify-cross-end-tokens | done |
| 页面一致 | shell-pages / rn-host-shell / miniapp-pages / verify-screen-coverage | done |
| 组件一致 | mirror-declare / hand-mirror / verify-ui-parity / verify-props-parity | done |
| 文案一致 | message-pack / verify-copy-parity / verify-i18n-parity | done |

全量读数：`done=26 pending=0 red=0 failed=0 unjudged=1 skipped=0`。唯一未判定段是 `rebuild-dist`，原因是 `@ihui/api-client` 正被并行会话改动（脏 4 项），按「被审面取不到不动手」的规矩显式不判，不是红。

扩展端单独复核：`node scripts/sync-extension-tokens.mjs --check --quiet` 退出码 0，注入样式里两处影子副本与 `tokens.css` 单源无漂移。桌面壳走 Tauri 加载 web 产物，与 web 同一份 UI，样式一致性天然成立，功能面另有 CSP、事件接线、图标等独立判据。

双远端同源：本机 HEAD、origin/main、gitee/main 三点同为 `5e015fd2c`。本轮并行会话多次推进 origin，前后做了三次对象空间合并（`merge-tree --write-tree` + `commit-tree` + `update-ref`），全程未触碰工作树；每次推送前后逐 sha 核对三点等值。

## 二、空态与错误态 AI 接手：覆盖面

`apps/web/src/components/ai/ai-assist.tsx` 是唯一接入件，本轮形成三层覆盖：

- 页面级空态：`AiAssistButton` 覆盖订单、搜索、支付、上传、计划、股票、模型、快讯、教育、后台监控与合成任务等 16 个页面的空态区。
- 错误态诊断卡：`AiDiagnosisCard` 新增 `actions?: AiAssistAction[]`（形状 `{id, label, confirm?, run}`），默认弹 Dialog 确认后才执行写操作，`confirm: false` 直接执行只读重试。已接入元学习页、Redis 监控页（顺带修掉读失败回退全 0 的真 bug）、知识库检索失败页、工作区页与 14 个 AI 生成组件。
- 全站批量：用 TypeScript 编译器 API（`ts.createSourceFile` 遍历 `JsxOpeningElement`）把 167 个 `apps/web/app/**` 页面文件里的 234 处 `<Alert variant="danger">` 改写为 `<AiAlert ctx={{ channel, errorCode }}>`，保留全部原有 props，自动补 `AiAlert` import、清理不再使用的 `Alert` import。`AiAlert` 是 Alert 的包装件（`React.ComponentProps<typeof Alert> & { ctx, onRetry?, actions? }`），渲染时在 Alert 下方追一张诊断卡。

前端组件单测 13/13 通过（交接提示词、上下文存档、登录后续接、已登录直接发起、清空时机、默认确认、免确认执行）。后端诊断端点 `POST /api/ai-assist/diagnose` 注册在 `apps/api/src/routes/index.ts:783`，测试 14/14 通过，匿名可用、逐 IP 限流、模型不可达回落规则表。前后端两侧都有现读证据，不是只有按钮。

## 三、AI 增量

### 它让 AI 多做了什么

用户在数据为空或读取失败时，不再只能看到一句「暂无数据」，而是能把现场交给智能体：智能体拿到渠道、错误码、错误原文与发生时间，直接给出原因与下一步，不需要用户复述。

### 用户从哪个入口交给 AI

`AiAssistButton` 出现在各页面空态与错误态的操作区；未登录时先存上下文，登录后由 `AiAssistResumer` 自动接续，入口不因登录态丢失。

### AI 能否直接替用户执行动作

能，但按李总拍板的权限边界：写操作默认弹 Dialog 确认，只读重试可免确认。`AiDiagnosisCard` 的 `actions` 数组每项带 `confirm?: boolean`，默认 `true`；`confirm: false` 仅用于幂等的 refetch/reload。当前真实接入两处：元学习页的经验刷新（写，需确认）与 Redis 监控的重载（只读，免确认）。

### 空态与错误态能否交给 AI

能。16 个文件已接入，覆盖订单、搜索、支付、上传、计划、股票、模型、快讯、教育、后台监控与合成任务。剩余精扫出的 50 处多为 `loading`、选择提示或后台内部页（上方已有新建按钮），按「不硬塞」原则未接。

### 后端能力是否可被智能体调用

`POST /api/ai-assist/diagnose` 为公开匿名接口，已登记进公开面三处同源清单；对话侧通过 `buildAiAssistPrompt` 与既有会话链路贯通，草稿直接进对话面板。

### 上下文是否贯通

贯通。契约形状固定为 `{ channel, errorCode?, errorText?, occurredAt? }`，跨页与登录前后都保留，清空只在接续消费后发生。

## 四、与「最强 AI App」的差距

工程一致性已到边界：四维判据 26 段全绿（唯一未判定是 `rebuild-dist`，因 `@ihui/api-client` 被并行会话改动，源码面 ≠ HEAD 面，按「取不到不动手」显式不判），扩展与桌面壳覆盖、双远端同源、AI 接手前后端有测试。

AI 接手的能力边界：已经从「告诉你怎么做」进到「替你做，但写操作先问你」。`AiDiagnosisCard` 的 `actions` 支持 `confirm: true`（默认，弹 Dialog 确认后执行）与 `confirm: false`（只读幂等重试直接执行）。真正还没做的是跨页面的动作编排（一次诊断串起多个写操作、带权限模型与回滚），那属于权限产品决策。

瞬时 toast 为什么不做全量 AI 接手：全站 `toast.error(` 共 1216 处、429 个文件，形态是「保存失败」「删除失败」这类写操作瞬时反馈。这类反馈用户已经知道发生了什么、下一步就是重试，硬塞「交给 AI」会把每一条失败提示变成噪音，违反 AGENTS §0b「禁做死胡同」的本意（死胡同是「没出路」，不是「有出路但没挂 AI」）。真需要 AI 接手的是用户停住的错误态页面，那 167 个文件已全量覆盖。若要在高价值路径（支付、发布、删除核心资产）单独加，另开一批按路径清单做，不做正则全量。

## 五、后续工作

- 跨页面动作编排（一次诊断串多个写操作、带权限模型与回滚）需要李总拍板权限边界后再动，属于产品决策。
- `rebuild-dist` 待并行会话把 `@ihui/api-client` 收尾后复跑一次即可转 done，无需改码。
- 高价值路径 toast（支付、发布、删除核心资产）若要挂「交给 AI」，按路径清单单独开一批；其余瞬时 toast 维持现状，理由见第四节。
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
