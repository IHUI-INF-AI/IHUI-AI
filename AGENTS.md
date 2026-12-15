<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->
# AGENTS.md — IHUI-AI 项目 Agent 指南
## 0a. 全部铁律速查(8KB 预算必读,细则见正文,冲突以正文为准)
> 2026-12-08 立:全文约 100KB,`project_doc_max_bytes=8000` 的模型只读得到开头,§14-§18
> 落在预算外。本表把全部硬约束压进预算;每条一句话,细节回正文。
- 0 以人为本、重交付结果:先问谁在用/要办成什么;交付不了真结果 = 没有;卖结果不卖过程。
- 0.1 零付费:任何环节不花钱,只走免费额度/已有资源;付费门当场改零成本或标记未完成。
- 0.2 零付费模型只走 admin 账号池反代:本机 API `/v1` 按账号池选号。裸模型名(`glm-`/`claude-`/`gpt-`)和厂商前缀(`deepseek/`、`openai/`)会打到官方 key,不算用了账号池。`ai_relay_key_pool` 是平台 key 轮换,不是 admin 账号池。开发、评测、ai-service 把官方形态改写到本机 `/v1`，用内部短期票选运营号池；签不出票或账号池失败就停，禁止落到官方 key 或平台 key 池。请求带 `X-Ihui-Account-Pool-Only`，禁止再回打造成回环。已带 `workbuddy/`、`ihui/`、`ihui_relay/` 的句柄不再改写。
- 1 数字现读:计数/门号/用例都重跑脚本取现值,不引用登记读数。
- 2 恒红门:与本次提交无关的红门只 warn/棘轮,升 blocking 前置 = 存量归零。
- 3 没判≠判过:取不到输入 exit 2 显式未判定;0 候选不记绿。
- 4 取材面:全量判 HEAD blob,staged 判索引 blob,worktree 仅人工。
- 5 棘轮锚点 = 该文件 HEAD 自身违规数,只拦本次新增。
- 6 单一真相源:同类判据全仓一份,测试 import 源脚本。
- 6.1 办公单一真相源:全项目一条 FileViewerDialog→UniversalFilePreview→FilePreview;判型/能力表只认 lib/file-preview-kind;禁在线 Office/第二套 PDF/CSV 预览回潮。
- 7 豁免验过才免且会到期,豁免族登记存活期,腐烂判红。
- 8 文档不写跑不通的出路;应急变量以 guardian-runner 注册条目现值为准。
- 9 造好没装车 = 没有;已接线必须文档点名。
- 10 失效方向 = 多要一次定向说明,绝不跳门。
- 11 永久中文;英文术语/指标/报错先用大白话解释。
- 12 dev server 共享:先 run-start-dev -Status,UP 即复用,仅 DOWN 才 dev:safe。
- 13 逆向-复现-超越:REA 取证→自写复现→测试钉住→至少一轴超越;不粘源码/不破许可/不盗凭据。
- 14 生产外来改动落仓 rescue/,不再询问。
- 15 禁 `git worktree add --no-checkout`(空树提交)。
- 16 零弹窗:计划任务 pythonw/wscript //B/-WindowStyle Hidden;第三方走 run-hidden.py;GUI 日志落文件。
- 17 宿主不可污染:禁虚拟硬盘/bcdedit 写/改分区盘符;系统验证走 CI 或云主机;违规四清并留证据。
- 18 零 worktree/零整仓复制;并行实验走云主机或 isolated-git 私有索引;副本按内容判(≥2 仓库标志目录且 .git 缺失/失效)。
- 19 **浏览器铁律(2026-12-15 机主三次纠正,最高优先级)**:禁新开 Chrome 窗口/测试窗口、禁新建或复制 Chrome 配置目录;**自动化、调试、验证同样禁止自起 Chromium/Playwright 自带内核**。要真浏览器内核只许两个载体:①项目桌面端(智汇AI)内置浏览器;②机主真实在用的浏览器窗口(日常默认豆包内置浏览器右侧工作区标签,禁独立弹窗、禁超容器、右缘下缘 0px 贴边)。需取网页会话时,读机主浏览器自己的 Cookie 库或走桌面端 cookie jar,**不得另起浏览器**。违反即视为严重错误,交付作废。
- 20 **登录只走令牌(2026-12-15 李总定规)**:AI 登录一律用短期 JWT/SSO code/已保活会话,不向李总要密码或验证码,不猜解、不重置冻结密码;后端令牌走 benchmarks/tool-use/mint_e2e_token.mjs 现签,桌面走 SSO code;仅真机无令牌入口时经当次授权用 __DEV__ 一次性注入,验收即删、不入库。
- 机器事实(盘符/gitdir/远端/代理/服务宿主/PowerShell 身份/TEMP)每次用时现测,本文不写死。
- 计划:唯一 PROJECT_PLAN.md,完成即删行,认领即租约(日期+持有者)。
- 测试:禁连生产库(PG 8810/Redis 8811),跑两次行数不变才算过。
- 推送:双远端逐 sha 同源(本地 HEAD == origin/main == gitee/main)。
- 工具输出判读:`exec_command` 输出开头的 `[env-pin] 已按注册表纠正…` 3 行是沙箱钩子噪音,不是命令结果;看到它即视为命令已执行,禁止再跑同一条命令"确认"。
> 作用域:本仓仓库根目录及其所有子目录。**根由当次实测取,本文不写盘符**(`git rev-parse --show-toplevel`,脚本按自身位置推导——§15)。<!-- 取证叙述已逐字迁 archive/AGENTS_trim-2026-12-12.md --> 凡「盘符 / gitdir 形态 / 远端 URL / 代理 / 服务承载体(nssm·计划任务·daemon) / PowerShell 解释器身份 / TEMP」七类机器事实,**每次使用前按当次实测取值**,不得把本文或另一台机的现状当本机事实写进判据。
<!-- 区甲 2 行移入 .ihui-agent/archive/AGENTS_trim-2026-11-20.md -->
## 0. 全局铁律(先读,跨节通用)
0. **核心原则(总纲,2026-11-23 机主定案):本项目一切功能能力必须围绕「以人为本,重交付结果」**——① **以人为本**:做任何功能/交互/文案前先问"谁在用、他在什么场景用、他要办成什么事",以使用者的认知负担、操作步数、出错可恢复性与尊严为出发点;禁止用炫技、内部指标、流程完备冒充人的需要,能少一步就少一步、能自动就不让人手动。② **重交付结果**:一切工作以"用户真的拿到可用、可验收的结果"为终点,不以代码写完、接口跑通、门全绿、造好没装车当完成(§0.9);**交付不了真结果 = 功能不好使 = 等于没有**(不许降级验收);交付物必须真能打开、真能跑、真解决用户问题,验证证据现读。**卖给用户、让用户付费的永远是结果而不是过程;没有结果不可以让用户付费**。③ **取舍口径**:两者冲突时以人的实际体验与真实结果为先,内部便利与形式合规不得压过;新增能力、方案取舍、验收标准一律先过这一条。
0.1 **零付费红线(2026-11-30 机主定案)**:本项目任何方案、资源、认证、订阅、短信、云服务、第三方 API 一律**不得产生付费开销,不花一分钱**;只允许使用永久免费额度或已有已付费资源,不得新开收费项、不得超免费额度、不得点付款/订阅/认证付费。遇到必须付费的路径当场停手并改零成本方案;无法零成本完成的,明确标记为未完成,禁止先垫付、代付或默认续费。零付费的模型调用只走 admin 账号池反代(见 §0a 的 0.2):官方厂商 key 与 `ai_relay_key_pool` 不是这批账号。
1. **凡数字一律现读**:本文所有计数、门编号、例数都是登记时刻读数,派单/问责前必须重跑对应脚本取现值。
2. **恒红门禁令(§12e/§12f)**:与本次提交内容无关的红门,唯一结局是逼人 `--no-verify`、连带废掉全部守门。判机器状态/判历史存量的 → warn 或差值棘轮(只拦新增);**升 blocking 的前置 = 存量归零**。
3. **"没判"绝不写成"判过"**:取不到输入 ⇒ exit 2 显式「未判定」并点名原因,不记绿也不冒红;枚举到 0 个候选判死不记绿。
4. **守门取材面纪律(守门 118)**:全量档判 **HEAD blob**、`--staged` 判**索引 blob**、`--worktree` 仅人工逃生舱;清单与内容同面同轮;取不到不回落另一个面。
5. **棘轮锚点 = 该文件 HEAD 自身的违规数**:只拦"本次改动把违规加回来",存量只报数。
6. **单一真相源**:同类判据/清单/取值实现全仓只许一份,第二份必然漂移(§22c);测试 import 源脚本 `__test__`,禁止复制判据。
7. **豁免必须"验过才免"且会到期**(守门 108):行内豁免标记必须带原因、逐行生效;豁免族必须登记存活期;已登记的豁免若被审面不再命中 ⇒ 清单腐烂判红。
8. **文档不得写跑不通的出路**:给用户的每条命令必须真跑得通;应急跳过变量以 `scripts/guardian-runner.mjs` 注册条目现值为准,本文不逐枚罗列。
9. **判据必须在真跑它的那一刻才成立**:"造好没装车"= 没有;守门 89 R4:已接线而 AGENTS.md/README.md 通篇不点名 ⇒ 红。
10. **失效方向必须是"多要一次定向说明",绝不能是"多放一次跳门"**(归因、豁免、跳门留痕同此禁令)。
11. **必须永久中文回复,包括思考过程;英文术语、指标与报错必须先用大白话中文解释其含义**(用户 2026-10-21 定案;2026-11-29 补充术语条:不允许只甩英文缩写,工具名可保留原名但须附中文解释)。
12. **多 agent 并发复用同一套 dev server(强制,2026-11-21 机主实测)**:<!-- 实测读数已逐字迁 archive/AGENTS_trim-2026-12-12.md -->任何 agent 准备跑 dev/typecheck 前必须先 `node scripts/run-start-dev.mjs -Status` 现读:目标端口 UP/HTTP 200 就复用,禁止再起 `next dev`/`pnpm dev`/`tsc --noEmit`;仅当目标端口 DOWN 才用唯一官方入口 `pnpm run dev:safe`(带 PID 注册+端口单例+健康探针)。孤儿残留用工作区 `agent-env-guard.ps1`(dry-run 默认)回收。共享一套 dev server 可支撑 15-25 并发;各自拉整套只能 ≤5。
13. **逆向-复现-超越铁律(2026-10-30 立,机主定案)**:凡要实现的能力在某个外部程序里已存在,必须走四步:① 定位对照程序(机主给的路径优先;无可对照程序时在结论里标明「无外部对照」,不空跑逆向);② 用本仓 MCP 服务器 `rea`(REA 6.4.0,配置 `.ihui/mcp.json`,入口 `scripts/rea-mcp-entry.mjs`)对对照程序取证——Electron/前端包走应用分析,安装包走归档分析,原生二进制仅在装机具备 Ghidra/IDA/Hopper 时才反编译;结论必须带 Evidence,分清观察/推断/未知。③ 在本仓用现有栈复现该能力(复现行为与设计,写自己的代码),并用测试钉住行为。④ 至少在一个轴上超越对照(更贴本仓架构/更好测/补齐对照缺失的边界)。**红线**:不把对方专有源码原样粘进仓库,不破解许可证,不绕过付费,不提取凭据。**装机状态(2026-10-30)**:Ghidra 12.1.4 已装于 `D:\DevEnv\ghidra_12.1.4`(REA 6.4.0 验证版本,经 `.ihui/mcp.json` env 注入,原生 PE 反编译端到端已验证);IDA/Hopper 未装。逆向结论用本仓 `archify` 技能(`.ihui/skills/archify/`,v3.2.0)可视化成交互 HTML 架构图交付。
14. **生产签出外来改动一律落仓,不再询问**(2026-11-24):未进 git 的改动处置=快照入库 `rescue/prod-foreign-<日期>/`,禁再询问。
15. **`git worktree add --no-checkout` 会造空树提交**(2026-11-24):建 worktree 一律正常 checkout,禁该旗。
16. **Windows 控制台零弹窗铁律(2026-11-30 机主定案,最高优先级)**:本项目所有后台命令、脚本、计划任务、SSH 代理、服务启动器一律不得在桌面弹出 PowerShell / pwsh / cmd / conhost 窗口,只能以后台无窗形态运行。落地要求:计划任务必须用 `pythonw`、`wscript //B` 或 `-WindowStyle Hidden`;SSH `ProxyCommand` 必须带 `-WindowStyle Hidden`;禁止用裸 `Start-Process powershell` / `Start-Process pwsh` 启动后台任务。桌面端/工具宿主等 GUI 可执行文件必须在**所有构建(含 debug)**声明 `#![cfg_attr(target_os = "windows", windows_subsystem = "windows")]`,GUI 进程日志禁止写 Stdout/Stderr,只能写文件/WebView;Android 调试只认真机,严禁启动安卓模拟器;其他第三方带控制台程序(含历史遗留 `emulator.exe`)如确需运行,必须经 `deploy/silent-guard/run-hidden.py`(`CREATE_NO_WINDOW`)启动。守卫 `deploy/silent-guard/windows-console-watcher.py` 必须由 `IHUI-Console-Watcher` 常驻,覆盖项目各仓路径与 agent 会话工作目录(会话里现造的 `run-*.cmd`/`build-*.cmd` 都在这里),并强制隐藏 `python.exe`、`node.exe`、`emulator.exe`、`ihui-desktop.exe`、`ihui-tool-host.exe` 的控制台窗口。**会话临时任务禁令(2026-12-11 实测复发,3 个黑窗常驻桌面)**:agent 禁止用 `schtasks` 以 `InteractiveToken` + 直接 `.cmd/.bat` 的方式跑后台任务——交互式控制台程序必然弹黑窗,且脚本卡住时窗口永不消失;长任务一律 `wscript //B` 隐藏包装或 `shell.Run(cmd,0,True)`,单次任务跑完必须 `schtasks /delete`,不得把一次性任务留在系统里等下一次触发。任何提交若新增可见控制台启动路径 = 阻断验收;需要交互终端只能由用户显式打开。
17. **宿主系统不可污染铁律(2026-12-01 机主定案,最高优先级)**:机主的办公/生产机不是实验台。任何 agent、脚本、构建、测试**一律禁止**:① 创建/挂载/附加虚拟硬盘(`diskpart create vdisk|attach vdisk`、`Mount-DiskImage`、Hyper-V 挂盘、VHD 引导);② 对 `bcdedit` 做任何写操作(`/set /create /delete /copy /import /export`),改动引导项、启动顺序或恢复入口;③ 为实验改分区/卷标/盘符或格式化任何卷;④ 把 ≥5GB 的系统镜像(ISO/ESD/WIM)下载、解包到项目盘或用户盘后不即时清理。需要验证 Windows/模拟器/系统级行为一律走 CI 或云主机(已有 GitHub Actions 与云主机),不得拿机主的机器当实验台。<!-- 代价先例已逐字迁 archive/AGENTS_trim-2026-12-12.md --> 违规即阻断验收;一旦留下残留,必须当场四清(引导项/挂载/文件/启动项)并把回滚证据写进 commit message。守门:`pnpm run check:host-integrity`(`scripts/ops/check-host-integrity.ps1`)。
18. **零持久 worktree + 零整仓复制铁律(2026-12-02 机主定案,2026-12-03 收紧为绝对禁令)**:本项目**禁止创建任何 git worktree**(含 `--detach` / `--no-checkout` / `agent-worktree.mjs --create` / `worktree-isolate.mjs new`),**同时禁止在本机任何位置整仓复制/克隆一份仓库**(`git clone`、`cp -r`、`robocopy /MIR`、把 `apps/`+`packages/`+`scripts/` 拷成 `D:\IHUI-AI-*` 这类"克隆壳"、以及给副本另拉一份 `node_modules`/缓存/日志——那些副本的依赖目录和本仓一样大,是磁盘被吃光的真凶)。隔离出路只有两条:① 等前席收尾再动同一批文件;② 走 §12i `isolated-git.mjs` 的 pathspec 级私有索引(不新建检出)。需要并行跑实验/构建 → 用云主机环境 `vm` 或 CI,**不得把本机当实验台**。唯一例外:提交链内部为判据对拍建的一次性检出,落点必须在 `<repo>/.DevEnv/Temp` 之下且秒级自毁。执行面 = `scripts/worktree-ban/enforce.mjs`(常驻守望 `--watch` + 盘点 `--status` + 回收 `--purge --apply`,自启走 `HKCU\...\Run` 与计划任务 `IHUI-WorktreeBan`;运行时状态仍落 `.ihui-agent/state/worktree-ban/`),判据静态锁 = `scripts/check-worktree-dev-banned.mjs`。**判据落在"内容"而不落在"名字"**:盘根任意目录只要顶层 ≥2 个仓库标志目录(`apps`/`packages`/`scripts`/`sdks`/`products`/`protocol`)且 `.git` 缺失或已失效,即判为副本(`C:\IE` 就是这种不按命名、旧判据完全扫不到的漏网形态)。**生产启动器与脚本一律从自身位置推导仓库根**(`Split-Path -Parent (Split-Path -Parent $PSScriptRoot)`),禁止写死任何盘符路径;机器级 `IHUI_PROD_ROOT`/`IHUI_API_ROOT`/`IHUI_AI_ROOT` 必须自证路径存在,指向已删目录时忽略并回落到推导值。**违反即阻断验收**;发现遗留副本当场清掉,不留到下一班。
## 0b. 产品定位:AI Super App(2026-11-27 定案,全仓最高约束)
- IHUI AI 不是"传统 SaaS + 聊天框",是以智能体为操作系统的 AI 超级应用:用户交任务,AI 调工具、交付结果;前后端与智能体开发都围绕此定位。
- 前端:每个页面/状态都要有 AI 入口或协作路径;空态/错误态默认能交给 AI 接手,禁做只有说明+按钮的死胡同;AI 能力必须真能开会话/调工具,禁画不会干活的卡片充数。
- 后端:新能力先问"智能体怎么调用它",以 tool/API 暴露、可被 agent 编排;不可被调用的能力不算完成。
- 智能体:入口唯一、上下文贯通;跨页交接必须带上下文(失败原因/渠道/时间)。
- 验收:新页面/新功能必须回答"它让 AI 多做了什么",答不上来 = 方向错误。
- **验收载体(2026-12-03 立,门 334)**:模板 `docs/templates/delivery-report.md`(复制到 `docs/acceptance/YYYY-MM-DD-<任务号>-<短名>.md`),判据单源 `scripts/data/ai-super-app-acceptance.json`,自检 `node scripts/check-ai-super-app-acceptance.mjs --file <报告>`;`docs/acceptance/**` 内的报告必须带 `<!-- ai-super-app-acceptance:v1 -->` 并逐条回答五问(缺子节/字数不足逐条点名),「不适用」须附 ≥24 字理由;应急 `HUSKY_SKIP_AI_SUPER_APP_ACCEPTANCE=1`。验收资产真实性(截图须真实设备/真实浏览器拍摄,禁预览图/模拟图/合成图冒充)由 `scripts/check-acceptance-assets.mjs` 核验。
## 0c. Web 页面 ↔ RN 原生屏同生命周期(强制,2026-12-14 李总定案)
- **一个 web 页面 = 一张 RN 原生屏**:`apps/web/app/(main)/**/page.tsx` 的每个页面必须在 RN 端有原生屏承载;WebView 门户(`packages/shared/src/constants/web-portal.ts`)存量已清零(以基线现读为准),**之后只许保持 0、新增即红**;Web 端删除页面,RN 必须同批删除对应屏与映射,禁止留死链。
- **新增同批**:新增 web 页面必须同批建 RN 原生屏(共享屏 + 端内薄壳 + 路由注册)并在 `scripts/data/web-rn-screen-map.jsonl` 登记;禁止把新页面塞进 WebView 门户,也不许登记成 `gap` 拖账(「先上网页、原生以后补」同样算违约)。
- **删除同批**:web 页面删除/改名,必须同批删门户条目、台账行与 RN 路由/屏映射;删 web 留 RN 死屏或台账仍留旧键同样算违约(R7 判红)。
- **门户卫生**:门户条目必须指向在位路由;与原生屏重叠的存量债务与死链已按批清偿(现读以基线为准),之后只许保持 0;`knownDeadLinks` 到期日(2026-12-31)前必须清零。
- **唯一 WebView 例外(2026-12-15 李总拍板)**:手机远控电脑画面 `web /remote` 由 `RemoteControlScreen` → `WebViewScreen(fixedUrl)` 承载;它是实时画面承载,不是业务页门户,只许这一条固定地址,禁止扩到任何其他页面。`RemoteScreen` 设备列表必须是原生屏;新增/改造远控只许复用 `RemoteControlScreen`,不得新建第二个 WebView 屏。回归锁 `apps/mobile-rn/src/lib/__tests__/webview-portal.test.ts`:WebViewScreen 只有 RemoteControlScreen 一个消费方;直接使用 `react-native-webview` 只允许 WebViewScreen / LoginScreen(运营商一键登录)/ ArtifactPreviewScreen(产物沙箱)/ LiveVideoWebView(直播)四处,新增即红。
- **有屏必有点得到的入口(强制,2026-12-14 第 23 批)**:「屏在但点不到」= 没交付。路由注册了、数据对了,但全仓没有任何导航指向它,用户走不进去,与没做等价。三张清单分工唯一源 = `@ihui/shared/data/function-catalog`:① `FUNCTION_CATALOG` 可无参进入的功能屏,一律在「全部功能」目录屏(设置 → 全部功能)挂可见入口;② `FUNCTION_CATALOG_DEEPLINK_ONLY` 必须带参才能渲染(分享落地/孩子子页/协议详情),入口只许由父屏或系统深链给,不得塞进目录(点进去必然空态);③ `FUNCTION_CATALOG_NON_MENU` 错误页/首次引导/内部组件验证页,不是功能入口。**判据**:`apps/mobile-rn/tests/gen-apps-native.test.ts` 的死屏集合必须 ⊆ 上述三张清单(口径:扫 `apps/mobile-rn/src` 全部 `.ts/.tsx`,排除 `RootNavigator.tsx`、`ui-routes.generated.ts`、`linking.screens.generated.ts` 三个"每条路由必出现"的文件,只认 `navigate/onNavigate/push/replace/navigateTo` 调用与 `route:/name:/key:` 字面量)——**只扫 `.tsx` 会漏掉 `drawer-nav.ts`/`profileMenuData.ts` 这类入口表,口径必须含 `.ts`;不排除三个生成文件则恒假绿**。新增路由忘了挂入口,单测直接点名那条路由。
- 守门:`scripts/check-web-rn-sync-contract.mjs`(`--staged` 判索引面、默认 HEAD、`--worktree` 仅人工;自检 `--self-test`);判据复用 `check-web-rn-screen-parity.mjs` 的 `__test__`(零复算)。基线 `scripts/data/web-rn-sync-contract-baseline.json`。应急 `HUSKY_SKIP_WEB_RN_SYNC_CONTRACT=1`(须在提交信息写定向说明)。**已装车(2026-12-14)**:提交链 `scripts/lib/pre-commit-hook.js` 里跑 `--staged`(blocking),guardian 门 **348**(blocking,`stagedTriggers` 覆盖 `apps/web/app/`、`apps/mobile-rn/src/`、`packages/app/src/`、`packages/shared/src/data/`、台账与门户表),判面登记在 `scripts/data/gate-face-declarations.json`。
## 1. 任务计划文档规则(强制)
- 唯一任务计划文档 = `PROJECT_PLAN.md`(根目录)。所有计划/进度/待办**只写**此文件,禁止在别处新建计划/TODO/ROADMAP 文件(唯一例外:`/goal` 模式的 `.ihui-agent/goal-runtime/STATE.md` + `loop-run-log.md`,以及 `.ihui-agent/skills/SKILL.md`)。
- **完成即整行删除**(2026-10-28 起结清即删:`live-doc-edit` 把 `[ ]`→`[x]` 默认转成删行;回退 `LIVE_KEEP_CLOSED_ROW=1` 才写已勾形态);新增任务追加到对应优先级末尾;commit message 用 `feat/fix/docs/chore/test/refactor` 前缀。
- **认领即租约**:开始任务在 `- [ ]` 后追加 `（进行中@YYYY-MM-DD/持有者短名）`,三要素齐备才算认领(裸 `（进行中）` 自 2026-10-22 定档起**新增即拦** = CL4,HEAD 已欠着的只报数;年龄 >72h 判红 = CL1;守门 109 四档同用 HEAD 存量棘轮,只拦本次带进来的);完成翻勾并摘牌;**提交链上的门绝不代摘任何人的认领**,而超龄牌由兜底器物 `scripts/strip-stale-claim-marks.mjs` 代摘(判据 import 守门 109 的 `claimMarkOf`+`resolveTtlHours`,本层零复算;只摘「完整租约 ∧ 超龄」——正在干活的席位会续租,天然落在射程外;落地走 `object-space-land` 并把旧形态逐行写进 `removed` ⇒ 活文档行 union 不得再从对侧取回这一型;裸标记由器物**默认代摘**,机主原话写进留痕条目的 `ruling` 字段(`IHUI_CLAIM_STRIP_LEGACY_RULING="<原话>"`),行内只留 `#seq` 指针,原牌日期/持有者/超龄量/摘除前后整行/基线与落地枚 sha 逐条落仓外留痕 `.ihui-agent/state/stale-claim-strip.jsonl`(90 天窗口老化,被裁条数必报,取不到判未判定)—— 注记本身会被活文档归并洗掉,所以可追责的真相源是留痕 + 提交信息,不是台账行)。派单前先扫进行中项:`node scripts/check-task-claims.mjs`。**挂牌判据单源 = `scripts/lib/plan-task-index.mjs` 的 `claimMarkOf`**(2026-10-22 收三口径漂移:① 复选框后可带空白、② 带 `@日期/持有者` 的完整租约形写在行尾也算、③ 反引号码段内的裸标记属叙述不算)。
- **一个编号只能有一行"当前状态"**:新登记同一件事必须把旧行删除(结清即删)或就地改写,不得再抄一份(复合主键 = 编号 + 标题前缀逐字等值,不是相似度;机器闸在 `scripts/live-doc-edit.mjs` 写盘闸 + 守门 130 差值棘轮)。归并出口:`node scripts/plan-tasks-merge.mjs --heal --commit`(F4 只加指针、绝不动勾选)。
- **派单口径只认一个入口**:`node scripts/plan-tasks.mjs --open --dispatchable --exclude-inflight`(数字现读;被摘除的"在飞"行是临时让位不是完成)。
- **证据指针禁止行号、禁止 7-12 位短 sha**:行号一次 append 就挪位;短 sha 腐烂率 30.2%——**要么全量 40 位,要么内容锚点**(编号 + 标题原文)。两条登记入口(`live-doc-edit.mjs` / `safe-commit.mjs`)已接机器闸。
- **未带指针而整行逐字节相同的未勾登记行,唯一合法摘除通道 = `node scripts/plan-tasks-merge.mjs --fold-identical-open-rows [--commit]`**:同文两份在派单清单里是两行 ⇒ 两个会话各领同一张票,该档把多重集折到 1,**不加任何注记**(机主 2026-10-13 明令),断言为「claimable 一枚不动 ∧ F4+F4b 副本计数恰好减去删除份数 ∧ 注记枚数不增」,任一不过即整批不落。同题不同号而正文已漂开的副本**不归它**(机器折半即有损,交人工),带指针的那一族仍走 `--dedupe-open-rows`;两面旗同给当场 exit 2。
- **新登记必须有交代**:一条 `- [ ]` 要么带租约、要么写明在等什么、要么带新鲜日期;三样皆无 = 无交代,提交链差值棘轮只拦本次带进来的(守门 130 F7/F8)。 **结构化侧车记录是第四种交代(2026-10-22 立,P1)**:侧车 = `scripts/data/plan-fields.jsonl`(键 = 编号 + 标题前缀逐字),写它只有 `node scripts/plan-fields-extract.mjs --apply` 一条出口(只搬说辞、一个台账行都不改;抽取前后每行归属桶零变化才放行,任一漂移整批不落);**归属改判**另有同源的声明式出口 `node scripts/plan-fields-reclassify.mjs --decl <json> [--apply]`(改判同样不许手改 jsonl,也不许借它绕 F11/F12);行内 `〔归:…｜等:…〕` 标头是**投影**、人不手写,渲染与对账的唯一实现 = `scripts/lib/plan-field-line.mjs`,机读判据 = `scripts/check-plan-fields.mjs`(blocking,档位只挂差值维:仅本次新增未勾行缺侧车 / 标头≠投影才红,存量缺侧车只报数不拦提交,§12e)。整行改写必须过的三维守恒(勾选态 ∧ 认领租约 ∧ 归属桶)实现位置 = `scripts/lib/plan-row-conservation.mjs`,调用方 import 它,不接受口头保证。
- **e2e skip 制度由门 311 判**(`scripts/check-e2e-skip-wait-policy.mjs`):`apps/web/e2e/` 与 `apps/web/tests/visual/` 下的 skip 必须带 ≥8 字理由 + `[SKIP:<id>]`,并在 `apps/web/e2e/skip-register.json` 登记(owner/reviewBy 齐备);固定等待必须紧邻 `// WAIT-POLICY:<TIMING-id> <理由>` 注解且 `timings` 有登记;裸 skip、无理由/无编号、孤儿或过期条目一律红。制度正文 `apps/web/e2e/SKIP-WAIT-POLICY.md`;复验 `node scripts/check-e2e-skip-wait-policy.mjs --staged`,自检 `--self-test`,应急 `HUSKY_SKIP_E2E_SKIP_WAIT_POLICY=1`(须人工确认并附定向说明)。
- **同题跨号禁止**:`{{NEXT_ID}}` 取号令牌 + 标题指纹查重(守门 203 `check-plan-task-duplicates.mjs` + `live-doc-edit` 写盘闸双接线);同号同题副本走 F4 归并。
<!-- 见 .ihui-agent/archive/AGENTS_trim-2026-11-22.md -->
- **台账只记真工作(2026-10-16 机主明令,同日收紧)**:登记门槛 = **可派单的真工作**(有人能动手做的);观察类、取证类、"等拍板/等环境/等他人"类发现一律**不进台账**——能当场修的当场修,修不掉的写进 commit message 交后手,不占台账行。登记行只留标题 + 一句现状/出路;验证过程、末行原文、取证流水一律只进 commit message(存档机制已退役,无归档件可写;既有机器判据不受影响)。
- **完成即删要有器物(2026-10-20 立,2026-10-21 补 H4)**:① 门 229(`check-plan-closed-stock.mjs`,blocking,stagedTriggers=PROJECT_PLAN.md):S1 拦「跨枚滞留」= 被审面某已勾登记行的**复合主键在父提交面也是已勾** ⇒ 红;刚翻勾那一枚不拦(守门 71 头注 (c) 要的 closed 配平凭据);S2 全量档只报数。② 兜底清扫器 `strip-stale-closed-rows.mjs`(判据 import 门 229)走 `object-space-land` 摘滞留行并自带推送腿;H1 未勾行逐字节同序 / H2 行数差==清扫数 / H3 摘后滞留集==本轮跳过集(基线 HEAD^)/ H4 摘前先借门 71 的 historyMarkers+missingFrom 问"摘了会不会被按未勾还原",仍保护的一律跳过并点名;结论 `SWEEP-RESULT state=clean|stripped|all-held|refused|undetermined`,all-held 落 exit 3;`--apply` 由 guardian 每 **5 分钟**派发,单批 ≤400 条;应急 `HUSKY_SKIP_PLAN_CLOSED_STOCK=1` + `..._REASON`。
<!-- 2026-11-01 门207清偿第6批:4 行移入 .ihui-agent/archive/AGENTS_trim-2026-11-01b.md -->
- **自动档写活文档的硬规矩**:底稿一律取被审面(`git show HEAD:<文档>` / `scripts/lib/face-reader.mjs`),落盘走对象空间(临时索引 + `commit-tree` + CAS,不写工作树);落地前自证"父提交里每条 `[x]` 复合主键本次仍为 `[x]`",不成立拒绝落地。**改写整行时还必须断言 `dispositionOf`(归他人/等条件/等拍板/可做)、`claimMarkOf`(租约)、`keyOfRow`(主键) 三维逐行不变,任一变了就整行还原**账面要现读,不能只看守门 RC)。
## 2. 项目概览
<!-- 区丁 5 行移入 .ihui-agent/archive/AGENTS_trim-2026-11-20.md -->
## 3. 代码风格
- 做减法、最小化、零冗余;复用现有代码与模式;不创建文档文件(除非明确要求);不加 license header;每页面 < 250 行;时间用 `Intl.DateTimeFormat`。
- **TypeScript 类型零技术债**:禁 `any`(例外三选一须行内 `// FIXME(any): 原因+移除计划`);公共 API 显式精确类型;新代码 `tsc --noEmit` 0 错误;`@typescript-eslint/no-explicit-any: error` 已生效(lint-staged 阻塞);typed-lint 目标态启用前置 = lint 性能优化 + 历史错误清零 + allowDefaultProject 就绪(评估见归档件);测试文件豁免;CI typecheck 全绿方可合并。
- `pnpm format:check` 只判本次改动文件(差值棘轮 `scripts/check-format-changed.mjs`;CI 用 `FORMAT_BASE_REF`,全量存量审计用 `pnpm format:check:all`)。
- **共享层优先(强制)**:写新代码前先查 `packages/shared/src/{hooks,utils,stores,constants}`、`packages/types`、`packages/api-client`,端内禁止重新实现共享层已有功能;跨端可用的先提取到 shared(工厂模式 + 平台 adapter 注入,禁止 `Platform.OS==='web'` 分支进共享层);平台特有的在文件头注释 `// 平台特有:依赖 [DOM/RN/Taro] API`。守门:`check-shared-layer-duplication.mjs`。
## 4. 前端 UI 约束
### 办公/文档能力单一真相源(强制,2026-12-13 机主定案)
- **全项目只允许一条办公链**:文档中心、项目文件、工作区、IDE、对象存储、聊天附件统一走 `FileViewerDialog` → `UniversalFilePreview` → `FilePreview`;业务页面禁止直引 `PDFViewer` / `OfficePreview` / `OfficeConvertPreview`。预览、下载、AI 解读、AI 修订、版本历史都从这条链取,页面不得自带第二套弹窗或取数。
- **判型与能力表唯一源** `apps/web/src/lib/file-preview-kind.ts`:`previewKindOf` / `previewExtOf` / `OFFICE_RENDER_EXTS` / `OFFICE_CONVERT_EXTS` / `VIDEO_EXTS` 全仓一份;`office-preview` 的 `SUPPORTED_EXTS` 只是别名,禁止再写第二张 `new Set([...])`。MIME 与上传别名唯一源 `packages/shared/src/utils/file-mime.ts` 的 `UPLOAD_MIME_ALIASES_BY_EXT` / `MIME_BY_EXT` / `mimeOfFile` / `extOfMime` / `textMimeOfExt`,任何端不得再写 `MIME_BY_EXT` / `EXT_BY_MIME` / `MAGIC_EXT_BY_MIME` 第二张表;文档能力集合(AI 分析/转 Markdown/AI 修订)唯一源 `packages/shared/src/utils/document-capabilities.ts`,web 只薄再导出。上传键集与上传分型唯一入口 `packages/shared/src/utils/upload-policy.ts` 的 `UPLOADABLE_EXTS` / `UPLOAD_VIDEO_EXTS` / `uploadKindOfName`,键集从 `UPLOAD_MIME_ALIASES_BY_EXT` 派生,RN/小程序不得再写视频正则或文档扩展名数组。取扩展名只认 `packages/shared/src/utils/file-ext.ts` 的 `fileExtOf`,web/共享/RN/小程序/服务端/CLI 源码里不得再出现 `split('.').pop()` 或 `lastIndexOf('.')` 形式的本地判型(去后缀取基名的 `getBaseName`、文件名限长截断除外);`previewExtOf` 只是薄委托。**唯一允许的 UI 字面投影**:知识库 `UploadDialog` 的 `accept="..."` 必须与 shared `KNOWLEDGE_UPLOAD_EXTS` 全等(逐项白名单比对,由 `office-single-source.test.ts` 拦截);`file-preview-kind` 的 `VIDEO_EXTS`/`AUDIO_EXTS` 是唯一“档 → 媒体渲染器”字面表,能力口径仍以 shared 媒体 MIME 档为准,新增格式必须先改 shared 再同步此表。
- **永久禁回潮**:在线 Office iframe(`OfficeViewer` / `officeapps.live.com`)、旧 `message-file-preview` 的 `PdfEmbed` / `CsvPreview`、`PdfFilePreview`、以及 `RichFilePreview` 别名层与 `file-preview/index.ts` barrel;后两者已删除,不得重建。
- **独立实现边界**:课堂工作台等独立文档实现只算受限离线回退;要进项目必须接统一办公链,不得自称或冒充统一办公底层。新增 Office 格式只改 `file-preview-kind` 一张表加对应渲染器,不得在页面里按扩展名分支;`packages/shared/src/chat/artifact-turn.ts` 的产物分型表必须同批覆盖 Office 全族,漏登由 `office-single-source.test.ts` 拦截。
- **课堂工作台边界**:`智汇课堂教学工作台.html` 是受限离线回退,只保留打印/PDF 与本地 JSON;不得再内置 Word/Office 导出。需要 Word 一律到统一办公链用 `buildDocx` 生成。
- **Word 导出必须真实 OOXML**:Word 只允许 `apps/api/src/utils/docx-builder.ts` 的 `buildDocx` 生成 `.docx`,Content-Type 为 `application/vnd.openxmlformats-officedocument.wordprocessingml.document`;禁止用 HTML/RTF 改后缀冒充 `.doc`/`.docx`,禁止把 `application/msword` 当新导出。守门:`apps/api/src/utils/__tests__/docx-builder.test.ts` 与 `office-single-source.test.ts`。
- 守门:`apps/web/src/components/media/__tests__/office-single-source.test.ts` 与 `apps/web/tests/preview-stack-unified.test.ts`(blocking)。
- compact 紧凑、elegant 优雅;hover 用 subtle 颜色变化,不要蓝色发光边框;复用 `packages/ui-react` 的 Card/Button/Input/Dialog;状态徽章 draft 灰/published 绿;积分正绿负红。
### 品牌 CTA / 主按钮色同源(强制)
- **唯一写法**:品牌实底 + 其上文字,RN/共享包写 `brand.cta`(底)+ `brand.ctaForeground`(字)成对;CSS 侧 `--color-cta` + `--color-cta-foreground`。黑/白反转:亮=纯黑底白字,暗=纯白底黑字,`.dark` 显式覆盖。调观感只改 `tokens.css` 一处,三端同动,禁止端内单独覆盖或自立 CTA 档(`brand.ctaFill/ctaText` 类混血键已删,不得加回)。跨端 Button 基座唯一源 = `packages/design-tokens/src/button-variants.ts`(`SHARED_BUTTON_BASE/VARIANT/SIZE` 三表,两端 cva 先 spread 再追加,禁止端内抄同档 class string;锁定 `scripts/tests/shared-button-tier-base.test.mjs`)。新增品牌档:先落 `tokens.css` → 同源对账门映射表登记;RN 专属键进 `RN_ONLY_BRAND_KEYS` 须写明理由,豁免项消失同样算红。
### 描边不得取墨档(强制)
- 任何描边(RN `borderColor`、web/小程序 `border-primary`/`ring-primary` 类名、CSS `border*: var(--color-primary)`)一律不得取墨档(`brand.DEFAULT`/`brand.foreground`/`brand.ctaForeground`/`text.primary`)。合法出路:中性描边 `border.light/medium`,强调描边 `brandAccent.light/deep`。唯一例外位:输入框/选择控件聚焦态描边(2026-09-30 用户定档)。守门 83 R8,基线零容忍,行内豁免 `border-ink-exempt: <原因>`。
### 容器描边系统(强制,2026-11-15 立)
- **单一源头**:8 个角色 `stroke-subtle/default/strong/inverse/field/focus/selected/danger` 只在 `tokens.css` 定义;web/小程序写 `border-stroke-*`,RN 写 `tokens.stroke.*`。禁止端内新建局部描边别名或写裸 hex/rgba。
- **alpha 阶梯**:亮档 subtle 6% / field 8% / default 10% / strong 16% / inverse 20% 黑;暗档对应 8/16/12/20/30% 白(selected/danger 为不透明强调色)。不得自创中间值。
- **一层边界**:角色值本身已是 alpha,禁止再写 `/N`(如 `border-stroke-subtle/60` = 双层 alpha);`stroke-focus/selected/danger` 是不透明色,允许单层 `/N`。
- **状态不改宽**:rest/hover/focus/selected 只换颜色不换宽度;默认 1px,仅强调容器允许 2px;RN 聚焦档禁几何键。
- **focus 墨档例外**:容器描边禁 `border-primary`/`ring-primary`;聚焦统一 `border-stroke-focus` / `ring-stroke-focus`(全项目唯一允许取墨的描边角色)。
- **高对比**:三套高对比机制必须同时覆盖 `input` / `border-medium` / `stroke-*` 三组,缺一组即等于高对比下描边消失。
- **禁回潮**:`border-border/N` 已清零,不得再写;旧名 `--color-border` / `--color-input` / `--color-border-medium` 仅作底层别名,新代码一律取角色名。守门 `check-border-system.mjs`(323)。
### 圆角单一源头(强制)
- 唯一真相源 `packages/design-tokens/src/radius.js`:`RADIUS_STEPS` = xs 2 / md 6 / lg 8 / xl 12 / 2xl 16(px;2026-11-26 删除 4px 档);角色档 `RADIUS_ROLES` = tiny→xs / control→md / chip→md / card→lg / panel→xl / hero→2xl,新增角色必须同笔有消费方。取用形态:web/Tailwind 用 `rounded-xs..2xl` 与 `var(--radius-*)`;RN 用 `rnRadius.<step>` / `rnRadiusFor.<角色>`;CSS 用 `var(--radius-*)`;**禁止** `rounded-sm`(4px 档已删除)、px/rpx 字面量、`rounded-[任意值]`、字符串形态 `borderRadius:'8px'`、本地 `*_RADIUS` 常量。SVG 内联写 `rx={rnRadius.xs}`;生成式 HTML/CSS 字符串用 `RADIUS_CSS_PX` 插值。**B6 引用 `rnRadius`、`rnRadiusFor`、`RADIUS_CSS_PX` 却未在本文件 import ⇒ 判红**(悬空标识符 typecheck 与 HEAD 门双盲)。真圆/胶囊靠量出来的形状不靠标记:半径一刀切 ≤2xl;胶囊判红三条件 = 盒形只取自身属性区 + 非正方盒 + 短边 ≥16px;细于 16px 的进度条/骨架/指示点只开队列不判。守门:`check-radius-single-source.mjs`(77)三判据 A 档位表对账 / B 端内取用 / C 覆盖面;`check-radius-role-conformance.mjs` 角色档;`check-rounded-full.mjs`(11)容器纯圆。
### 间距单一源头 + 页面垂直留白(强制,2026-12-16 李总定案)
- 唯一真相源 `packages/design-tokens/src/spacing.ts`:`SPACING_STEPS` 档位 + `SPACING_ROLES` 角色;RN 取 `rnSpacing.<step>` / `rnSpacingFor.<角色>`,小程序取 `taroSpacing*`;禁止端内再写 `const PADDING=16` 第二份真相。
- **页面容器垂直留白只走角色**(2026-12-16 实测收口):顶部呼吸 = `rnSpacingFor.pagePadTop`(PageFrame 唯一落点,不得回潮成 `rnSpacing.xl` 硬编码);底部留白 = `rnSpacingFor.pageBottom`(PageFrame 对主滚动体取 `max(屏内值, 角色)`,屏内 TabBar 遮挡预留 96 等保留);水平 = `pagePadX`。**改 spacing.ts 一处,全站页面留白同步** —— 这就是李总要的「改一个数全局都变」。
- 立因(2026-12-16 现读):垂直方向此前无归属 —— 顶部硬编码 `rnSpacing.xl`、底部各屏自写 24/32/40/48/96 五派、`pageBottom` 角色定义了却 0 消费(注释指向的 page-spec 文件不存在,属"造好没装车")。
- 迁移口径(2026-12-16 全量清零):全部 Screen 的页面级 `paddingBottom: rnSpacing['3xl'|'4xl'|'2xl']` 已换角色 —— 3xl(32) 视觉零变化,4xl(40)→32 紧 8px、2xl(24)→32 松 8px;`6xl`(96) 保留(TabBar 遮挡预留,不是留白语义)。守门 R3 同步扩档为三档全拦,并支持「容器名在上一行」的跨行回溯(此前单行判据漏掉 49 处);局部卡片间距(如 camOverlay/overlay 的 2xl)按容器名精确豁免。
- 守门 `scripts/check-rn-page-spacing-roles.mjs`(R1 骨架消费角色 / R2 三角色有消费 / R3 页面级 3xl 清零 / R4 档位存在;`--self-test`;已接 pre-commit `--staged`);回归锁 `packages/app/tests/page-frame-spacing-roles.test.tsx`(5 例,断言写角色不写死数字)。应急 `HUSKY_SKIP_RN_PAGE_SPACING_ROLES=1`(须在提交信息写定向说明)。
### Button 高度档位守门(强制)
- `@ihui/ui-react` 的 `<Button>` 禁止 className `h-*`/`w-*` 覆盖,必须用 `size` 档(**2xs 24** / xs 28 / sm 32 / default 36 / lg 40 / icon-2xs 28 / icon-xs·icon-sm·icon 32);新高度先在 `button.tsx` size 表立档。守门 `check-button-height.mjs`(档位清单动态解析)。
- **`2xs`(24px)是「小标签按钮」的唯一落点**(2026-12-13 立):`h-6 + px-2 + 12px 字号 + 400 字重`这一族(操作钮、行内次级动作、工具栏文字钮)一律 `size="2xs"`,不再用 className 拼 `h-6 px-2 text-label`。该档显式带 `font-normal`(基座是 500,而小标签语义是 400,不写会整体粗一号)。
- **字号差档的按钮不迁 2xs**:`text-size-badge`(10px)与 `text-size-caption`(11px)是密集工具条里有意的层次(徽标/辅助说明),套进 12px 档会放大字号 ⇒ 属真实视觉改动,保持各自 className,由门 361 的 h-5/h-6 豁免口径放行。
- **图标按钮尺寸只有一张表**(2026-12-13 归一):`packages/design-tokens/src/icon-button.ts` 的 `ICON_BUTTON_SIZES` 五档 = `3xs` 24 / `2xs` 28 / `sm` 32 / `lg` 36 / `xl` 40(px 容器);`<Button size="icon-3xs…icon-xl">` 逐档引用该表的 `box`/`svg` 字段,不再在 `button.tsx` 里另写一份。
- **图标按钮唯一写法,`<IconButton>` 零消费**(2026-12-13 定案,门 343 第四组判):全项目图标按钮只写 `<Button size="icon-*" variant="icon-muted">`;`<IconButton>` 组件本身已收编为 Button 的薄壳(焦点环/禁用态/图标尺寸全部由基座承担),在 `apps/web` 与 `packages/ui-react/src` 里**新增一处调用即红**。web 侧曾 77 处(73 处常规 + 4 处尺寸被容器挤压的特殊场景)全部迁完、实测消费 0,回潮一次就要重拆 44 个文件。图标尺寸要偏离档位默认值时用 `[&_svg]:size-*` 补偿(例:`icon-3xs` + `[&_svg]:size-3` = 24px 容器配 12px 图标),不要为改图标尺寸而退回 IconButton。
### Web 按钮单一源(强制)
- `apps/web` 的按钮一律走 `@ihui/ui-react` 的 `<Button>` / `buttonVariants`;裸 `<button>` 既未接基座、className 又命中「内边距 / 圆角 / 底色或描边 / 高度」≥3 类,即判"自搓一套按钮外观"(存量按逐文件锚点差值棘轮,只拦本次新增)。图标按钮写 `<Button size="icon" variant="ghost">`,不得自己 `h-8 w-8 rounded-md hover:bg-*`。行内豁免 `button-exempt: <原因>`。**无外观可点层(纯文字/图标热区)唯一出口 = `TapTarget`**(只注焦点环+禁用语义,不透尺寸/颜色/圆角);域描边薄壳按域自建(如 master 域 `MasterButton`),禁域内再造通用 Button。守门 `check-web-button-single-source.mjs`(判据见脚本头注;`--list` 逐条明细,`--self-test` 固定正反样本)。
- **射程含基座包本身(2026-12-13 起)**:`TARGETS` = `apps/web/app` + `apps/web/src` + **`packages/ui-react/src`** —— 基座包自己先乱、下游每一处引用都跟着乱,所以复合组件里的裸 `<button>` 与 `apps/web` 同判据(原「只扩焦点、不扩形状」只对族根文件成立,对复合组件不成立,已证伪)。`SELF_FILES` 是族根白名单(`button`/`icon-button`/`tap-target`/`close-button`/`selectable-card`/`selectable-chip`/`tabs`),只免「自搓」判据、不免裸 `outline`;新增族根必须同批登记,否则会被当成自搓。
- **焦点判据的空射程守卫**:`FOCUS_EXTRA_TARGETS` 为空时**不得**退化成 `git ls-files` 全仓枚举(实测会卷进 15109 个 ts/tsx 含 `rescue/` 历史快照,造出假红);`rescue/` 一律排除(§14 归档件不是当次源码面)。
### 中文字体 + 图标垂直对齐(强制)
- web `globals.css` 已有 vcenter 补偿(0.3px,text-xs 0.7px);button/a 内 icon + 文字必须包 `<span>`(`<Button>` 已内置 `wrapRawTextChildren`;手写原生元素须自包);**严禁** `-mt-px` 反向 hack;flex/inline-flex span 豁免补偿。守门 `apps/web/e2e/icon-text-alignment.spec.ts`(|delta| ≤ 0.15px)。
- **数字计数徽章模板(强制)**:`inline-flex h-4 min-w-4 items-center justify-center rounded-md bg-*/… px-1 text-[10px] font-semibold leading-none tabular-nums`,禁止裸 span 手搓。
### 文字盒光学居中(强制,2026-12-15 立,全项目)
- **射程不止徽章**:所有 10–14px 的圆角小文字盒——按钮、状态标签、计数徽章、筛选 chip、菜单行徽章、表头标签——都适用本节。任何“文字在盒里偏上/偏下”的回报都按本节处理,不得只修当前页面。
- **单一出口**:徽章/菜单行一律用 `@ihui/ui-react` 的 `<Badge size="md">`(24px 高 + `leading-none` + `pt-0.5`);其他小盒用 `h-* + items-center + justify-center + leading-none + pt-px`,禁止 `py-0.5 + leading-tight`/`leading-4` 这套相对行高。共享 `Badge` 的 `default` 档固定 22px 高并用 `pt-[3px] pb-[1px]` 做光学补偿。
- **位移只走 translate**:文字居中统一用 `<CenteredText>`(只输出 `data-text-vcenter`,位移由 `tokens.css` 单源提供);**禁止**再写 `transform: translateY(...)`——`transform` 与全局 `translate` 是两个属性,会叠加成 1px(2026-12-15 实测 `新建用户` 按钮 0.7+0.3=1.0px)。手写 `[&>span]:translate-y-[...]` 只能引用上面三个变量,禁止写死数字。
- **根因**:flex `items-center` 居中的是文字行盒,不是中文字形墨迹;中文字形墨迹中心与行盒中心天然有 0.3–1px 偏差。全局 `translate` 补偿已豁免 flex 徽章(整盒下推会偏下),所以徽章必须靠固定高度 + `leading-none` 自己居中;非徽章文字盒则必须用同一 `translate` 机制,不能另起 transform。
- **守门 350**:`node scripts/check-badge-vertical-center.mjs`(`--staged` 索引面 / 默认 HEAD 面 / `--worktree` 仅人工);R1/R2 拦旧徽章几何,R3 拦 transform 叠加,R4 拦硬编码位移量。pre-commit 与 guardian 均 blocking,应急 `HUSKY_SKIP_BADGE_VERTICAL_CENTER=1`(须在提交信息写定向说明)。
- **渲染面守门**:`apps/web/e2e/text-box-optical-center.spec.ts` 用真实 Chromium 逐页量 TextRange 中心 vs 盒内容中心(>0.9px 判红),并检查同一 span 的 translate/transform 双补偿;页面池 = 固定高价值页 + 侧边栏/后台导航实际链接(最多 24 个),新增导航页自动入池。
- **回归锁**:`packages/ui-react/src/components/__tests__/badge-geometry.test.ts` 钉住 default/md 两档几何与 `py-0.5` 覆盖;`apps/web/src/components/chat/__tests__/model-selector-badge-geometry.test.ts` 钉住模型行只走共享 Badge;`apps/web/src/components/common/__tests__/centered-text.test.tsx` 钉住 `CenteredText` 只出标记、不再写 transform。
### 网格列数按容器宽度(强制,2026-12-15 立)
- **判据**:凡可能被放进右侧工作区面板(实测 ≈320–480px 宽)的页面,网格列数**不得**用视口断点决定(`min-[Npx]:grid-cols-*`、`sm:/md:/lg:/xl:grid-cols-*`),必须按容器宽度自适应:`grid-cols-[repeat(auto-fit,minmax(min(100%,Npx),1fr))]`,卡片类 N=240~260、统计块/资讯块 N=150。
- **根因(2026-12-15 实测)**:`/models` 常驻 440px 面板,视口 1280 被断点判成"很宽"→ 排 3 列,每列压到 130px,「官方价/实付价/输出价」竖排单字;四项统计卡把「模型总数」截成「模…」;6 张资讯卡挤成 6 列标题全断。改 auto-fit+minmax 后同一份类名在面板内 1~2 列、全屏 3~4 列都成立。
- **已改点(模型中心族 13 处 + 全局骨架)**:`ModelsMarketplace`(260)、`ModelsHeader`(150)、`AiNewsStrip`(150×2)、`models/usage/page.tsx`(150×2)、`models/openclaw/page.tsx`(260/200)、`available-channels/PageClient.tsx`(300)、`channel-status/PageClient.tsx`(150/300)、`models/contact/page.tsx`(240 卡片 / 200 表单)、`models/eval/page.tsx`(150 统计块)。2026-12-15 第二批把原先因占用挂豁免的 contact/eval 一并改掉并删豁免(prompts 页本身无 `grid-cols`,豁免属空挂,同批删除),实测 `/models/contact` 在 413px 面板内由「4 列各 140px」变为「1 列 413px」,文字完整不挤压,SSR HTML 同时含 240px 与 200px 两处新类名。
- **骨架屏也必须跟容器走**:`apps/web/src/components/common/PageSkeleton.tsx` 原用 `grid-cols-1 min-[640px]:grid-cols-2 tablet-lg:grid-cols-4`,在 440px 面板里被视口断点判成 4 列、加载完跳成 1 列。改 `repeat(auto-fit,minmax(min(100%,320px),1fr))` —— 320px 阈值下 1280px 宽屏仍是 4 列(与原来一致)、面板内自然收成 1 列。骨架与真实内容列数必须同源,否则加载瞬间会跳版。
- **守门**:`node scripts/check-panel-grid-width.mjs`(R1 面板族禁视口断点定列数 / R2 豁免须带原因+到期日 / R3 已改点须保持 `repeat(auto-fit`;`--self-test` 5 例、`--list` 逐条明细)。扫面 = `models/**`、`available-channels/**`、`channel-status/**`;注释里举例说明旧写法不算违规(先剥注释再判,保留换行)。已接线 pre-commit(blocking,应急 `HUSKY_SKIP_PANEL_GRID_WIDTH=1`)。
- **例外**:无侧栏、容器≈视口的独占页可保留视口断点,但须在行内注明「独占页」。
- **写 JSX 注意**:三元表达式分支里不能塞 `{/* 注释 */}`,`({/* … */}<div/>)` 会被解析成对象字面量并报 `Expected '</', got 'ident'`;注释要写在三元之外。
### 浮层水平居中(强制,2026-12-15 立)
- **默认 center**:按钮/图标触发的下拉、选择器、弹层,面板水平中心必须对准触发器中心(`align="center"`);只有靠近视口左右边缘时才允许 Radix/PortalPanel 的视口 clamp 自动平移,禁止为了“贴边”预先写 `align="start"` / `align="end"`。
- **共享默认**:`apps/web/src/lib/portal-panel-position.ts` 的 `PortalPanelAnchor.align` 默认 `center`;`DropdownMenuContent` 不传 `align` 时也走 Radix 的 center。新增弹层不写 `align` 即可,写 `start` / `end` 必须在行内注明锚点类型(输入框/光标/行尾操作)。
- **例外**:锚点是输入框/搜索框且面板宽度跟随输入框、光标位置的 @ / / 补全、行尾 `...` 操作菜单、图上拓扑节点,可保留 `start` / `end`;按钮触发的模型、智能体、模式、工作区、权限、状态、画布、顶栏加号/生态菜单一律 center。
- **回归锁**:`apps/web/src/lib/__tests__/portal-panel-position.test.ts` 钉住不传 align 时 center,以及 start/end 显式覆盖和左右边缘 clamp。
### 模型行展示名单一源(强制,2026-12-15 立)
- **三种名字必须拼通道**(李总定档):①账号池内部代号 `dmodel`/`dfmodel`/`gmodel`/`gfmodel`/`jmodel`/`kmodel_latest`/`mmodel`/`qmodel_latest`/`qfmodel` → 「通道 · D 模型」;②路由档位 `auto`/`default`/`fast`/`speed`/`balanced-model`/`deep-model`/`fast-model`/`auto-model` → 「通道 · 自动选择/默认/快速/均衡模式/深度模式」;③平台前缀包装 `person-*`/`sn-*` → 「通道 · 官方模型名」。代号反推不出真实模型就老实显示代号,**禁止编造模型名**。
- **真实模型名不加通道前缀**;原名不是汉字的,一律保留官方英文写法,禁止擅自翻成中文(`Hunyuan 4 Flash` 不许写成「混元 4 Flash」)。
- **裸代码一律美化**:品牌大小写混写也算裸代码(`MiniMax-M2.7`→`MiniMax M2.7`、`Doubao-Seed-Code`→`Doubao Seed Code`、`Qwen/Qwen3.5-27B`→去命名空间后美化);同步器挂的尾部日期戳(`-261017`)不是模型名,展示时剥掉。
- **测试失败的通道默认隐藏**:探活判死(`health_status==='down'`)的路由不进选择器;未探测(`unknown`)保留,不许把没测过的当坏的(本机不做满额验证)。
- **单一源**:`packages/shared/src/model-vendor.ts` 的 `modelRowLabelOf`/`internalCodenameLabelOf`/`routeModeLabelOf`/`providerDisplayLabelOf`/`stripProviderCodePrefix`;web 只做美化包装 `formatModelDisplayLabel(name,id,provider)`。选择器必须按 route 计算展示名并传 provider,禁止回退成 `formatModelDisplayLabel(m.name, m.id)`。
- **守门**:`scripts/check-model-row-display-name.mjs`(R1–R4,9 判据,`--self-test` 3 例);回归锁 `apps/web/src/components/chat/__tests__/model-row-display-name.test.ts` 与 `packages/shared/src/__tests__/model-vendor.test.ts`。
### 图标库桶优化陷阱与页面可打开守门(强制,2026-12-15 立)
- **事故**:`apps/web/src/components/common/auth-gate-prompt.tsx` 里 `import { LogIn } from 'lucide-react'`,在 webpack 生产构建 + Next 16.4.6 **强制**桶优化(`optimizePackageImports` 把 `lucide-react` 硬并入默认清单,用户侧摘不掉)下被解析成 `undefined`。后果:凡是渲染该组件的页面服务端抛 `Element type is invalid: expected a string ... but got: undefined`,**HTTP 仍是 200**,客户端被 `loading.tsx` 骨架屏永久兜住。2026-12-15 实测命中 6 页:`/models/usage`、`/models/prompts`、`/models/eval`、`/models/channels`、`/models/trajectory`、`/settings/usage`。dev(turbopack) 完全相同源码不复现,**只看 dev 绿不能证明生产可用**。
- **规避口径**:① 登录引导这类「一崩整页打不开」的关键 UI,图标一律内联 SVG(已改 `LoginGlyph`),不要从 `lucide-react` 具名导入;② 普通列表/卡片图标可用 lucide,但同一名字在不同文件里可能一个正常一个 undefined(鼠标探针实测 `BarChart3` 正常、`LogIn` undefined),**不能靠抽样证明安全**;③ 新增/改动任何 client 组件后,必须过下面的路由冒烟。
- **产物自洽检查**(`scripts/check-next-build-integrity.mjs`,退出码 0 过/1 不自洽/2 取不到;构建后人工验收档,需现成 dist,日常提交链不跑它):R1 BUILD_ID 非空;R2 `server/preview-props.json`+`prerender-manifest.json`+`required-server-files.json` 存在;R3 `static/chunks` js ≥50;R4 每个有客户端组件的路由必须有 `page-*.js`。**R4 只判 chunk 存在性,不要把 `page.js` 里的 `c.bind(c,<id>)` 当 webpack 模块 id 去 `static/chunks` 找**(那是 RSC client reference 序号,住在 `page_client-reference-manifest.js`,按模块 id 判会全量误报)。
- **路由冒烟检查**(`scripts/check-web-routes-smoke.mjs`;构建后人工验收档,需已启动的 `next start` 与 err 日志,日常提交链不跑它):扫 `apps/web/app/**/page.tsx` 生成静态路由(动态段跳过并报数),逐条请求并比对**请求前后 `next start` 的 err 日志增量**,出现 `Element type is invalid`/`Minified React error` 即判该页崩;2xx/3xx 通过(3xx 是未登录重定向),4xx/5xx 失败。用法:`node scripts/check-web-routes-smoke.mjs --errlog logs/web-prod-<stamp>.err.log [--routes a,b] [--json]`。退出码 0 全绿/1 有失败/2 未判定。2026-12-15 全量基线:790 条静态路由 790/790 通过。
- **29 条导入告警：2026-12-15 判「误报无害」，2026-12-16 已证伪并纠正（旧结论作废，勿再引用）**:构建稳定报的 `Attempted import error: 'X' is not exported from '__barrel_optimize__?names=X!=!lucide-react'` 涉及 13 个图标（`AlertCircle`/`ArrowUpDown`/`ArrowUpRight`/`ChevronDown`/`ChevronUp`/`ExternalLink`/`Eye`/`EyeOff`/`Flame`/`Link`/`ListTree`/`Maximize2`/`Minimize2`）。当日三重证据判为「桶优化器没扫到、webpack 回退真实模块、运行时无害」：①`require('lucide-react')` 6137 个导出 typeof 全为组件；②真实浏览器 6 页 561 个 SVG 空 SVG 数 0；③逐个数得出来。**这三条只能证明客户端渲染没坏，证明不了 SSR 没崩**——2026-12-16 抓生产产物 t13（`YEVio8hbDpmaFfv1-5X96`）的 SSR HTML 打脸：`/settings/appearance` 每请求抛 `Element type is invalid`（digest 146830290）且同页 `lucide-list-tree` 计数 0；`/settings/gateway` 抛 digest 848033796 且 `lucide-eye-off` 计数 0。即这 13 个名字里至少 `ListTree`/`EyeOff` 在服务端确实是 `undefined`，客户端 hydration 才补回，所以人眼看页面「正常」。
- **两道守门分工**：①`scripts/check-lucide-icon-exports.mjs` 判「名字是否真实存在」（拦拼写错误，基线 8388 处具名导入/490 唯一/缺失 0）；②`scripts/check-lucide-safe-icons.mjs`（2026-12-16 立）判「危险名字是否又回到 lucide-react 具名导入」，差值棘轮基线 385 条（`scripts/data/lucide-safe-icons-baseline.json`）只拦新增。内联 SVG 版已备好：`apps/web/src/components/icons/lucide-safe.tsx`（13 个，保留 `lucide lucide-<kebab>` 类名，零运行时依赖）。两道均接线 pre-commit（blocking，应急 `HUSKY_SKIP_LUCIDE_ICON_EXPORTS=1` / `HUSKY_SKIP_LUCIDE_SAFE_ICONS=1`）。**`--staged` 面只扫本次暂存变更的 ts/tsx**：对每个已跟踪文件起一次 `git show :file` 实测 3 分钟跑不完、pre-commit 不可用，收窄后 0.17s。
- **部署日志必须用新文件名**:`logs\web-prod.out.log` 会被残留进程占用导致 `next start` 直接抛错;照 `logs\web-prod-<HHmmss>.out.log/.err.log` 命名,冒烟才能对着本次日志判增量。
### 页头返回键 / 「更多」入口单一源头(强制)
- 三端唯一实现(S0 机制清单,摘线或无人 import 即红,守门 102 S0):小程序返回键 `apps/miniapp-taro/src/components/BackChevron.tsx`、RN/共享屏返回键 `packages/app/src/components/BackChevron.tsx`(`colorScheme` 必填 prop)、RN 更多 `packages/app/src/components/MoreLink.tsx`、web 更多 `apps/web/src/components/common/view-more-link.tsx`、小程序更多/返回箭头复用 `apps/miniapp-taro/src/components/LineIcon/icons.ts` 素材、共享输入框 `packages/app/src/components/TextField.tsx`。web 返回键唯一实现 = `GlobalTopBar.tsx` 的 `TopBarBackButton`(守门 46 拦私接 `router.back()`)。
- 箭头必须矢量图标,禁止字符 `› » → ‹ ←` 当图标(GA1)、「返回」两字当返回箭头(GA4)、混写(GA5)、双返回(GA6 原生导航栏)、导航锚点内字形+带宾语文案(GA8)。豁免通道:`glyph-arrow-exempt` / `back-label-exempt` / `nav-chrome-exempt`(各带原因、互不串门、进守门 108 存活期表)。守门:`check-glyph-arrow-icon.mjs`(102)。
### 其他 UI 硬规则(强制)
- **分类菜单单一源头(强制,2026-12-09 唯一呈现定案)**:RN/共享端全部分类菜单唯一组件 = `packages/app/src/components/category/CategoryMenu.tsx`,唯一呈现 = 收起触发按钮(恒高 32/control 圆角/field 描边/常驻回显当前类+计数+chevron,已激活取 stroke-selected 描边)+ 锚定换行网格面板(选中 chip 走 brand.cta+ctaForeground 黑白反转)。无 variant/wrap/pinned/横滑 任何第二形态;各屏禁手写分类 chip/胶囊/下拉。自检脚本 `scripts/check-category-menu-single.mjs`(S1 旧文件不回潮 / S2 旧标识符零残留 / S3 条目核心单消费方 / S4 禁横滑回潮;守护调度注册随本行同批入库,编号 341)。
- **空态唯一出口(2026-12-15 立)**:Web `apps/web/src/components/common/Empty.tsx` ↔ RN `packages/app/src/components/ScreenStates.tsx` 的 `EmptyState`,两端共用 `@ihui/shared/ui/empty-state-spec` 几何档(图标砖 64×64 + 2xl 圆角 + 图标 32 + 纵向 gap 12 + 上下 padding 32;标题 title 16/500、描述 body 14;动作间距 8)。屏内禁再手写整套「暂无…」空态(图标砖/标题/描述各写一遍);表格单元格/列表行内的紧凑文案用 RN `EmptyState bare` 档(或端内 `Empty` 的 bare 参数),不画图标砖。**RN 唯一实现是 ScreenStates.EmptyState,不得在 ui-native 另建第二套**(2026-12-15 实测:曾误建 ui-native/empty-state.tsx,当日收回删除)。判据 = `scripts/check-cross-end-spec-coverage.mjs` 的 `empty-state` 原子(`--strict` 要求两端消费、`--ratchet` 要求覆盖率不跌,基线 `scripts/data/cross-end-spec-baseline.json` 现 11/11)。
- **错误态同一份几何(2026-12-15 立)**:错误态不另立规格,复用空态几何。RN 唯一实现 = `packages/app/src/components/ScreenStates.tsx` 的 `ErrorState`(复用 `stateWrap`/`stateGlyphCircle`/`stateTitle`);Web 唯一实现 = `apps/web/src/components/common/ErrorState.tsx`(消费 `@ihui/shared/ui/empty-state-spec`,两档:整屏档 = 图标砖+标题+说明+实底重试,`dense` = 卡片内紧凑档,与既有 `OverviewError` 同形——后者已改为本件的薄壳,4 个调用点零改动)。**行内提示条不是错误态出口**:失败提示条仍走 `AiAlert`/`Alert`(带 AI 诊断),整屏/卡片占位才走 `ErrorState`,两者不得互相顶替。页面里禁再手写「图标 + 文案 + 重试」三件套(`models/usage`、`models/trajectory` 的本地 `ErrorState` 已收编)。
- **手搓空态零容忍(2026-12-15 立,门 344 R31)**:RN 三根面(`apps/mobile-rn/src`、`packages/app/src`、`packages/ui-native/src`)禁再自绘空态样式键(`emptyText`/`emptyWrap`/`emptyItem`/`emptyBox`/`emptyTip`/`emptyContainer`/`emptyStateText`/`emptyStateWrap` 后跟 `{` 即判),一律走 `ScreenStates.EmptyState` 三档:完整档(图标砖 + 标题 + 描述 + `actionLabel`)、`dense` 档(44 图标 + 13 标题)、`bare` 档(单行文案,`bareSize`/`barePadding` 受控枚举)。判据 = `scripts/check-rn-ui-single-source.mjs` 的 **R31**(`--staged` 判索引面、默认 HEAD、`--worktree` 仅人工;`--self-test` 188 例);**存量 19 处已于当日全部清零、基线归 0**(R1–R31 当前全零容忍)。两类留痕例外:`empty-exempt: <原因>` 行内豁免(布局等高占位、营销文案块、空态内挂自定义按钮/`InlineAiAsk` 的特化布局);加载占位(`Loading` + 加载文案)与卡片内一行小提示(`emptyTitle`/`emptyDesc`)不是空态,命名须避开空态词族。
- **Web 空态/表单基座/重复函数体的判据脚本(2026-12-16 补点名,门 89 R4 曾判"文档看不见")**:Web 空态唯一出口由 `scripts/check-web-empty-state-single-source.mjs` 判,Web 表单控件基座由 `scripts/check-web-form-controls-single-source.mjs` 判,重复函数体由 `scripts/scan-duplicate-bodies.mjs` 扫;三枚都已在权威接线点登记,本段把人话用途补进文档 —— 缺了这段,后来者会再造第二套同名判据。
- **骨架屏同一份几何(2026-12-15 立)**:加载占位共用 `@ihui/shared/ui/skeleton-spec`。Web 唯一实现 = `apps/web/src/components/ui/skeleton.tsx`(`PulseLine` = `animate-pulse rounded-md bg-muted`);RN 唯一实现 = `packages/app/src/components/ScreenStates.tsx` 的 `ScreenSkeleton`(`Shimmer` 呼吸透明度 0.55↔1)。**底色一律 `muted` 档**——Web `--color-muted` 与 RN `surface.muted` 同值(#EBEBEB 亮 / #262626 暗),**禁再用 `text.secondary` 叠低透明度**(旧写法骨架块明显偏深,两端不同色,2026-12-15 已改)。list 档几何(头像 40、行距 12、行内 gap 8、主行 16、次行 12)两端同值;`table-row`/`stat`(后台表格)与 `grid`(图片网格)属平台合理差异,不在射程内。骨架块圆角取 `SKELETON_RADIUS_TIER`(md)。
- **图标实绘尺寸单一档(2026-12-15 立)**:`<Icon size={…}>` 只取 `packages/design-tokens/src/typography.ts` 的 `ICON_SIZES` 八档 —— `xs 12 / sm 14 / md 16 / lg 18 / xl 20 / 2xl 24 / 3xl 28 / 4xl 32`,与 Web 的 `h-3`/`h-3.5`/`h-4`/`h-5`/`h-6`/`h-8` 一一对应。**禁再造中间值**(12/13/14/15/16 五种挤在一起肉眼难辨,却是同一屏「图标大小不一」的直接来源):13→14、15→16 已全量归一(169 处 / 54 文件)。与 `GLYPH_BOX_SIZES` 不是同一件事 —— 那个是「Text 里撑盒的字号」,不许互相套用。新增图标只从八档里挑,需要密集工具栏就用 `lg 18` 或 `sm 14`。
- **RN 容器底色分层(强制,2026-12-10 立)**:四层契约——L0 页底只由导航器画 `surface.bg`、页面根容器也只许 `surface.bg`/`transparent`/不写底色(全屏黑底 `gray.black`/`surface.dark` 与遮罩层 `overlay.*` 放行;页底取自局部变量写 `page-bg-exempt: <原因>`);L1 **区域容器不铺色(透明)**,靠间距/描边分区;**大块区域容器禁铺 `surface.muted`/`surface.inputBg`**(该令牌亮档比卡片暗、暗档比卡片亮,两主题语义相反;工具栏槽/图位占位确需保留时行内写 `region-bg-exempt: <原因>`);L2 卡片/面板/弹层用 `surface.card`(暗色 #1A1A1A 才比页底 #242424 深),小块标签/头像底用 `surface.muted`;**禁 `surface.light` 作容器底**(该令牌是「品牌底上的对比白字」,深色下 #262626 与页底只差 2 阶 ⇒ 卡片融进背景;控件确需抬起如滑块/旋钮/悬浮钮,行内写 `surface-light-exempt: <原因>`);L3 输入框族(枚举表 + `input`/`textarea`/`field` 后缀兜底,四件套形状=高度+描边+内边距+字号)一律 `surface.inputBg`(写 `bg`/`muted`/`card` 在暗档更暗或与卡片糊在一起、两主题反语义 ⇒ R5 拦)。**`position:'absolute'` 的浮层(压在图片/地图/画布上的按钮)不在 R1 射程内**——浮层两态都要实底才读得出,用页底色会糊进底图。**卡片表面唯一出口(2026-12-15 立)**:`packages/ui-native/src/card-appearance.ts` 的 `cardSurface(tk)`(卡底 + 卡片圆角,不画描边)与 `cardSurfaceRaised(tk, tone)`(加一层中性描边,`tone` 取 `default`/`subtle`),三根面 295 个文件已收编;屏内禁再手写「`surface.card` + 卡片圆角 + 描边」三件套,图片样式块除外(`ImageStyle` 不吃 `ViewStyle` 展开,保留字面写法)。**徽标几何与文字唯一档(2026-12-15 立)**:`packages/ui-native/src/badge-appearance.ts` 的 `badgeBox`(横内距 `rnSpacing.sm`/纵内距 2/chip 圆角/`flex-start`)与 `badgeTextStyle`(caption 11 + medium)是全项目徽标盒形与徽标字形的唯一来源,三根面 124 文件 / 143 个徽标块 + 35 文件 / 40 个徽标文字块已收编;颜色语义仍按业务取 `tokens.*.light` 等,**禁再手写徽标的横纵内距、圆角、字号、字重四件套**;方形计数角标(有固定宽高)不在射程内。**搜索框唯一出口(2026-12-15 立)**:`packages/app/src/components/SearchInput.tsx` 是全项目搜索框的唯一实现(40 高 / control 圆角 / `stroke.default` 描边 / 内置放大镜+清除+语音切换 / 聚焦走 `useWrapFocus`);能力位 `inputRef`(打开弹层即聚焦)、`testID`、`onSearchIconPress`(放大镜兼作提交入口)、`trailingSlot`(语音/图片等业务尾随按钮)、`containerStyle`(外距覆盖)。三根面 33 处手搓搜索井已全部收编,`placeholder` 带「搜索/search」语义的 `TextField`/`TextInput` 归零;屏内禁再自建第二套搜索壳(高度/描边/图标/清除各写一遍),语义不是搜索的表单字段(带 label 的多行输入等)行内写 `search-exempt: <原因>`。守门 = 门 344 第 **R27** 档(blocking,基线 0 ⇒ 新增即红)。守门 `scripts/check-rn-surface-layers.mjs`(342,R1–R7 全 blocking;**R6** 区域/行容器禁铺 `surface.bg`(只该透明或 `surface.card`)、**R7** 描边旧族 `border.light`/`border.medium` 零容忍;判据与扫描面以该脚本头注现值为准,`--self-test` 50 例)。
- **RN 端 UI 单源(强制,2026-12-11 立,2026-12-12 接进全量档)**:RN 三根面(`apps/mobile-rn/src` / `packages/app/src` / `packages/ui-native/src`)里「同一件事的第二条出口」共**三十档**(R1-R30,2026-12-15 新增 R27 手搓搜索框 / R28 SearchInput 缺 colorScheme / R29 手搓字号 / R30 Button label 无色),存量**全部归零**、现为零容忍 —— **逐条点名与行内豁免名的唯一清单 = `scripts/check-rn-ui-single-source.mjs` 的 RULES 表与头注**(README 那一段已滞后于 R27+,本文件不再抄第二份枚举,§6 单一真相源)。写 RN 代码前先查 `@ihui/ui-native` 与 `@ihui/shared` 是否已有出口,端内禁止再搓一套。守门 `scripts/check-rn-ui-single-source.mjs`(派发 id **344**,blocking;`--staged` 判索引面、否则判 **HEAD 面**、`--worktree` 仅人工),基线 `scripts/data/rn-ui-single-source-baseline.json` 各档为 0 ⇒ 任何新增即红;自检 `--self-test`;应急 `HUSKY_SKIP_RN_UI_SINGLE_SOURCE=1`(须在提交信息写定向说明)。
- **液态玻璃零残留(强制,2026-12-14 李总定案)**:本项目彻底不用液态玻璃、一律纯色。产品面(`apps/web` 含 `public` 静态页 / `packages/{ui-react,ui-native,app,shared}/src` / `apps/mobile-rn` / `apps/miniapp-taro`)禁止出现 `backdrop-blur*` 工具类、`backdrop-filter` / `backdropFilter` 声明、`<BlurView` 调用与 `from 'expo-blur'` 导入;守门 `apps/web/src/app-tests/no-glass-implementation.test.ts`(扫描面与豁免口径以该文件头注现值为准,违例点名到文件行)。**豁免只三类**:注释行、测试断言、元素自身的 `filter: blur()` 入场动画/装饰光斑与 SVG `feGaussianBlur`(不透出背后内容,不是玻璃)。`.ihui/skills/**` 技能资产(架构图渲染器)与 `apps/desktop/scripts/lib/strip-glass-css.mjs`(负责剥离玻璃的工具)不在射程内。
- **禁止分割线**:`<hr>`/`divide-*`/单边 `border-t/b/l/r` 当纯分隔线一律禁止,用 `space-y-*`/背景对比替代;结构性边框(容器边框收口、引用块左边框、IDE diff)允许;低透明度单边边框由 `check-no-divider.mjs` WARN;菜单内分隔组件(Radix Separator / DropdownMenuSeparator / ContextMenuSeparator / divider:true)同属禁止,用 DropdownMenu.Label 分组 + 间距替代;带 aria-orientation/指针交互的 role=separator 拖拽手柄为结构性允许项。
- **禁止渐变遮罩**:mask-image/linear-gradient 边缘淡出禁止(`check-no-mask-image.mjs`),用显式 UI 元素替代。
- **禁用原生提示窗**:`title`/`alert()`/`confirm()`/`prompt()` 禁止,用项目 `Tooltip`(`check-no-native-dialog.mjs`)。
- **图标一律图标库**:web `lucide-react`、RN `lucide-react-native`、小程序 `static/images/icons/` lucide 风格 SVG(`node scripts/gen-taro-lucide-icons.mjs <name>` 生成);禁止 emoji 充当 UI 图标(`check-no-emoji-icons.mjs`);**品牌/平台图标必须官方真实图标**(favicon 直取 → Google s2 → favicon.im → 官方 CDN,人工目检;`publish-icons/` 与 footer mono 剪影两套素材禁止混用;`.ico` 仅为兜底)。
- **常驻开关图标画状态、不画动作(强制,2026-11-21 立)**:带 `aria-pressed`(或 `data-state on|off`)的按钮,真值态必须画「开启态」图标;`pinned ? <PinOff/> : <Pin/>` 会让"已开启+高亮"读成未开启(用户实报"桌面端置顶按钮正好相反",功能链路没错、错在图标语义)。置顶族统一用 `apps/web/src/components/common/pin-toggle-icon.tsx` 的 `<PinToggleIcon pressed={…}/>`;一次性菜单项(role=menuitem,带文字)与展开/收起控件(aria-expanded)仍用动作图标;关闭态族(VolumeX / MicOff / VideoOff / Unlock)本身即状态,不在此列。守门 `check-toggle-icon-semantics.mjs`(--staged,blocking)。
- **圆角容器内 absolute 子元素避让**:父 `rounded-xl`+`overflow-hidden` 时贴边子元素禁 `h-full/w-full`,用 `top-<radius> bottom-<radius>` 映射(lg→2/xl→3/2xl→4)。
- **浮动弹层内边距四档**:内容面板 `p-3`、菜单列表 `p-1`、轻提示 `px-2 py-1`、复合面板外层零 padding 行级自带;禁止自创中间值,同族组件必须同档。
- **状态栏避让单一源头(97)**:唯一注入点 `apps/mobile-rn/App.tsx` 的 `<SafeAreaView edges={['top']}>`;`packages/app` 不碰顶距;禁 `StatusBar.currentHeight`/`statusBarHeight` 取值与 24..60 魔法顶距;豁免 `statusbar-exempt: <原因>`。守门 `check-statusbar-single-source.mjs`。
- **聚焦反馈(门 212)**:描边的输入/选择控件必须有聚焦反馈,三端各自书写语言全覆盖,证据窗 = 元素自己的属性区;存量按该文件 HEAD 自身棘轮只报数;RN `focusedStyle` 禁几何键。
- **侧边栏可见性三层分治(2026-10-20)**:`adminOnly`/`permission` 判**能不能看**(越权 = 权限漏洞,须与后端对齐);`advancedOnly` 判**要不要给普通人看**(纯降噪,不是鉴权);三者禁止合并成一个字段。`filterNavItemsByRole` + `filterNavItemsByTier` 两层由 `apps/web/src/components/sidebar/use-nav-visibility.ts` 的 `useNavVisibilityFilter` 单点组合,Sidebar 与 `components/layout/DomainHub.tsx` 共用该出口,禁止自行抄过滤;分档状态唯一真相源 `apps/web/src/stores/nav-visibility.ts`(`ALL_NAV_TIERS` + `hiddenTiers`),落 `user_preferences.group='preferences'` 的 `navTiers`,复用通用端点、不新开路由/不加迁移;改名 tier 须同改类型 `NavAdvancedTier` + `ALL_NAV_TIERS` + 设置页卡片;子项继承父项档位,父项要保留时只能逐子项标注;计数由 `__tests__/nav-tier-visibility.test.ts` 实跑钉住(数字现读)。
### 跨端样式同步铁律(强制)
- **一键级联入口(2026-11-04)**:改完任一端先跑 `pnpm sync:cross-end`(只读预演),`sync:cross-end:apply` 才落盘;按依赖序跑完派生→落档→造页→重建→校验(段数看 `STAGES`,文档不写死),含 `gen-ui-mirror` 小程序 spec 派生与 web↔RN 屏覆盖/props/措辞三把功能尺。本层零判据,只派发既有器物。
- web 与 miniapp-taro 视觉必须完全一致(除平台独占差异);**任何一端改样式必须同步另一端,这是交付门槛**。小程序与 RN 必须长成同一张脸:一份平台无关组件源 + 平台 adapter,禁止两端各写一份靠对账追平;对账门 `check-cross-end-ui-parity.mjs`(128,blocking,棘轮基线 `cross-end-ui-parity-baseline.json`,含圆角 RD 维与 web 腿 WD 维,差异必须显式登记 waivers,静默不同形与为消红补数字都违规)。
- **单一色值源** `packages/design-tokens/src/styles/tokens.css`;各端副本(`app.css` 受管块、`mobile-rn/global.css`、`rn-tokens.ts`、`@theme` 注册区、theme.json/THEME_CHROME)一律**派生态**:原位写回、幂等、禁止手改,由 `scripts/lib/design-token-blocks.mjs` 唯一取源 + `sync-miniapp-tokens.mjs`/`sync-miniapp-chrome.mjs` 等派生,挂 `TOKEN_SYNC_TARGETS` 自动写回;守门 36(`check-miniapp-tokens-sync.mjs`)核 `:root/.dark/@theme` 三面。改 token 只改源头 + 跑 sync。新增跨端档位顺序:tokens.css → sync → 门复核。
- 主题系统:miniapp 路由页顶层 `<ThemeRoot>`;切主题必须 `setThemePreference`(同步原生导航栏/tabBar);RN `dark:` 类依赖 `color-scheme-sync.ts` 落 store,不得混用两套色源;禁止深色科技风回潮与同名工具类冲突。守门 `check-miniapp-taro-style-parity.mjs`、`check-cross-end-tokens.mjs`(93)。
- Tailwind 版本事实(现读为准):miniapp 实跑 v4(vendored by weapp-tailwindcss),`/alpha` 在 v4 原生、v3 端(mobile-rn/NativeWind)靠 `tailwind-alpha-plugin.js`(新颜色档必须同笔进插件);v3 端裸 rpx 任意值必须 `text-[length:28rpx]`(守门 93 R7)。判"到端生效"看 `check-miniapp-css-landing.mjs`(先认 C5/C6 构建档位再说百分比)。
## 5. 后端约束
- Drizzle ORM 0.38 + postgres-js;Zod 校验请求参数;复用 `packages/auth` 的 authenticate;admin 路由 preHandler 统一校验(roleId ≥ 1);幂等用 `onConflictDoNothing`;slug 自动生成;API 响应统一 `{ code, message, data }`。
- **鉴权面公开化必须显式列举(强制)**:禁止兜底正则放行参数路由(会连静态子路由一起放行,fail-open 崩 500);显式白名单列路径;新增 `/agents/<静态段>` GET 必须同步登记 `AGENTS_PROTECTED_STATIC_SEGMENTS`;游客数据 handler 自证 `status=published` + 脱敏;改鉴权面前全仓 grep 调用方。对外能力白名单对账:`check-public-exposure-list.mjs`(X1 精确 location/X2 站点壳与 docker 壳同批/X3 资格/X4 剥身份头/X7 handler 真解析身份;刻意不接提交链,接了镜像 T6 就红)。
- **模型市场目录是唯一允许匿名的 LLM 端面(强制,2026-12-15 立)**:`GET /api/llm/models` 只在 `apps/ai-service/app/core/jwt_auth.py` 的 `_ALWAYS_PUBLIC` 里按**精确路径**放行,禁写 `/api/llm/` 前缀 —— 同前缀下 `llm/complete`、`llm/verify-key`、`llm/models/sync` 必须继续鉴权。匿名可读的代价由**目录侧 fail-closed 过滤**承担:`list_models` 只有明确查到 `is_system_admin=true` 才下发受限模型,其余(含 `system-worker` 与查询异常)一律按普通用户过滤;改这段必须跑 `apps/api/src/plugins/__tests__/public-paths.test.ts`,并核对「匿名条数 == 普通用户条数、受限泄露 0」。目录快照缓存 30s(`_catalog_snapshot`)只存**身份无关的全量目录**,过滤必须发生在缓存之后,禁止把过滤结果写回缓存。api 侧同批在 `AUTH_PUBLIC_PREFIX_PATHS` 与 `TENANT_BYPASS_PREFIX_PATHS` 各登记精确条目(浏览器从不发 `X-Tenant-Id`,严格模式会 401)。前端免费判据唯一源 = `apps/web/app/(main)/models/helpers/models-format.ts` 的 `isFreeModel`:未上中转站看官方价,上了中转站看**用户实付价**(`relayEffectiveInputPricePer1k`),按张/按秒看单位价,按次/动态成本一律不判免费;统计卡、工具栏「N 个免费」、`free` 快筛三处都调它,禁止各写一份。探活 `/llm/providers/health` 是主动预检(会真打上游),**保持需登录**,前端 `enabled: isAuthenticated`,8s 预算 = 主 5s + 降级 3s(`PROVIDERS_HEALTH_*` 派生,禁硬编码 8000),超预算显示「未探测」而非「不可用」。
- **认证不等于授权(强制)**:归属型记录的入口,令牌主体必须由承载层显式入参传入,不得丢弃、不得从被操作记录反推、不得信客户端自报;身份不得住客户端可整写字段;越权用例必须断言"副作用没发生"并成对留正向对照。出口 `require_request_user_id` / `IDENTITY_METADATA_KEYS` 单源。
- **测试隔离铁律(强制)**:测试一律禁止连生产库(PG 8810/Redis 8811);共享连接池必须 monkeypatch;跑两次 + 行数不变才算通过。
## 5b. `.git` 存续治理(强制)
- **嵌套 ref 存续**:`git update-ref` 对 depth ≥2 嵌套命名空间静默假成功;对齐 `origin/main` 唯一正解 = `git fetch origin main` → `node scripts/git-refs-heal.mjs`(FETCH_HEAD 权威值固化 packed-refs);禁止手工 update-ref/松散直写 origin/main;禁止 `HUSKY_SKIP_COMMIT_LOSS_CHECK=1` 绕 30a。远端 stale 分支出路 = `git-refs-heal.mjs --refresh-remote`(fetch --prune 连期望清单一起摘)。
- **worktree/索引自愈**(`heal-worktree-tracked.mjs`,挂 guardian tick):①恢复被外部删除的跟踪文件(索引==HEAD ∧ HEAD 存在)——**先问删除意图账**:该路径最新一条留痕若仍是 `report-only`(摘标未超 TTL,默认 2h,`IHUI_STAGED_INTENT_TTL_HOURS`)则只报数不代裁;超 TTL 而归属会话已不在 ⇒ 回盘并把逐字路径清单写回同一本账;②对齐幻影漂移(索引==HEAD ∧ 工作区==某祖先版本);③刷新落后索引(逐路径 update-index,绝不全局 reset);**MERGE_HEAD 在 ⇒ 各写索引层整轮让路**。
- **恢复源增量刷新**:`git-backup-refresh.mjs` 由 guardian 每轮先 `--check` 再增量刷——**关键自愈层不得挂在会自己消失的计划任务上**(兜底可以,唯一挂点不行)。
- **派生进程纪律**:`spawn/exec` 一律 `windowsHide: true`(机器级默认钩子 `install-console-window-hook.mjs --apply`,换机必跑;不得因钩子省略逐点参数);**派生 git 必须显式 stdio**(§12g);`NODE_OPTIONS` 钩子文件必须 `.mjs` 且放仓库外。禁弹窗排查先查 `HKCU\Console\%%Startup` 委托键。
## 5c. 溯源水印与生成产物(强制)
- 三层水印(`scripts/watermark.mjs`):L1 可见横幅、L2 横幅内零宽载荷、L3 文件末独立不可见行。载荷必须**可解码且等于 `WATERMARK_TEXT`**;五态:完好/残迹/载荷损坏/仅隐写/未覆盖,后四者 `watermark.mjs verify` 与 `check-watermark-coverage.mjs` 均 exit 1。
<!-- 2026-11-04 门207清偿第2批:重复副本与历史 marker 见 .ihui-agent/archive/AGENTS_trim-2026-11-04*.md -->
- 新建源文件必跑 `node scripts/watermark.mjs inject <file>`;门禁自愈式(检出缺口自动 clean+inject 回写并 git add;单次缺口 >200 拒绝自动回写;CI 用 `verify` 严格判定);生成器 writeFileSync 后必须紧随注入(用 `process.execPath` + 绝对路径)。
- **禁止对含载荷文件做文本级批量改写**(reflow/正则替换/sed -i/编码往返会毁零宽链);需批量改先 clean → 改 → inject;注入幂等。
- **上游工具生成物不进水印覆盖面**(唯一出口 `scripts/data/watermark-tool-generated.json` + 判据 `scripts/lib/tool-generated-roots.mjs`,2026-10-16 立):免的是"必须带载荷"这一项,**不免前提** —— 三条缺一不生效:① 路径落在登记 root 前缀内(逐字节比);② 该文件在**被审面**上自述为工具产物(命中 markerRegex);③ `expires` 未到期。不自述 ⇒ 回到覆盖面按缺载荷判红;台账形状坏 ⇒ 水印层拒绝判定(既不冒绿也不冒红,与第三方台账同一条判序)。接线点在 `watermark.mjs` 的 `scanCoverage` 且**必须在 total++ 之前**,`list-uncovered` / `check-watermark-coverage` / CI 那一步自动继承。这一档不是行内豁免族,**不进守门 108 的族表**,存活期逐条写在台账里。
## 5d. 模型密钥引导与 `.env` 回填(强制)
- 密钥不入仓、不入聊天记录。权威来源 = 网盘同步目录 `密钥/模型/`(每厂商一个 txt);盘符不写死,统一走 `scripts/lib/key-dir.mjs`(F→D→E→G→C 取存在者;非 node 调用方走 `node scripts/secret-path.mjs <子目录> <文件名>`,stdout 恒为路径绝不含凭据;候选序解析器必须同时提供「出处」出口 `resolveKeyDirDetailed()`),env `IHUI_MODEL_KEY_DIR` 可覆盖。
- 回填:`node scripts/env-backfill-model-keys.mjs --verify` 巡检 → `--verify --apply` 写盘;只写空值键、绝不覆盖;apply 前自动备份;输出恒脱敏 `前6***后2 (len=N)`;判读只有「鉴权通过」算有效,网络不可达 ≠ key 无效;换机后 ai-service 静默降级首选跑本脚本。node stdout 的中文路径会被 GBK 码页吃掉——凡"读回来继续用"的值,调 node 前 `[Console]::OutputEncoding = UTF8` 并 finally 还原。
## 5e. 运维到人通知 = 邮件单通道(强制)
- 告警/运维到人只有邮件一条通道,第三方推送腿已整体摘除;配额只按身份去重(默认 4h),**禁止自设每日总量上限**(撞顶 = 静默丢投递)。发信一律经 `apps/api/scripts/notify-deploy-failure.ts`(版式唯一源 `email-templates.ts`,守门 81 硬拦自拼 SMTP);多行中文正文走 `--message-file`(无 BOM UTF-8);调用方不得传 `--env-file`。
- **告警"可整改性"准入(5e-1)**:判据挂到人通道前必须回答"红了收信人能做什么"——能整改给可执行下一步;不能整改但合法进白名单写明理由;判据本身有问题就拆/撤。同一故障按稳定语义身份去重(dedupKey = 类别+计数,不按会抖动的明细清单)。
- **删除类运维动作不得推回用户(5e-2)**:"需要你手动跑 X"禁止对用户说;agent 自己查端口/进程、自己清、自己验证、只汇报结果。唯一例外 = 需用户职权的动作。大批量删除正解 = `robocopy /MIR` 镜像空目录(独立进程,不经 node fs 守卫;exit 2=成功);深路径先 rename 到短路径再删;Git Bash 传参会吞 `/MIR` 必须走 PowerShell。递归删除前核验三件事:已摘登记面/无进程持有/无未入库工作。失败必须响(UNDELIVERED 标记 + 下次成功自动清)。
- 通道"可用"必须被量到,不能靠"没人记下失败";改通道改完必须重启对应服务;判断"执行的是哪份文件"按 `nssm get <svc> AppParameters` 实际路径,不按 `git ls-files`(`deploy/prod-bundle/` 运行副本可与入库源不同,影子对账由 `check-prod-bundle-shadow.mjs` 判逐字节等值)。
- **发信量必须量得到,而且量的必须是"身份"(5e-3,2026-10-18 立)**:每一次投递尝试(成功**与**失败)都由发信层追写 `.ihui-agent/state/mail-send-ledger.jsonl`(ASCII 键 + ISO 时刻,身份只存 fp 前缀,收件人只存脱敏形态),量算仪 `alert-volume-report.mjs` 的"①b 发信面之二"按 `(producer, fp)` 数 24h 封数、同身份 60 分钟内 ≥2 封即点名风暴。同一天立守门 224(`check-alert-identity-volatility.mjs`)从源头拦"把 sha/时刻/原始计数/异常原文写进去重身份";量与拦必须同批,只装一边都算没修(只拦 ⇒ 下一种抖动没人识;只量 ⇒ 看见了还是照寄)。取不到台账一律落 `null`/未判定,**不得用 0 冒充"没寄过"**。
- **出口台账三条实测边界(2026-10-19)**:① 行身份 = `schema 2` 的 `source + alertId + subject`;未给 `--alert-id` 的调用退到"折过数字的标题"分桶,git-guardian 已传真身份(`buildGuardMailArgv` 的 `--alert-id`)。② CI 寄的信在本机无账。③ 人读档"去重压住 N 轮"只算**出口** `--alert-id` 窗口压住的轮数,各生产者自压的轮次走不到出口。三处边界登记在 `scripts/data/alert-mail-faces.json` 的 `note`/`gapReason`。
## 5f. 本机构建环境与运维硬事实(强制)
- **本节全文已按门 207 体积清偿整区移入 `docs/AGENTS_ops-facts.md`(2026-12-11,逐字保留、约束效力不变)**;
  内含:pnpm 安装唯一入口与 storeDir、pnpm junction 兜底补丁、Rust/MSVC 注入、chcp 65001、
  `--dev` 中断语义、未签名打包豁免、npm 发布不启 2FA、隧道腿哨兵、tmp 体积哨兵、ProxyCommand 正斜杠、
  回收站被沙箱灌爆的治理与 `C:\DevEnv\clean-run.ps1`。动手改这些链路前**先读该文件**,不得凭记忆操作。
## 6. 验证命令
```bash
pnpm turbo build typecheck lint test          # 全量验证(必须全绿)
pnpm turbo typecheck --filter=@ihui/api   # 后端(必须走 turbo 形态:裸 --filter 绕过依赖图,dist 陈旧报假红)
pnpm turbo typecheck --filter=@ihui/web   # 前端(同上,"^build" 先重建 @ihui/types 等上游 dist)
cd apps/ai-service && mypy app --ignore-missing-imports --strict   # Python 类型
pnpm check:pytest                             # Python 用例唯一入口(透传: pnpm check:pytest -- tests/test_x.py)
pnpm dev                                      # 启动所有服务(端口见 docs/port-management.md)
node scripts/guardian-runner.mjs --only=<id|script>   # 单门直跑的**唯一**入口:走派发层 ⇒ 带门体同代自检;直接 `node scripts/check-x.mjs` 只有 import 判面层的门才自检(存量 48 道见 scripts/data/gate-body-direct-run-allowlist.json,门 312 = check-gate-body-direct-run-coverage.mjs 只许收紧)
```
### 测试提速定稿(强制,禁止回退;2026-11-22 机主令「提速到极致且以后都要这么快」)
- 定稿档:web `fileParallelism=true` + `maxWorkers=8` + `test.deps.optimizer.web` 预打包 react/@testing-library(**必须挂在 `test.deps` 下,放顶层 `deps` 会被 vitest 忽略且 tsc 报 TS2769**);api `maxWorkers=16`。A/B 全表与否决理由(12 worker 超订、isolate=false 179 条污染、threads 破 TZ)逐条写在各自 `vitest.config.ts` 注释里,**改配置前先读那张表**。
- 实测(12C/20T,全量):web 30.7min→4.75min(931 文件全绿)、api 14.2min→5.5min(1866 文件/20203 用例全绿)、全仓 45min→**6m04s(32/32 全绿,最近一次读数;缓存命中 30/32 时只有 api+web 真跑)**。
- 想再快只有两条正路:`turbo run test` 的 inputs 命中缓存(未改动的包秒回,勿加 `--force`)、或减少断言外的固有开销(每文件起环境/重建模块图);**禁止**用 isolate=false、串行、threads、降预算换来速度。
- **远程缓存(已接,2026-11-22)**:团队 slug `ok502319984-4579s-projects` **不入库**(`.turbo/` 整目录属生成物,`git rm --cached` 实测被 pre-push 的生成物拦截打回)。本机承载:`%APPDATA%\turborepo\config.json` **只放 `teamSlug`**;凭据在**同目录的 `auth.json`**(由 `turbo login` 设备码流程产出,带 `refreshToken` 自动续期)——**不要把 `token` 快照抄进 `config.json`**,快照会过期且不会自愈(实测只放 teamSlug 时凭据照样可用:`• Remote caching enabled` + `FULL TURBO` 9.57s)。CI 承载在 `.github/workflows/smoke-new-modules.yml` 的 job 级 env(`TURBO_TEAM` 硬编码 + `TURBO_TOKEN: ${{ secrets.TURBO_TOKEN }}`;secret 未配时为空串 ⇒ turbo 自动打印 `Remote caching disabled` 退化为本地缓存,**不判红**)。**token 绝不入仓**。换机/新席位接入二选一:该机 `turbo login` 走设备码,或 CI 侧配好 secret。登录只有设备码一条路(Windows 非 TTY 下 `turbo link` / `login --manual` 一律 `IO error: not a terminal`,且 `--token` 参数不存在);外部浏览器窗口在 agent 看不见时用内置浏览器输码并点 Allow Access。
- **远程缓存实测(判据是"清本地缓存后仍命中")**:清空 `.turbo/cache`(195MB)后 `turbo run test --filter=@ihui/shared` 仍 `Cached: 4 cached` / `FULL TURBO` / 21–36s ⇒ 命中来自远端;冷跑一次后该包产物即驻留远端,任何机器与 CI 都能秒回。**"以后都快"指的是这条腿:稳态=缓存命中,不是冷跑。**
- **子进程类用例的 PATH 前提(当次实测,勿写死)**:`apps/api/tests/process-probe.test.ts` 与 `tests/workspace-sandbox-containment.test.ts` 要 spawn `cmd.exe` 与 `bash`/`cat`/`cp`。报 `spawn cmd.exe ENOENT` 或断言 `exitCode` 为 `null` 时,先核当次 PATH 是否含 `C:\Windows\System32` 与 `C:\Program Files\Git\{bin,usr\bin}` —— 实测缺这两段就是这两条红的唯一成因,补齐后复跑即绿;**不要改用例去迁就 PATH**。
## 7. 删除/重构安全规则(强制)
删除任何 git 对象(分支/stash/commit/文件)前必答三问:①承载什么功能?②有无等价实现?③无 ⇒ 不可删,先迁移/开发替代。禁止基于"路径不兼容""看起来是垃圾"擅自 drop;stash drop / branch -D 同样适用。
## 8. goal 模式工作流(强制)
- 目标条件硬门槛(单条 ≤4000 字符):核心任务 + 验证标准 + 约束边界 + 质量要求 + 异常处理,缺一拒绝启动。
- 运行时文件:`.ihui-agent/goal-runtime/STATE.md`(状态机 active/paused/achieved/blocked/budget_limited)+ `loop-run-log.md`(逐轮追加)。
- 7 步循环:目标解析 → 单轮执行 → 独立评估(禁模型自评 yes)→ 循环判定(连续 3 轮 no 无进展 ⇒ blocked)→ 最终交付校验 → 状态清除交还 → 摘要入 PROJECT_PLAN + 清理运行时文件。
- 红线:单目标 ≤20 轮;高危操作必须暂停等人工;严禁扩展需求;每轮完整承接上下文;连续 5 轮工具失败 ⇒ blocked。blocked/budget_limited 下**禁止** `git reset --hard`/`checkout .`/`clean -f`;必须在 PROJECT_PLAN 记录现场,回滚决策权归用户。**提交/推送/合并不属"高危操作"**:它们一律由 agent 自主执行(见 §12h 补条),不得借本条停手等批。
## 9. 多端同步开发强制规则(强制)
- 每个任务默认 8 端同步开发:"匹配连通好" = 代码同步 + 链路打通 + 验证齐绿;禁止只改一端交付、单端验证、分期交付。平台独占豁免须在 PROJECT_PLAN 显式标注。主 agent 用 §11 按端拆 subagent,跨端契约对齐不下放。
- **登录/SSO 链路跨端自动同步**:共享登录 UI 只覆盖 mobile-rn,miniapp 登录页独立实现,两端都要动;deep-link scheme:mobile-rn/desktop `ihui://sso/callback`、miniapp `ihui-miniapp://sso/callback`,新增 scheme 同步登记 `SSO_ALLOWED_DEEP_LINK_SCHEMES`;web OAuth 中转页 + `apps/web/app/sso/*` 出口页。
- 守门(warn):`check-multi-end-sync.mjs`(pre-commit 第 21 项)。
## 9b. 单分支开发强制规则(强制)
- 除 main 外禁止新建分支;普通功能/修复/重构/文档一律 main 直接 commit。豁免(逐条点名不静默):`/goal` 的 `goal/*` 临时分支(完成立即删)、48h 在飞窗口内的 PR 分支、**存量** linked worktree checkout 分支及其 origin 镜像(收敛期逐条点名;§12d 已停用新建,不再产生新的 worktree 分支)、镜像远端与幻影引用、stale 远程跟踪引用(出路 `--refresh-remote`)、**`backup/` 与 `ihui-backup/` 引用永不判红**。已合并分支本会话内删净;删未合并分支前必须 tag 备份(§22)。日常 `git fetch origin --prune`。守门:`check-single-branch.mjs`(41,blocking;在飞窗口 `IHUI_SINGLE_BRANCH_GRACE_HOURS`)。
## 10. 交付报告一致性硬约束(强制)
交付报告必须与实际产出一致:声称完成的每条给出验证证据(typecheck/test/守门末行现读),禁止"已完成"却没有对应 diff/测试;报告含后续建议与 P1-P5 优化项时不得与"无后续工作"互斥(判据见 `check-delivery-report-consistency.mjs`)。
## 11. 多 Subagent 并行开发强制规则(强制)
任务分配格式(强制字段):任务目标 / 受影响文件(绝对路径,只允许清单内)/ 禁止修改 / 验证命令(子任务完成后必须自行运行)/ 约束边界 / 交付物。**我方现状格(强制,G-830)**:派单前写明当前分支/HEAD、相关文件在飞状态、已有等价实现;前提自检声明"本格内容按当次实测填写"。门不得读自己(判"前提是否腐烂"的门扫被审面,不扫自己)。
## 12. 多会话并行操作同一仓库强制规则(强制)
- **§12 五条细则(五步法 / git 写锁 / stash 禁止 / 12i 私有索引 / 12j 后台任务台账)已按门 207 体积清偿整区逐字移入 `docs/AGENTS_multi-session.md`(2026-12-11)**;
- **stash 全面禁止**(多会话共享工作区 stash 会吞他人现场)。**跨会话现场隔离一律不得用 git worktree(2026-11-12 停用,机主定案:合并太麻烦)**:出路 = ① 等前席收尾再动同一批文件;② 走 §12i 私有索引通道(`isolated-git.mjs`)pathspec 级隔离——**只隔离暂存区、绝不新建检出**,无需后续合并。凡 `agent-worktree.mjs --create` / `worktree-isolate.mjs new` 一律拒绝创建(§12d)。
- **全工作树口径(强制)**:未提交结论须覆盖全部 worktree;唯一口径 `scripts/check-worktree-status.mjs`(门 281,提交口 `--gate`)。
<!-- 12j 后台任务生命周期已随其余四条一并移入 docs/AGENTS_multi-session.md(2026-12-11)。 -->
<!-- 2026-11-23 门207清偿:12i 两条细则移入 .ihui-agent/archive/AGENTS_trim-2026-11-23.md -->
- **12e 恒红门优先级(强制)**:与提交内容无关的红门唯一结局是人人 `--no-verify` 连带废掉全部守门——**修红不得顺手削判据**;存量未清时上 blocking = 恒红门;升档前置 = 存量归零。
- **12f 恒红门优先级(同日三道实测)**:同型。判据失效的表现永远是安静;凡"文档写了出路"必须实测真跑得通。
- **12g 派生 git 必须显式接管 stdio(2026-10-03 立,EBUSY 实测)**:本机任何派生 git 必须显式写 `stdio`(不写稳定 EBUSY;`shell:true` 经 cmd.exe 100% 复现;绝对路径不是豁免)。样板:`const stdio = opts.input === undefined ? ['ignore','pipe','pipe'] : ['pipe','pipe','pipe']`(带 input 必须 `['pipe','pipe','pipe']`)。判据门:`check-git-stdio-discipline.mjs`(193,括号配平取整个调用、只判属性名不判取值、禁行内豁免,豁免走具名台账)。反向门 `check-spawn-output-channel.mjs`(199):stdio 丢 stdout 又去读 ⇒ 结论恒 null,拦。任何"这行是否必要"的判断必须 ≥20 次成组对照,单次成功不构成"不需要"的证据。
<!-- 区乙 5 行移入 .ihui-agent/archive/AGENTS_trim-2026-11-20.md -->
- 2026-10-30 worktree 回收与 TEMP 清扫那一串补刀(①—④)属**已落地修复的取证叙述**,现判据住在 `scripts/lib/git-guardian-worktree-reap.mjs`、`scripts/scrub-temp-fixtures.mjs` 与各自镜像测试里;整区逐字在 `.ihui-agent/archive/AGENTS_trim-2026-11-04.md`。
- **12h-补:提交 / 推送 / 合并 = agent 自主强制动作(2026-10-30 机主令,凌驾本仓一切"等机主确认 / 待拍板 / 你看要不要"惯例)**:每轮工作收尾**必须**自行走完提交→推送→回读(`local == remote`),需要合并的一律由 agent 依证据自主裁决并执行;**禁止**以"等你决定要不要提交/推送/合并"停手,也**禁止**把"未提交"当作可交付状态。`git push` 仍走本仓既有自动腿(post-commit `git-push-guard.mjs` 自动推送并回读 + `git-push-converge.mjs` 核验),不手写 push。唯一例外 = 与提交内容无关的不可逆破坏面(`reset --hard` / 回滚 / 强推),仍按 §7 / §22 的备份与人工口径。
## 13. 文件修改持久化强制规则(强制)
写盘后必须 Read 验证修改生效,禁止只凭工具返回"成功"就声明完成(缓存/缓冲会让磁盘与预期不一致)。
## 14. Agent 自主验证强制规则(强制)
交付前必须自主运行验证命令(§6)并贴末行现读;禁止把"我写的应该没问题"当验证。
## 15. 工作区卫生强制规则(强制)
- 临时文件一律 `.ihui-agent/tmp/<任务名>/`(gitignored),任务完成清理;路径推导用 `$PSScriptRoot`/`import.meta.url`,禁硬编码绝对路径;ROOT 由脚本自身位置推导,禁 `process.cwd()` 定根(共享工作区 cwd 不可靠,守门 70 镜像 13/14 恒红同型)。
- **15b 项目外落点唯一制**:项目外落点只允许批准目录(`D:\DevEnv\{Temp,logs,backups,cache}` 等);临时夹具唯一落点 `scripts/lib/scratch-dir.mjs`(`mkScratch`/`rmScratch`,工作树同盘 `DevEnv/Temp/ihui-scratch`,**不得** `os.tmpdir()`(TEMP 可能钉 C 盘)、不得落仓库树内(git 夹具会向上逃逸到真仓));两把只读尺子 `check-scratch-root-no-nesting.mjs` / `check-fixture-tmpdir.mjs`。守门 `check-workspace-hygiene.mjs`;`check-temp-landing.mjs` 为配套只读对账工具(未接提交链)。
- **15c 工作树内禁止嵌套 git 仓**(守门 208 `check-no-nested-git.mjs`,blocking,`stagedTriggers: ['scripts/']` 把射程收到"能造出该状态的那一面";全量档一律跑):需要临时 git 仓的夹具一律走 `mkScratch()`。射程外只有一格:扫根直属一层的 `.worktrees/`;同名目录出现在更深位置照旧命中。〔补登@2026-10-20〕同一仓**已注册的** linked worktree 不再靠落点位置豁免,改由门按 `gitfile⇄admin 面双向核验`分流并逐条打印;故另设第二把载体 `scripts/data/no-nested-git-sites.jsonl`:每处一行、只记意图与归属/到期,**存续由门在判的那一刻现算**,失去命中只 ⚠ 不清红;旧 JSON 台账的语义与腐烂红一字未动(镜像 ⑨⑩ 钉住"未命中免不了任何东西、到期不免、坏行零免")。另 `entryBudget` 属只增不减覆盖面的加强档。
- **15d 盘根写入回归锁**(守门 213 `check-disk-root-write.mjs`,blocking,无 stagedTriggers=任何提交都跑):扫描仓库代码里“往磁盘根(D:/G:/C: 一级,即项目树与 DevEnv 之外)写文件/建目录”的模式,对**本次提交新增**的判红(差值棘轮,锚点 = 该文件 HEAD 自身 W1 数;存量只报数不判红,§12e 恒红门禁令)。与 15b 的**盘上**卫生 `check-disk-root-hygiene.mjs` 收窄集 = literal 首段 ∈ `{IHUI-AI, DevEnv}`(§15b 批准落点,精确匹配非前缀)不立 W1;已知合法生产者走豁免台账 `scripts/data/disk-root-write-exemptions.json`(`{file, reason, ticket, until}`,到期回队列重裁)。配套影子工具 `scripts/quarantine-disk-root-strays.mjs`。应急放行 `HUSKY_SKIP_DISK_ROOT_WRITE=1 git commit ...`(不推荐)。
## 16. Push 阶段跨 Agent 改动保护规则(强制)
push 前必须确认远端无并发会话新提交(`git-push-converge.mjs` 六态);非快进一律走 converge,禁止强推;commit 污染防护 = `.husky/commit-msg` 的 `check-commit-scope-consistency.mjs`(跳过 `HUSKY_SKIP_SCOPE_CHECK=1`)。
- **16b 推送协议**:只说「推送」时**第一动作固定为 `git push origin main`**,禁止先预判冲突去跑 merge/converge/读工具源码;仅当 push 以 non-fast-forward 失败才进入收敛,且收敛最多一轮 fetch→converge→重生成派生件(README 数字 `gen-doc-numbers --markdown`、`ui-routes` 钉)→再 push。收敛产物(合并树上的生成文件)用普通 `git add` + `git commit`,不再叠 safe-commit/AGENT_SCOPE。
- **16c 钩子装载位对账**:`core.hooksPath` 必须指向真实存在的钩子目录且 `pre-commit`/`post-commit` 齐备(守门 226 H3)。
## 17. UI 改动验证强制规则(强制)
UI 改动必须真机/真浏览器验证(截图或 e2e),禁止只凭代码审查声明"改好了";web 样式改动 commit message 带 `Verified-DOM:` trailer(`check-style-verification.mjs`,warn)。
- **17b e2e skip / 固定等待**:制度与台账见 §1 与 `apps/web/e2e/SKIP-WAIT-POLICY.md`;裸 skip 或无编号 skip 判失败;固定等待只用于不可观察的计时窗口并紧邻 `// WAIT-POLICY:TIMING-<id>`;守门 311 `check-e2e-skip-wait-policy.mjs`(blocking)。
## 18. 启动项目语义(强制)
"启动项目"= `pnpm dev` 全栈(web+api+ai-service);单端启动须显式说端名。`dev`/`dev:clean`/`dev:stable` 三条入口统一走启动器(拿锁在 spawn 前)。
- **常驻服务按需启停(2026-11-10 机主令)**:开发服务只在有人用时跑,收尾必须 `pnpm dev:safe:stop` 停掉;禁止开机自启常驻白占(IHUI-DevStack / IHUI-DevStackWatchdog / IHUI-ImageCDN-Watch 三任务已禁用;自启安装器与看门狗默认拒注/拒复活,判据单源 `scripts/lib/dev-stack-residency-policy.mjs`,仅 `IHUI_DEV_AUTOSTART_OWNER_ALLOW=1` 显式放行)。
## 19. i18n 约束规则(强制)
- 翻译文件语言纯度:zh-TW/ko 阻塞中文残留、ja warn(`scan-i18n-zh-residue.mjs`);en 破损检测 `check-i18n-broken-en.mjs`;parity `check-i18n-keys.mjs`(五语言键集对齐);**新增状态词必须同批补齐五语言**,禁止端内硬编码中文(`scan-hardcoded-zh.mjs` 70,基线棘轮)。
- **JSON 重复键禁止**:JSON.parse last-wins 静默遮蔽;同层重复键守门 `check-i18n-duplicate-namespaces.mjs`(2e-dupns,blocking)。
- parity 绿 ≠ 语种对:逐语种必查 CJK 三族互判 + 扫同名自套一层(`{"x":{"x":…}}`),这两型已由守门 133 `check-i18n-locale-content-language.mjs` 判(blocking,已装车)。
- **数据驱动键族不得"假称复用既有键"(强制,2026-11-22 立)**:侧栏/域入口这类把导航项抽成数据表的组件,渲染侧统一 `t(item.labelKey)` —— 键来自**数据表字符串**而不是 `t('字面量')`。旧 `check-i18n-keys.mjs` 只认字面量 + state 键流(`traceKeyFlow`),这一族整族在射程外:实测 `nav.hrGroup / nav.financeAi / nav.eduHubTitle / nav.contentHubTitle / nav.tradeHubTitle` 五枚原样画在侧栏按钮上,而四道既有防线全绿(parity 是五语言互比,一致地缺 ⇒ 恒绿;单测把 key 回显当契约;`check-nav-dead-links` 只解析 href)。守门 **2h-datakeys** `scripts/check-i18n-data-keys.mjs`(blocking,差额棘轮,基线 `scripts/data/i18n-data-keys-baseline.json`):字段族 + 字面量族 + 登记数据模块三档,支持 `--staged` / `--self-test` / `--update-baseline`;**新增数据驱动清单必须登记到 `scripts/data/i18n-data-key-namespaces.json`**,未登记的数据模块门判不到(数据表里没有 `t()` 调用,消费在渲染侧)。补键唯一器物 `node scripts/i18n-add-keys.mjs --keys <payload.json> [--apply]`(五语言齐备才落盘 + 写后**键数守恒**自证,防重名块 last-wins 遮蔽)。**禁止以"消息文件在 packages/i18n、本批无写权"为由宣称"复用既有键"** —— 键不存在,界面上就是裸键;运行期兜底 `apps/web/src/providers/i18n-provider.tsx` 的 `onError` 会把缺键第一次出现就打到控制台。
- **占位符族:值里有 `{var}` 而调用没给参数 = 裸键(强制,2026-11-23 立)**:next-intl 的 `MISSING_MESSAGE` 与 `INSUFFICIENT_PARAMS` 都**不抛错**,把整条键路径(`appearanceSettings.autoContrastHint`)原样画上屏 —— 与缺键同症状、不同成因,keys / parity / data-keys 三道门全在原地(parity 是五语言互比,一致地缺参数 ⇒ 恒绿)。守门 **2i-arity** `scripts/check-i18n-placeholder-arity.mjs`(blocking,差额棘轮,基线 `scripts/data/i18n-placeholder-arity-baseline.json`,判据单一源 `scripts/lib/i18n-placeholder-arity.mjs`):A 调用侧齐备(逐语言比实参与值里参数集)、B 五语言参数集一致、D 模板拼接键 `t(\`ns.${x}.k\`)` 棘轮(候选域只有运行时才知道,静态判不到,只拦新增)。`t.raw` 不参与判据(raw 不插值,花括号留给下游 `fillTemplate`);要让说明文本里的花括号原样显示也走 `t.raw`。**改词条必须五语言同批** —— 某语言多一个参数就是该语言下的裸键。运行期双保险 `apps/web/src/i18n/fallback.ts`:client(`i18n-provider.tsx`)与 server(`i18n/request.ts`)双侧挂 `getMessageFallback`,漏网时显示「文案暂不可用」而不是键名。**新增文案键一律数据表字面量键 + `t(item.key)` 字面量消费,禁新增模板拼接。**
## 20. 任务完成硬定义(强制)
6 条全满足才可声明"完成":①代码合入 main 并推送;②验证齐绿(typecheck/build/test);③守门全过;④结清行已按「完成即删」删除(回退档才翻勾);⑤交付报告带证据;⑥**后台任务清零**(`TaskOutput` 枚举 + `TaskStop` 逐项停 + `pnpm bg:close` + `pnpm bg:check` 绿,§12j)。commit 后忘记 push = 协作事故;5 道自动防线:post-commit 自动 push / push-state 跟踪 / converge 核验 / 任务完成定义 / 后台任务台账。工具失联按流程升级,不得静默放弃。
- **"完成"的字面判据 = 远端同步成功(强制,2026-10-30 立)**:上 5 条满足 ≠ 完成;**commit 不算、staged 绿不算、`origin` 与本地不一致不算**。声明"完成"前必须确认 `origin/<branch>` 与本地 `HEAD` 完全一致且推送已落地(核验 `node scripts/git-push-converge.mjs` 六态 = synced)。**禁止把瞬断 / TLS 错误 / 超时当借口提前宣告完成**——2026-10-30 曾误判 `origin` 不可达而过早收口,被用户纠正。遇推送失败:先重测连通性 → 循环 `fetch → converge → push` 直到 `origin` 与本地一致,或配自动化兜底重试,**不得口头宣称完成**(参照本仓 §20 收尾核验 + §22 推送协议)。
## 21. 功能开发同步更新 README 规则(强制)
触发:新增功能模块/API 路由/页面/端能力。强制动作:同 commit 更新 README(功能说明 + 使用方式 + 所属端),缺一视为交付事故;豁免:纯内部重构/修复。守门(warn):`check-readme-sync.mjs`、`check-readme-table-integrity.mjs`。
## 22. 防止 commit/push/merge 提交丢失硬性规则(强制)
- 任何丢 commit 风险操作(reset --hard/checkout ./clean/filter-branch/rebase)前:先备份(tag `backup/cleanup-<date>-<branch>` 本地+远端双留),再操作;**已合并分支删除同样先确认远端在**。
- 守门 30a `check-commit-loss-guard.mjs`(blocking):reflog 50 步 + 远端 tag 校验 + tag 可达性 + **悬空 commit 30 天窗维**(2026-10-11 立:近 30 天内新产生且无 `lost-commit/*` 备份的悬空 commit 阻塞,须先 `git tag lost-commit/<name> <hash>` 再 commit;超窗只报数 = §29 人工 GC 存量;时刻读不到 ⇒ 保守算窗内照拦;`--window-days 0` 回全量语义,`--strict` 问责存量)。tag 自动同步 + 全命名空间一致性校验:`sync-lost-commit-tags.mjs`(`--check` 比名字 + SHA,覆盖全部命名空间;仅本地/同名 SHA 分歧/备份族仅远端 ⇒ exit 1,非备份族仅远端只告警;本脚本不在提交链注册表,post-commit 只跑 `--auto-push`);永久档案 `docs/lost-commit-archive.md`。
- reset 丢失的 commit 永久记录于 tag;守门 100 `check-merge-addition-loss.mjs` 拦合并吞掉对侧独有新增(A1:P ∈ 某父 ∧ P ∉ 基底 ⇒ P 必须 ∈ 结果;默认只判未入 origin/main 的合并,增量台账判到一次);守门 168 `check-merge-deletion-resurrection.mjs` 拦本侧删除被合并写回(DR1/DR2;豁免 = 提交信息 `intentional-delete:` 或具名 allowlist)。归并修复出口 `scripts/union-converge.mjs`(集合运算:本侧整树 ∪ 对侧自改路径 ∪ 活文档行级 union;落地前零丢失自证;`--take-ours` 是声明式例外,必须逐条附两版取证)。
## 22b. staged-typecheck 闸门(2026-08-18 立)
全量 include + 错误过滤:暂存面 typecheck 必须全量 include(临时 tsconfig 摘 include = 假绿),错误按白名单过滤;退出码约定:0 成功 / 1 业务失败 / 2 脚本自身异常。守门集成 + 镜像 `check-staged-typecheck.test.mjs`;红线:禁止临时缩小 include 面消红。
## 22c. 镜像常量守门模式规范(2026-08-18 立)
- **三步根治**:①源脚本 export `__test__ = { 核心函数 }`;②镜像测试 `import { __test__ as X } from '../source.mjs'` 直接用生产判据;③守门 `check-staged-typecheck-mirror-sync.mjs` 三阶段检测 export/key/import 锚点。**禁止在测试里复制一份判据常量**(必然漂移;跨门判据 `check-test-judge-not-replicated.mjs` 191,warn,行内出口 `judge-replica-exempt`)。
- 通用形态锁:镜像测试还须断言"注册条目 blocking+skipEnv 成套(装车证明读 HEAD 面 runner)""未注册时头注不得自称已接线""全 runner id 不得重复(反查法)"。
## 22d. `isDirectRun` 模式规范:ESM 脚本"双形态"入口守护(2026-08-18 立)
`.mjs` 工具脚本需同时支持 CLI 直执行与被 import,顶层直接 `main().catch(...)` 会让测试 import 时触发主流程副作用。模板(底部顶层,export 之后):
```javascript
import { pathToFileURL } from 'node:url'
const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (isDirectRun) {
  main().catch((e) => {
    console.error(`❌ ${e?.message ?? e}\n${e?.stack ?? ''}`)
    process.exit(2)
  })
}
export const __test__ = {/* 暴露给测试的核心函数 */}
```
红线:`main()` 必须是 async/Promise;禁手拼 `'file:///' + process.argv[1]`(Windows 反斜杠永不匹配,必须 `pathToFileURL`);守卫放顶层不放 main 内部;`.cjs` 不适用(用 `require.main === module`)。跨门判据 `check-direct-run-guard.mjs`(194,blocking,差值棘轮,豁免只走具名台账 `scripts/data/direct-run-guard-exemptions.json`,无行内豁免)。
## 23. `.gitignore __*` 规则静默忽略 `__tests__/` 教训(强制)
`.gitignore` 的 `__*` 规则会静默吞 `__tests__/` 目录且 `git status` 完全不显示。硬规矩:项目内测试目录用 `tests/`;新建目录前 `git check-ignore -v <path>` 确认不被忽略;守门 `check-test-paths.mjs` 拦被吞的 `__tests__/`。同理警惕 `.cjs` 静默忽略(NODE_OPTIONS 钩子必须 `.mjs`)。
## 24. 新增功能决策口径(2026-10-23 机主强制令修订,原"须用户确认"流程作废)
触发 = 引入 PROJECT_PLAN 清单之外的新能力。强制动作改为:**agent 深度分析 → 直接选定最优建议/最优推荐方案 → 执行落地 → 补登记 PLAN(结清注记写明决策与依据)→ `feat:` 前缀**。原"暂停 → `AskUserQuestion` 确认 → 显式同意后才开发"流程**不再适用**——机主已强制要求所有原属"等拍板"的决策由 agent 代裁代执行。红线不变项:禁止伪装成修复绕过既有判据、禁止留"写完了你看下要不要"式半成品等人验收;拿不准的多方案一律按证据选**最优且可回退**的一档执行,落选方案与理由写进 commit message。PLAN 已有条目细化、纯修复/重构/测试/文档仍按原口径直接执行。
## 25. `verify-*.mjs` / `verify-*.ts` 临时验证文件归档规则(强制)
临时验证脚本放 `.ihui-agent/tmp/<任务名>/`,禁止放 apps/* 根目录或 `.ihui-agent/` 根目录,禁止 commit,禁止留 v1/v2/v3 版本号后缀;`git add` 只加本任务文件。豁免:正式守门脚本(`scripts/check-*.mjs`)、测试文件、已纳 CI 的 `scripts/e2e-*.mjs`。守门:`check-verify-tmp-files.mjs`(warn)。
## 26. C 盘防护强制规则(强制)
- **所有开发工具全局缓存/临时目录必须指向 D 盘**:`TEMP/TMP→D:\DevEnv\Temp`、`PNPM_HOME=D:\DevEnv\tools\pnpm`、npm/pip/uv cache、`GOPATH/GOMODCACHE/GOCACHE`、`PLAYWRIGHT_BROWSERS_PATH=D:\DevEnv\cache\playwright`;家目录工具态(`.cargo/.rustup/.m2/.cache/.codex/.trae*/.deepseek/.ollama/.ihui/com.ihui.desktop`等)一律 junction 改道到 `D:\DevEnv\cache\userhome\`,**改道机制定为 junction 不 env 优先**(硬编码读取方靠旧路径可解析;换机/重装后重跑)。
- **盘根"写歪项"封口改道不删**:闭源程序按相对路径写盘根,删必复发;唯一正解 = 名字换 junction 指向批准落点。唯一入口 `scripts/seal-c-root-stray.mjs`(`--check`/`--apply`,清单 `SEALED_DIRS` 带 owner+evidence),并挂进 `git-guardian` 自愈轮(`--apply` 的 junction 会被重启清掉,只靠每日体检不够)。
- **junction 头号危险 = 递归穿透**:PowerShell `Get-ChildItem -Recurse` 会穿过 junction 清空 D 盘真实目标。递归删除/枚举前必须判 `ReparsePoint`;断链用 `[System.IO.Directory]::Delete($path,$false)`;量体积不跟随;`attrib +h` 是陷阱(设到目标侧),隐藏用提供器属性 + 父目录枚举回读。
- **junction 管路径管不了身份**:LocalSystem 服务 TEMP = `C:\Windows\Temp`,HKCU 迁移对它无效。服务/守护脚本落临时物必须显式指定目录 + 用完必删(实测部署日志 526 项泄漏即此型);守门扫描面必须并入 `SystemRoot\Temp`。
- **禁止硬编码 C 盘路径作写入目标**(`C:\temp\*`、`C:\Users\*\AppData\Local\Temp\*` 等;用 `os.tmpdir()`/`$env:TEMP`)。守门:`check-c-drive-paths.mjs`(45,源码字面量)、`check-c-drive-pollution.mjs`(93,warn,实地扫 C 盘 + TEMP 漂移判据,只读永不删;`--strict` 问责)。
- **自动维护**:`IHUI C-Drive AutoMaintain` 计划任务(每天 3am,`c-drive-maintain-hidden.vbs` → pwsh;**注册名含空格,查存在只认 `schtasks /query /fo CSV` 全量列名法**);删除出口唯一 `ForceDelete`,`-DryRun` 拦在该出口;删除面按名字白名单不整片删。页面文件改动留"待重启生效"哨兵。
- 改共享注册类文件(runner/package.json/CI)必须逐块核对 diff,防覆盖他人注册块;判据要能让机器自己发现撞号(runner id 反查唯一性)。
## 27. PowerShell 7 强制规则(强制)
## 28. 根目录整洁铁律(强制)
一级目录只允许 `check-root-dir-clean.mjs` 白名单内条目(配置/标准文档/`AGENTS.md`/`PROJECT_PLAN.md`/标准目录);禁止在一级目录生成 .log/.html/cookies/截图/ad-hoc 脚本,临时产物进 `tmp/`/`logs/`;新增合法条目必须显式改白名单随 commit 提交;指向 `D:/DevEnv/{Temp,Logs}` 的 junction 由 `isSealedLink` 放行(实体目录照旧红);任务收尾跑 `node scripts/check-root-dir-clean.mjs --staged`;被忽略的一级条目纳入只告警层。守门 44(blocking,跳过 `HUSKY_SKIP_ROOT_DIR_GUARD=1`)。
## 29. dangling commit 备份策略(2026-08-19 立)
- `commit-loss-check` 检出的悬空 commit 一律备份为 `lost-commit/*` tag 再继续;保留期 **30 天**,GC 由维护者人工触发(守门不擅自删 tag):确认工作区 clean → 列 tag 预演 → 删 → 验证 `git fsck --unreachable`。红线:不推 origin 之外的 mirror;GC 前未确认 clean = 丢工作;一次删 >1000 tag 后必须 fsck 验证再 push;本节定稿后修订走新小节,不回头改。
## 42. React SyntheticEvent 闭包陷阱(强制)
React 事件对象的 `e.currentTarget` 在 handler 返回后置 null:异步回调(setTimeout/promise/memoized 闭包)内**禁止访问 `e.` 任何属性**;同步作用域先缓存字段(`const id = e.currentTarget.dataset.id`)或用 ref 管理 DOM。守门:`check-event-closure-leak.mjs`(42,blocking,括号配对提取异步回调首参搜 `e.X`)。
## 30. 代理与会话面的状态词汇与撤销语义(强制,2026-09-27 立)
- 状态词汇是一等契约:子智能体六态、后台进程六态、阶段性回复三键、截断提示文案,必须走 i18n 五语言同批补齐,禁端内硬编码。**两套撤销语义分离**:代码 `rollback`(回检查点)与会话 `revert`(撤销一次回答及副作用)不得共用标签;机器代批拒绝后必须留人工放行入口。**钩子无终态不得渲染成"完成"**(没有终态就写"已完成" = 本仓最高频失效型)。
## 附加强制条款(2026-09/10 收口)
- **内部机器调用的豁免必须"验过才免"**:豁免与它跳过的校验共用同一判定实现;越权用例断言"未发出查询/未产生副作用"。
- **会话状态**:登出标记必须比凭据活得久、且不同层;判据唯一出口单源。
- **工作队列必须有死亡机制**;收敛链"崩溃 ≠ 裁决"(git-sync-converge/union-converge 三道口径:崩溃退出不得被读成合并失败或成功)。
- **宿主级提示块唯一出口** `apps/cli/src/utils/prompt-boundary.ts`(`frameSystemReminder`/`neutralizeBoundaries`);`[系统提醒]` 裸前缀禁止复用;第三方内容被省略必须留计数行。守门 `check-prompt-injection-registry.mjs`(129)。
- **shared 包非 Node 宿主纯度**:`packages/shared` 可达闭包禁 `node:` 内建导入(126,blocking;修法 = adapter 注入或移出共享面)。
- **声明必须有消费者**:`check-declared-policy-has-consumer.mjs`(121,五类声明 + `create*Handler/Transport` 工厂);**工具契约三面投影单源** `packages/types/src/{tool-contract,schema-projection}.ts`(111/113/115:契约声明、路由身份键 `ROUTING_IDENTITY_KEYS` 禁入模型参数、入参校验 shadow 档默认 off)。
- **批量写计数诚实性**:`check-batch-write-count-honesty.mjs`(134,blocking):`.where(inArray)` 批量写必须 `.returning({id})` 回库确认集合,响应带 `missedIds`,禁把请求侧 `.length` 当 affected;B3–B7 五维只拦新增。
- **provider 健康四档单一真相源**(200):canonical = `apps/web/app/(main)/settings/llm/types-v2.ts` 的 `PROVIDER_HEALTH_STATUSES`(as const),全仓禁第二份同值声明(PV2)。
- **迁移正文不可变**(185):已进 journal 的 .sql 禁就地改正文(IM1 首次入库 blob 对照/IM2 索引 vs HEAD);守门 49 记账结构(B1-B5 离线,B6-B9 连库)。**受管 `.env` 键值被清空对账** `check-env-drift.mjs`(守护巡检档,判机器状态不进提交链)。
- **元运维巡检轮** `check-ops-patrol.mjs`:看守者本身还活着吗(P1-P6:副本漂移/规则不热加载/时钟失步/无上限/心跳无人判/引用不存在指标)。**服务存续双探测**:`check-service-binary-paths.mjs`(warn,STATE/nssm Application 存在/端口应答,nssm stdout 是 UTF-16)、`check-public-path-probe.mjs`(outage 与常态分序列,取证经 `run-evidence.mjs` 封缄,truncated 不成合格证)。
- **跳门留痕**:钩子失败归因是量出来的(`scripts/lib/commit-gate-attribution.mjs`:逐道复跑、点名本次文件 ⇒ 必修;批没跑完 ⇒ safe-commit 自跑一遍再归因;汇总块必须先过"轮次绑定"锁——之前那次 staged 清单回显必须完整包含本次声明集)。跳门次数唯一真值 = `.ihui-agent/state/safe-commit-attestation.jsonl`。**默认允许跳钩(2026-11-23 机主改定)**:归因 mine ⇒ 必修后重跑;**非 mine(not-ours / env-blocked / unattributed)⇒ safe-commit 自动 `--no-verify` 落地并留痕**(正文一行「自动跳钩:<归因>」+ 台账 skipAuthorization),`--forbid-skip-hooks` 可退回旧口径;并发锁争用 3 次指数退避、总预算 60s,耗尽 exit≠0 且不落地;`--allow-skip-hooks="<原因>"` 仍作人工显式授权入口。
## 关键参考文档
| 文档                      | 说明                                                                                         |
| ------------------------- | -------------------------------------------------------------------------------------------- |
| `PROJECT_PLAN.md`         | 唯一任务计划文档(必读)                                                                       |
| `.ihui-agent/archive/`    | 历史归档(只读;含本次压缩前完整原文 `AGENTS_full-pre-compact-2026-10-14.md`)                  |
| `docs/architecture.md`    | 系统架构文档                                                                                 |
| `docs/port-management.md` | 端口注册表(88xx 段;端口表描述部署形态,不判引擎存在性——判引擎先读应用自己的 DSN 再看监听归谁) |
| `docs/UI_GUIDELINES.md`   | UI 规范(§3.1 圆角角色、§4.6 图标对齐算式)                                                    |
| `docs/learning-assets.md` | 学习资产登记(新增/删除工作流必须同步)                                                        |
## 守门脚本速查(压缩索引)
- **不迁的三条硬约束**:① 门 89 R4 —— 已接线门必须在 AGENTS.md 或 README.md **可见(去后缀同名)**,改名/下线前先补下面这行门名;② `mode/blocking/skipEnv/编号` 一律以 `scripts/guardian-runner.mjs` 现值为准(§0.1),文档面不另写第二份;③ 改判据面(`scripts/check-*.mjs` / `scripts/lib/**` / runner / AGENTS.md)或门体,提交必须带 `immutable-exempt: <≥10 字理由>` trailer。
<!-- 区丙 14 行移入 .ihui-agent/archive/AGENTS_trim-2026-11-20.md -->
- **逐门判据说明已外迁(2026-12-03)**:288/290/291/302r/298/Y-71/品牌 Logo 等逐门说明逐字迁入 `docs/GATEKEEPERS.md`「速查索引(自 AGENTS.md 迁入)」;门名全量清单见 `README.md`「守门门名全量清单」。
- **AI Super App 验收清单由门 334 判**(`check-ai-super-app-acceptance.mjs`):射程 = `docs/acceptance/**/*.md`(目录即约定,存量 0 份不恒红),报告必须带 `<!-- ai-super-app-acceptance:v1 -->` 并逐条回答五问(它让 AI 多做了什么 / 入口 / 空态错误态 / 可被智能体调用 / 上下文贯通),缺子节或字数不足逐条点名;「不适用」须附 ≥24 字理由;判据数据单源 `scripts/data/ai-super-app-acceptance.json`;应急 `HUSKY_SKIP_AI_SUPER_APP_ACCEPTANCE=1`;自查 `node scripts/check-ai-super-app-acceptance.mjs --file <报告>`。
- **语义图标单一真相源由门 336 判**(`scripts/check-semantic-icons.mjs`):生成物漂移或 UI 层硬编码 Wand2/wand-sparkles 即红;改法见门体头注,应急 `HUSKY_SKIP_SEMANTIC_ICONS=1`;自查 `node scripts/check-semantic-icons.mjs --self-test`。
- **worktree 运行面由 `check-worktree-runtime.mjs` 判**(2026-12-03 立):存量 worktree 只许收尾,新增路径不得过 commit/push;`--reap-clean` 只回收无未提交/未跟踪文件的新树,脏树不碰;档位与 runner 现值同形。
- **空态 AI 入口覆盖由门 337 判**(`scripts/check-ai-empty-state-coverage.mjs`):web `(main)`、RN(`apps/mobile-rn` + `packages/app`)与小程序(`apps/miniapp-taro`)的空态文案必须带对应端 AI 出口,显式关闭须写 `ai-entry-exempt: <≥8 字原因>` 或走白名单,未覆盖即红;白名单与判据在门体内单源,应急 `HUSKY_SKIP_AI_EMPTY_STATE_GUARD=1`;自查 `node scripts/check-ai-empty-state-coverage.mjs --self-test`。
<!-- 门名全量清单见 README.md。 -->
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
- **防膨胀器物存活由门判**(`scripts/check-bloat-guards-alive.mjs`):按终态符号存在性判,不判 diff;git-guardian/prune-tmp-scratch 关键机制被整份退回即红;自查 `node scripts/check-bloat-guards-alive.mjs --self-test`,无应急跳过变量,档位以 runner 现值为准。
- **横向边线单一源由门判**(`scripts/check-horizontal-gutter.mjs`):首页关键 padding/margin 必须走 `home-layout-spec`,新页面自造横向值即红;存量在 `scripts/data/horizontal-gutter-baseline.json` 差值棘轮;自查 `node scripts/check-horizontal-gutter.mjs`,无应急跳过变量。
- **RN 强调色表面单一源由 `scripts/check-rn-accent-surface.mjs` 判**:RN 组件不得自造强调色表面表;档位与豁免以 `scripts/guardian-runner.mjs` 现值为准;自查 `node scripts/check-rn-accent-surface.mjs --self-test`。
- **门名全量清单见 `README.md`「守门门名全量清单」**(2026-12-11 门 207 体积清偿:本节原 331/332 两行压缩门名索引与 README 重复,已删)。
## 23. 桌面零窗口铁律:部署只准投递 marker(强制,2026-11-27 立)
- **任何 agent/自动化会话都不得直跑 `deploy\win\ihui-deploy.ps1`**(含 `-dryrun` / `-diagnose` / `-deployLatest`)。`pwsh -File` 起进程时会在会话 1 新开一个**可见控制台**,而一轮部署要跑 10~30 分钟 ⇒ 桌面长时间挂着 `Administrator: …pwsh.exe`。2026-11-27 安全日志 4688 已锁定创建者是 agent 沙箱的 pwsh(`-File …\ihui-deploy.ps1 -deployLatest`),**不是** `IHUI-DEPLOYLOOP`、**不是**计划任务。
- 唯一入口:`node scripts/prod-deploy-now.mjs --no-wait`(只新建 `deploy\win\.deploy-now.request`;由 Session 0 的 `IHUI-DEPLOYLOOP` 无窗口执行,`--no-wait` 秒回、不占会话超时)。进度看 `deploy\win\deploy-loop.log`,不要靠新开窗口看输出。
- 人工在自己已打开的终端里排障可以直跑(**窗口是用户主动开的**);机器派生、脚本派生、agent 派生一律走上面唯一入口。Node 派生侧的 `windowsHide` 由 §5f 的机器级钩子兜底;PowerShell 派生同受本条约束。
- **项目愿景(2026-11-27 机主定案)**:做 AI 时代第一 AI Super App、做这个时代最前沿的项目——以「以人为本、重交付结果」为总纲,把 AI 能力收束为用户真正能用、能验收、能付费的结果;交付至上,只卖已交付的价值,不卖过程、不卖概念、不卖未落地功能;用户只为结果付费,不为预期预付。交付价值是唯一增长飞轮。
- **双远端逐 sha 同源(强制,2026-11-27 机主令)**:本仓 `main` 同时写 `origin`(GitHub) 与 `gitee`(Gitee),两者是同一生产分支的两个写远端,**不是主备关系**。任何“推送 / 收尾 / 完成”的硬判据只有一个:`local HEAD == origin/main == gitee/main`(逐 sha 相等);任一边 behind / ahead / diverged / 分支缺失 / remote 未配置都不得报完成。唯一收尾出口 = `node scripts/git-push-converge.mjs --branch main`(默认自动纳入已配置的 origin+gitee,并在推送后强制跑 `check-remote-parity`);只读复核 = `node scripts/check-remote-parity.mjs --branch main`。**禁止**只跑 `git push origin` 或 `git push gitee` 单腿后宣称完成;并发远端推进时先 `fetch` + `git merge-tree --write-tree` + `git commit-tree` 对象层合并,再双推;分叉/失败先收敛,禁止强推。推送前先对全部远端做只读预检,任一边 UNREACHABLE/BEHIND/DIVERGED 则本轮**一枚远端都不推**;推送中途失败立即停止,不推剩余远端,禁止留下“一边已推、一边没推”的单腿现场。完整口径见 `docs/git-remote-parity.md`。
> 2026-11-28 门 207 体积清偿：本区原 56 条逐门说明（17,372 字节）已整区逐字移入 `.ihui-agent/archive/AGENTS_guardian-index-2026-11-28.md`；下方只保留门名与脚本入口，判据/档位/豁免以 `scripts/guardian-runner.mjs` 与 `docs/GATEKEEPERS.md` 现值为准。
- **两端同名组件 props 对账由门 288 判**；判据与档位见 `docs/GATEKEEPERS.md`。
- **小程序交互卫生由门 290 判**；判据与档位见 `docs/GATEKEEPERS.md`。
- **web↔RN 措辞一致性由门 291 判**；判据与档位见 `docs/GATEKEEPERS.md`。
- **API 端点扫描(生成器,非门,2026-11-09)** — `scripts/scan-api-routes.mjs`；判据与档位见 `docs/GATEKEEPERS.md`。
- **A8 黑腿探测器(2026-11-04)** — `scripts/lib/autonomy-leg-liveness.mjs`；判据与档位见 `docs/GATEKEEPERS.md`。
- **读准防线元门点名(R4,2026-11-07)**；判据与档位见 `docs/GATEKEEPERS.md`。
- **门名点名(R4 去后缀同名命中面;2026-11-18 由 7 条历史重复行合并为一枚并集,门名一枚未减,并补登 320/守夜人两门)**；判据与档位见 `docs/GATEKEEPERS.md`。
- **临时派生检出寿命由 Y-71 判** — `scripts/check-temp-worktree-lifetime.mjs`；判据与档位见 `docs/GATEKEEPERS.md`。
- **屏/路由/小程序页登记同步由门 302r 判**；判据与档位见 `docs/GATEKEEPERS.md`。
- **298/346** — `scripts/check-staged-downgrade.mjs`、`scripts/check-icon-button-accessible-name.mjs`；判据见 `docs/GATEKEEPERS.md`。
- **207 体积对账**；判据与档位见 `docs/GATEKEEPERS.md`。
- **门名点名(R4)全量补登(2026-11-22,共 294 枚)** — `scripts/guardian-runner.mjs`；判据与档位见 `docs/GATEKEEPERS.md`。
- **防膨胀器物存活由门判** — `scripts/check-bloat-guards-alive.mjs`；判据与档位见 `docs/GATEKEEPERS.md`。
- **横向边线单一源由门判** — `scripts/check-horizontal-gutter.mjs`；判据与档位见 `docs/GATEKEEPERS.md`。
## 守门脚本速查(压缩索引,2026-12-03 移入归档)
原 18KB 逐条索引已整区移入 `docs/AGENTS_guard-index-archive-2026-12-03.md`,避免逐字注入面超预算。
查询与执行唯一入口:`node scripts/guardian-runner.mjs --only=<id|script>`;档位与应急跳过变量以 runner 及各门脚本现值为准。
<!-- 2026-12-11 体积清偿:本节原 357-359 行(品牌 Logo 门 333 / 禁止分割线 / 空态 AI 入口覆盖)与 §114「其他 UI 硬规则」、§318(325 行空态 AI)逐字重复,整三段移入 .ihui-agent/archive/AGENTS_trim-2026-12-11.md;门名与判据以 runner / 门体现值为准,不另立第二份。 -->
<!-- 2026-12-11 体积清偿:RN 容器底色分层原在本节有第二份(23 例旧版),与 §114 的 26 例新版逐字冲突 ⇒ 删旧留新,以 §114 那份为唯一正文。 -->
- 0.2 零付费模型只走 admin 账号池反代:本机 API `/v1` 按账号池选号。裸模型名(`glm-`/`claude-`/`gpt-`)和厂商前缀(`deepseek/`、`openai/`)会打到官方 key,不算用了账号池。`ai_relay_key_pool` 是平台 key 轮换,不是 admin 账号池。开发、评测、ai-service 把官方形态改写到本机 `/v1`，用内部短期票选运营号池；签不出票或账号池失败就停，禁止落到官方 key 或平台 key 池。请求带 `X-Ihui-Account-Pool-Only`，禁止再回打造成回环。已带 `workbuddy/`、`ihui/`、`ihui_relay/` 的句柄不再改写。**两条通道（2026-12-16 李总授权）：`pool`（内部票，只选运营号池）与 `relay`（服务端网关 key，选号面为「本人池∪运营池∪他人共享」）；两条都只打本机 8802，都不碰官方厂商 key、不碰 swiftapi、不花钱。** 通道由 `apps/ai-service/app/core/account_pool_route.py` 的 `account_pool_transport()` 决定：`ACCOUNT_POOL_TRANSPORT` 显式给 `pool`/`relay` 时照给（运维止血档），否则按 **provider 粒度**自愈 —— 该模型对应的 provider 在运营池里有可用号才走 pool，没有就走 relay；快照未就绪时保守用 pool。**别把它简化成"池里有没有号"的全局开关**：池里有别家的号不等于这个模型有号（实测池里 9 个可选号、一条 spark 都没有）。改了通道策略必须同批更新 `tests/test_account_pool_route.py`。
