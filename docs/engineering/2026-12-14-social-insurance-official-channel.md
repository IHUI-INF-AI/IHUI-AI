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

### 验证

- API TypeScript 全量类型检查通过；单元测试 25 例通过（新增步骤校验、候选按钮、下拉缺项提示、停保日期滚轮/日历选择与脚本语法校验、可选勾选/上传/提取、预检提交前停住、官方原因目录口径断言），请求体上限守护测试 4 例通过。
- 材料上传接口显式声明请求体上限（26MiB），避免 10MB 内参保材料被全局 10MiB 上限拦截；材料同时校验扩展名与实际 MIME。
- 生产上线验证（2026-12-19 18:34）：部署提交 `c5c777ada2` 已切流上线，Web 活跃 blue(:8851)、API 活跃 green(:8843)，代码面一致；本地 Web/API 健康检查均 200、公网 `https://www.aizhs.top/` 200、新停保接口未登录返回 401（路由已注册），Web 生产构建包已检出“预检并校准”与“stop-options”，API 源文件已含停保日期滚轮/日历选择器。
- 部署链路顺带修复并上线：扩展构建因共享 hook 参数名 `storage` 被扩展自动导入保留名冲突导致 `wxt/utils/storage` 解析失败，已改参数名为 `adapter`；部署脚本构建等待改无阻塞轮询并持续续锁心跳，修复 `next build` 子进程退出后部署进程挂死；监控大屏拆分文件移除未使用 React 导入，修复 Web 类型检查。
- 生产库核对：当前个人参保档案 0 条、官方代办任务 0 条；要跑真实预检，需先在系统建立李总本人的个人参保档案并登录官方个人网厅。
- 仍需在桌面端右侧工作区登录人社个人网厅/医保个人网厅后执行首次预检校准与真实停保；内置浏览器已人工打开并确认医保个人网厅登录页（`personLogin`）与吉林社保公共服务平台首页均可正常访问，命令行访问官方门户被 WAF 拦截，不能替代真实登录态验证。
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
