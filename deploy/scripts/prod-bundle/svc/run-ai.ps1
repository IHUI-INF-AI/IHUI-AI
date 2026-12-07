# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# =============================================================================
# IHUI-AI-SERVICE wrapper — 由 Windows 服务 "IHUI-AI-SERVICE" 调用(NSSM 托管)
# 以当前开发环境相同的方式启动 AI Service(uvicorn)
# 日志: D:\DevEnv\logs\svc-ai-nssm.log / svc-ai-nssm-err.log(NSSM 捕获)
# =============================================================================

# ⚠️⚠️ 单 worker 契约(签到风控第五件套,2026-10-16 钉死,改前必读)⚠️⚠️
# 下方 uvicorn 严禁加 --workers / --reload 等多进程形态:
# 签到出站节流闸门(checkin_outbound.py 的 OutboundGate 单例)与每日调度器
# (APScheduler 单例)都是**进程级**状态 —— 全局随机间隔、429/挑战页全局暂停、
# 每日 job 都只在单进程内成立。多 worker 下每个 worker 各持一套闸门、各跑
# 一份每日 job:"全局节流"静默退化成各 worker 各自为政,同平台多账号并发
# 请求直接打穿风控(封号面自杀)。要扩并发必须先把闸门改为跨进程共享
# (Redis/DB)实现,并连同本注释一起改;在那之前,单 worker 是硬约束。
# 另:本文件有两份落点(入库源 deploy\scripts\prod-bundle\svc 与生产实际执行的
# deploy\prod-bundle\svc),改动须同步两份,勿只改一份。

# 仓库根不再写死(2026-10-12):把仓库路径写死进生产启动脚本,换机/换根后 NSSM 起的服务
# 会指向错误目录、跑错代码。唯一解析实现在 deploy\win\ihui-root-common.ps1;本脚本有两份
# 落点(入库源 deploy\scripts\prod-bundle\svc 与生产实际执行的 deploy\prod-bundle\svc,
# 相差 1 级),写死相对深度必有一份算错 ⇒ 原先改成"逐级向上搜索"。
# 2026-10-28 再改:搜索形态把 $ihuiRootCommon 赋值两次、RHS 是变量拷贝,健康门的 dot-source
# 维只认**单次赋值的静态形态**(Join-Path / 引号字面量 / 盘符绝对路径)⇒ 该维对
# IHUI-WEB / IHUI-API / IHUI-AI-SERVICE 永远"读不出实际落点",三台核心服务长期开不出健康证
# (unattested),真红被假红淹掉。落点本身是确定的:NSSM 的 -File 指向
# <root>\deploy\prod-bundle\svc\run-ai.ps1 ⇒ $PSScriptRoot 上溯 3 级即仓库根。
# 入库源 deploy\scripts\prod-bundle\svc 多 1 级,但那份只作副本源、从不执行(门 104 只比
# 字节)⇒ 这里按**执行落点**书写。找不到照样当场 throw,绝不带着错根继续跑。
$ihuiRootCommon = Join-Path $PSScriptRoot '..\..\..\deploy\win\ihui-root-common.ps1'
if (-not (Test-Path -LiteralPath $ihuiRootCommon)) {
    throw "run-ai.ps1: 自 $PSScriptRoot 上溯 3 级未命中 deploy\win\ihui-root-common.ps1(实算:$ihuiRootCommon)—— 解析不出仓库根,拒绝启动服务"
}
. $ihuiRootCommon
$Root = Resolve-IhuiProjectRoot -StartDir $PSScriptRoot

Set-Location (Join-Path $Root 'apps\ai-service')
# Playwright 浏览器共享路径(2026-09-04):服务以 SYSTEM 账户运行,默认会在
# systemprofile 的 AppData 下找浏览器导致 Chromium 启动失败;改为指向机器共享安装目录。
$env:PLAYWRIGHT_BROWSERS_PATH = "D:\DevEnv\tools\ms-playwright"
# 本机出站代理(2026-12-02):Gemini 直连会被墙/TLS 握手超时,实测服务内 90s ReadTimeout;
# 本机 verge-mihomo 在 7897 提供 HTTP 代理。只让外部域名走代理,本机回环与内网直连。
$env:HTTP_PROXY = 'http://127.0.0.1:7897'
$env:HTTPS_PROXY = 'http://127.0.0.1:7897'
$env:NO_PROXY = '127.0.0.1,localhost,::1,*.local'
$env:no_proxy = $env:NO_PROXY
# faster-whisper 本地模型目录(2026-10-15):与上面 Playwright 同一个坑 —— 服务以 SYSTEM
# 账户运行,其 HOME 是 systemprofile,`~/.cache/huggingface` 对服务进程**不可达**;再加
# 本机到 huggingface.co 直连不通 ⇒ 旧逻辑每次请求都加载失败,被兜成 stub=true 的假文本
# (表现:能录音、能返回,但内容永远是错的)。改成指向机器级共享的预置模型目录,离线加载。
# 目录缺失时 app/routers/voice_stt.py 会**显式报错**而不是静默回退假文本 —— 配了就必须生效。
$env:WHISPER_MODEL_DIR = "D:\DevEnv\models\faster-whisper-small"
# 2026-10-28 DDoS 加固:--limit-concurrency 给单实例挂一个总量上界。
# 按 IP 的闸(apps/ai-service/app/core/conn_guard.py)管不住「上万个 IP 各开几条」这一型,
# 这一档管的是进程级 FD/内存耗尽。3000 是**上界保护值**、不是从流量分位数量出来的
# (本机无该维度历史序列):按 ai-service 常态并发几十~几百条留了约十倍余量。
# 触顶时 uvicorn 直接回 503(可观测、可回退),优于 FD 耗尽后整站不可用。
# 签到/保活总闸(2026-11-03):生产默认开,只做兜底;要关就在 NSSM 服务环境(或系统环境)里
# 显式设 false —— 进程环境优先于 .env。关掉 ⇒ CHECKIN_CRON_ENABLED=false 时每日签到 job
# 不注册(自动签到不发生),KEEPALIVE_ENABLED=false 时保活中心不探活/不刷新 token。
# 注意:本脚本给"未设置的进程变量"兜底 true,所以只改 apps\ai-service\.env 里为 false 不生效。
if ([string]::IsNullOrWhiteSpace($env:CHECKIN_CRON_ENABLED)) { $env:CHECKIN_CRON_ENABLED = 'true' }
if ([string]::IsNullOrWhiteSpace($env:KEEPALIVE_ENABLED)) { $env:KEEPALIVE_ENABLED = 'true' }
# 2026-12-02 并发调优（三）：子代理全局闸 5→24；在线 provider 并发槽按 12/4/4/4；
# 后台任务 10→24；默认模型改成 Gemini/Agnes/OpenRouter 加权分配，避免全挤在 Agnes 的 4 槽。
# 2026-12-02 并发调优（四）：Gemini 免费层实测 15 RPM，8 路 5s 短请求即 429；
# 新增 PROVIDER_RPM_LIMITS 把调用起点均匀铺开；Pollinations 实测 1 req/6-15s，仅作兜底不进默认池。
$env:SUBAGENT_MAX_CONCURRENT = '32'
$env:PROVIDER_SLOT_LIMITS = '{"gemini":16,"agnes":4,"openrouter":12,"pollinations":1,"workbuddy_relay":8,"ihui_relay":10}'
$env:PROVIDER_SLOT_DEFAULT = '12'
$env:PROVIDER_RPM_LIMITS = '{"gemini":15,"openrouter":20,"pollinations":5,"workbuddy_relay":20,"ihui_relay":30}'
$env:BACKGROUND_TASK_MAX_CONCURRENT = '32'
$env:LITELLM_MODEL = 'ihui_relay/raccoon/sn-sensenova-6-8-flash-lite'
$env:LITELLM_FALLBACK_MODEL = 'ihui_relay/raccoon/sn-qwen4-max'
# 成本感知重排只认 default_models.json 目录内模型;号池新模型不在目录,开启会把旧渠道
# agnes 提到号池首档前。切号池期间关闭,按预设链顺序选号池首档;应急改回 true。
$env:LLM_MODEL_ROUTER_WIRING_ENABLED = 'false'
$env:DEFAULT_CHAT_MODEL_POOL = 'ihui_relay/raccoon/sn-sensenova-6-8-flash-lite=5,ihui_relay/raccoon/sn-qwen4-max=5,ihui_relay/raccoon/sn-deepseek-v4-1-flash-1017=4,ihui_relay/raccoon/sn-glm-5-3=4,ihui_relay/raccoon/sn-glm-5-3-flash=4,ihui_relay/raccoon/sn-kimi-k3-1-pro=3,ihui_relay/doubao/person-qwen4-max=3,workbuddy/deepseek-v4-flash=5,workbuddy/deepseek-v4.1-flash=5,workbuddy/fast-model=4,workbuddy/deepseek-v4-pro=3,workbuddy/default=3,workbuddy/auto=3,ihui_relay/loomy/qwen3.8-flash=2,ihui_relay/loomy/GLM-5.3-Flash=2,ihui_relay/trae/DeepSeek-V4-Pro=2,ihui_relay/qoder/kmodel=1'
$env:COMBO_CHAINS = '{"maximize-free":{"strategy":"priority","chain":["ihui_relay/raccoon/sn-sensenova-6-8-flash-lite","ihui_relay/raccoon/sn-qwen4-max","ihui_relay/raccoon/sn-deepseek-v4-1-flash-1017","ihui_relay/raccoon/sn-glm-5-3","ihui_relay/raccoon/sn-glm-5-3-flash","ihui_relay/raccoon/sn-kimi-k3-1-pro","ihui_relay/doubao/person-qwen4-max","ihui_relay/codearts/kimi-k3.1-pro","workbuddy/deepseek-v4-flash","workbuddy/deepseek-v4.1-flash","workbuddy/fast-model","workbuddy/deepseek-v4-pro","workbuddy/default","workbuddy/auto","ihui_relay/loomy/qwen3.8-flash","ihui_relay/loomy/GLM-5.3-Flash","ihui_relay/trae/DeepSeek-V4-Pro","ihui_relay/qoder/kmodel"]}}'
$python = Join-Path $Root 'apps\ai-service\.venv\Scripts\python.exe'
$uvicornArgs = @(
    '-m', 'uvicorn', 'app.main:app',
    '--host', '127.0.0.1', '--port', '8803',
    '--limit-concurrency', '3000'
)
# 进程优先级持久化：NSSM 的 AppPriority 只作用到本 PowerShell 包装器，子进程 Python
# 启动后会回到 Normal。这里显式拉起并设置 AboveNormal，再等它退出（包装器保持前台，
# NSSM 才能正确判定服务状态与退出码）。
$proc = Start-Process -FilePath $python -ArgumentList $uvicornArgs -NoNewWindow -PassThru
try {
    $proc.PriorityClass = 'AboveNormal'
} catch {
    Write-Warning "设置 AI 进程优先级失败(继续启动): $($_.Exception.Message)"
}
# venv 的 python.exe 是转发壳，真正跑 uvicorn 的是它拉起的 base python 子进程；
# 只设壳的优先级等于没设(实测子进程仍是 Normal)。等子进程出现后再设一次。
$child = $null
for ($i = 0; $i -lt 20; $i++) {
    Start-Sleep -Milliseconds 500
    $child = Get-CimInstance Win32_Process -Filter "ParentProcessId=$($proc.Id)" |
        Where-Object { $_.Name -eq 'python.exe' } |
        Select-Object -First 1
    if ($child) { break }
}
if ($child) {
    try {
        (Get-Process -Id $child.ProcessId).PriorityClass = 'AboveNormal'
    } catch {
        Write-Warning "设置 AI 子进程优先级失败(继续启动): $($_.Exception.Message)"
    }
}
$proc.WaitForExit()
exit $proc.ExitCode
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
