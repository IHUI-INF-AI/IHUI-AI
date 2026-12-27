<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

# 单位社保官方渠道代办（申报 / 缴款 / 证明）

立档：2026-12-14　维护：IHUI-AI 主轴

## 这条能力解决什么

在「单位社保」页面上，原本只有两块：报前测算（谁该交多少）和报后留痕（把官方回执抄回来）。缺的是中间那一步——真正去官方把事办了。

本模块把中间补上：由本机已登录的电子税务局页面执行申报、触发三方协议扣款、取回官方证明 PDF，并把结果自动写回台账。

## 覆盖的事项

办理类（会产生官方编号，写回执的按类型落台账）：

| 事项 | 键 | 产出 |
| --- | --- | --- |
| 年度缴费工资申报 | `salary` | 受理编号 |
| 参保人员增减 | `personnel` | 受理编号 |
| 参保人员信息变更 | `personnel_change` | 受理编号 |
| 单位社会保险费申报 | `declaration` | 受理编号 → 回执「申报」 |
| 费款核定（补缴/基数调整） | `assessment` | 核定编号 |
| 费款缴款（三方协议） | `payment` | 缴款流水号 + 实缴金额 → 回执「缴费」 |
| 完税/缴费证明 | `proof` | 官方 PDF + sha256 → 回执「证明」 |
| 退费申请 | `refund` | 受理编号（到账以国库退回为准） |

查询/工具类（只读不办，留下官方结果摘要）：申报与缴费记录 `records`、三方协议 `agreement`、查询统计 `statistics`、工程项目与多单位 `project`、数据导入导出 `transfer`、个人灵活就业/居民缴费 `personal`（需个人身份登录）。

合计 14 类，与「社保费管理客户端 / 电子税务局」的单位业务清单对齐：参保登记与变更、工资申报、核定、申报、缴款、记录、证明、协议、统计、工程项目与多单位、导入导出、退费、个人业务。

查询类成功条件与办理类不同：不要求受理编号，但必须取回非空结果摘要，否则按未完成处理——避免“页面打开了就算办成”。

## “代替”的准确边界

- **申报**：在电子税务局社保费模块提交单位社会保险费申报，取回受理编号。
- **缴款**：触发企业**自己已签的三方协议**扣款，钱从企业账户走，系统只负责触发与取回缴款流水号、实缴金额。
- **证明**：只下载官方出具的完税/缴费证明 PDF 原件，存 sha256 备查。系统**不生成、不重排、不改写**任何凭证。

不做的事：不伪造官方凭证；不在没有企业授权的情况下动用资金；不绕过 UKey/证书登录。

## 两道代码级闸门

1. **未校准不执行**。三类业务各有一份步骤脚本，初稿 `calibrated=false`。经办人必须在真实页面完整走通一遍、核对按钮文字与字段名，在页面上勾选确认并「标记为已校准」，服务端才允许自动执行。未校准时执行返回 `needs_calibration`，一步都不跑。
   理由很具体：各省电子税务局页面差异大，拿猜出来的按钮去点“缴款”就是点钱。

2. **证据只认官方原件**。证明文件必须同时满足：来源是 `https` + `chinatax.gov.cn`（含子域）、非空、文件头是 `%PDF-`。任何一条不满足直接拒收并置任务失败。这条闸门堵死“自己排一张完税证明塞进台账”。

另外，检测不到已登录的官方页面时返回 `session_missing`，不会另开一个无会话浏览器去瞎点。

## 执行链路

```
页面「官方渠道代办」
  → POST /unit/official/jobs            建任务（账期 + 环节，幂等）
  → POST /unit/official/jobs/:id/run    执行
       ├─ 读脚本（库里的校准版本，没有则用初稿）
       ├─ 未校准 → needs_calibration（拦截）
       ├─ 找官方页面（CDP 9333 + chinatax 域名）→ 找不到 session_missing（拦截）
       ├─ 逐步执行 goto / 等待 / 点击 / 按字段名填值 / 取值 / 断言 / 取文件
       ├─ 证明文件 → 官方证据闸门 → 落盘 private uploads → 记 sha256
       └─ 成功 → 自动登记回执台账（申报/缴款/证明）
```

驱动方式是本机桌面端内置浏览器的调试口（`--remote-debugging-port=9333`），因为登录态、证书、UKey 都在那个窗口里。另起一个浏览器永远过不了登录。

## 接口

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/api/social-insurance/unit/official/session` | 探测是否已有已登录的官方页面 |
| GET | `/api/social-insurance/unit/official/jobs?period=YYYY-MM` | 账期内代办任务与状态 |
| POST | `/api/social-insurance/unit/official/jobs` | 建任务（`periodMonth`、`jobType`） |
| POST | `/api/social-insurance/unit/official/jobs/:id/run` | 执行；被闸门拦下返回 409 与原因 |
| GET | `/api/social-insurance/unit/official/scripts/:jobType` | 读当前步骤脚本与校准状态 |
| PUT | `/api/social-insurance/unit/official/scripts/:jobType` | 保存并标记校准 |
| GET | `/api/social-insurance/unit/official/jobs/:id/evidence` | 下载官方证明原件（PDF，带 sha256 头） |

权限统一 `hr:payroll:manage`。

## 数据

- `social_insurance_official_job`：账期 + 环节唯一，记录状态、官方编号、金额、证据指纹与来源、逐步日志、尝试次数。
- `social_insurance_official_script`：每环节一份脚本，`calibrated` 决定能不能自动跑。
- 迁移：`packages/database/drizzle/20261214180000_social_insurance_official_job.sql`。

状态取值：`pending` / `running` / `succeeded` / `failed` / `needs_calibration` / `session_missing`。

## 首次跑通的操作顺序（唯一需要人参与的一步）

1. 桌面端打开右侧工作区内置浏览器，进电子税务局并完成登录（UKey/证书按税局要求）。
2. 社保页面 → 官方渠道代办 → 「查看步骤」，对照页面上真实的按钮文字和字段名。
3. 在官方页面亲手走一遍该环节，确认脚本每一步都对得上。
4. 回到页面勾选「我已走通并核对」→「标记为已校准」。
5. 之后同一账期的同类业务可直接点「代替申报 / 代替缴款 / 取回证明」。

缴款前请确认：三方协议已签且状态正常、扣款账户余额足够。系统不会替你判断余额。

## 实测记录（2026-12-14）

- 单元测试 11 例通过：域名白名单（含伪造后缀/相似域名）、证据闸门（http、非 PDF、空文件全拒）、脚本结构校验、占位符替换、执行器点击/取值/失败抛出、14 类初稿合法性、缴款脚本先确认登录再进缴款。
- 接口实测（本地 8804）：14 类事项全部建任务成功；每类都能读到脚本且默认未校准；未校准执行 → 409 `NEEDS_CALIBRATION`；非法类型 → 400；会话探测正确报未登录；标记校准后执行 → 409 `session_missing`；证明下载 → 404。两道闸门按顺序生效。
- 未完成：真实页面上的首次校准与真实扣款尚未发生（需要桌面端登录态与经办人确认账期/协议）。

## 生产上线（2026-12-14 15:25）

- 代码：本地主线 `52b19e70`，GitHub `695d066f`、Gitee `a3477a99`（同一棵树）。
- Web：构建 `build-TfctsWXpff2fKS` 已由部署环上线，线上包内可检索到「官方渠道代办」；活动色 green(8852)。
- API：源文件同步到生产签出后，green/blue 两色均重启并验证；路由活动色切到 green(8843)，8802 对外可用。
- 生产实测（带 admin 令牌）：`/unit/official/session`、`/unit/official/jobs`、`/unit/package`、`/unit/receipts` 全部 200；`payment` 脚本 11 步、未校准；执行返回 409 `NEEDS_CALIBRATION`，闸门在线上生效。
- 生产签出仍有既存未入仓热修（与本功能无关），本次同步的文件为新增/覆盖，未触碰其它模块。

## 扩展：社保医保停保代办（2026-12-19）

停保（减员）不在电子税务局办，分属两条官方渠道，本次一并接入：

| 事项 | `jobType` | 渠道 | 官方平台与入口 | 办理路径 |
| --- | --- | --- | --- | --- |
| 单位职工停保登记（社保） | `personnel_stop` | 人社（hrss） | 吉林省社会保险公共服务平台 `https://ggfw.jlsi.jl.gov.cn/`（吉事办扫码登录） | 单位业务 → 参保登记 → 单位职工停保登记（养老、失业、工伤）；上传解除/终止劳动合同证明书 |
| 参保人员暂停缴费（医保） | `medical_stop` | 医保（medical） | 吉林省医疗保障信息平台网上服务大厅 `https://wt.hs.ybj.jl.gov.cn:18443/hallEnter/#/unitLogin`（单位经办人账号登录） | 业务办理 → 参保人员暂停缴费（医疗、生育）；每月 1—20 日，盖章登记表与身份证复印件现场上传 |

- 渠道归属：`OFFICIAL_JOB_CHANNEL`（`official-channel/social-insurance-scripts.ts`）把 16 类事项映射到 `tax` / `hrss` / `medical`。
- 域名白名单：`official-domains.ts` 扩为三渠道（`chinatax.gov.cn` / `jlsi.jl.gov.cn` / `ybj.jl.gov.cn`，只认 https）；证据闸门按事项所属渠道核对来源。
- 会话探测：`GET /unit/official/session` 顶层字段保持电子税务局结果不变，新增 `channels.{tax,hrss,medical}`，分别报告是否检测到已登录页面；`GET /entry` 增 `hrssPortalUrl`、`medicalPortalUrl`。
- 停保任务必须指定职工档案：`POST /unit/official/jobs` 增 `employeeId`、`stopReason`；建任务时把姓名、身份证号、停保原因快照进 `social_insurance_official_job`（新增 `employee_id/subject_name/subject_id_card/stop_reason` 四列，迁移 `20261219030000_social_insurance_official_stop.sql`）。
- 唯一性调整：非停保事项仍按（账期 + 事项）唯一；停保事项按（账期 + 事项 + 职工）唯一，同月可给多名职工办停保。
- 脚本占位符：`${subjectName}`、`${subjectIdCard}`、`${stopReason}`、`${period}`；`clickText` 也支持占位符（按姓名点停保名单）。
- 办成回写台账：社保停保成功 → 去掉养老/失业/工伤；医保停保成功 → 去掉医疗/生育；险种全停 → 档案置为停缴、停缴月份记本期。
- 页面入口：单位社保业务台新增「官方代办」页签（`apps/web/src/components/social-insurance/unit-official-panel.tsx`）：三渠道登录状态、停保办理（选职工 + 停保原因）、代办记录、查看步骤 / 标记校准 / 执行 / 下载凭据。

### 测试

- `apps/api/tests/social-insurance-official-job.test.ts`：新增渠道域名白名单、渠道不混用、按渠道核对证据、`clickText` 占位符、16 类事项脚本、停保脚本占位符与入口断言。
- 真实停保步骤仍需在已登录的官方页面走通并校准后才执行（`calibrated` 默认 false）。

## 扩展二：灵活就业 / 城乡居民个人停保代办（2026-12-19）

单位职工停保之外，个人身份（灵活就业、城乡居民）的停保同样接入官方个人网厅，覆盖社保与医保：

| 事项 | `jobType` | 渠道 | 官方平台与入口 | 办理路径（官方口径） |
| --- | --- | --- | --- | --- |
| 灵活就业人员停保登记（社保） | `flexible_hrss_stop` | 人社（hrss） | 吉林省社会保险公共服务平台 `https://ggfw.jlsi.jl.gov.cn/`（个人登录，吉事办扫码） | 个人网厅 → 「个体人员停保登记」→ 确认本人信息 → 选择停保原因、停保日期 → 提交 |
| 灵活就业人员暂停缴费（医保） | `flexible_medical_stop` | 医保（medical） | 吉林省医疗保障信息平台网上服务大厅个人网厅 `https://wt.hs.ybj.jl.gov.cn:18443/hallEnter/#/personLogin`（国家医保服务平台 APP 扫码登录） | 个人网厅 → 我要办 → 「灵活就业人员暂停缴费」→ 勾选参保信息提交；有欠费需先缴清或按官方流程撤销欠费数据 |
| 城乡居民停保登记（医保） | `resident_medical_stop` | 医保（medical） | 同上个人网厅 | 个人网厅 → 我要办 → 「城乡居民停保登记」→ 核对信息、按提示上传材料后提交 |

官方依据：吉林省社会保险事业管理局及长春市社保局 2026-03 答复明确灵活就业停保走“吉林省社会保险公共服务平台/小程序—个体人员停保登记”；吉林省社会医疗保险管理局及长春市医保局答复明确个人网厅入口与“灵活就业人员暂停缴费/城乡居民停保登记”模块。

- 个人参保档案：`social_insurance_profile` 增 `insured_id_card`、`insured_phone`（个人台账表单补齐身份证号、手机号；官方停保必须提供身份证号）。
- 停保任务：`social_insurance_official_job` 增 `profile_id`、`stop_date`；脚本占位符增加 `${stopDate}`。迁移 `packages/database/drizzle/20261219133000_social_insurance_personal_stop.sql`。
- 唯一性口径：非停保事项按（账期 + 事项）唯一；单位职工停保按（账期 + 事项 + 职工）唯一；个人停保按（账期 + 事项 + 个人档案）唯一，三类互不冲突。
- 鉴权与校验：个人停保只能办理当前登录人自己的参保档案（`PROFILE_FORBIDDEN`）；按身份和险种状态校验（`PROFILE_INSURED_TYPE_MISMATCH` / `PROFILE_ALREADY_STOPPED` / `PROFILE_NOT_ENROLLED` / `PROFILE_ID_CARD_MISSING` / `STOP_REASON_REQUIRED` / `STOP_DATE_INVALID`），不允许把灵活就业事项套到单位/居民档案上。
- 办成回写个人台账：`flexible_hrss_stop` → 养老状态置为暂停；`flexible_medical_stop` / `resident_medical_stop` → 医疗状态置为暂停。
- 接口：`GET /api/social-insurance/entry` 增 `hrssPersonalPortalUrl`、`medicalPersonalPortalUrl`；`GET /unit/official/jobs?period=&scope=unit|personal` 按单位/个人分流（个人只返回当前登录人档案的任务）；`POST /unit/official/jobs` 增 `profileId`、`stopDate`。
- 页面入口：个人台账新增「官方停保代办」面板（`apps/web/src/components/social-insurance/personal-official-panel.tsx`）：个人网厅登录状态检测与「打开网厅」按钮、停保原因与停保日期、按身份显示可办停保事项、步骤查看 / 标记校准 / 执行 / 代办记录；单位官方代办面板按 `scope=unit` 收口，不再混入个人任务。
- 所有新增脚本初稿默认 `calibrated=false`，需在真实已登录官方个人网厅走通并核对按钮文字后再标记校准执行；未校准一律拦截，不代点提交。

### 测试

- 单元测试扩充到 19 类事项：新增三类个人停保的渠道归属、入口域名、模块文字、占位符（`${stopDate}` 等）与官方编号提取断言；新增个人停保资格规则断言（跨身份拒绝、已暂停/未参保拒绝、居民医保仅居民身份可办）。

## 扩展三：个人停保官方代办完整化（2026-12-19）

把扩展二的“骨架”补成可实际执行、可预检校准、可留痕的完整闭环，覆盖灵活就业（养老 + 医保）和城乡居民医保：

### 官方口径与原因目录

| 事项 | 官方原因选项（按页面口径） | 原因是否必填 | 备注/材料 |
| --- | --- | --- | --- |
| 灵活就业养老保险停保（个体人员停保登记） | 个体人员再就业、人员跨制度转出、人员转出统筹范围外、其他 | 必填 | 可选备注；提交按钮官方页面为“保存/提交” |
| 灵活就业医疗保险停保（灵活就业人员暂停缴费） | 其他原因中断缴费、转参加职工医保、出国（境）定居、死亡、其他 | 选填 | 勾选参保记录；有欠费需先按官方流程处理 |
| 城乡居民医疗保险停保（城乡居民停保登记） | 其他原因中断缴费、转参加职工医保、出国（境）定居、死亡、其他 | 必填 | 可选备注；按官方要求上传有效身份证件、参保登记表等（最多 4 份，PDF/PNG/JPG ≤10MB） |

### 执行引擎升级

- 步骤类型新增：`clickAnyText`（按钮多候选文字，按可见性与最短文本优先匹配）、`selectByLabel` / `selectOptionalByLabel`（只读自定义下拉、日期输入、原生下拉统一适配；填写值为 `YYYY-MM-DD` 时优先识别 Vant 年/月/日滚轮选择器与 Element/Ant 日历面板，自动翻到目标月份并点选日期，找不到时把面板可见项写进错误日志）、`typeOptionalByLabel`（可选备注）、`checkRowByText`（按姓名/身份证勾选参保记录，可选跳过）、`uploadFile`（通过 CDP `DOM.setFileInputFiles` 上传私有材料）、`waitForAnyText`、`assertAnyText`；`extract` 支持 `optional`，官方成功页没有受理编号时停保任务允许无编号成功并保存页面摘要。
- 提交前预检：`runSteps` 支持 `stopBeforeCommit`，执行到提交/保存/确认停保/确认申请/缴款/扣款等提交步骤前停住并返回 `stoppedBeforeCommit`，不发送真实业务申请；`isCommitStep` 统一识别提交步骤。
- 登录检测：`GET /unit/official/session` 的 `channels.*` 新增 `loggedIn` 字段，读取页面 URL、标题与正文区分“已打开登录页/未登录/已登录”，不再把打开登录页误报为已登录。
- 同任务防重：运行中/已成功任务拒绝重复提交；失败/待校准/未登录任务重试时原地刷新参保人、原因、备注、日期与日志，保留已上传材料。
- 执行前重校验：个人停保执行前按档案身份与险种状态重新校验资格，防止档案变化后误办。
- 官方留痕：停保类无 PDF 证明时自动截取官方页面截图到 `social-insurance-evidence/<账期>/<任务>.png` 并记 sha256 与来源 URL；`GET /unit/official/jobs/:id/evidence` 按文件类型返回图片或 PDF。

### 新增接口

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/api/social-insurance/unit/official/stop-options` | 各停保事项的官方原因目录、默认原因、是否必填、备注提示、材料上限 |
| POST | `/api/social-insurance/unit/official/jobs` | 新增 `stopNote`；校验官方原因必填性，拒绝重复提交已办成/运行中任务 |
| POST | `/api/social-insurance/unit/official/jobs/:id/preflight` | 在已登录官方页面预检到提交前一步，不发送申请；返回逐步日志与停住位置 |
| POST | `/api/social-insurance/unit/official/jobs/:id/material` | 上传参保材料（multipart 字段 `file`，最多 4 份，PDF/PNG/JPG ≤10MB），存私有目录并记 sha256 |
| POST | `/api/social-insurance/unit/official/stops/run-all` | 一键按顺序办理当前身份全部在缴停保事项；灵活就业自动拆成养老 + 医保两项，逐项返回结果，不因单项失败阻断其余 |

### 页面交互

- 个人台账「官方停保代办」面板：动态读取官方原因选项并按事项独立选择原因/填写备注——身份证号校验提示、城乡居民医保材料选择与已上传材料展示、单事项办理、一键办理全部停保（灵活就业两项）、官方页面预检并校准（停在提交前）、人工核对校准兜底、真实登录状态显示、下载官方凭据、结果摘要与材料名展示。
- 单位官方代办面板：同步真实登录状态显示、官方职工停保原因选项、预检并校准入口、停保截图凭据下载与结果摘要展示。
- 数据库迁移：`packages/database/drizzle/20261219174000_social_insurance_personal_stop_complete.sql`（新增 `stop_note`、`materials` jsonb、`result_summary`）。

### 参保档案自动获取

- 页面打开「社保医保」时，若尚无个人参保档案，前端自动调用 `POST /api/social-insurance/profile/auto-fill`：服务端读取当前登录账号已审核通过的实名认证姓名、解密身份证号与手机号，自动建立参保档案；点击「自动获取实名信息」可随时重新同步。
- 档案默认按长春市灵活就业身份建档，参保类型与参保地可在页面上按实际情况调整。
- 手机号优先取实名认证手机号并解密，其次取账户手机号；两者均无效时留空，绝不把密文写入档案。
### 进一步自动化(2026-12-19)

- 打开个人台账时自动打开对应官方个人网厅（灵活就业：人社 + 医保；居民：医保），右侧工作区直接扫码即可。
- 页面每 8 秒自动检测官方网厅登录态；登录成功后自动调用 `POST /api/social-insurance/profile/sync-official`，只读取已登录页面的正文与表单标签值，自动识别参保类型、参保地、养老/医疗参保状态、缴费基数与起缴月份并写回参保档案（不导航、不填表、不提交）。
- 未校准的停保步骤在点击办理后自动先走“预检并校准”（预检停在提交前，不发送业务申请），通过后自动标记校准并继续正式办理，不再需要另点“查看步骤 → 预检并校准”。
- 解析器安全边界：带星号的脱敏身份证号不收；参保类型只认带字段名的值，菜单里的“灵活就业人员暂停缴费”等字样不当作参保类型；识别逻辑单测 `apps/api/tests/social-insurance-profile-hints.test.ts` 5 例。

### 验证

- API TypeScript 全量类型检查通过；单元测试 25 例通过（新增步骤校验、候选按钮、下拉缺项提示、停保日期滚轮/日历选择与脚本语法校验、可选勾选/上传/提取、预检提交前停住、官方原因目录口径断言），请求体上限守护测试 4 例通过。
- 材料上传接口显式声明请求体上限（26MiB），避免 10MB 内参保材料被全局 10MiB 上限拦截；材料同时校验扩展名与实际 MIME。
- 生产上线验证（2026-12-19 18:34）：部署提交 `c5c777ada2` 已切流上线，Web 活跃 blue(:8851)、API 活跃 green(:8843)，代码面一致；本地 Web/API 健康检查均 200、公网 `https://www.aizhs.top/` 200、新停保接口未登录返回 401（路由已注册），Web 生产构建包已检出“预检并校准”与“stop-options”，API 源文件已含停保日期滚轮/日历选择器。
- 部署链路顺带修复并上线：扩展构建因共享 hook 参数名 `storage` 被扩展自动导入保留名冲突导致 `wxt/utils/storage` 解析失败，已改参数名为 `adapter`；部署脚本构建等待改无阻塞轮询并持续续锁心跳，修复 `next build` 子进程退出后部署进程挂死；监控大屏拆分文件移除未使用 React 导入，修复 Web 类型检查。
- 生产库核对：当前个人参保档案 0 条、官方代办任务 0 条；要跑真实预检，需先在系统建立李总本人的个人参保档案并登录官方个人网厅。
- 仍需在桌面端右侧工作区登录人社个人网厅/医保个人网厅后执行首次预检校准与真实停保；内置浏览器已人工打开并确认医保个人网厅登录页（`personLogin`）与吉林社保公共服务平台首页均可正常访问，命令行访问官方门户被 WAF 拦截，不能替代真实登录态验证。

## 扩展四：参保材料自动生成与挂载（2026-12-19）

- 新增 `apps/api/src/services/official-channel/auto-materials.ts`：根据任务上已实名参保人姓名、身份证号、联系电话、参保地区、停保原因、停保日期与备注，使用与全站 PDF 相同的中文字体探测直接生成标准 A4《停保申请材料》PDF（不依赖人工找模板或手填）。
- 唯一材料口径：`stopMaterialLimit(jobType)` 统一决定哪些事项需要材料（当前城乡居民医保停保上限 3 份），`officialStopMeta()` 与自动生成服务共用这一份配置。
- 自动挂载时机：`ensureOfficialJob` 建任务/刷新任务后立即生成并挂载；旧任务在 `preflightOfficialJob`、`runOfficialJob` 执行前也会补生成；已有用户上传材料时绝不覆盖。
- 页面交互：城乡居民医保停保不再强制必须选文件才能办理；材料区提示“不选材料也可以直接办理，系统自动生成”，仍保留补充上传身份证照片等原始材料的入口；一键停保会为每个应停事项自动准备任务与材料后再预检和正式办理。
- 安全边界：只生成停保申请材料 PDF，不伪造身份证、不代替官方审核；PDF 存入私有材料目录并记录 sha256，上传官方页面仍走既有 `uploadFile` CDP 控件。
- 测试：`apps/api/tests/social-insurance-auto-materials.test.ts` 覆盖材料口径、文件名清理、有效 PDF 生成（可被 pdf-lib 打开、1 页）与缺姓名/身份证号拒绝生成。

## 扩展五：异常自动分类与安全重试（2026-12-19）

- 新增 `apps/api/src/services/official-channel/failure-triage.ts`：把官方办理失败自动归为六类——提交结果待核实、官方网厅登录失效、官方业务限制、官方页面响应超时、页面步骤需要重新校准、办理异常，并给出对应的处理建议。
- 步骤执行器 `StepError.committed`：记录失败是否发生在进入提交步骤之后；`runSteps` 一旦执行到提交按钮文字（提交/保存/确认停保/确认申请/确认办理/缴款/扣款）或显式 `commit: true` 步骤即标记为已进入提交阶段，哪怕按钮没点到也按安全侧处理。
- 安全自动重试：只对提交步骤之前的临时网络/页面波动（WebSocket 断开、超时、页面加载失败等）自动重试一次；登录失效、业务限制、页面改版不重试；已进入提交步骤后的任何失败绝不自动重试，统一提示先到官方网厅核实结果，防止重复申报。
- 任务日志会把分类结论和原报错一起展示给用户；自动重试成功会在日志第一行标明“已自动重试一次并继续办理”。
- 测试：`apps/api/tests/social-insurance-failure-triage.test.ts` 覆盖六类分类、自动重试开关、提交后禁止重试，以及步骤执行器对提交前/提交后失败的标记。

## 扩展六：扫码登录后自动续办（2026-12-20）

- 新增 `apps/web/src/components/social-insurance/official-login-resume.ts`：统一判断“提交前登录失效”与“可能已提交”，并计算当前办理需要哪些官方个人网厅、哪些渠道还没登录。
- 个人台账「官方停保代办」点击单事项办理、一键办理全部或执行历史任务时，先核对所需官方网厅登录态；未登录或页面不在登录态时自动打开对应官方网厅，提示扫码登录，不再让用户先登录再回来重新点一遍。
- 等待扫码期间每 2.5 秒检测一次登录态；所需渠道全部登录后自动继续刚才的操作（单事项/一键全部/历史任务），且只自动续办一次，再次失败会正常提示错误，不循环重试。
- 安全边界：只要错误提示“提交结果待核实/可能已经提交”，绝不进入自动续办；一键办理全部若已有失败前成功项，也不自动重跑整批，避免重复申报。自动续办时若材料已上传过，不会重复上传。
- 测试：`apps/web/tests/social-insurance-login-resume.test.ts` 4 例，覆盖提交前登录失效识别、已提交排除、渠道去重与登录态判断。

## 扩展七：参保档案缺项自动补齐与停保备注自动带出（2026-12-20）

- 进入社保医保页面时，若已有参保档案但缺姓名、身份证号或手机号，自动调用 `POST /api/social-insurance/profile/auto-fill` 从账户实名认证信息补齐，不再要求用户先点按钮或手抄；未实名认证等情况仍保留手工表单兜底。
- 新增官方固定备注单一源头 `STOP_NOTE_DEFAULTS` 与 `defaultStopNoteFor(jobType, reason)`：城乡居民医保停保原因选“其他原因中断缴费”时，备注自动带出官方答复要求的“转参加灵活就业职工保险”；其它原因、其它事项不误填。
- `stop-options` 接口新增 `defaultNote` 与 `noteDefaults`；个人停保面板加载官方选项后自动预填备注，切换原因时若备注仍是旧默认值或为空，自动切换为新原因对应的默认备注，用户手动改过的备注保留不动。
- 后端建任务/刷新任务与一键停保批处理同样使用这份默认备注：用户没填备注时自动补上，自动生成的停保申请材料 PDF 也会带上该备注，避免官方因漏填固定话术退回。
- 测试：`apps/api/tests/social-insurance-official-job.test.ts` 新增居民医保默认备注与不误填断言；相关 API 单测 37 例通过。

## 扩展八：官方缴费/欠费自动同步与办理结果自动回查（2026-12-20）

- 新增官方页面只读探针 `apps/api/src/services/official-channel/portal-reader.ts`：在已登录的人社/医保个人网厅里按菜单文字打开“缴费记录/缴费明细/欠费查询”与“我的办件/办理进度/审核结果”等只读页面，抓取正文后恢复用户原页面；只点击查询菜单，显式排除提交、保存、缴费、停保申请等动作词，并通过串行锁避免多个查询同时抢同一个官方页面。
- 新增缴费/欠费与办件结果纯文本解析 `apps/api/src/services/official-channel/official-portal-ledger.ts`：识别按月缴费金额、养老/医疗拆分、缴费日期、凭证号、欠费险种与金额；办件结果区分审核通过、审核中、退回并提取退回原因与官方编号。宁可少认，不把表头、菜单字或别处数字当结论。
- 新增 `POST /api/social-insurance/payments/sync-official`：读取官方缴费记录后按月份幂等回写个人月度台账（来源标为“官方网厅”），自动补全起缴月份、每月养老/医疗实缴金额；欠费月份标记“欠费”并附清欠路径（医保欠费单独提示，且不覆盖手工已确认的已缴记录）。
- 个人台账页新增“自动同步缴费记录”按钮与欠费提示区：登录官方网厅后自动串行执行档案同步与缴费/欠费同步，无需手工录入；`GET /summary` 同步返回当前欠费清单。
- 新增 `POST /api/social-insurance/unit/official/jobs/:id/refresh`：提交后的停保/代办任务自动回查官方审核结果——审核通过补抓结果页截图留痕，审核中写回当前进度，被退回标记失败、写明原因并把个人/职工台账参保状态恢复为在缴；查不到时不改状态、不编造结论。
- 个人停保面板与单位官方代办面板均新增“回查结果”按钮；个人面板扫码登录成功后还会自动逐个回查已提交办件，确保官方审核变化自动回写。
- 测试：`apps/api/tests/social-insurance-portal-ledger.test.ts` 8 例，覆盖养老/医疗分行合并、整行欠费、表头/菜单不误判、无欠费说明、审核通过/退回原因/审核中/无本人编号返回未知；相关 API 单测 56 例通过。

## 扩展九：单位官方代办与个人同体验（2026-12-27）

- 单位官方代办面板 `apps/web/src/components/social-insurance/unit-official-panel.tsx` 补齐个人面板已有的登录闭环：人社/医保渠道卡片加「打开网厅」按钮（单位网厅入口：人社 `https://ggfw.jlsi.jl.gov.cn/#/index`、医保 `https://wt.hs.ybj.jl.gov.cn:18443/hallEnter/#/unitLogin`，不混用个人登录页）；页面可见时每 8 秒自动检测登录态；首次进入且对应网厅没有页面时自动打开；点「办理社保停保 / 办理医保停保」或「执行」时若渠道未登录，自动打开对应单位网厅并提示登录，登录成功后自动继续原办理动作（只续办一次；可能已提交的失败绝不自动续办，复用 `official-login-resume.ts` 同一份判据）。
- 未校准的停保步骤在单位面板点办理/执行时也自动先预检（停在提交前，不发送业务申请）再标校准后执行；预检校准逻辑抽到 `official-script.ts` 的 `useOfficialScript().ensureCalibrated(jobType, jobId)` 唯一实现，个人/单位两个面板共同委托，不再各写一份。
- 顺带修正单位面板两处存量小问题：完成提示里的任务名之前直接输出了文案键名（未翻译），现按文案取值；「预检并校准」入口对已办成/执行中的任务不再显示。
- 文案：`socialInsuranceAssist` 新增 8 个键（五语齐全，`i18n-add-keys` 写入）。
- 测试：`apps/web/tests/social-insurance-unit-official-parity.test.ts` 4 例（单位网厅入口不混个人登录页、打开网厅/登录轮询/续办齐备、预检校准单一实现、新增文案五语齐全）；`social-insurance-login-resume.test.ts` 4 例继续通过。

## 扩展十：单位职工停保材料链路（2026-12-27）

- `auto-materials.ts` 的 `STOP_MATERIAL_LIMITS` 补上 `personnel_stop: 3`、`medical_stop: 3`（此前只有 `resident_medical_stop`），`/stop-options` 的 `maxMaterials` 随之对单位职工停保返回 3：未上传材料时按参保档案自动生成一份单位职工停保材料（人社标题「单位职工停保登记申请材料」、医保标题「职工基本医疗保险参保登记表（暂停参保）」），已有材料不覆盖。
- 新增 `apps/web/src/components/social-insurance/official-materials.ts`：参保材料份数/格式/大小校验 `checkOfficialMaterialFiles` 与上传 `uploadOfficialJobMaterials` 的单一实现，个人面板改为委托它，单位官方代办面板新增「参保材料」选择区（最多 3 份、PDF/PNG/JPG、单份 ≤10MB），办理或执行时若任务还没有材料就自动上传。
- 平台口径（检索所得，供校准参照）：人社「单位职工停保登记」需上传解除或终止劳动合同证明书；医保单位网厅「职工暂停参保」先按证件号码查询→点「减员申报」→填人员信息→在「材料上传」处上传加盖公章的《职工基本医疗保险参保登记表》等→提交。
- 测试：`apps/api/tests/social-insurance-auto-materials.test.ts` 增 1 例（单位职工停保专用材料），共 5 例通过；web 面板一致性测试增 1 例，共 5 例通过。

## 扩展十一：单位停保代码走查缺陷修复（2026-12-27）

- 停保原因下拉选项值改读 `/stop-options` 返回的官方原因（`meta[].options`，接口没给出时用中文兜底）；此前单位面板 `<option value="\uXXXX">` 写在 JSX 属性里，`\u` 转义不会被解析，选中「解除劳动合同」等会提交带反斜杠的乱码原因。多语言只用于显示文案，提交值始终是官方中文原因。
- 参保材料「已有材料就不上传」的旧判据删掉：任务建好时系统会自动生成一份申请材料，旧判据恒假导致用户自选的材料永远不上传。新增 `official-materials.ts` 的 `pendingOfficialMaterials(existing, files)` 按文件名挑出还没挂载过的所选材料，个人/单位两个面板共用；登录续办重放时已上传的同名文件会被滤掉不重复上传（单位面板 `runExisting` 补齐 `materialsReady` 标记，个人面板续办改为按本次实际上传结果传递）。
- 服务端补校验：`invalidStopReasonMessage(jobType, reason)`（`social-insurance-scripts.ts`）在 `ensureOfficialJob` 拒绝不在官方选项内的停保原因（400 `STOP_REASON_INVALID`，并列出可选原因），建任务与一键停保批处理都走这一道闸。
- 测试：`apps/api/tests/social-insurance-official-job.test.ts` 增停保原因官方选项校验 1 例（共 27 例）；`apps/web/tests/social-insurance-unit-official-parity.test.ts` 增原因选项来源与材料判据 2 例（共 7 例）。

## 扩展十二：单位网厅登录态不再被个人号池会话冒充（2026-12-27）

- 立因：医保渠道的会话探活会把号池里“李春川个人医保网厅”的自动续期会话折算成渠道已登录（`poolManaged`），单位官方代办面板据此显示医保「已登录」并跳过打开单位网厅，实际单位经办人并未登录，办理/预检必然失败。
- 服务端 `portal-reader.ts` 新增 `isUnitMedicalHallLoggedIn({url,title,text})`：只在医保域名（ybj）、非登录页（`personLogin`/`unitLogin`/`login`）、非个人网厅页（`hallPersonal/`）、页面无「统一门户登录/请登录/扫码登录/进入单位网厅」字样，且已出现单位业务界面特征（「单位业务/职工暂停参保/参保人员暂停缴费/减员申报/经办人」）时判为单位网厅已登录；个人网厅登录态不再算单位已登录。
- `OfficialChannelSession` 新增 `unitLoggedIn`，`inspectOfficialChannelTarget` 计算并在消息里注明「已登录XX单位网厅」；`runOfficialJob` 与 `preflightOfficialJob` 对单位职工医保停保改用 `unitLoggedIn === true` 把关（个人网厅不能顶替单位经办人），未通过时提示先用单位经办人账号登录医保单位网厅后再办理/预检，前端可识别为登录类失败并进入自动续办。
- 前端新增 `areUnitPortalChannelsLoggedIn(session, channels)`：单位面板的登录轮询、自动打开网厅、登录后自动续办与卡片登录态统一改用它（只认 `unitLoggedIn === true`，号池个人会话不再误报）；未登录且渠道被号池接管时卡片副提示改为「尚未登录单位网厅，请点『打开网厅』用单位账号完成登录」（`socialInsuranceAssist.unitLoginPending`，五语齐全）。人社渠道暂以渠道登录态等同单位网厅登录态，待真实登录页复核后再区分。
- 已知边界：医保单位网厅登录后的落页特征为启发式判断，未经真实登录页面校准，首次用单位经办人账号登录后需按真实页面核对；个人医保号池会话继续只服务个人事项，不参与单位停保。
- 测试：`apps/api/tests/social-insurance-official-job.test.ts` 增医保单位网厅登录判断 1 例（共 28 例）；`apps/web/tests/social-insurance-login-resume.test.ts` 增单位网厅登录态 1 例（共 5 例）；`apps/web/tests/social-insurance-unit-official-parity.test.ts` 增 `unitLoggedIn` 与文案键断言（共 7 例）。

## 扩展十三：医保单位网厅「职工暂停参保」脚本按真实页面校准（2026-12-27）

- 真实办理取证：医保单位网厅必须用**单位经办人账号**登录并选择单位；进入单位业务首页（`#/Home`）会先弹「自主向税务部门申报缴费单位」等提示；展开左侧「单位业务」→「职工暂停参保」后按证件号码查询 → 行内「减员申报」→ 暂停原因、备注 → 两行必传材料（有效身份证件复印件、《职工医疗保险参保登记表》）→ 提交 →「确定」→ 页面提示「处理成功！」，并在「待审核数据查询」生成「参保人员减员申报 / 职工基本医疗保险 / 待审核」记录。
- `social-insurance-scripts.ts` 校准 `medical_stop`：入口改为直接进入已登录的单位网厅首页（不再 goto 登录页）；按真实页面处理提示弹窗、展开「单位业务」、`暂停原因` 下拉选择、两行材料上传、`提交` 二次确认、`处理成功` 判断、待审核数据查询复核与 `summary` 提取。
- `MEDICAL_UNIT_STOP_REASON_MAP`：把用户口径的停保原因映射为医保官方选项（个人申请停保/解除劳动合同/终止劳动合同 → 在职人员解除/终止劳动合同；达到法定退休年龄 → 人员达到享受待遇条件；其他 → 其他原因中断缴费），`officialStopReasonFor` 统一使用；`medical_stop` 个人申请停保默认备注「个人申请停保」；`buildOfficialJobVars` 新增 `medicalIdMaterial`/`medicalFormMaterial`，按材料名把「有效身份证件复印件」与「职工基本医疗保险参保登记表」对号入座，不依赖上传顺序。
- `step-runner.ts`：`uploadFile` 新增 `uploadMode: 'chooser'`，点击官方「上传」按钮并通过 `Page.setInterceptFileChooserDialog` + `Page.fileChooserOpened` 的 `backendNodeId` 调用 `DOM.setFileInputFiles`，上传后等待页面显示「已上传」才继续；`selectByLabel` 在可见选项缺失时兼容 Element UI 隐藏态下拉项。`OfficialStep` 类型同步增加 `uploadMode?: 'direct' | 'chooser'`。
- `official-session-keepalive.ts`：新增 `isMedicalUnitHallUrl`，个人网厅保活跳过 `/hallUnit/` 单位业务页；当浏览器只打开单位网厅时直接跳过本轮个人医保保活，不再把单位业务标签导航到个人登录页。
- 测试：`social-insurance-official-job.test.ts` 更新医保脚本与原因映射断言；`official-session-keepalive.test.ts` 增单位网厅地址识别断言。
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
