<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

# 生成式应用平台 · 生产上线切换手册

- 适用版本：2026-11-29 收口版（影子库演练 499 条迁移、14 张 `gen_app_*` 表）
- 适用环境：生产 Web/API `8801/8802`、生产 PostgreSQL、`D:\DevEnv\ihui-prod`
- 原则：先体检、再备份、再迁移、后切流量；任何一步失败按第 6 节回滚。本手册核心步骤已于 2026-11-30 在本机生产环境执行。

> **2026-11-30 执行记录（覆盖下文旧口径）**
>
> - 已对生产 `D:\DevEnv\ihui-prod\apps\api\.env` 补 8 个键（7 个 gen-app 键 + `AGENT_WEBHOOK_SECRET`），`gen-app:prod-readiness` 实测 **ok=true、9/9**。ClamAV 只监听 IPv6 `[::1]:3310`，因此 `GEN_APP_CLAMAV_HOST` 必须写 `::1`，下文 `127.0.0.1` 为旧口径。
> - 生产 API 实际库 `localhost:8810/ihui_dev`（属主 `ihui`）已跑出 `mode=post-migration`：14 表、56 策略、14 张 forced RLS、513 条账本，7/7 预检通过；`db:grant:gen-app` 14/14 表四权限全 true。
> - 生产备份 `ihui_dev_20261130_123227.dump`（981.79MB，SHA-256 `4731361F...E24A58C2`）已通过 `pg_restore --list` 与 894 表全量恢复演练。
> - 第 5 节**已执行并完成主线收敛**：gen-app 合入生产 main `456720c0fa`，再收敛 `origin/main` 至 `b4d3497e10`。最终 Web 构建 `1cjV-4tzOzTN2ajDXUfpk`（2026-12-01 01:28）已安装 `.next-blue` 并切 active=blue(8851)，旧 `QHXg7-NGg0_3pf94unOnW` 保留 `.next-green`(8852) 作回滚；API active=green(8843)，blue(8842) 保留旧代码作回滚。生产 API 六项全 200、UI 5/5 且 consoleErrors=0。
> - 回滚保留：API `active=blue` 回 8842（旧代码）；Web `active=green` 回 8852（QHXg7 旧构建）。两色均保持运行，不再回退到无 gen-app 版本。
> - 最终生产 checkout `15cdc07e8a`（`395177eda6` + API 路由双端口兜底 + SLO 预算告警抑制），`release/gen-app-20261130` 与 `prod-genapp-20261201-closed` 已对齐；旧 `prod-genapp-20261130-final` 保留在 `395177eda6` 作历史。构建/切流窗口内自动演化已暂停、后台自动部署已中止，避免覆盖在线蓝槽。最终证据见交付报告 4.6.27/4.6.28/4.6.29/4.6.30 与 `gen-app-production-final-20261130.json`。
> - 第 7 节“当前仍缺的生产参数”已补齐：env、授权、ClamAV 指向均完成；OSS/短信/IM 仍为可选外部联调，未伪造通过。

## 1. 上线前必须由 DBA 完成的 4 件事

1. **预装 pgvector**：`CREATE EXTENSION IF NOT EXISTS vector;`。生成式应用迁移里有多处 `CREATE EXTENSION`，应用属主通常没有超级用户权限，必须先由 DBA 装好。
2. **预创建应用角色 `ihui_app`**：`LOGIN`、非 `SUPERUSER`、非 `BYPASSRLS`。迁移脚本只在角色不存在时创建；生产属主一般没有 `CREATEROLE`，不能靠迁移代建。
3. **属主与应用角色分离**：另建 `ihui_migrator` 之类的数据库属主执行迁移；**不要**用 `ihui_app` 当数据库属主。`20260921160000_scoped_app_role_owner_rls.sql` 会对 `ihui_app` 执行 `REVOKE ALL ...`，属主同名会把自身权限清掉。
4. **迁移后补授 14 张新表权限**：迁移 SQL 只建 RLS 策略、不含 `GRANT`；必须由属主跑 `db:grant:gen-app`，否则 `ihui_app` 查新表直接 `permission denied`（4.1）。

## 2. 迁移前体检

在能连生产库的跳板机执行，`DATABASE_URL` 使用**属主角色**，不要用 `ihui_app`：

```bash
export DATABASE_URL='postgresql://ihui_migrator:<password>@<host>:<port>/<db>'
pnpm --filter @ihui/database db:preflight:gen-app
```

期望 `ok=true`，`mode=pre-migration`，并确认：

- `current_user` 不是 `ihui_app`
- `vector` 有版本号
- `ihui_app` 存在且 `rolsuper=false`、`rolbypassrls=false`

任一阻断项先处理，不要继续迁移。

### 2.1 生产就绪门（只读，不打印密钥值）

在 API 工作目录、加载生产 `.env` 后执行：

```bash
pnpm --filter @ihui/api gen-app:prod-readiness
```

脚本检查 9 项：`DATABASE_URL`、`DATABASE_APP_URL` 是否分离、Redis、JWT secret、`GEN_APP_ASSET_SECRET`、资产存储 local/oss、ClamAV required、邮件通道、平台开关。local 存储按 env 文件所在目录解析并实测可写；`GEN_APP_CLAMAV_REQUIRED=1` 时脚本会实际 TCP 探测 `GEN_APP_CLAMAV_HOST:PORT`，不是只看键是否存在。2026-11-29 对 `D:\DevEnv\ihui-prod\apps\api\.env` 实测：`ok=false`，7 项通过，阻断项为 `asset_secret` 缺失、`GEN_APP_CLAMAV_REQUIRED` 未开；存储为 `local`，`D:\DevEnv\ihui-prod\apps\api\.data` 可写、磁盘余量约 402GB，SMTP 已就绪。用临时 env 副本补 `GEN_APP_ASSET_SECRET` 与 `GEN_APP_CLAMAV_HOST/PORT/REQUIRED` 后重跑得到 `ok=true`、ClamAV 项 `tcp=open`，证明补齐这几项即可过门；临时副本已删除，生产原文件未改。先补齐后再进入第 3 节备份。

## 3. 备份

```bash
pg_dump -Fc -h <host> -p <port> -U <backup_user> -d <db> -f gen_app_pre_migrate_$(date +%Y%m%d_%H%M).dump
```

同时保留当前 API/Web 构建产物与部署版本号；迁移是增量建表，但回滚仍以备份为准。

## 4. 执行迁移

```bash
export DATABASE_URL='postgresql://ihui_migrator:<password>@<host>:<port>/<db>'
pnpm --filter @ihui/database db:migrate
```

迁移后再次体检，期望 `mode=post-migration` 且全部为 `true`：

- `gen_app_table_count_14 = 14`
- `gen_app_policy_count_56 = 56`
- `gen_app_forced_rls_14 = 14`
- 迁移账本包含 `20261128220000_gen_app_platform`

如果 `db:migrate` 报错，停止，不要重复执行；按第 6 节恢复备份后再排障。

### 4.1 授权应用角色访问 14 张新表（迁移后必须，否则 API 全部 500）

`20261128220000_gen_app_platform.sql` 只创建表与 56 条 RLS 策略，**不包含 `GRANT`**；历史上的 `0068_rls_policies.sql` 也只写了手工授权说明。影子库实测：表与策略都在，但应用角色 `ihui_app` 对新表没有任何权限，直接 `SELECT gen_apps` 报 `permission denied`。因此迁移成功后、切 API 流量前，必须由属主连接补跑授权：

```bash
export DATABASE_OWNER_URL='postgresql://ihui_migrator:<password>@<host>:<port>/<db>'
export DATABASE_APP_ROLE='ihui_app'
pnpm --filter @ihui/database db:grant:gen-app
```

脚本只对 14 张 `gen_app_*` 表授予 `SELECT/INSERT/UPDATE/DELETE`，并逐表用 `has_table_privilege` 校验；期望输出 `ok=true`、`tableCount=14`、14 张表四权限全为 `true`。本机在 8899 影子库 `shadow_owner` 实测 **14/14 全 true**，随后 `ihui_app` 在该库完成 RLS 验证：租户 A 只看到自己的 1 条、看不到租户 B；跨租户插入被 `42501` 拒绝；切到租户 B 只看到自己的 1 条、看不到租户 A。证据 `.gen-app-grant-shadow-20261129.json`、`.gen-app-rls-shadow-20261129.log`。

**不要**把这一步交给应用启动时自动执行：API 连接的是 `ihui_app`，没有授权权限；也不要在迁移 SQL 里给 `PUBLIC` 授表权限，那会绕过租户隔离的最小权限原则。授权失败时 API 日志会出现 `permission denied for table gen_app_*`，回滚口径见第 6 节第 1 条（先关平台开关止血）。

## 5. 部署与冒烟

### 5.1 构建

```bash
pnpm --filter @ihui/web build
pnpm --filter @ihui/api build
```

`@ihui/desktop` 不纳入本次 Web/API 上线。桌面端本机构建的两个环境前提：

- `cargo` 必须显式加入 PATH：本机 `C:\Users\Administrator\.rustup\toolchains\stable-x86_64-pc-windows-msvc\bin`，否则 Tauri 报 `failed to run cargo metadata: program not found`。
- 本机 `sharp/librsvg` 在渲染含中文 SVG 文本时会崩（`exit -1073741819`），因此 `beforeBuildCommand` 已改为 `desktop-installer-assets.mjs --verify`：只校验已提交的 5 档 × 30 个 BMP 与 `ihui-assets-path.nsh`，不重新生成。要改安装器视觉时，才在字体环境正常的机器上手工跑无参数生成模式并提交资产。
- `erased-serde` 在 `serde-untagged` 只开 `alloc`、Rust 1.100 下会走 no_std 分支并报 `error::Error` 未实现 `Display/Debug`；`Cargo.toml` 已显式加 `erased-serde = { features = ["std"] }` 统一 feature。
- 构建时至少留 10GB 可用物理内存；2026-11-30 用 `CARGO_BUILD_JOBS=2` 在 10.9GB 窗口完整跑通。未签名本地包必须带 `DESKTOP_ALLOW_UNSIGNED=1`，只可自测，不得发布或上传更新源。
- 实测可执行命令（项目根）：`node scripts/desktop-build.mjs --no-artifact-check`，需先补 cargo PATH。产出 `D:\DevEnv\IHUI-Build\target\release\bundle\nsis\智汇AI_1.28.1_x64-setup.exe`（10.21 MB，SHA-256 `2F284E17D895FFBE9F875400735059083B70703911B41B4BF02C6D9424889C85`，Authenticode=NotSigned）。正式发版前必须补代码签名与更新源签名，并去掉 `--no-artifact-check` 让单一产物收敛门执行。

### 5.2 生产环境变量

必须确认（值不要写进仓库）：

- `GEN_APP_PLATFORM_ENABLED=true`（首次部署可先 `false`，确认 8801/8802 不受影响后再全局改 `true`；当前是无租户白名单的全局路由开关）
- `GEN_APP_ASSET_SECRET`（≥32 字符，独立于 dev）
- `GEN_APP_ASSET_STORAGE=local` 或 `oss`；选 `oss` 时补 `OSS_ACCESS_KEY_ID/OSS_ACCESS_KEY_SECRET/OSS_BUCKET/OSS_REGION/OSS_ENDPOINT`，选 `local` 时确认 `GEN_APP_ASSET_DIR`（默认 `.data/gen-app-assets`）所在磁盘可写且有容量
- `GEN_APP_CLAMAV_HOST/PORT`，并设 `GEN_APP_CLAMAV_REQUIRED=1`
- `SMTP_ENABLED/SMTP_HOST/SMTP_PORT/SMTP_USER/SMTP_PASS/SMTP_FROM`（或 Resend）
- `DATABASE_URL`（应用角色 `ihui_app`）、`DATABASE_APP_URL`（scoped 连接）
- `REDIS_URL`、`JWT_SECRET`、`AUDIT_LOG_HMAC_SECRET`

当前生产 env 需要补的追加行（值在维护窗口现场生成/填入，不写进仓库）：

```ini
GEN_APP_ASSET_SECRET=<32 字节以上随机值，建议 48-64 字符>
GEN_APP_CLAMAV_HOST=127.0.0.1
GEN_APP_CLAMAV_PORT=3310
GEN_APP_CLAMAV_REQUIRED=1
```

补完后重跑 `gen-app:prod-readiness`，期望 `ok=true`、`blocking=[]`。注意：`127.0.0.1:3310` 必须由生产机上的 ClamAV **常驻服务**提供。本机已用 NSSM 注册 `IHUI-CLAMAV`（Automatic，`clamd --foreground`）并建每日 03:30 的 `IHUI-CLAMAV-Freshclam` 任务；生产机仍必须按同样方式注册服务并配 `freshclam` 定时更新，不能依赖临时手工进程。

本机验证过的服务注册命令（生产执行前把路径换成本机实际 ClamAV 目录，并以管理员 PowerShell 运行）：

```powershell
$nssm = 'C:\DevEnv\tools\nssm\nssm-2.24\win64\nssm.exe'
& $nssm install IHUI-CLAMAV 'C:\Program Files\ClamAV\clamd.exe' --foreground '--config-file=C:\Program Files\ClamAV\clamd.conf'
& $nssm set IHUI-CLAMAV AppDirectory 'C:\Program Files\ClamAV'
& $nssm set IHUI-CLAMAV AppParameters '--foreground "--config-file=C:\Program Files\ClamAV\clamd.conf"'
& $nssm set IHUI-CLAMAV Start SERVICE_AUTO_START
& $nssm set IHUI-CLAMAV AppStdout 'C:\Program Files\ClamAV\clamd-service.out.log'
& $nssm set IHUI-CLAMAV AppStderr 'C:\Program Files\ClamAV\clamd-service.err.log'
& $nssm set IHUI-CLAMAV AppRotateFiles 1
& $nssm set IHUI-CLAMAV AppRotateBytes 10485760
Start-Service IHUI-CLAMAV

$tr = '"C:\Program Files\ClamAV\freshclam.exe" --config-file="C:\Program Files\ClamAV\freshclam.conf"'
schtasks.exe /Create /F /SC DAILY /ST 03:30 /RU SYSTEM /RL HIGHEST /TN 'IHUI-CLAMAV-Freshclam' /TR $tr
```

`nssm install` 后必须再 `set AppParameters` 一次，否则含空格的 `--config-file=C:\Program Files\...` 会被拆成两段，服务启动即报 `Can't open/parse the config file C:\Program`（本机首次启动就踩到，已修正）。

本机验证服务使用 NSSM 默认 `LocalSystem`，只用于联调；生产不要沿用。为 `IHUI-CLAMAV` 建专用低权限本地账号，仅授予 `C:\Program Files\ClamAV\database` 读权限和独立临时目录写权限，再用 `nssm set IHUI-CLAMAV ObjectName <账号>` 切换；`Freshclam` 计划任务可保持 SYSTEM，因为它只写病毒库。

压测基线：公开读 10 万/200 keep-alive 时单 API 进程 private 约 2.0GB、p95 1.28s。生产单实例建议至少 4GB 可用内存，并在网关层限制并发（建议 200）；若同机还跑 8801/8802 双实例，按实例数预留内存。

### 5.3 冒烟顺序

0. 先跑迁移后授权：`pnpm --filter @ihui/database db:grant:gen-app`，确认 `ok=true`、`tableCount=14`；再跑 `db:preflight:gen-app`，确认 14 表/56 策略/14 张 FORCE RLS。授权不通过不要进入下面的冒烟。
1. `GET /api/health` 返回 `status=ok`、`redis=up`。
2. 管理员登录 `/api/auth/login/username`，`GET /api/gen-apps` 返回 200。
3. 打开 `/apps`、`/apps/{id}/settings`、`/apps/{id}`，确认工作区不再空白；确认三页 HTML 的 `meta robots` 为 `noindex,nofollow,nocache`。
4. 打开 `/s/{shortCode}`（登录态），确认公开页渲染且 noindex。
5. 上传一张小 PNG：返回 201，`scan_status=passed`；下载签名 URL 200。
6. 在通知设置启用创建者邮件，填真实邮箱保存；触发一次提交/审核通知，确认邮件到达。
7. 打开 `/admin/gen-apps/reports`，确认待处置/已处置列表可读，驳回/下架按钮可见。
8. 跑 `node apps/api/scripts/gen-app-security-smoke.mjs` 与 `node apps/api/scripts/gen-app-ssrf-smoke.mjs`，期望 11/11、12/12 全通过。
9. 观察 30 分钟：API 5xx、生成任务失败率、提交 409/429、上传失败、举报量。

## 6. 回滚

按影响面从小到大：

1. **路由级止血**：把 `GEN_APP_PLATFORM_ENABLED=false`，重启 API；生成式应用整族路由不挂载，现有 8801/8802 业务不受影响。
2. **应用级回滚**：在应用设置“版本”里回滚到上一个已发布版本。
3. **代码回滚**：切回上一版 Web/API 构建；新表是增量表，旧代码可忽略。
4. **数据库回滚**：仅在确认新表写入导致不可接受问题时，停止写入并用第 3 节 dump 恢复；恢复会丢失迁移后产生的生成式应用数据，必须由业务确认。

## 7. 当前仍缺的生产参数

- 生产 env 已显式设置 `GEN_APP_ASSET_STORAGE=local`、`GEN_APP_ASSET_DIR=D:\DevEnv\ihui-prod\apps\api\.data\gen-app-assets`，真实上传/扫描/签名下载已通过；若切 OSS，现有 env 仅有 `OSS_REGION`，缺 AccessKey/Bucket/Endpoint，未做真实 OSS 上传下载。
- 生产 env 已设置 `GEN_APP_ASSET_SECRET`（64 hex，未打印），资产签名不再回退到 `JWT_SECRET`。
- 生产迁移后已执行 `db:grant:gen-app`：14 张 `gen_app_*` 表四权限全 true，`ok=true`。
- 短信：腾讯云模板 `2791257` 已生效；签名从错误的 `智汇人工智能` 改为已报备的 `吉林省爱智汇人工智能`（签名 ID 730042），真实发送成功 `requestId=a4544e43-8eb8-4c51-b468-907e7c6831d9`。
- IM：钉钉走 `robot/oToMessages/batchSend`（robotCode=AppKey）已真实送达李春川；飞书走 `im/v1/messages` 按邮箱 `502319984@qq.com` 已真实送达；企业微信应用「AI丨智汇社」AgentId `1000014` 已真实送达，企业可信 IP 记录 `175.17.193.167`，`GEN_APP_IM_WECOM_TOUSER=LiChunChuan`；2026-12-01 01:57 用当前出口 IP `142.91.108.35` 复测钉钉/飞书/企微全部 `ok=true`。企业认证为付费项（¥300/年），按项目零付费红线不办；现有免费内部应用发消息不受影响。
- ClamAV：生产 `IHUI-CLAMAV` 常驻服务 Running，`GEN_APP_CLAMAV_HOST=::1`、`PORT=3310`、`REQUIRED=1` 已写入 env；真实上传 `scan_status=passed`、`avEngine=clamav`，标准 EICAR 返回 400 `Eicar-Test-Signature`，fail-closed 已实测。
- 生产 8801/8802 已按本手册完成蓝绿切流与冒烟；所有生产命令均有执行记录与证据，不再是“仅预演”。
- 2026-12-01 01:28 最终 Web 切流：干净构建 `1cjV-4tzOzTN2ajDXUfpk`（6.14GB/6211 文件）安装到 `.next-blue`，8851 重启后健康 200，切 active=blue；green(8852) 保留旧 `QHXg7` 构建作回滚。
- API 最终状态：active=green(8843) 运行最新源码，blue(8842) 保留旧代码作回滚；8802、8843、8842 健康均 200。
- 迁移审计最终 `{"verdict":"landed","total":503,"missing":[]}`。
- 边缘入口实测：LAN 源站无 `x-ihui-edge-secret` 为 403，带头 200；2000 请求/100 并发得到 1903×200、97×429，本机 router `500rps/1000burst` 生效。云端 EdgeOne 控制台仍未接入 API 凭据。
- 远端备份：最终生产 HEAD `15cdc07e8a` 已落仓；`release/gen-app-20261130` 与 tag `prod-genapp-20261201-closed`、`prod-genapp-20261201-alertbridge` 仅在本地，未强推覆盖远端活动主分支。旧 tag `prod-genapp-20261130-final`、`prod-genapp-20261130-web-1cjV` 保留在 `395177eda6`。Gitee main 仍有外部活动提交领先。
- 双云资产备份：腾讯 COS `ihui-genapp-assets-1367022840`（ap-beijing、私有、6 个月 50GB 免费）与 Cloudflare R2 `ihui-genapp-assets`（10GB/月免费层，订阅 $0/月）均完成 rclone 同步。2026-12-01 01:55 用真实品牌资产（53,954 字节，SHA-256 `d18de0af...29998`）验证，COS/R2 下载回读哈希与本地一致；02:01 计划任务实测 `Last Result=0`，下次 03:30。
- 蓝槽 OOM 复盘：02:01 `IHUI-WEB-BLUE` 因 Node `Zone Allocation failed - process out of memory` 退出（系统提交内存峰值约 49.6/60.5GB），8801 与公网 `/login` 短暂 502；已先切 `active=green` 恢复，再启动蓝槽并切回 `active=blue`，最终全 200。六个核心 Web/API 服务已配置 SCM 失败自动重启（5s/10s/30s，86400s 重置）。
- 自动化封口：`IHUI-AI auto-evolve` 与 `IHUI-DEPLOYLOOP` 均已停止/禁用；`IHUI-DEPLOYLOOP` 启动类型已由 Manual 改为 Disabled，防止 60 秒轮询再次 merge/回退暂存并覆盖在线蓝槽。gen-app 相关文件已恢复到 `15cdc07e8a` clean；并发移动端/调试工作流仍有未入仓改动，未纳入本次收尾。
- 24h 长稳：第一轮因构建期内存压力导致 API 重启（8×502）已弃用并保留日志；后续样本因 API 切流污染/中断均不作通过证据。最终干净样本 PID 28880 按用户明确“不等”于 23:01:13 停止，1207/1207 全 200、0 错误、p95 11.2ms，只作低载观察，不写成“24h 通过”。
- 代码入库：gen-app 相关文件最终 clean 于 `15cdc07e8a`（`395177eda6` 快照 + API 路由双端口兜底 + SLO 预算告警抑制，两处补丁均 `node --check` 0 并已重启对应服务验证）；`apps/api/scripts/notify-deploy-failure.ts`、`apps/mobile-rn/harmony/*`、`apps/web/src/components/*` 属并发移动端/前端/调试工作流，未入仓、未代为提交。Web 类型断点修复提交 `3aa57b061b`（删除 `coze-compat` 导出）已包含在历史中。
- 桌面代码签名按用户明确要求不做；公开分享页仍维持“登录后打开”的产品口径。
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->

## 8. 2026-12-02 功能补齐发布记录（覆盖旧槽位口径）

- 代码：生产 HEAD `8d1f8f4b03`，提交 `feat(gen-app): 补齐应用分析、应用级配额与租户管理员审核`；gen-app 10 文件 clean。`release/gen-app-20261130` 与本地 tag `prod-genapp-20261202-feature-closure` 已指向该提交；未推远端、未强推主分支。
- Web：构建 `Gn4aLR23jtEq0enR3dEEF`（Node22 + Turbopack，独立 `.next-ga-build`，13,967 文件/1.02GB）安装 `.next-green`；8852 健康 200 后把 `web-bluegreen.json` 原子写为 `active=green`，8801 路由热切日志出现 `active upstream switched from blue:8851 to green:8852`。回滚：`.next-blue`=`1cjV-4tzOzTN2ajDXUfpk`，切 `active=blue` 即可回 8851。
- API：`IHUI-API-GREEN` 8843 active、`IHUI-API-BLUE` 8842 standby，二者均 Running；`api-bluegreen.json` active=green。回滚：切 `active=blue` 回 8842。
- 验收：本机 UI 6/6（我的应用、工作区、设置、分析标签、公开分享页、应用广场），日志 `D:\DevEnv\logs\gen-app-ui-smoke-green.log`；分析接口 200；配额服务真实库计数 `{limit:3,current:2}` 与 `{limit:1048576,current:54294}`；`D:\DevEnv\logs\web-build-debug.out.log` 记录 `Compiled successfully in 4.2min`、`BUILD_ID=Gn4aLR23jtEq0enR3dEEF`。
- 公网与隧道：`Cloudflared`/`CloudflaredApi` 原配置 `--edge-ip-version 6`，本机无可用 IPv6 边缘地址，服务曾 Stopped；已改为 `--edge-ip-version 4` 并启动，日志均出现 `Registered tunnel connection`。`https://www.aizhs.top/`、`www/api/health`、`www/api/auth/login/username`、`api.aizhs.top/api/health`、`api.aizhs.top/api/auth/login/username` 均 200；公网同源 UI 烟测 6/6（`gen-app-ui-smoke-public5.log`，exit=0）。连续高频登录探针会触发 EdgeOne 间歇 502，间隔后恢复，属边缘频控/转发抖动，不作为应用回滚条件。
- 文档与证据：交付报告新增第 9 节与 4.6.31；证据 JSON `docs/engineering/evidence/gen-app-2026-12-02/gen-app-feature-closure-20261202.json`。
- 回滚判定：应用功能异常优先切 Web active=blue 回 `1cjV`；API 异常切 active=blue 回 8842；两者均不重启服务，只改状态文件由 router 热切。公网边缘 502 不等于应用故障，先看本机 8801/8802/8852/8843 健康与路由日志再决策。
