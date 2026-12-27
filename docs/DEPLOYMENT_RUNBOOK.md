<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

# 部署运维手册(Deployment Runbook)

IHUI-AI 生产环境的部署、运维、监控、回滚与故障排查。适用于 DevOps / 值班 oncall。

> **2026-09-21 起本文档与生产实际对齐**:生产为**原生 Windows Server + NSSM Windows 服务 +
> Cloudflare Tunnel**的"**push → 自动拉取部署**"模式。原 Docker Compose 蓝绿方案
> (`docker-compose.{blue,green}.yml` + Nginx upstream 切流)**已弃用**
> (GitHub Actions 蓝绿流水线 2026-09-07 起未再成功运行,`docker-compose.yml` 仅保留用于本地开发)。
>
> **`blue-green-deploy.yml` 已于 2026-09-07 退役**:目标架构(Linux/Docker/Nginx 蓝绿)已不存在,
> 工作流仅存档可追溯;保留 fail-fast 闸,未显式传 `confirm_retired=yes` 即退出,不会再跑一条长红。

生产拓扑(实测 2026-09-21):

- 生产机:Windows Server(主机名 `win-20251101pxt`),代码检出在 `D:\IHUI-AI`
- 运行时:Node(源码直跑,api=tsx / web=next / ai-service=uvicorn),无容器
- 入口:`Cloudflared` 服务(Cloudflare Tunnel)把 `aizhs.top` / `api.aizhs.top` 流量转到本机 8801/8802
- 部署:推送 `origin/main` 后,`IHUI-DEPLOYLOOP` 服务每 60s 轮询自动拉取 → 构建 → 重启 → 健康门禁 → 失败自动回滚

## 0. 生产部署的唯一路径(2026-11-04 定稿)

**GitHub Actions 不参与生产部署。** 生产部署的唯一路径是生产机上的 `IHUI-DEPLOYLOOP`:

| 环节 | 事实 |
|---|---|
| 触发器 | 推送 `origin/main`(无需在 GitHub 点任何按钮) |
| 轮询 | NSSM 服务 `IHUI-DEPLOYLOOP` 每 **60s** 执行 `deploy\win\ihui-deploy-loop.ps1 -Daemon -IntervalSeconds 60` |
| 拉取 | `git fetch` → `git merge --ff-only FETCH_HEAD`(禁 force,不动未提交改动) |
| 构建 | web `next build`;api/ai-service 源码直跑(tsx / uvicorn),不打包镜像 |
| 健康门禁 | web 200 + `/api/health` ok + ai-service `8803/health` 可达,任一不过即中止切流 |
| 回滚 | 门禁未过自动恢复 `.rollback` 构建并重启;代码级回滚 = revert 后 push,60s 内自动重部署 |
| 日志 | `deploy\win\deploy-loop.log`(50MB 轮转保留 5 份) |

已退役的 `blue-green-deploy.yml`(GitHub Actions + SSH + Docker 蓝绿)与此无关:
它面向的 Linux/Docker/Nginx 架构自 **2026-09-07** 起已不存在,运行只会在 SSH 步骤失败。

---

## 1. 前置条件

### 1.1 主机 / 软件

| 项 | 最低 | 推荐 / 生产实测 |
|---|---|---|
| OS | Windows Server 2019+ | Windows Server(生产机 `win-20251101pxt`) |
| CPU / 内存 / 磁盘 | 2 核 / 4 GB / 40 GB | 4 核+ / 8 GB+ / 100 GB+ SSD |
| Node.js | `>=20.10.0` | `D:\DevEnv\runtimes\node`(服务上下文 PATH 由此注入) |
| pnpm | `>=9.0.0` | `D:\DevEnv\tools\npm-global` |
| PowerShell | 5.1 可跑 | **pwsh 7**(`C:\Program Files\PowerShell\7`,deployloop 依赖) |
| NSSM | 2.24 | 全部服务由 nssm 托管(统一路径 `C:\DevEnv\tools\nssm\nssm-2.24\win64\nssm.exe`,由 `scripts/lib/nssm-path.ps1/.mjs` 解析) |
| Cloudflared | 任意稳定版 | `C:\Program Files (x86)\cloudflared`(Tunnel 对外入口) |
| PostgreSQL | `15` | `IHUI-PG` 服务 |
| Redis | `7` | `IHUI-REDIS` 服务 |

> 旧 Linux + Docker 蓝绿方案见本文件 git 历史(`git log docs/DEPLOYMENT_RUNBOOK.md`),仅作参考不再维护。

### 1.2 端口规划

| 端口 | 服务 | 对外 |
|---|---|---|
| — | Cloudflare Tunnel(`Cloudflared` 服务) | ✅(aizhs.top / api.aizhs.top,无 80/443 监听) |
| 8801 / 8802 / 8803 | web / api / ai-service | ❌(经 Tunnel;本机 127.0.0.1+) |
| 5432 / 6379 | IHUI-PG / IHUI-REDIS | ❌(仅本机) |
| 8815 / 3001 / 9100 | Prometheus / 大屏 / Node Exporter | ❌(或 VPN) |
| 16686 / 4318 | Jaeger UI / OTLP Collector | ❌ |

---

## 2. 环境变量清单

源文件:`.env.production.example`(根目录)。

```bash
cp .env.production.example .env.production   # 切勿提交,gitignore 已忽略
grep -E '<your-|<generate-' .env.production  # 应无输出(校验占位符)
```

### 2.1 必填项

| 变量 | 说明 |
|---|---|
| `DOMAIN` / `WEB_PORT` | 主域名 / 前端端口 |
| `DB_USER` / `DB_PASSWORD` / `DB_NAME` | **密码强随机 ≥ 16 字符** |
| `REDIS_PASSWORD` | **强随机 ≥ 16 字符** |
| `JWT_SECRET` | **≥ 32 字符**(`openssl rand -hex 32`) |
| `JWT_EXPIRES_IN` | 默认 `7d` |
| `CREDENTIALS_ENCRYPTION_KEY` | **≥ 32 字符** 凭证加密 |
| `CORS_ORIGIN` | 单数,如 `https://aizhs.top` |

### 2.2 AI Provider(至少一个)

`STEPFUN_API_KEY` + `STEPFUN_API_BASE`(默认)/ `AGNES_API_KEY` + `AGNES_API_BASE`(备用)/
`GROQ_API_KEY` / `GEMINI_API_KEY` / `OPENROUTER_API_KEY`(免费)/ `OPENAI_API_KEY` /
`ANTHROPIC_API_KEY`(付费)。`LITELLM_MODEL` 默认 `stepfun/step-3.7-flash`。
全部为空时降级 stub 模式,**不可生产**。

Agnes 视频通道(2026-10-30 接入公开计费面 `POST /v1/videos/generations` `{"vendor":"agnes"}`):

**该厂商域名与 key 按账号成对绑定,拆开必然 401**(2026-10-30 四组合直连 `GET /v1/models` 实测):

| 队列 | base URL | 认哪把 key | 本机直连实测 |
|---|---|---|---|
| 主(国内网关) | `https://api.agnes-ai.cn/v1` | 仅新 key | 200,含 `agnes-video-2.5-flash` / `agnes-video-2.5` |
| 备(apihub) | `https://apihub.agnes-ai.cn/v1` | 仅旧 key | 200,同两档 |
| 备(境外域) | `https://apihub.agnes-ai.com/v1` | 仅旧 key | 200(2026-10-23 曾测直连 000,线路会抖;apps/api 的代理名单仍留该 host,见 `relay-outbound-proxy.ts` 头注) |

可选覆盖(不填则整体回退通用通道,**生产最小配置就是什么都不填**):

- base URL 优先级链:`AGNES_VIDEO_API_BASE` → 回退 `AGNES_API_BASE` → 回退代码默认 `https://api.agnes-ai.cn/v1`
- key 优先级链:`AGNES_VIDEO_API_KEY` → 回退 `AGNES_API_KEY`
- 两条队列**都配满**(key+base 成对)才算把视频流切到另一条账号;只配 base 不配 key = 拿 A 账号的 key 打 B 域名,必 401。
- 定价源:`ai_pricing` 迁移 `20261030193000_agnes_video_pricing`(`per_video` + `video_unit='call'`,
  单位=分 ⇒ 对外公示自动折成 ¥0.20/次、¥0.60/次)。管理员改价走 `/admin/ai-pricing`,
  该迁移幂等判据是「该 model 无当前生效行才补」,不会覆盖管理员已设价。
- 上游容量现状(2026-10-30 实测三条队列):提交位全回 `503 video_queue_full`。
  此时**不扣费**(扣费只在提交拿到 taskId 之后),用户拿到带原因的失败响应;
  要不要把「队列满」映射成可重试语义由后手裁,本票不改 `callVendor` 的通用错误面(会波及全部厂商)。

Agnes 图像通道(2026-10-30 同票接入公开计费面 `POST /v1/images/generations` `{"vendor":"agnes"}`):

- **走通用通道**(`AGNES_API_KEY` + `AGNES_API_BASE`),不占用视频那对可选覆盖 —— 图像与文本同属一条队列,
  视频那一对是给「付费视频流单独挂另一账号」用的;图像是同步端点(上游实测 40-50s),无需独立。
- 上游实测(2026-10-30):`agnes-image-2.5-flash` **200 真出图**(返回 `data[0].url`,图床
  `cos-platform-outputs.agnes-ai.cn`);`agnes-image-2.1-flash` 与任何 `n>1` 都回 **429**
  (上游要平台实名认证才放开 rpm)⇒ 本平台对 `vendor=agnes` 的 `n>1` **显式回 400 拒绝**,
  不静默截断成一张(按 n 计费只出 1 张 = 计费与出片两头对不上)。
- 定价源同上迁移 `20261030193000_agnes_video_pricing`,另登记 `per_image` 两行(单位=分/张 ⇒ 公示 ¥0.20/张),
  与视频 flash 档同价(同一族两档媒体同价,上游零成本)。

#### Agnes 生产落地三步(在生产宿主上执行)

**本机不是生产宿主**:`node scripts/check-prod-checkout-foreign-work.mjs` 判 `surface=absent-surveyed`
(765 枚服务枚举完毕,只有本机开发用 `PostgreSQL16IHUI`;`D:\DevEnv\ihui-prod` 不存在)⇒ 下面三步必须在生产宿主上跑。

1. **写密钥面**(生产根 `D:\DevEnv\ihui-prod\apps\api\.env`;改前整份备份到 `D:\DevEnv\backup\` ——
   同机改 env 的既有做法见 §2.5 短信签名那条,含「改中文字段值别让 PowerShell 经手」的坑):
   - `AGNES_API_KEY` = 与 `AGNES_API_BASE` **成对**的那把 key(见上表:国内网关只认新 key)
   - `AGNES_API_BASE` = 对应域名(如 `https://api.agnes-ai.cn/v1`)
   - 可选:`AGNES_VIDEO_API_KEY` + `AGNES_VIDEO_API_BASE`(成对),用于把付费视频流单独挂另一个账号
   - 改完 `nssm restart IHUI-API` → 回读这两行确认(不回显密钥原文)
2. **落定价行**(幂等,不覆盖管理员已设价):
   `pnpm --filter @ihui/database db:migrate` → `pnpm --filter @ihui/database db:check`
   (部署环 `IHUI-DEPLOYLOOP` 每 60s 轮询 origin/main,也会自动跑这步)
3. **验三处**(任一不过即未落地):
   - 定价行在册(单位是分,`/api/ai-pricing` 已回传 `billingMode` / `perUnitPrice` / `videoUnit`):

     ```powershell
     curl -s http://127.0.0.1:8802/api/ai-pricing | jq '.data.items[] | select(.modelId|startswith("agnes-")) | {modelId,billingMode,perUnitPrice,videoUnit}'
     ```

     期望 4 行:`agnes-video-2.5-flash`(per_video / 20 / call)、`agnes-video-2.5`(per_video / 60 / call)、
     `agnes-image-2.5-flash`(per_image / 20)、`agnes-image-2.1-flash`(per_image / 20)
   - 视频真出片(平台 API Key 需带 `videos:write` 能力位):

     ```powershell
     curl -s -X POST http://127.0.0.1:8802/v1/videos/generations -H "Authorization: Bearer <平台 API Key>" -H "content-type: application/json" -d '{"model":"agnes-video-2.5-flash","prompt":"a red apple","vendor":"agnes"}'
     ```

     上游队列满时回 503/502 且带「视频队列已满」原因,**不扣费**(扣费只在拿到 taskId 之后)
   - 图像真出片:

     ```powershell
     curl -s -X POST http://127.0.0.1:8802/v1/images/generations -H "Authorization: Bearer <平台 API Key>" -H "content-type: application/json" -d '{"model":"agnes-image-2.5-flash","prompt":"a red apple","vendor":"agnes"}'
     ```

     期望 `data[0].url`;`n>1` 必被本平台回 400(上游 rpm 限制,见上)

### 2.3 可选

| 变量 | 默认 | 说明 |
|---|---|---|
| `PROMETHEUS_PORT` / `GRAFANA_PORT` / `NODE_EXPORTER_PORT` | 8815 / 8816 / 9100 | 主机映射 |
| `GRAFANA_ADMIN_USER` / `GRAFANA_ADMIN_PASSWORD` | `admin` / `ihui-admin` | **生产必改强密码** |
| `ENABLE_WORKER` / `AI_CALLBACK_SECRET` | `true` / _(空)_ | BullMQ Worker / ai-service 回调校验(建议配置) |
| `EDU_ARREAR_REMIND_CHANNELS` | `wechat` | 每天 09:00 欠费自动催缴的外发通道,可 `sms` 或 `wechat,sms`。**默认不开短信**——那是按名单计费的批量动作,须运营显式确认;未配短信密钥时逐收件人回 `not_configured`,该人没留号码回 `no_phone`,两者都不算"已送达" |
| — 催缴效果怎么查 | `GET /api/edu-ai-management/fee-reminder/stats?days=30` | 按通道/状态/日聚合的**留痕**统计(留痕≠送达,该说明随响应 `caveat` 字段返回)。要看真实触达率需先把逐收件人回执持久化 |
| `OTEL_ENABLED` / `DATABASE_READ_REPLICA_URL` | `false` / _(空)_ | OpenTelemetry / 读副本 |

### 2.4 微信支付(生产必填)

- 缺 `WX_PAY_PRIVATE_KEY` → API 启动中止(`apps/api/src/index.ts` 的 `checkProductionConfig`)
- 缺 `WX_PAY_PLATFORM_CERT` → API 启动中止(回调验签失败)
- 证书位置:`cert/` 目录(`.gitignore` 已配置 `cert/`、`*.pem`、`*.p12`、`*.key`)

### 2.5 短信通道(阿里云)运行事实

**签名口径:以"通知腿实测回执"为准,不看控制台的报备状态标签。**(2026-10-28 实测结论)

- **在用签名 = `ALI_SMS_SIGN_NAME=吉林省爱智汇人工智能科技`**(旧那枚;2026-10-28 曾切到新签名,实测后又回退)。它控制台现读三家运营商**全部「报备失效」**,但当天 18:28 用通知模板 `SMS_512532075` 实测回执 **DELIVERED** ⇒ 状态标签与真实送达能力相反,标签不能当判据(阿里云公告本身也写明"会出现报备结果为『报备成功』但部分短信发送失败")。
- **新签名「爱智汇人工智能」的运营商端口尚未生效**:同日 18:06 同一枚通知模板 + 新签名 ⇒ **`PORT_NOT_REGISTERED`**。其报备状态现读为移动/联通「已报备待验证」、电信「报备中」。
- **⚠ 验证码腿的 DELIVERED 不能当"新签名可用"的证据**:16:49 与 17:55 两枚验证码用新签名发都回执 DELIVERED,看着像通了——那是下面这档兜底替我们发的。**要判一枚签名真能不能用,只能测通知腿**(通知/营销无兜底遮蔽)。
- **验证码兜底解决方案已开通**(2026-10-28,控制台「国内消息设置 → 验证码兜底解决方案配置」):验证码因签名报备失败时,云侧自动替换为应急签名【北京速通互联科技】重发,自定义签名过审上线后自动还原。**用户报"收到的签名不是我们的"先查这一档**——不是被入侵也不是代码 bug。该档只作用于验证码类,通知/营销不受影响。
- **切换的前置判据**(满足再动 `.env`):用通知模板以新签名真发一枚 → 云侧回执 `DELIVERED` 而非 `PORT_NOT_REGISTERED`。旧签名来源是"已上线 APP"(运营商不再支持该来源),终局一定要走,但走早了通知/催缴腿会静默失败。
- **模板 21 枚**:20 过审;`SMS_512600566 学费催缴通知` 于 2026-09-30 因"模板含禁止发送内容"未过审 ⇒ 催缴实际走 `SMS_512575533 学费缴费提醒`(`ALI_SMS_ARREAR_TEMPLATE_CODE`)。全量清单与逐枚审核状态看控制台「国内消息 → 模板管理」(AK 只在本机 `.env`,仓内不提供云侧清单器)。
- **套餐包余量 195 条 / 预警值 305**(2026-10-28 现读)⇒ 已低于预警值;充值与购买套餐包是付费动作,归机主。
- **通道健康**:`scripts/check-sms-channel-health.mjs`(只读,挂 git-guardian 巡检)吃投递审计表,`PORT_NOT_REGISTERED` / `OUT_OF_SERVICE` 命中即报警;它读的是**本实例 DSN 指向的那张表**,本机直发 SDK 不进该表 ⇒ 只有生产侧有料。云侧余量看控制台概览页。
- **改签名的做法**:改生产 `D:\DevEnv\ihui-prod\apps\api\.env` 的 `ALI_SMS_SIGN_NAME` 单键(先整份备份到 `D:\DevEnv\backup\`)→ `nssm restart IHUI-API` → 回读校验。2026-10-28 两次往返实测:改→重启到 RUNNING→公网 `POST /api/auth/sms/code` 返 `sent:true`;回退同路径,行数 409/409 不变、字节差与签名字数差吻合。**改中文字段值别让 PowerShell 经手**(5.1 按 ANSI 读无 BOM 脚本、cmd 码页吃中文),用 `ssh <host> "node -"` 从 stdin 喂脚本、目标值以 UTF-8 hex 传输。

---

## 3. 数据库初始化

生产 db / redis 由 `IHUI-PG` / `IHUI-REDIS` 服务(nssm)常驻,无需容器编排:

```powershell
# 1. 确认数据服务在跑
sc query IHUI-PG | findstr STATE ; sc query IHUI-REDIS | findstr STATE

# 2. 应用迁移(在生产 checkout D:\IHUI-AI 下,Node/pnpm 走 D:\DevEnv 注入的 PATH)
pnpm install
pnpm --filter @ihui/database db:migrate
pnpm --filter @ihui/database db:check

# 3. 灌入种子(仅首次/重置;7 步模式化 + 容错隔离)
pnpm --filter @ihui/database seed
# 单步:pnpm --filter @ihui/database seed -- --step=ai-fresh-2026

# 4. 验证
curl -s http://127.0.0.1:8802/api/health/ready
```

---

## 4. 服务清单与启动顺序

全部服务由 NSSM 托管(`AUTO_START`,开机自启),`sc query` 实测清单(2026-09-21):

| 服务 | 职责 |
|---|---|
| `IHUI-PG` / `IHUI-REDIS` | PostgreSQL 18 / Redis 7 |
| `IHUI-AI-SERVICE` | FastAPI 8803(uvicorn 源码直跑) |
| `IHUI-API-ROUTER` | **API 公网入口**：监听 127.0.0.1:8802,反代到当前活跃色(读 `deploy\run\api-bluegreen.json`) |
| `IHUI-API-BLUE` / `IHUI-API-GREEN` | 蓝绿后端(8842 / 8843,pwsh → tsx,目录 `D:\DevEnv\ihui-prod\apps\api`);活跃色 Running、备用色 Stopped |
| `IHUI-API` | **已退役(2026-10-28)**:蓝绿前的旧单体,SCM 保留 Manual/Stopped;**勿拉起**(会与 ROUTER 抢 8802) |
| web(8801) | Next.js;由 `ihui-deploy.ps1` 拉起的常驻 Node 进程(非 nssm),重启机后由 deployloop 首轮部署恢复 |
| `IHUI-DEPLOYLOOP` | **自动部署循环**:`pwsh -File ihui-deploy-loop.ps1 -Daemon -IntervalSeconds 60`,每 60s 轮询 origin/main |
| `IHUI-GIT-GUARD` | git 写入守门(防并发破坏) |
| `IHUI-PG-BACKUP` | PostgreSQL 每日备份 |
| `IHUI-MONITOR` / `ihui-prometheus` / `ihui-grafana` / `ihui-alertmanager` / `ihui-alert-bridge` | 监控告警栈 |
| `ihui-loki` / `ihui-promtail` | 日志聚合 |
| `ihui-pg-exporter` | PG 指标导出 |
| `IHUI-OLLAMA` | 本地模型推理 |
| `Cloudflared` | Cloudflare Tunnel(对外入口) |

依赖与启动顺序:

```
IHUI-PG / IHUI-REDIS ──► IHUI-AI-SERVICE ──► IHUI-API ──► web(8801)
        └────────────────────────► IHUI-DEPLOYLOOP(每 60s 轮询部署)
Cloudflared(入口) ──► 8801/8802
```

```powershell
# 常用服务操作
sc query IHUI-API | findstr STATE      # 看状态(期望 4 RUNNING)
nssm restart IHUI-API                  # 重启 api
nssm get IHUI-API AppStderr            # 看服务日志路径
Get-Content D:\DevEnv\logs\svc-api-nssm-err.log -Tail 30   # api 崩溃日志
Get-Content D:\IHUI-AI\deploy\win\deploy-loop.log -Tail 50 # 部署循环日志
```

---

## 5. 健康检查端点清单

### 5.1 API(Fastify 8802,实现 `apps/api/src/routes/health.ts`)

| 端点 | 用途 |
|---|---|
| `GET /api/health` / `/health/live` | 存活检查 / 轻量存活(不查依赖) |
| `GET /api/health/ready` | 就绪检查(DB + Redis + AI service + 微信支付) |
| `GET /api/health/metrics` / `/health/history` | 指标摘要 / 最近 100 次 ready 历史 |

`/api/health/ready` 的 `checks`:

| check | status | 阻塞 ready? |
|---|---|---|
| `database` | ok / error | ✅(error 返回 503) |
| `redis` | ok / error / skip | ✅(除 skip) |
| `aiService` | ok / error / unreachable | ❌(降级,仅 warning) |
| `wechatPay` | ok / partial / missing | ❌(降级,仅 warning) |

### 5.2 其他服务

| 服务 | 端点 |
|---|---|
| ai-service(FastAPI 8803) | `GET /health`、`GET /metrics` |
| Crew(在 API 内,前缀 `/api/crew`) | `GET /api/crew/health`、`/agents`、`/models` |
| Prometheus / 大屏 / Node Exporter / Jaeger | `:8815/-/healthy`、`:3001/api/health`、`:9100/metrics`、`:16686/` |

```bash
curl -s http://localhost:8802/api/health/ready | jq . && curl -s http://localhost:8803/health && curl -s http://localhost:8815/-/healthy
```

---

## 6. 部署流程(push → Windows 服务自拉)

**标准流程就是 `git push origin main`,无需任何手工操作**:

```
push origin/main
  └─► IHUI-DEPLOYLOOP(nssm 服务,每 60s 轮询)
        └─► deploy\win\ihui-deploy.ps1(阶段失败即中止,不切流):
              1. git fetch + 以 FETCH_HEAD 计算落后提交数(behind=0 幂等退出)
              2. git merge --ff-only FETCH_HEAD(禁 force,不动他人未提交改动)
              3. 备份当前 web 构建产物(.next → .rollback)
              4. 重建 web(next build);api/ai-service 源码直跑(tsx/uvicorn)无需构建
              5. 重启 NSSM 服务(IHUI-API / IHUI-AI-SERVICE / web)
              6. 健康门禁:web 200 + /api/health ok + ai-service 8803/health 可达
              7. 门禁未过 → 自动回滚(恢复 .rollback 构建 + 重启)
```

关键实现与加固(实测沉淀,见脚本头注释):

- 并发锁:`deploy\win\.deploy.lock`(PID 存活检测,死锁自动清理),daemon 与手工部署互斥
- 日志:`deploy\win\deploy-loop.log`,50MB 自动轮转保留 5 份,时间戳带时区(生产机时钟为 UTC)
- 服务上下文 PATH 不含 node/pnpm,脚本显式前置 `D:\DevEnv\runtimes\node` 等(否则 pnpm build 报 '"node"' 不是内部或外部命令)
- 计划任务(SCHTASKS)在本机被安全策略禁用且模块损坏(2026-09-13 实测三重不可用),周期任务一律走 nssm 服务

### 6.1 手动操作

> **AI 会话 / 自动化禁止执行下面四条直跑命令**:`pwsh -File` / `powershell -File` 会新开一个**可见控制台**并持续整个构建,桌面会长时间挂着窗口(2026-11-27 4688 已锁定创建者 = agent 沙箱 pwsh)。会话侧唯一入口是投递 marker,由 Session 0 的 `IHUI-DEPLOYLOOP` 无窗口执行:
>
> ```powershell
> node D:\IHUI-AI\scripts\prod-deploy-now.mjs --no-wait   # 秒回;进度看 deploy\win\deploy-loop.log
> ```

以下四条只供**人工在自己已打开的终端里**排障:

```powershell
cd D:\IHUI-AI
powershell -ExecutionPolicy Bypass -File deploy\win\ihui-deploy.ps1 -dryrun        # 只 fetch+报告差距
powershell -ExecutionPolicy Bypass -File deploy\win\ihui-deploy.ps1 -diagnose      # 只读诊断(仓库/网络/服务/锁/日志)
powershell -ExecutionPolicy Bypass -File deploy\win\ihui-deploy.ps1 -deployLatest  # 强制部署到 origin/main
powershell -ExecutionPolicy Bypass -File deploy\win\ihui-deploy.ps1 -rollbackOnly  # 仅用上次 .rollback 恢复
```

`scripts/deploy-online.ps1` 是早期一键部署脚本(pull + web 构建 + 拉服务 + 资产指纹验证),日常优先用 `ihui-deploy.ps1`;`deploy/` 下 Docker/Nginx 蓝绿配置(`docker-compose.blue/green.yml`、`deploy/nginx/upstream-*.conf`)已弃用仅存档。

### 6.2 部署前自检(推送者守则,2026-09-21 事故沉淀)

deployloop 会**原样拉取 main**,推送残缺代码 = 生产直接 502。推送前必须:

1. `pnpm --filter @ihui/api typecheck && pnpm --filter @ihui/api build`(本地能构建 ≈ 生产能启动)
2. **新增 `import './xxx.js'` 时,确认被引文件已 `git add`**(2026-09-21 事故:hub 引 12 个模块只推了 6 个,生产 `ERR_MODULE_NOT_FOUND` 循环崩溃)
3. 迁移类提交单独先行,给 deployloop 留出拉取间隔,避免"代码已到迁移未跑"

---

### 6.3 已退役通道:`blue-green-deploy.yml`(2026-09-07)

该工作流面向 Linux + Docker Compose + Nginx upstream 的蓝绿架构,该架构已于 **2026-09-07** 退役
(生产改为原生 Windows + NSSM + Cloudflare Tunnel)。文件保留仅为可追溯,不再承担任何部署:

- 首个 step 是 fail-fast 闸:未显式传 `confirm_retired=yes` 即打印「真实部署走 deployloop」并退出;
- 不要把它改成 `continue-on-error`、不要降级成假成功、不要删除;
- 真正部署看本文 §0 与 §6,只认 `IHUI-DEPLOYLOOP`。

## 7. 回滚流程

```powershell
# 应用层(首选):用上次健康构建直接恢复(.rollback 由每次部署自动生成)
cd D:\IHUI-AI
powershell -ExecutionPolicy Bypass -File deploy\win\ihui-deploy.ps1 -rollbackOnly

# 应用层(代码回退):revert 出问题提交后 push,deployloop 60s 内自动拉取重部署
git revert <bad-commit> && git push origin main

# 服务层:仅重启某个服务
nssm restart IHUI-API

# 数据库回滚(高风险,必须先备份;drizzle 不支持自动 down,需手写 SQL)
node apps/api/scripts/pg-backup.mjs   # 先备份
psql -U $DB_USER -d $DB_NAME < rollback-XXXX.sql ; nssm restart IHUI-API

# 配置回滚
git log --oneline -5 -- .env.production ; git checkout <previous-commit> -- .env.production
nssm restart IHUI-API ; nssm restart IHUI-AI-SERVICE
```

---

## 8. 监控与告警

**监控栈**(配置在 `monitoring/`):Prometheus(8815,抓 api / ai-service / node-exporter,配置 `prometheus/prometheus.yml` + `alerts.yml`)、Grafana(8816,默认 `admin` / `ihui-admin`,**生产必改**,配置 `grafana/`)、Node Exporter(9100,主机指标)、Jaeger(16686,分布式追踪)、OTLP Collector(4318,导出 Jaeger + Prometheus)、Alertmanager(9093,告警路由,若启用)。

**关键告警**:

| 告警 | 触发 | 严重度 |
|---|---|---|
| ApiDown / DbDown / RedisDown | `up{job="*"} == 0` 持续 1 分钟 | Critical |
| ApiHighErrorRate / ApiHighLatency | 5xx > 5% / P95 > 2s 持续 5 分钟 | High |
| DbConnectionPoolExhausted | `pg_stat_activity_count` > 80% max | High |
| RedisMemoryHigh | `used / max > 90%` | High |
| CertExpiringSoon | 微信支付证书剩余 < 30 天 | Medium |

---

## 9. 备份与恢复

**保留策略**:PostgreSQL 全量(每日,`IHUI-PG-BACKUP` 服务执行)、Redis AOF(常驻)+ RDB、配置(git 永久)、web 构建(`D:\DevEnv\backups\deploy`,最近若干次,供 `-rollbackOnly`)。

```powershell
# 手动备份(项目脚本)
node apps/api/scripts/pg-backup.mjs

# 恢复(先停 api 避免写入冲突;psql 连接参数取自生产 .env)
nssm stop IHUI-API
psql -U $DB_USER -d $DB_NAME < backup-20260718.sql
nssm start IHUI-API

# Redis(AOF 已开启;RDB 手动触发)
redis-cli -a $REDIS_PASSWORD BGSAVE
```

---

## 10. 常见故障排查

### 10.1 数据库连接失败

**症状**:`/api/health/ready` 返回 `checks.database.status = "error"`,日志含 `ECONNREFUSED` 或 `password authentication failed`。**原因**:`DB_PASSWORD` 不一致(占位符未替换)、连接数耗尽、IHUI-PG 未运行。

```powershell
sc query IHUI-PG | findstr STATE                                  # 服务状态
Get-Content D:\DevEnv\logs\svc-*.log -Tail 50                     # 相关服务日志
psql -U $DB_USER -d $DB_NAME -c "SELECT 1;"                        # 直连
psql -U $DB_USER -d $DB_NAME -c "SELECT COUNT(*) FROM pg_stat_activity;"  # 活跃连接
```

### 10.2 Redis 内存满

**症状**:API 报 `OOM command not allowed` 或限流失效。**处理**:IHUI-REDIS 服务参数追加 `--maxmemory 1gb --maxmemory-policy allkeys-lru`(`nssm get IHUI-REDIS AppParameters` 查看后 `nssm set ...` 修改并 `nssm restart IHUI-REDIS`)。

```powershell
redis-cli -a $REDIS_PASSWORD INFO memory | findstr "used_memory_human maxmemory_human maxmemory_policy"
redis-cli -a $REDIS_PASSWORD --bigkeys
```

### 10.3 API 502 Bad Gateway

**症状**:Cloudflare 返回 502(`error code: 502`),前端 API 调用失败。**含义**:Tunnel 活着但源站 8802 无监听——api 进程没起来(典型:新代码 import 缺失/配置缺失导致启动即崩,nssm 反复拉起反复崩)。web 8801 正常而 api 502 时,先查服务与崩溃日志。

**实战案例(2026-09-21)**:推送者提交 `ai-vendors.ts`(引 12 个子模块)但漏推 7 个文件 → 生产 pull 后 `ERR_MODULE_NOT_FOUND` 循环崩溃 → 全站 API 502 约 2 小时。修复:补推缺失文件 + `git pull` + `nssm restart IHUI-API`。教训见 §6.2。

```powershell
sc query IHUI-API | findstr STATE                                    # 服务 RUNNING ≠ 8802 在听,必须看端口
netstat -ano | findstr :8802 | findstr LISTENING                     # 有监听才说明进程活着
Get-Content D:\DevEnv\logs\svc-api-nssm-err.log -Tail 35             # 崩溃根因(启动错误在这)
curl.exe -s -o NUL -w "%{http_code}" http://127.0.0.1:8802/api/health  # 源站直连
cd D:\IHUI-AI ; git log --oneline -1                                 # 确认生产代码版本
# 修复后:git pull + nssm restart IHUI-API;或整体重部署 ihui-deploy.ps1 -deployLatest
```

### 10.4 WebSocket 断连

**症状**:聊天 / Crew 流式执行中断,前端报 `WebSocket disconnected`。**原因**:代理层未配 `Upgrade` / `Connection` 头、读超时过短(需 86400s)、JWT 过期、`ENABLE_WORKER=false`、Redis pub/sub 异常。

```powershell
Select-String -Path D:\DevEnv\logs\svc-api-nssm.log -Pattern "websocket" | Select-Object -Last 20
npx wscat -s "ws://127.0.0.1:8802/ws/chat?token=<JWT>"               # 需 JWT
redis-cli -a $REDIS_PASSWORD PSUBSCRIBE '*'
```

### 10.5 AI Service 不可达

**症状**:`/api/health/ready` 返回 `checks.aiService.status = "unreachable"`,聊天 / Crew 不可用。**注**:全部 provider key 为空时,ai-service 降级 stub 模式(返回模拟响应)。

```powershell
sc query IHUI-AI-SERVICE | findstr STATE
curl.exe -s http://127.0.0.1:8803/health                             # 直连
Get-Content D:\DevEnv\logs\svc-ai-service*.log -Tail 50
# provider key 配置见生产 .env(STEPFUN/AGNES/OPENAI/ANTHROPIC 等)
```

### 10.6 App 提示「网络较慢」(公网高 TTFB,2026-10-14 诊断立档)

**症状**:手机 App 顶部琥珀横幅「网络较慢」(慢网 ≠ 断网);公网 `https://api.aizhs.top/api/health` TTFB 1.5–4.4s。**服务端无故障**:handler 零 I/O、纯内存返回(`apps/api/src/routes/health.ts:24-31`),SLA 口径 P99 100ms 已含代理;延迟 ~99% 花在**链路**上。

**链路分段画像**(真机 Redmi 5G + 本机双向实测):

| 段 | 实测 | 性质 |
|---|---|---|
| 手机(移动 5G)→ CF anycast 边缘 | ICMP RTT min/avg/max = 353/493/586ms | 物理下限,不可消除 |
| TLS 握手 | 单独 0.8s(≈1.6 RTT) | 跨境 RTT + QUIC 重传叠加 |
| 请求/响应全程 TTFB | 1.5–4.4s,长尾 6.37s | 见下方根因① |
| CF 边缘 → cloudflared → 源站 8802 | TLS 后仍 +0.7–0.9s | 根因①主战场 |
| Fastify handler | 1–5ms(本机 PG 0.3–2ms) | 非瓶颈 |

**根因①(可修,主因):cloudflared 传输协议为默认 QUIC。** 国内运营商对跨境 UDP 的 QoS 远差于 TCP;仓内 2026-08-05 既有读数「http2 比 quic 公网 TTFB 快约 2 倍」(`deploy/scripts/prod-bundle/health-check-bare.ps1:156`),且该健康检查第 10 项**长期因服务未带 `--protocol http2` 而 WARN** —— 但安装端(`deploy/scripts/prod-bundle/cloudflared/install-service-windows.ps1`)与启动端(`scripts/start-cloudflared-tunnel.ps1`)此前都不写协议参数,守门只能干喊。2026-10-14 起两处已从源头固化 `--protocol http2`(仅对**新装/重启加载**生效;存量运行中的服务不重装不会变,见下)。

**生产主机存量服务切换(免重装,注册表直改 + 重启)。** 生产主机 = `deploy/scripts/prod-bundle/` 的目标 Windows 主机(cloudflared 服务 + api:8802 所在机)。**2026-12-14 复核修正**:早先「开发机不是生产机、开发机无 cloudflared 二进制」的断言已不成立 —— 本机(长春联通)已装 cloudflared 并在跑 `ihui-local2` / `ihui-legs` 两条隧道,公网 `www` / `api` / `file` 的 DNS 也都收敛到本机的 `ihui-local2`;另有一台主机 `175.17.199.158` 在跑 `ihui-local`。拓扑与故障处置见 10.7。以下命令**只对承载 `Cloudflared` 服务的机器有意义**;切换窗口期内经该服务的全站流量会断,约数十秒:

```powershell
# 1. 看当前协议(期望输出含 --protocol http2)
(Get-CimInstance Win32_Service -Filter "Name='Cloudflared'").PathName

# 2. 切换 http2(把 <TOKEN> 换成 CF Zero Trust 隧道 token;或用仓内安装脚本免 token:
#    & 'C:\Program Files (x86)\cloudflared\cloudflared.exe' service uninstall
#    & 'C:\Program Files (x86)\cloudflared\cloudflared.exe' service install <TOKEN> --protocol http2)
$cf = 'C:\Program Files (x86)\cloudflared\cloudflared.exe'
$tok = '<TOKEN>'
sc.exe config Cloudflared binPath= "`"$cf`" service run $tok --protocol http2"
Restart-Service Cloudflared
(Get-CimInstance Win32_Service -Filter "Name='Cloudflared'").PathName   # 复核已生效

# 3. 回滚(确认 http2 反而更慢时):去掉 --protocol http2 改回默认 QUIC 后同样重启
```

**验证**:重跑 `deploy/scripts/prod-bundle/health-check-bare.ps1` 第 10 项转 PASS;公网复测 TTFB 应显著回落(仓内旧读数预期减半);App 横幅随之消失。

**根因②(物理下限,不可修,只能校准阈值):** 手机→CF 边缘 RTT ~493ms,一次 HTTPS 探针需 TCP 1 RTT + TLS 1–2 RTT + 请求 1 RTT ≈ 4 RTT ≈ 2s 起步(`apps/mobile-rn/src/lib/network-probe.ts:30-35` 同源注释)。而旧慢网阈值 `slowLatencyMs = 1500ms`(`packages/shared/src/utils/connectivity.ts:72`)低于该物理下限 ⇒ 即使链路最优,横幅也常态化亮起。**机主已拍板(2026-10-14):上调至 `2500ms`**(`connectivity.ts:72`),高于 http2 后正常 TTFB 上限 ~2.2s,只为真·劣化(单轮最快应答 ≥ 2500ms)亮横幅,健康跨境链路不再误判。该调整不改变"慢网 ≠ 断网"语义(G-1113920 锁),离线/未判定档位逻辑未动。

**根因④(2026-10-16 立案,本机实测,跨境段硬约束):** 公网入口 TTFB 1.3s~16.4s、约一半请求 25s 超时,而同轮 `127.0.0.1:8801` 只要 3~17ms。逐项排除与定档见下表 —— 结论是**慢在「本机(长春联通)↔ Cloudflare 洛杉矶 PoP」这条跨境段**,不是服务、不是隧道进程、也不是本机拥塞。

| 判据 | 实测(2026-10-16 23:16–23:55 +0800) | 结论 |
|---|---|---|
| 本地直连 8801(`/sso/login`、`/api/health`) | 3–17ms,全 200 | 服务段排除 |
| 公网 TCP 建连 / TLS 握手 | 0.30s / 0.64s(能完成) | 边缘可达 |
| 公网 TTFB | 1.30s ~ 16.36s,约一半 >25s 超时 | 卡在回源那一跳 |
| cloudflared metrics `server_locations` | 4 条腿全部 lax05/lax09/lax12/lax13(洛杉矶) | 跨境段落点在美国 |
| ICMP 到 1.1.1.1 / 站点 IP 104.21.15.184 | ≈300ms / ≈700ms(对照阿里 DNS 223.5.5.5 = 19ms) | 跨境段又远又丢包 |
| TCP 重传率(30s 窗口) | 27% | 丢包实证 |
| 上行占用 | 198 KB/s(≈1.6Mbps);ICMP 0 丢包;MTU 1500 + DF 通 | 非拥塞、非 MTU 黑洞 |
| 重启 Cloudflared 后 4 分钟复测 | 仍 10–16s / 超时 | 重启不治,不是腿坏了 |

**可行动的两条路(除此之外都是白查):**

1. **换出口** —— 让 cloudflared 到 CF 边缘的流量走一条到 CF 更近的线路(代理 / 中转机,落点争取 nrt / icn / sin / hkg)。`--region` 参数**只支持 `us`**(Cloudflare 官方口径),本机已在美国 ⇒ 没有「选更近 PoP」的旋钮;`--edge-ip-version` 只切地址族,实测 IPv4 / IPv6 同样劣化(1.3s vs 10.4s,均伴随超时),也不治本。
2. **减少回源** —— 提高 CF 边缘缓存命中率(静态资源长缓存 / Cache Rules),把跨太平洋回源的次数压下去;顺带把监控探针自身的回源频次降下来(它每轮 12–24 次请求,本身就是这条劣化链路的加压者)。

**隧道侧可观测性(2026-10-16 补齐两条,今天定位时就是缺这两样):**

1. **指标时间轴(已自动,零人工)**:`scripts/record-tunnel-metrics.mjs` 每 15 分钟把 cloudflared metrics 的白名单指标**追加一行**到 `.ihui-agent/state/tunnel-metrics.jsonl`(腿数 / 累计请求 / 回源错误 / 落点 PoP / 进程启动时刻 / origin 连接均值),并给出与上一轮的差分 —— **进程重启过则差分记 `null`**(不同进程的累计值相减会得出负数或天量,是台账污染的头号来源)。派发点 `git-guardian.mjs: auditTunnelMetrics()`。回看:`tail -n 50 .ihui-agent/state/tunnel-metrics.jsonl`。**为什么不挂 Prometheus**:metrics 端点**端口每次启动会变**,静态 target 天然会漂;本尺子按 pid 从 netstat 现读端口。
2. **运行期日志(2026-10-17 已落地)**:Cloudflared 服务 ImagePath 曾为裸 `tunnel run`,隧道握手 / 重连错误不落任何文件。已补 `--logfile D:\DevEnv\logs\cloudflared.log --loglevel info`,当前 ImagePath(全局位写法):

   ```
   "C:\Program Files\cloudflared\cloudflared.exe" --logfile D:\DevEnv\logs\cloudflared.log --loglevel info tunnel run --protocol http2 --token-file C:\ProgramData\cloudflared\token
   ```

   ⚠️ **血的教训(2026-10-17 实测)**:`--logfile` / `--loglevel` 是**全局 flag,必须放在子命令 `tunnel run` 之前**。cloudflared 2026.7.3 若按 `tunnel run ... --logfile ...` 子命令后置写法传递,服务模式直接秒退(SCM 报「函数不正确」,即 exe exit 1),而**前台探测是秒退 code=0 且零输出**——极易误判为「参数被接受」。正确姿势与踩坑记录:

   ```powershell
   $p = 'HKLM:\SYSTEM\CurrentControlSet\Services\Cloudflared'
   $cur = (Get-ItemProperty -Path $p).ImagePath
   if ($cur -notmatch '--logfile') {
     # 全局位:flag 插在 cloudflared.exe 之后、tunnel 之前;原值以引号包裹 exe 路径
     $new = $cur -replace '^(.*?cloudflared\.exe")\s*(.*)$', '$1 --logfile D:\DevEnv\logs\cloudflared.log --loglevel info $2'
     [Microsoft.Win32.Registry]::LocalMachine.OpenSubKey('SYSTEM\CurrentControlSet\Services\Cloudflared', $true).
       SetValue('ImagePath', $new, [Microsoft.Win32.RegistryValueKind]::String)
   }
   (Get-ItemProperty -Path $p).ImagePath      # 复核已生效
   Restart-Service Cloudflared
   ```

   验证三连:服务 `Running` ⇒ `D:\DevEnv\logs\cloudflared.log` 开始生长 ⇒ `curl --noproxy '*' https://aizhs.top/` 200(**必须绕代理**,bash 默认走 7897 会得出假结论)。改错值时的回滚:写回原 ImagePath + `Start-Service Cloudflared`,窗口约 1 分钟。前台探测 flag 形态:`& cloudflared.exe --logfile <tmp> --loglevel info tunnel run --protocol http2 --token-file ...`(10 秒内退 = 参数没被接受)。

**已固化的判据:** `scripts/check-tunnel-leg-health.mjs` 新增第五维 `edge-location`(读本机 cloudflared metrics 的 `server_locations`,metrics 端口按 pid 从 netstat 现读、不硬编码)。落点全在非亚太 PoP 时**只报数不判红**(本机在国内、CF 无大陆 PoP ⇒ 这是常态形态,判红即 §12e 恒红门),并在正文写明「入口慢先归因跨境段,别去查 web/api」;`scripts/git-guardian.mjs` 的入口段出路同步点名该维。运维读法:`node scripts/check-tunnel-leg-health.mjs --json`。

**根因③(远期,需预算):** CF 边缘→源站段走公网绕行。Cloudflare Argo Smart Routing(付费订阅)可让该段走 CF 优化骨干;曾为 `api.aizhs.top` 设想的「优选 IP」机制(`deploy/cf-preferred-ip.mjs`)已于 2026-10-22 整链退役删除(靶记录 img.aizhs.top 零消费方且已 NXDOMAIN、CloudflareST.exe 不存在、Tunnel CNAME 形态本不适用——前提全失,勿再排期);边缘减压改由 Cache Rules 承接(aizhs.top 静态扩展名 1 年 + `/_next/static` immutable + `api.aizhs.top /api/*` GET 尊重源站头,实测公开端点 `cf-cache-status: HIT`、无缓存头端点 DYNAMIC 不缓存)。

### 10.7 公网全站 530 / Cloudflare 1033(隧道活着但公网不通,2026-12-14 实测立档)

**症状**:`www.aizhs.top` 首页打得开(但响应头 `cf-cache-status: HIT`、`age` 数千秒,是旧缓存),其余路径与 `api.aizhs.top` 全部 530,响应体 `error code: 1033`。

**1033 的准确含义**:Cloudflare 按 DNS 里那条隧道 CNAME 找 cloudflared,**该隧道 UUID 当前没有任何在线连接**。它与 502(隧道在线但源站那一跳连不上)是两回事,看错误码就能分开,别混着查。

**处置时容易踩的三个现场事实**(本机实测):

1. **进程健康 ≠ 隧道健康 ≠ 公网可用**。当天两条隧道进程都在、metrics `/ready` 都返回 `readyConnections:4`、本机 8801/8802/8805 全 200,公网仍 1033 持续数小时 —— 根因是 **DNS 的 tunnel CNAME 指向了一条已删除的隧道(675929a)**。判隧道健康看 metrics(`http://127.0.0.1:20243/ready`、`20244`),判公网可用必须真回源打一次并带随机参数绕开 CF 缓存。
2. **公网走哪条隧道由 DNS 的 tunnel CNAME 决定,不由本机跑着哪条决定**。`cloudflared tunnel list` 能看到账号下全部隧道与各自活跃连接数。
3. **`cloudflared tunnel route dns --overwrite-dns <tunnel> <hostname>` 是免控制台、免 API token 的纠正通道**(用 `~/.cloudflared/cert.pem` 的账号身份)。不加 `--overwrite-dns` 会报 `code: 1003 ... record with that host already exists`。

```powershell
$cf = 'C:\Program Files (x86)\cloudflared\cloudflared.exe'
& $cf tunnel list                                                   # 哪条隧道有活跃连接
& $cf tunnel route dns --overwrite-dns ihui-local2 www.aizhs.top     # 纠正到活跃隧道
& $cf tunnel route dns --overwrite-dns ihui-local2 api.aizhs.top
& $cf tunnel route dns --overwrite-dns ihui-local2 file.aizhs.top
```

**hostname → 隧道 → 源站的真值(2026-12-14 21:55 核验)**:

| hostname | 隧道 | 源站 |
|---|---|---|
| www.aizhs.top | ihui-local2 (c783f6cd) | 127.0.0.1:8801 |
| api.aizhs.top | ihui-local2 | 127.0.0.1:8805 |
| file.aizhs.top | ihui-local2 | 127.0.0.1:8805 |
| bsm.aizhs.top | ihui-local (516969d7) | 127.0.0.1:8801(该子域无 Next 路由,正常返 404) |

**为什么收敛到 ihui-local2**:`ihui-local`(516969d7)上有两个 connector —— 本机与另一台主机(`175.17.199.158`,只开放 8801,22/3389/5985 全关)。那台主机能把请求接进隧道,但回源那一跳不稳,双活下实测 10 连里有 1 次 502(`200×7 + 502×1`);收敛到只有本机 connector 的 `ihui-local2` 后 10/10 全 200。

**守护已治本**:`deploy/local-prod/ensure-tunnel-legs.ps1` 原来只判「进程在不在」,这次故障它全程零动作、也看不见。现已升级为**四层判据 + 两级自愈**(每 5 分钟,`IHUI-Tunnel-Legs-Guard` 经 `wscript //B` 无窗执行):

- L1 进程层:`ihui-local2` / `ihui-legs` 进程缺失 → 拉起;
- L2 端点层:本机 8801 / 8805 / 22 只做 **TCP 端口探活**(毫秒级),有应答即算活、**不判快慢**——8801 首页实测 11~14 秒,用 HTTP 探必然把「慢」误判成「死」(2026-12-14 实测踩过);
- L3 公网层:只探 `www.aizhs.top/login` 与 `api.aizhs.top/api/health` 两个**轻量路径**,判据是「不是 502/503/504/520-524」;**不探 967KB 首页**(慢是渲染问题不是隧道问题),**不用 `<400`**(api 根路径本来就 404,会把健康站点天天判死);
- L4 ssh 层(新增):真跑一次 `ssh prod 'echo GUARD_SSH_OK'`,失败先纠正 DNS 再复测;仍失败只记日志点名查 10.9,不重启隧道;
- **连续 3 轮(15 分钟)失败**才动手(原阈值 2 轮太激进,跨境链路抖动会让守护自己制造断网)—— 先 `route dns --overwrite-dns`,纠正后仍不通再整体重启隧道进程;
- **origin 保护**:本机 8801 与 8805 **都不应答**时判定故障在 origin 不在隧道,**跳过重启**(重启只会白断一次公网);
- 失败计数落 `logs/cloudflared-guard-state.json`,健康时零动作零日志,单轮耗时约 17 秒。

**PS 5.1 三个坑**(都踩过,写在脚本注释里):① 不认 `Invoke-WebRequest -NoProxy`,要用 `HttpClient` + `UseProxy=false`,否则参数报错被 catch 成「端点挂了」;② 默认只到 TLS 1.0,不显式升 TLS 1.2 会握手失败、恒定判故障;③ 探测不带 User-Agent 会被 Cloudflare 挑战,把健康公网误判成宕机。

**大页面冷态会撞出 502(2026-12-14 实测)**：`/pricing` 的 HTML 有 967KB,本机直连 1s,但公网**冷态首字节 13-14s、热态 4-6s**。跨境回源一慢,Cloudflare 直接吐 502(真实 Chrome 截图里撞到过一次,页面显示 `Bad gateway / Error code 502 / Host Error`),而 PowerShell 同一时刻复测 6 次全 200(4-14s)。这不是隧道断,是**源站渲染慢 + 跨境链路长**叠加。缓解:`ensure-prod-stack.ps1` 里加了暖场 —— 每 5 分钟各打一次 `/` 与 `/pricing`(超时 8s、失败静默、不参与任何判据),让 V8 渲染保持热态。暖场后复测公网 `/pricing` 稳定 5-6s。**根治**要么让 CF 缓存该页(Cache Rules,当前 API token 无权限),要么把 967KB 的 HTML 瘦下来。

**遗留**:`ssh.aizhs.top` 仍不可用 —— 生产主机 `175.17.199.158` 的 22 未开放(本机 22 有 sshd 但 `C:\ProgramData\ssh\administrators_authorized_keys` 为空且当前会话非提权、写不进去),Access 层因此报 `websocket: bad handshake`。要等能登上那台主机时开 OpenSSH Server,或改走 RDP 通道。

### 10.8 USDT 支付卡单(ERC20 在国内不可达 + 过期兜底缺失,2026-12-14)

**症状**:`logs/api-8805.out.log` 每分钟刷 `[usdt-payment] 区块链 API 查询失败 ... fetch failed` + `level: 50`;`usdt_payments` 里长期挂着 pending 单,`expires_at` 早过几个月也不关。

**根因两层**:
1. `api.etherscan.io` 在国内**直连与走代理都 15-20s 超时不可达**(`api.trongrid.io` 反而 200 / 1s 可达)。ERC20 这条链在本机网络下根本问不到。
2. `checkUsdtPaymentStatus` 是「先查链、后判过期」:catch 到链查询异常就 `return { status: 'pending', error }`,`expiresAt` 判定排在这个 return **之后**,永远执行不到 ⇒ 过期订单永久 pending,每分钟刷一条错误。

**处置**:
- 数据:`USDT20260906170532CS74QD`(2026-09-06、ERC20、零支付、无 tx)已置 `expired`;原行完整备份在 `.ihui-agent/tmp/usdt-order-backup-20261214.json`,回滚就是按该 JSON 写回 `status='pending'`。
- 代码(2026-12-14):catch 分支加 **24h 宽限期兜底** —— 链上一直问不到 **且** 过期超过 24h 就落 expired;仍在宽限期内的照旧 pending 等重试,不误伤刚过期可能已到账的单。常量 `EXPIRE_GRACE_MS`,在 `payment-usdt-service.ts` 顶部。
- 测试:`apps/api/tests/f-509-usdt-poll-failure.test.ts` 用例 ⑤(超 24h ⇒ expired)与 ⑥(刚过期 1h ⇒ 仍 pending 带 error)双向钉住。
- **兜底要等下一次 api 部署才生效**;存量 pending 已手工清零,当下不会再有错误日志。

**排查命令**:
- 是否还在刷:`Select-String -Path logs/api-8805.out.log -Pattern 'usdt-payment' -Tail 5`
- 看订单:`select order_id, network, status, expires_at, tx_hash from usdt_payments order by created_at desc`
- 探链路:`api.etherscan.io` 超时是**正常现象**(国内不可达),`api.trongrid.io` 应 200/1s
- `USDT_ERC20_ADDRESS` 目前为 null ⇒ ERC20 下单会被地址校验直接拒绝,不会持续产生新死单;真要用 ERC20 必须先解决 etherscan 可达性

### 10.9 `ssh prod` 连不上(2026-12-14 修通)

**先说清楚这条链连的是谁**:`~/.ssh/config` 里 `Host prod` 的 ProxyCommand 是 `cf-ssh-proxy.ps1`,走 `cloudflared access ssh --hostname ssh.aizhs.top`;而隧道 `ihui-local2` 的 ingress 里 `ssh.aizhs.top → ssh://127.0.0.1:22`。也就是说 **`ssh prod` 连回的是本机**(hostname `lichunchuan`),不是 `175.17.199.158` 那台只开 8801 的生产机。想连那台必须先在那台主机上开 OpenSSH Server。

**三种报错对应三层根因**:

| 报错 | 根因 | 修法 |
|---|---|---|
| `websocket: bad handshake` + `Connection closed by UNKNOWN port 65535` | `ssh.aizhs.top` 的 DNS 记录没指向活跃隧道(与 www 全站 530 同源) | `cloudflared tunnel route dns --overwrite-dns ihui-local2 ssh.aizhs.top` |
| `REMOTE HOST IDENTIFICATION HAS CHANGED` + `Password authentication is disabled` | 本机 sshd 的 host key 换过,known_hosts 留着旧指纹 | 验证新指纹 == `ssh-keyscan -t ed25519 127.0.0.1` 算出来的值(一致即安全),再 `ssh-keygen -R ssh.aizhs.top` |
| `Permission denied (publickey,...)` | `sshd_config` 里 `Match Group administrators` 把管理员账户的 authorized_keys 指到 `__PROGRAMDATA__/ssh/administrators_authorized_keys`,该文件不存在;用户级 `~/.ssh/authorized_keys` 对管理员**不生效** | 提权写该文件 + `icacls /inheritance:r /grant "SYSTEM:(F)" /grant "BUILTIN\Administrators:(F)"` |

**一键修复**(幂等,非管理员会自动请求一次 UAC):
`pwsh -NoProfile -ExecutionPolicy Bypass -File deploy/local-prod/ensure-ssh-access.ps1`

**验证**:`ssh -o BatchMode=yes prod "echo CONNECT_OK"` 返回 `CONNECT_OK` 即通。

**几个必须记住的事实**:
- `C:\ProgramData\ssh` 和 `~/.ssh` 在 UAC 降权令牌下**连列目录都会被拒**(`Attempted to perform an unauthorized operation`),但已知路径的文件能读。所以排查看"能不能读"没用,要看"能不能写"。
- 判断指纹变化是不是真的中间人:抓本机 22 的公钥算指纹,与远端给的一字不差就说明是本机换了 host key,不是攻击。
- `administrators_authorized_keys` 的 ACL 错了 sshd 会**静默忽略**该文件,只给 `Permission denied`,不报 ACL 问题。
- 当前 22 对公网放行(`OpenSSH Server (TCP 22)` Allow Any)且 `PasswordAuthentication` 默认 yes。要收紧就显式写 `PasswordAuthentication no` 再重启 sshd,但那样密钥丢了就再也进不来,改之前必须先确认公钥登录真的可用。
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
