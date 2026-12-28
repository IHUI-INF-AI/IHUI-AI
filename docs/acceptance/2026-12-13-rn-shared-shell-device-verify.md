<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

<!-- ai-super-app-acceptance:v1 -->
# 交付报告：四个共享薄壳屏的安卓真机验收（设备 / 巡查 / 仓库文档 / 团队知识）

- 日期：2026-12-13
- 任务：第 55 / 57 / 58 / 59 笔把 `PatrolScreen`(501→170) / `RepoWikiScreen`(278→150) / `TeamKnowledgeScreen`(551→204) / `DevicesScreen`(916→98) 收编为共享薄壳之后，按「验收优先真机」口径补做设备侧点按回归
- 变更范围：**无源码变更**。产物 = 本报告 + `docs/acceptance/assets/` 十张 `adb screencap` 原始真机截图
- 是否新增用户可见页面或功能：否（四屏均为存量屏，只是把展示层换成共享实现）

## 验证证据（源码侧，提交前已跑）

- `pnpm --filter @ihui/rn-app exec tsc --noEmit` → rc=0（0 错误）
- `pnpm --filter @ihui/mobile-rn exec tsc --noEmit` → rc=0（0 错误，含 `noUnusedLocals` 与 `noUncheckedIndexedAccess`）
- `cd apps/mobile-rn && pnpm exec vitest run tests/screen-shared-coverage.test.ts` → 2 passed
- `cd apps/mobile-rn && pnpm exec vitest run tests/devices-screen.test.tsx` → 7 passed
- 守门 344 `check-rn-ui-single-source.mjs` → R1–R24 全 0（基线全 0）
- 守门 342 `check-rn-surface-layers.mjs` → 0 处违规（1192 文件，R1–R5）
- 守门 341 `check-category-menu-single.mjs` → OK
- 守门 303 `check-i18n-cross-end-wording.mjs --gate` → 漂移 33 / 已裁 33 / 未裁 0，STATE=ok

## 设备侧证据（真实物理机，非预览图、非模拟器、非合成）

- 机型：`2411DRN47C`（product `flame`），Android，`wm size` = 720×1640 / density 320
- 连接：无线调试 `192.168.1.250:37673`（`adb devices -l` 显示 `device`，同机另有 mDNS 通道 `adb-c12617dd-…`）
- 被测包：`zh.ai.sq`，`versionName=1.32.2`（与 `apps/mobile-rn/package.json` 一致），`lastUpdateTime=2026-12-13 17:15:09`
- 导航手法：应用自带 `ihui://` deep link（`apps/mobile-rn/src/navigation/linking.ts`），四个屏各自有映射，避免手点三层菜单造成的坐标误差
- 坐标校准：`screencap` 出图 720×1600，真实屏 720×1640，纵向差 40px ⇒ 所有点按改用 `uiautomator dump` 的 `bounds` 取中点，不用截图估位

| # | 屏 / 动作 | 结论 | 截图 |
|---|---|---|---|
| 1 | `ihui://settings/devices` 首屏 | 共享薄壳成立：只有一层自带页头「设备管理」，**无双顶栏**；`renderTopSlot` 注入的「远程控制电脑」卡片落在「无在线设备」提示之后、配对码之前，顺序与收编前端内一致 | `assets/2026-12-13-rn-devices-shell.png` |
| 2 | 点「生成配对码」 | 大字 8 位码 `43295620` + 「剩余有效期 4:56」倒计时；按钮就地翻成「重新生成」 | `assets/2026-12-13-rn-devices-paircode.png` |
| 3 | 点设备行「撤销」 | 端内宿主 `onConfirm`（原生 `appAlert`）弹出底部确认层：「撤销设备 / 确定撤销「IHUI-测试机」吗?该设备将立即失去访问权限。/ 取消 · 撤销(红)」 | `assets/2026-12-13-rn-devices-revoke.png` |
| 4 | 点「任务」 | 共享屏任务面板展开并拉到真实历史：`d438c00b-…` + 徽章「失败」+ 创建/结束时间 + 红字「设备租约超时:执行端心跳中断或进程退出」+「重试」 | `assets/2026-12-13-rn-devices-tasks.png` |
| 5 | 点「委派会话」 | 派单面板：「选择要委派到「IHUI-测试机」的会话」+ 离线提示（任务会在上线后自动开始）+ 空态输入框「留空则执行该会话最后一条消息」+「改动先审(跑完逐文件确认)」 | `assets/2026-12-13-rn-devices-delegate.png` |
| 6 | `ihui://team-knowledge` 填非法 teamId 后查询 | 红色行内错误「参数 teamId 不合法：无效的团队 ID」+ 区块标题「知识空间」+ 空态「该团队下暂无可见的知识空间」；查询按钮在 `teamId` 为空时禁用、有值即启用 | `assets/2026-12-13-rn-teamknowledge-error.png` |
| 7 | 点「新建空间」 | 共享屏表单展开：名称输入 + 可见性「团队可见 / 受限可见」+ 保存/取消；**名字为空时「保存」为灰色禁用态**（空值校验在共享屏内，宿主不重复做） | `assets/2026-12-13-rn-teamknowledge-newspace.png` |
| 8 | `ihui://repo-wiki` 查询后 | 空态「暂无文档,请先在 Web 端生成」—— 正是端内不传 `renderGenerator` 时的降级分支（`generateRepoWiki` 依赖浏览器 File System Access API，RN 无等价能力） | `assets/2026-12-13-rn-repowiki.png` |
| 9 | `ihui://patrol` 点「新建巡检」 | 共享屏表单全量渲染：任务名称 / 巡检类型六芯片（持续集成·依赖漏洞·错误日志·死链·工作区健康·自定义）/ 巡检目标 / 附加指令 / 频率三档 / 执行时间 09:00 / **原始执行计划 `FREQ=DAILY;BYHOUR=9;BYMINUTE=0`**（结构化 rrule 是共享版比端内旧版多出的能力）/ 保存 · 取消 | `assets/2026-12-13-rn-patrol-form.png` |
| 10 | 空任务名点「保存」；再点「错误日志」芯片 | 红字「请填写任务名称」（`patrol.form.errName`，共享屏 `handleSubmit` 首个分支）；芯片点击即时切换选中态，说明表单状态在共享屏内自洽 | `assets/2026-12-13-rn-patrol-validate.png` |

## 三条现场发现（如实列出，均非本应用缺陷）

1. **文本输入在真机上难以自动化**：`adb shell input text` 会被当前输入法（`com.tencent.wetype`）的联想候选吞掉部分字符，实测输入 `abc123` 只剩 `ca1b23`、输入 `zz99` 只剩 `9`；按 `KEYCODE_BACK` 关输入法则候选回滚、框内清空。`com.android.adbkeyboard` 虽已安装但未被设为当前 IME，向其发 `ADB_INPUT_TEXT` 广播无效。结论：文本类断言以「输入框有值 → 按钮启用 → 提交后有响应」为判据，不追求完整字符串。
2. **真机被并发自动化争用**：`logcat` 里三次 `Force stopping zh.ai.sq appid=10282 user=0: from process:<pid>`（17:46:42 / 17:47:26 / 17:48:57，来源为短命 adb shell 会话），另有 `Force stopping zh.ai.sq.audit … set debug app`。表现为点按途中 App 被切到后台或重启，属同机其他会话/审计工具的行为；**静置 45 秒 pid 不变**，可排除本应用被系统清理。
3. **最初两次「点了没反应」是坐标误差**：截图 720×1600 与真实 720×1640 有 40px 纵向差，`input tap` 落到按钮上沿外。改用 `dump` 的 `bounds`（撤销 `[366,1271][452,1307]`、保存 `[58,1457][174,1529]`）后全部一次命中 —— 撤销确认层与「请填写任务名称」红字都正常弹出。**不是产品缺陷，本报告不为它记 bug，也不替它改代码。**

## 未覆盖项（如实列出）

- 会写生产数据的动作一律未执行：真撤设备、真新建知识空间/条目、真提交巡检任务、任务「重试」、委派真发车。本轮只验到「表单可开、校验生效、面板可展、空态正确」。
- `RepoWiki` 的文档详情渲染与删除确认：需 Web 端先为某仓库生成文档才有点击对象，当前该账号下为空。
- 团队知识屏的 `renderMembers` / `renderItems` 富面板：web 专用注入位，RN 刻意不传，端上只会走默认只读列表，本轮无成员/条目数据可验。
- 深色主题、字体缩放、横竖屏切换下的四屏复验：上一份 `2026-12-12-rn-ui-single-source-device-verify.md` 已在 AVD 上覆盖交互与主题档，本轮按真机只补「收编后行为不变」这一条主线。

## AI 增量

不适用：本轮是四个存量屏的展示层收编（把端内自写的第二份实现换成共享薄壳），没有新增页面、入口、接口或智能体能力；用户的可见结果与收编前一致，五问所指的产品增量在本次交付里确实不存在。唯一的行为增强是巡查表单多出了 Web 端同源的「原始执行计划（结构化 rrule）」编辑能力，它让「一句话交代、AI 自己排期」这条链路在移动端也能落地，但不构成新入口。

## 形态对账（本报告与代码的一致性防线）

本报告全部结论对应的代码形态 = 设备屏 98 行宿主壳 + 共享屏 `renderTopSlot?` 插槽（收编笔 `a38587ae0`，恢复笔 `91bbba3da`）。**若日后 HEAD 上设备屏又变回 900 行以上的自包含实现，或共享包 `DevicesScreen.tsx` 里搜不到 `renderTopSlot?`，那不是本报告失效，而是收编被并发合并的旧基线盖回来了**——按 `a38587ae0` 重新恢复即可。这已真实发生过一次：`41bf6dfc5`（perf(web) 首屏词库）基于旧基线合并，把设备屏四组产物整块盖回旧版，`91bbba3da` 已逐件修回。

对账命令（PowerShell，期望输出 `行数=98 renderTopSlot=true`，否则 exit 1）：

```powershell
node -e "const cp=require('child_process');const s='apps/mobile-rn/src/screens/DevicesScreen.tsx';const t='packages/app/src/features/devices/DevicesScreen.tsx';const a=cp.execSync('git show HEAD:'+s,{encoding:'utf8'});const b=cp.execSync('git show HEAD:'+t,{encoding:'utf8'});const n=a.split(/\r?\n/).filter(Boolean).length;const ok=b.includes('renderTopSlot?');console.log('行数='+n+' renderTopSlot='+ok);if(n>200||!ok){console.error('收编被回滚,按 a38587ae0 恢复');process.exit(1)}"
```

## 后续工作

- 真机 `zh.ai.sq.audit` 与主包的争用需要有人认领：若它是自动审计工具，应在跑审计前 `am force-stop` 自己的包而不是主包，或在 `scheduler-roster` 登记互斥窗口。
- 文本类真机断言接入 `adbkeyboard`（切 IME 前先记录原值、跑完切回）可显著减少人工；本轮为「不动用户输入法设置」而放弃。
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
