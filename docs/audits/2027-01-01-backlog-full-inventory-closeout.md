<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
-->

# 2027-01-01 后续工作全量盘点与收尾记录

> 盘点时间：2027-01-01 19:25–19:35（Asia/Shanghai）。
> 口径：只把有真实代码/测试/接口/截图证据的项记为完成；外部依赖、需李总拍板、长期路线图一律单列，不伪造通过，也不把「以后要做」包装成「这次没做完」。

## 一、结论速览

1. **本地可安全执行的修复与收尾本轮已全部处理完**：工具面审计 0 违规、提示词分层守门通过、`project_ops.health` 假不健康根因已修、`model_sync` 号池服务商边界已修、OTLP 默认端口已修、生产审计密钥启动自检已补、公网 443 配置与通配证书续期已入库、六万席位 24 小时压测已按李总指示暂停并清理测试数据。
2. **路线图里原本显示「未标完成」的 Y1-Q2-04 与 Y1-Q3-01~04 实际已有验收证据**，本轮已把状态与证据补回 `docs/master-5y-roadmap-2027-2031.md`，避免把已完成项误算成待办。
3. **剩余事项分三类**：① 外部条件未到位（联通 443 封禁、华为/个推凭据、真实断电/WOL/多引擎杀软环境、Magpie Key）；② 需维护窗口或现场条件（生产配置加固、远程电源真实动作与真实页面弱网复验）；③ 长期产品路线（四端 30 个仅对话动作补齐、首屏包体瘦身、年度复盘、函数调用评测与运行时加固收口、2028–2031 规划）。Y1-Q4-02 悬浮窗 2.0 已完成并移出未完成清单（见第 11、13 项）。这些剩余项不是本轮能靠改几行代码收掉的，强行宣称完成就是造假。
4. **生产业务不受影响**：本次未重启生产服务、未改 DNS、未停 Cloudflare、未改生产 `.env` 业务配置；生产 8443 与 Cloudflare 入口正常，公网 443 直连仍待联通解封。

## 二、本轮已闭环（有证据）

| 序号 | 事项 | 处理结果与证据 |
| --- | --- | --- |
| 1 | 生产公网 443 与网络加速 8K 主线 | 生产已卸载 Cloudflare One Client/WARP，安装开机自启的智汇AI 网络加速 8K；`IHUI-PUBLIC-443` 用 Caddy 加载通配证书 `aizhs.top` / `*.aizhs.top`；`deploy/win/Caddyfile-public443` 与 `deploy/win/renew-public-edge.ps1` 已入主线。2027-01-01 19:25 复测：`--resolve www.aizhs.top:443:175.17.197.23` `exit=28` 超时，Cloudflare 入口 200；联通工单已提交并催单，等待上游处理。 |
| 2 | 六万席位 24 小时压测 | 按李总 2027-01-01 指示暂缓；旧 run `p331798787170` 因 17:57 主机硬重启（Kernel-Power 41）中断，产物归档 `p3-03-final-aborted-20270101-1758`；新 run `p331798799609` 已终止并清理 1061 个测试团队、14237 条任务、61061 条成员、60000 条实例、8 个 Redis 键，复检均为 0，产物归档 `p3-03-final-paused-20270101-1845`；`PROJECT_PLAN.md` 保留唯一暂缓待办行。 |
| 3 | OpenTelemetry 默认端点 | `http://localhost:8813` 改为标准 `http://localhost:4318`，覆盖 `apps/api/src/plugins/otel.ts`、`apps/ai-service/app/telemetry.py`、两份 `.env.example`、`deploy/observability/docker-compose.observability.yml` 与 `monitoring/README-logging.md`；新增 `apps/ai-service/tests/test_telemetry.py`，16 passed。审计：`docs/audits/2027-01-01-otel-default-endpoint-fix.md`。 |
| 4 | 审计日志 HMAC 启动前校验链 | 补齐 `run-api.ps1`、prod-bundle `deploy.ps1/deploy.sh/gen-secrets.*` 的启动前校验；生产 `C:\DevEnv\ihui-prod\apps\api\.env` 已幂等追加随机 64 位 hex 的 `AUDIT_LOG_HMAC_SECRET`（未回显、未重启、下次重启/发布生效）。审计：`docs/audits/2027-01-01-api-startup-audit-secret-preflight.md`。 |
| 5 | 号池服务商边界 | `apps/ai-service/app/services/model_sync.py` 的 `RELAY_OWNED_PROVIDER_CODES` 移除已下线的 `lingma`、补齐 `qwenwork`；`test_relay_ownership_boundary.py` 改为读取 `packages/types/src/relay-providers.ts` 单一真相源，6 passed；`packages/types` 全量 519 passed；`test_account_pool_route.py` 25 passed。 |
| 6 | 前端/接口测试修复 | `MasterCreatedAgentsPanel.test.tsx` 的 Radix checkbox 断言修正，整文件 57 passed；2027-01-01 19:34 复跑 `test_telemetry.py`、`test_relay_ownership_boundary.py`、`test_master_tool_surface_audit.py`、`test_master_prompt_layers.py`、`test_account_pool_route.py` 共 **58 passed in 29.42s**。 |
| 7 | 总管工具面与提示词 | 2027-01-01 19:25 现读：`python -m app.scripts.audit_master_surface --json` → `violations=[]`；`python -m app.scripts.check_master_prompt_structure --json` → `exampleCount=7`；领导层自动闭环真实复验 9/9 通过（8 席位，既有 8/60/120 文档见 `docs/audits/2027-01-01-agent-team-p4-01-leadership-loop-acceptance.md`）。 |
| 8 | 路线图状态收口 | `docs/master-5y-roadmap-2027-2031.md` 已补记：`project_ops.health` 修复（8813→8803，三项 200、`allServicesOk=true`）、Y1-Q1-06 当前进展、Y1-Q2-04 与 Y1-Q3-01~04 已完成；`PROJECT_PLAN.md` 的「产物统一改造」区块标注为 2026-12-27 已完成归档。 |
| 9 | 代码落库 | 前述代码/测试/计划改动已通过临时索引基于远端主线构造提交并推送；推送时远端 `origin/main` 为 `d9c460bf287b5ccfd9850b22d7048174766e525a`，随后平行主线推进到 `e333603d4729db59e347de5e91b3a12d6abb3501`。本轮文档收口提交 **`ee4b431b17633416f5be3ae01128e5f8e691db56`** 已基于 `e333603d47` 推送成功，`git merge-base --is-ancestor d9c460bf28 ee4b431b17` 返回 0，确认前序修复未丢失；本次提交只含 `PROJECT_PLAN.md`、`docs/master-5y-roadmap-2027-2031.md` 与本记录 3 个文件。 |
| 10 | Y1-Q1-04 方案 B 视觉收敛（李总同意最优建议后实施） | `globals.css` 增加 `.master-scope` 语义映射 + 自定义皮肤/高对比覆盖；总管各根容器挂 `master-scope`；修复 3 处未定义 `master-card`、收口 3 个跨界 `master-*` 引用；内置浏览器真实 `/master` 亮/暗、高对比、皮肤随访与通用 AI 面板计算样式实测通过，截图 `docs/audits/2027-01-01-master-visual-scheme-b-{dark,light}.png`；Web 定向 36 passed；详见审计报告第八节。 |
| 11 | Y1-Q4-02 悬浮窗 2.0（已完成 2027-01-01） | 桌面 `/master-float` 新增「最近结果」卡（两行摘要 / 展开 / 复制 / 收起）与三枚快速追问（继续展开 / 下一步怎么做 / 整理成三条要点），复用既有 `sendMessage` 会话上下文；顶栏语音按钮改派 `master:open-realtime-voice` 并复用既有 `RealtimeVoiceDialog` 自动开录；五语言词条同批补齐，真实页面截图与验收记录见 `docs/audits/2027-01-01-y1-q4-02-master-float-2.md`、`docs/audits/2027-01-01-y1-q4-02-master-float-assist.png`、`docs/audits/2027-01-01-y1-q4-02-master-float-voice.png`；平台独占（桌面悬浮窗）。 |
| 12 | 远程自适应码率与原地换编码器契约（已完成 2027-01-01 晚） | Web 接入共享同档 ABR、`viewer_congested` 即时降码率；流畅档保持 1.2Mbps 起播；中继统一安全封顶 8Mbps、仅 P2P 直连放开原画 30Mbps；被控端 AVCC 同档单改码率改走 `CapturePipeline.request_bitrate()` 编码线程原地换编码器、不再重建采集管线；锁定两端契约的 Web 远程四套接线测试 **37/37** 通过；提交 `bd083083aa` 已推送 GitHub 主线，说明与边界见 `docs/audits/2026-12-29-remote-closeout-report.md`。 |

## 三、当前仍开放的待办（全量，按类型）

### A. 等外部条件，代码侧已就绪或只能等

1. **生产公网 443 直连**：IPv4 `175.17.197.23` / IPv6 `2408:8234:c16:cd3:fee0:d8b7:6ae2:4256` 入站 443 被联通上游封禁；8443 正常 200，LAN 443 正常，Cloudflare 入口 200；工单 2027-01-01 12:58:20 提交、14:23:32 催单，预计 1 天 23 小时。解封后才切 DNS、停 Cloudflare 隧道；**在此之前严禁切 DNS**。
2. **O51 国内安卓厂商推送凭据与真机到达**：缺华为/个推服务端凭据，本机/生产/APK 仅有 FCM；无法做厂商通道真机到达验收。需补凭据或明确只保留 FCM。
3. **RP-67 真实 live 电源动作**：真实锁屏/睡眠/关机/重启与倒计时取消，需李总在场并确认恢复方案后逐项执行；当前只完成 `simulate` 全链路真机与生产实测。涉及真实电源动作仍须逐项确认。
4. **RP-67 真实网络唤醒（WOL）**：需第二台同局域网常开中继设备，并在 BIOS/网卡启用网络唤醒；当前被控端日志显示休眠未启用、未探测到唤醒网卡/广播。
5. **RP-67 多引擎安全软件零误报扫描**：本机只有 Defender，未安装火绒/360/腾讯电脑管家；按边界不擅自装第三方杀软，需在干净测试机或由李总确认测试环境后补扫。
6. **生产网关 Magpie Key 端到端写入验证（P14 边界）**：生产账号没有 Magpie 网关 Key，成功路径由单测覆盖；如需生产真实写入验收，需另行确认临时验收 Key（零付费前提）。

### B. 需李总拍板后才能动

7. **Y1-Q1-04 总管视觉一致性收敛（已完成）**：李总 2027-01-01 同意按最优建议执行后，已按方案 B（统一语义角色、保留总管克制色值）实施并验收；报告与验收记录见 `docs/audits/2027-01-01-master-visual-consistency-audit.md`、截图 `docs/audits/2027-01-01-master-visual-scheme-b-{dark,light}.png`。后续仅保留既有 `master-*` 类按批渐进迁移的长期清理，不再阻塞发布。
8. **生产配置加固（维护窗口项）**：生产 `.env` 仍为 `NODE_ENV=development`，且 `ZCODE_RUNTIME_ENV`、`COOKIE_SECURE`、`INTERNAL_SERVICE_AUTH_MODE`、`GOOGLE_PC_REDIRECT_URI`、`PROXY_URL`、`WX_PAY_PRIVATE_KEY`、`WX_PAY_PLATFORM_CERT` 等未按生产档显式配置（部分为空）。其中运行档位会把登录 Cookie `secure`、CSRF、防自动化、调试端点等安全分支切到开发档；但线上服务正由多色蓝绿承载，必须结合 `run-api.ps1`、`Caddyfile-public443` 与登录链路在维护窗口灰度验证后再改，本轮未盲改。后续动作：维护窗口先核对 `ZCODE_RUNTIME_ENV=production` 对登录/CSRF/内部调用影响，灰度一支 API 实例真实登录回归通过后再切流。
9. **远程控制体验补齐计划后续**：`PROJECT_PLAN.md` 中该计划仍标「暂不执行」；其中 RP-21/22/23 与大部分 P1~P6 已由 `docs/audits/2026-12-29-remote-closeout-report.md` 收口，但产品自适应画质控制器未在 Linux 内核 netem 下做真实页面端到端复验；P2P 当前口径为默认开启（`IHUI_REMOTE_P2P=0` 可显式关闭，现行 `host.py` 与 `test_remote_input.py` 已锁定）。Linux netem 真实页面端到端复验仍需独立网络环境，条件具备时执行。
10. **远程被控端电源能力完整开发计划**：代码与 `simulate` 已就绪；真实电源动作/WOL/多引擎杀软验证需李总按第 3~5 项提供条件或明确接受范围。计划全文在 `PROJECT_PLAN.md` 归档区块。

### C. 已明确暂缓 / 长期路线图（不是本轮缺陷）

11. **AT6-P3-03 六万席位 24 小时稳定性/泄漏压测**：李总 2027-01-01 明确暂缓，等所有能力功能开发完成后统一复跑；`PROJECT_PLAN.md` 唯一未勾行已登记。复跑依赖：`run_p3_03_soak.py`、`watch_p3_03_finalize.py`、`finalize_p3_03.py`；完成后才能出 AT6-P3-04 六万总验收报告与六万全量领导树验收。
12. **Y1-Q4-01 四端 parity**：移动端总管 92 个动作对账结果为 60 个原生直接入口、2 个半入口、30 个仅对话（`docs/audits/2026-12-30-总管能力面总审计.md` B2 节）。30 个仅对话分布：`workspace_agents` 5（list/create/update/link/delete）、`subagent_roles` 4（list/create/update/delete）、`tool_pack` 4（按设计仅由总管按需调用）、`project_ops` 4（status/health/deploy_logs/deploy，RN 尚无项目/部署独立屏）、`master_memory` 4（write/update/forget/project_brief，源码注明只走对话）、`agent_ops` 4（dispatch/chat_rename/run_artifacts/run_cancel）、`company_ops` 3（todos_list/todo_claim/todo_resolve）、`agent_registry` 2（clone/restore）；半入口 2：`run_retry`、`agent_teams.handoff`（均为预填不自动发送口径）。优先建议补 `project_ops`、`workspace_agents`、`subagent_roles`，需跨端同批（Web 基准 + RN 共享屏 + 小程序镜像 + 五语言），属于 2027 Q4 专项而非一次性小修。
13. **Y1-Q4-02 悬浮窗 2.0（已完成 2027-01-01）**：快速追问、结果卡、语音连续对话已按桌面悬浮窗平台独占口径落地；报告见 `docs/audits/2027-01-01-y1-q4-02-master-float-2.md`；限制仅保留「隔离环境无麦克风/实时语音后端，真实收音连续对话需正式环境补验」。不再计入未完成待办。
14. **Y1-Q4-03 性能（首屏包体瘦身）**：`/master` 服务端 TTFB 2.9–78ms、暖缓存数据就绪 1.3s 已达标；冷缓存新标签 5.3s，根因入口 JS 约 5.7MB / 96 个分包；需拆分入口包与按需加载，不能伪造读数。
15. **Y1-Q4-04 年度复盘**：全年审计复检 + 指标看板 + 2028 计划细化，待 2027 年末执行。
16. **函数调用运行时加固（`docs/audits/2027-01-01-function-call-runtime-hardening.md` 第三节）**：A1 双轨成绩台账、A2 500 条单轮/多轮 + 30 条长程正式私有评测集、A3 原始/系统双基线、A4 τ² 正式重跑（当前固定最佳 146/150，金标上限 149/150）、B7 护栏收敛清理、C1 网关高可用、C3 24 小时稳定性（巡检脚本与冒烟已做；21:27 起第二个 24 小时巡检进程运行中，输出 `C:\IHUI-AI\.DevEnv\Temp\gateway-soak-24h-20270101-r2.jsonl`，跑满前不计完成）、C4 产品候选模型 A/B（仅 10 条冒烟，不能当选型结论）、D1 正式真实模型 30 条长程任务集、D3 公网第三方托管 MCP 联调、D5 独立多轮持久会话正式评测报告、E2 封存验收、E3 灰度与回滚、E4 最终总结报告。另：20 个 Agent Loop/工具参数测试文件已 220 passed、0 failed，相关测试修复已闭环。
17. **2028–2031 长期规划**：`docs/master-5y-roadmap-2027-2031.md` 的云端执行、团队编排 2.0、主动管家、IM 双向、记忆 2.0、一人公司、生态/商业化、自进化/治理等，均属跨年度产品路线，不在本轮可交付范围。

## 四、收尾判定

- 代码、测试、文档、生产部署中的**本地可执行项**：已处理完并通过定向验证，无「改到一半」遗留。
- 真正的未完成：只有上述第 A/B/C 三类，均带明确阻塞条件或责任动作；其中**没有任何一项是在等 AI 继续干等**。
- 对话可关闭；后续有外部条件变化（联通 443 解封、推送凭据到位、李总选定视觉方案或同意电源实测/生产配置维护窗口）时再按本记录逐项触发即可。
