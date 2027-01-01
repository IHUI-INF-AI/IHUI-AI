<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

# Y1-Q2-02 撤回扩面验收（2027-01-01）

## 结论

撤回覆盖从原先「改配置 / 启停 / 回滚 / 新建定时」四类，扩到总管当前能发起的主要普通改动：

- **智能体**：`agent_registry` 的新建、克隆、恢复、改配置、启停、回滚、删除；新建 / 克隆 / 恢复的逆操作走 `agent_registry.discard`，只把刚建出来的定义标记删除并推进版本，历史版本与审计仍保留，可回溯。
- **定时任务**：新建可撤（取消）；修改可撤（恢复修改前快照：触发类型、触发配置、回调、启停状态、来源会话）；取消可撤（按取消前快照重建）。
- **协作团队**：新建团队可撤（解散）；加成员可撤（移出）；移成员可撤（加回）。真正解散团队属于不可自动恢复动作，不假装能一键还原。
- **做不到自动撤回的改动**：统一记成 `undoable=false` 并带 `manual: { label, href }`。撤回条只认「最新一条动作」——最新动作可撤或已撤时不翻旧账显示手动提示；最新动作不可撤时直接显示「不能自动撤回：…」和立即可点的手动入口，一键跳到对应处理页。

## 手动兜底入口

| 动作范围 | 撤回条文案 | 一键直达 |
| --- | --- | --- |
| 工作台智能体新建 / 修改 / 关联 / 删除 | 去工作台智能体手动处理 | `/agent-workbench` |
| 子智能体角色新建 / 修改 / 删除 | 去子智能体角色手动处理 | `/subagents` |
| 一人公司待办认领 / 完成 | 去一人公司待办手动处理 | `/company` |
| 工作流新建 / 修改 / 删除 / 触发 / 实例取消与重试 | 去工作流自动化手动处理 | `/workflows` |
| 解散团队 | 去团队协作手动处理 | `/master?view=collab` |

显式指定不可撤的 `changeId` 调用撤回时，返回 `CHANGE_NOT_UNDOABLE` 并附同一份 `manual`；没有可撤项时返回 `NOTHING_TO_UNDO`，若最新动作需要手动处理则附 `manual` 与对应 `change`，不再让用户回对话里猜去哪里处理。

## 实现拆分

- **AI 服务（撤回台账与工具）**：`apps/ai-service/app/services/master_undo.py` 扩注册表可撤动作，补 `latest_manual_change`、定时快照记录、团队变更记录与手动动作记录，并扩展逆操作执行；`master_tools/{registry,schedule,teams,workspace_agents,subagent_roles,company,undo}.py` 与 `services/mcp_server.py` 把 `session_id` 贯通并记录成功动作；`api/v1/master_chat.py` 的 `GET /chat/undo` 返回 `changes` 与最新 `manual`；`agents/master.md` 同步撤回与定时说明。
- **API（注册表逆操作）**：`apps/api/src/routes/agent-registry-internal.ts` 与 `apps/api/src/services/agent-registry-approval-service.ts` 新增 `discard` 动作 / `discardDefinitionForUndo`，做权限、内置保护、版本冲突与删除阻断预检，事务内标记 `deleted`（30 天回收站）、推进版本、写删除版本记录与审计。
- **共享层与 Web**：`packages/shared/src/master/chat.ts` 增 `MasterUndoManualAction` 与撤回 `master.manual` 类型；`use-master-chat-session.ts`、`master-undo-bar.tsx`、`MasterCockpitHome.tsx`、`MasterChatPanel.tsx` 展示手动兜底条并处理跳转。
- **跨端同批**：RN 共享屏与 `apps/mobile-rn/src/screens/MasterScreen.tsx` 同步支持 `undoManual` 与 `onOpenUndoManual`；小程序 `apps/miniapp-taro/src/pages/master/index.tsx` 同步支持手动条与路由映射；五语言 web / shared 词表新增 `masterChat.undo.manualLatest`、`masterChat.undo.manualAction` / `master.undo.manualLatest`、`master.undo.manualAction`，小程序 7 份派生离线包同批重生成。

## 真实页面证据

- `docs/audits/2027-01-01-y1-q2-02-master-manual-undo-bar.png`：真实内置浏览器 1345×642，左侧总管真实对话调用 `workspace_agents create` 成功创建「验收临时助手」后，首屏底部「可撤回的改动」区显示「不能自动撤回：新建了工作台智能体「验收临时助手」」与「去工作台智能体手动处理」链接。
- 同一真实页面点击链接后，地址变为 `/agent-workbench`，页面标题「Agent 工作台」，证明一键直达不是装饰。
- 验收完成后临时智能体已通过工作台删除接口清理并确认列表 `total=0`；浏览器视口与会话本地状态已还原，未保留验收会话身份。

## 验证与回归

- `pytest tests/test_master_undo.py`：22 项通过（覆盖注册表新建 / 克隆 / 恢复 / 改配置 / 启停 / 回滚 / 删除、`latest_manual_change` 边界、定时创建 / 修改 / 取消快照与重建、团队变更与解散手动、工具传输层记录等）。
- `pytest tests/test_master_schedule_tool.py tests/test_master_teams_tool.py tests/test_master_registry_tool.py`：90 项通过。
- `pytest tests/test_master_tool_surface_audit.py`：6 项通过；`pytest tests/test_master_chat.py -k undo`：1 项通过。
- Web：`master-acceptance-undo.test.tsx` 7 项通过；脚手架内 `master-today-board.test.tsx` 等既有撤回相关断言同批通过。
- RN：`master-acceptance-undo-rn.test.tsx` 4 项通过；小程序派生文件由同一语言包重生成并通过语法转译校验（11/11 个 TS/TSX 文件语法校验通过）。
- 本轮为定向测试与真实浏览器验真，未跑全仓类型检查与全量测试。

## 备注

- 团队真正解散、公司待办与工作流的复杂编辑仍未开放自动逆操作，当前按产品安全边界只给手动入口，不把「做不到」写成「已撤回」。
- 路线图下一项为 `Y1-Q2-03` 状态条升级、`Y1-Q2-04` 失败三选一贯通；`Y1-Q1-04` 视觉一致性收敛方案仍待李总拍板。
