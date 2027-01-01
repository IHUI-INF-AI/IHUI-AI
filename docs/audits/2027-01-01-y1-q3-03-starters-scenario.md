<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

# Y1-Q3-03 开口示例场景化验收（2027-01-01）

## 结论

总管开口示例从「固定三句」改成按**角色 + 时段**动态给三条：每个角色始终带两条自己的常用开场，第三条跟当前时段走（早上 05:00–11:59 给「排今天」，其余时段给「理明天」）。Web、RN、小程序的空态开口示例共用同一份共享逻辑与五语言词条，避免各端文案和组合规则漂移：

- **共享单一来源**：`packages/shared/src/agent-registry/master-starters.ts` 定义 `MASTER_STARTER_ROLES`（`developer` / `operations` / `finance`）、`MASTER_STARTER_SLOTS`（`morning` / `evening`）、角色/时段规格和 `getMasterStarterPromptItems(t, { role, hour })`；组合固定为「两条角色专属 + 一条时段专属」。未传角色、localStorage 里是脏值或非法小时都安全回落到默认角色 `developer` 或当前本地时间。
- **五语言同步**：`packages/i18n/messages/shared/{zh-CN,zh-TW,en,ja,ko}.json` 的 `master.starters` 块统一切换到 21 个新键（角色标签、角色无障碍名、三角色各自两条完整提示与短标签、早上/傍晚两条完整提示与短标签）。中文简繁与日韩的可见标签控制在 2–3 个字，英文用单个短词；旧键 `watchCompetitor` / `failureTriage` / `weeklyReview` 不再被代码引用。
- **Web 三个消费面**：新增 `apps/web/src/components/master/master-starter-role.tsx`，提供 `useMasterStarterRole` 与 `MasterStarterRoleTabs`（`TapTarget` + `aria-pressed`）。角色写 `localStorage['master:starter-role']`，同页通过自定义事件 `master:starter-role-changed` 同步，跨标签监听 `storage` 事件；写失败不阻断当场切换。总管驾驶舱首屏 `MasterCockpitHome.tsx`、对话欢迎 `master-chat-welcome.tsx`、智能体空态 `created-agents-empty-starters.tsx` 都接入了同一套 hook 与角色切换条，三条开口示例只预填、不自动发送。
- **RN / 小程序共享层**：新增 `packages/app/src/features/master/use-master-starter-role.ts`，经宿主注入的 `MasterChatStorage` 读写同一个 `master:starter-role` 键（无 storage 时退化为内存切换，脏值回落开发者）。`MasterScreen` 透传 `starterRole` / `onChangeStarterRole` 给 `MasterEmptyState`，角色行复用 `@ihui/ui-native` 的 `OptionChip` 单选片（`role="radio"` + `selected`，`variant="soft"` + `inactiveSurface="muted"`，走共享控件几何与语义，不手写选择片）；宿主 `apps/mobile-rn/src/screens/MasterScreen.tsx` 与 `apps/miniapp-taro/src/pages/master/index.tsx` 已接线。
- **不新增第二套规则**：角色枚举、时段边界、组合顺序、翻译键清单全部只在 `master-starters.ts` 与共享词库维护，端内没有另写一套角色/时段判断。

## 真实页面证据

- `docs/audits/2027-01-01-y1-q3-03-master-starters-developer.png`：真实内置浏览器 `/master` 首屏，本地时间约 16:xx（傍晚档）选中「开发者」，三条按钮为「查报错」「查改动」「理明天」。
- `docs/audits/2027-01-01-y1-q3-03-master-starters-operations.png`：点「运营」后当场切到「看投放」「排内容」「理明天」；`aria-pressed` 仅运营为 `true`，`localStorage['master:starter-role']` 为 `operations`。
- `docs/audits/2027-01-01-y1-q3-03-master-starters-finance.png`：点「财务」后切到「对回款」「看开支」「理明天」；`aria-pressed` 仅财务为 `true`，`localStorage['master:starter-role']` 为 `finance`。
- 截图时临时把内置浏览器视口放大到 1300×1100 以完整收纳首屏三块；另因内置浏览器截图时后台不推进 CSS 过渡动画，仅当次页面临时注入禁过渡样式以呈现最终选中态，截图后已移除样式、恢复默认开发者角色与原始视口。验收没有发出任何真实任务。
- 截图前的真实页面 DOM 核对：三条开口示例所属 `section` 可见；角色切换后 3 个按钮短标签与共享词库逐字一致；本轮只验证了傍晚档的真实页面表现，早上档及五语言键覆盖由自动测试钉住。

## 验证与回归

- 共享层：`packages/shared/src/agent-registry/__tests__/master-starters-i18n.test.ts` 5 项通过（五语言 21 键与短标签约束、时段 05:00–11:59 分档、角色换前两条/时段换第三条、非法值与坏角色回落、兼容旧调用与 8 个示例规格）。
- Web：`master-chat-welcome.test.tsx` 5 项、`created-agents-empty-starters.test.tsx` 12 项、`MasterCockpit.test.tsx` 36 项、`route-messages-home.test.ts` 6 项，共 59 项通过；覆盖角色切换与本地记忆、傍晚第三条、切角色不误发、三处消费面同步取词。
- RN / 小程序共享屏：`MasterScreen.morning-brief.test.tsx` 12 项、`use-master-starter-role.test.tsx` 3 项，共 15 项通过；覆盖角色按钮回调、storage 读写/脏值回落/写失败不阻断。
- 小程序 7 份派生 i18n 离线包由隔离索引从干净词表重生成，`check-miniapp-generated --staged --group i18n` 校验通过。
- 说明：本轮未跑全量 Web / RN 类型检查与全量测试；当前工作树混有并行会话未提交改动，本票文件在落库时以主线 HEAD 为底干净重建只叠加本票改动，不覆盖他人的工作树修改。
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
