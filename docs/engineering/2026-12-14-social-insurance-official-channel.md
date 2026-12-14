# 单位社保官方渠道代办（申报 / 缴款 / 证明）

立档：2026-12-14　维护：IHUI-AI 主轴

## 这条能力解决什么

在「单位社保」页面上，原本只有两块：报前测算（谁该交多少）和报后留痕（把官方回执抄回来）。缺的是中间那一步——真正去官方把事办了。

本模块把中间补上：由本机已登录的电子税务局页面执行申报、触发三方协议扣款、取回官方证明 PDF，并把结果自动写回台账。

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

- 单元测试 10 例通过：域名白名单（含伪造后缀/相似域名）、证据闸门（http、非 PDF、空文件全拒）、脚本结构校验、占位符替换、执行器点击/取值/失败抛出、三类初稿合法性。
- 接口实测（本地 8804）：会话探测正确报未登录；建任务 201；未校准执行 → 409 拦截；标记校准后执行 → 409 `session_missing` 拦截；证明下载 → 404。两道闸门按顺序生效。
- 未完成：真实页面上的首次校准与真实扣款尚未发生（需要桌面端登录态与经办人确认账期/协议）。
