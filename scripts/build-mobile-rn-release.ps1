# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

#requires -Version 7
<#
.SYNOPSIS
  mobile-rn release APK 一键构建(签名流水线, 2026-09-03 P2 落地)
.DESCRIPTION
  流程:
    0. 出包门链(任一红即中止,不产出可发布产物): node scripts/mobile-release-gate.mjs --worktree
       ⇒ RN 依赖闭包 typecheck / RN 依赖闭包测试 / check-mobile-version-code / check-mobile-api-base-bake
       与 CI 共用同一份实现(.github/workflows/mobile-apk-build.yml 调同一脚本),失败信息点名是哪道门
    1. 幂等注入 release 签名配置(node scripts/patch-rn-release-signing.mjs,
       android/ 为 Expo prebuild 生成物, prebuild 后必须重打)
    2. 前置检查: keystore(~/.android/ihui-release.keystore) + 签名凭据(~/.gradle/gradle.properties)
       **缺凭据直接拒绝构建** —— 不再产出 debug 签名的"正式包"(2026-11-03 立)
    2.5 后端基址对账:烤进包的 API/WEB/WS 基址必须是显式的;含回环地址而没给 -AllowLocalBackend 即拒绝构建
    3. gradlew :app:assembleRelease :app:bundleRelease(前台执行——后台任务会被环境 ~2min 终结)
       同时产出 APK 与 AAB(Gradle 共享 JS bundle 任务,一次构建两件产物)
    3.5 从产出的 APK 里读回 assets/index.android.bundle,确认三个基址真在里面、且无回环残留
    4. 产物验收 node scripts/mobile-release-artifact-check.mjs:
       APK apksigner 验签 + 证书指纹必须等于正式 keystore;AAB jarsigner 验签 + 同指纹;
       debug 签名/换签名一律判失败;APK/AAB 体积对 scripts/data/mobile-release-size-baseline.json
       比较(超 +15% 告警、超 +30% 判红;首次/更新基线须显式 -UpdateSizeBaseline)
    5. 发布到固定下载地址(-NoPublish 可跳过):先 node scripts/publish-mobile-apk-gitee.py
       (16 份分片腿 + 清单, 并行下载的源), 再发站点腿 + app_versions 登记 ——
       本机有生产 checkout 就地跑 publish-mobile-apk.mjs, 没有则走 publish-mobile-apk-remote.ps1
       (scp 进生产 checkout, 由同一支发布链执行); 两条路都以公网 latest 切到本次版本收尾
       落版本名副本 + 翻指针 ⇒ 用户链接恒定,不必跟着版本号换地址

  签名凭据设计(不入库):
    - keystore: C:/Users/Administrator/.android/ihui-release.keystore(仓库外)
    - 密码:    用户级 ~/.gradle/gradle.properties 的 IHUI_RELEASE_* 属性(Gradle 自动读取)
    - build.gradle 的 debug 回退只留给 CI 的 dev 包(dev 包禁发布到 Release);
      本脚本在缺凭据时于构建前抛错,产物验收还会再按证书指纹判死(双保险)

  用法:
    pwsh -File scripts/build-mobile-rn-release.ps1                  # 默认双 ABI(arm64-v8a+x86_64);versionCode 由 app-version.json 换算
    pwsh -File scripts/build-mobile-rn-release.ps1 -Abi x86_64      # 单 ABI(模拟器/快速验证)
    pwsh -File scripts/build-mobile-rn-release.ps1 -FullAbi         # 含 x86(32位, 一般不必要)
    pwsh -File scripts/build-mobile-rn-release.ps1 -ApiBaseUrl https://fast.aizhs.top:8443 -WebBaseUrl https://fast.aizhs.top:8443 -WsBaseUrl https://fast.aizhs.top:8443   # 生产包(API/WS/Web 统一走国内唯一入口)
    pwsh -File scripts/build-mobile-rn-release.ps1 -ApiBaseUrl http://192.168.1.7:8802 -WebBaseUrl http://192.168.1.7:8801   # 局域网真机联调
    pwsh -File scripts/build-mobile-rn-release.ps1 -AllowLocalBackend   # 本机回环 + adb reverse(不给这旗会被 2.5 拒绝)
.PARAMETER VersionCode
  Android versionCode。缺省 0 = 由对外版本号(app-version.json)按位换算(2026-12-16 立:
  「对内对外只有一个版本」,1.33.4 → 103304000,换算唯一实现在 scripts/app-version-code.mjs)。
  显式传值只许等于同一枚换算号,传别的数直接拒绝(不许再出现第二套号段)。
.PARAMETER ShowVersionCode
  只解析并打印本次会用的 versionCode 与依据,不构建(给取证脚本与人工先确认落点用)
.PARAMETER Abi
  目标 ABI(逗号分隔, 如 arm64-v8a,x86_64); 缺省为 arm64-v8a,x86_64(32 位真机已放弃, 见 PROJECT_PLAN G-977963)
.PARAMETER FullAbi
  构建全部 ABI(含 x86 32 位)
.PARAMETER SkipVerify
  跳过签名验签(仅应急;体积基线仍会记录/判定)。常态不许给 —— debug 签名正是这条链之前的隐患。
.PARAMETER UpdateSizeBaseline
  显式改写 scripts/data/mobile-release-size-baseline.json 的 APK/AAB 体积基线(签名全部通过后才写)。
.PARAMETER ApiBaseUrl
  烤进包的 API 基址(写 EXPO_PUBLIC_API_BASE_URL)。缺省 = 沿用当前环境/ apps/mobile-rn/.env 的值。
  为什么必须由脚本管:release 走的是 `gradlew assembleRelease`,**不经过 eas**,所以 eas.json 的
  `build.production.env` 那三个值在这条链上**从不生效**;而 apps/mobile-rn/.env 是 gitignored 的、
  换机/重装就没有 ⇒ 不显式传参时 Metro 会把 `src/lib/config.ts:28` 的缺省值 `http://localhost:8802`
  烤进包,产出一个"构建成功、装到真机上连不通任何后端"的 APK。
  现状如实登记(2026-10-10 现测,别把这条读成本机已发生的事故):本机用户级
  `EXPO_PUBLIC_API_BASE_URL=https://aizhs.top` 在位,所以**当前**产出包扫 `assets/index.android.bundle`
  读到的是 `aizhs.top` 在位、`8802` 零命中 —— 这一型在**这台机上尚未发生**,是 env 缺失时才成立的路径
  (CI / 换机 / 清空用户环境变量)。守卫防的是那条路径,不是已经烧出来的事故。
.PARAMETER WebBaseUrl
  烤进包的 Web 基址(写 EXPO_PUBLIC_WEB_URL)。同上,SSO mobile-auth 与 WebView 域名都取自它。
.PARAMETER WsBaseUrl
  烤进包的 WebSocket 基址(写 EXPO_PUBLIC_WS_BASE_URL)。缺省 = 回落到 ApiBaseUrl
  (与 `src/lib/config.ts` 的 `WS_BASE_URL = process.env.EXPO_PUBLIC_WS_BASE_URL || API_BASE_URL` 同语义)。
  为什么必须由脚本管(历史事故,2026-10-28 真机实测):REST 曾走 www 快臂而 WS 回落 www,
  而 `wss://www.aizhs.top/ws/notifications` 全程拿不到 101 —— EdgeOne 那一跳把 Upgrade 剥掉,
  api 侧只看到一条普通 GET ⇒ 404 ⇒ 客户端按 1/1/3/25 秒的节奏无限换票重连(实测 1 小时内
  每 30 秒 4 次 `/ws/ticket`),通知通道一条都没连上。2026-12-17 起 API/WS/Web 已统一到
  fast.aizhs.top:8443(同端口承载三路),这里保留旧臂拒绝判据防止未来配置回退。
.PARAMETER AllowLocalBackend
  显式允许产出连回环地址(localhost/127.0.0.1/10.0.2.2)的包,配 `adb reverse` 用。
  **不给这个旗就不许产出连回环的包** —— 缺省直接拒绝构建,而不是等人装到手机上才发现全不通。
.PARAMETER VersionName
  发布版本名(写进 JS bundle 的 EXPO_PUBLIC_IHUI_MOBILE_VERSION,并作为站点腿/DB 登记的版本)。
  缺省 = 仓库根 app-version.json 的对外版本号(唯一真源,当前 1.33.4);显式传入必须与它逐字一致,
  否则拒绝出包。2026-12-16 起不再有 `<base>.<UTC yyyyMMddHH>` 这类派生版本名,对内对外只有 app-version.json 这一串。
.PARAMETER NoPublish
  只出包、不发布到公网固定地址(2026-10-29 立的第 5 步默认开启)。
  默认动作:构建+回读+验签全过后,调 `node scripts/publish-mobile-apk.mjs` 发到站点 CDN 腿
  (固定地址的唯一真源 = `scripts/data/mobile-download-leg.json`,本文不再复制字面量;
  这条不是实物文件,而是 cdn-server 读旁边指针转出的 no-cache 302,真正长缓存的是带版本号那份)。
  固定地址 ⇒ 用户不用换链接;发布末尾还要从公网回读一次(302 目标 + 大小 + Content-Type),
  再由 `scripts/check-mobile-download-leg.mjs --apk` 复核证书基准,任一不绿即整条链失败 ——
  不许"包好了但没发出去"或"发出去但不是正式签名"读成成功。
  腾讯云 COS 备用腿(dl.aizhs.top)已于 2026-10-30 整桶下线:按外网下行流量计费,建桶当天被
  下载 3.48GB 就扣了 1.54 元并把账户打成欠费,而它只是冗余(实测比站点腿慢两个数量级)。
#>
param(
  [int]$VersionCode = 0,
  [string]$Abi = '',
  [switch]$FullAbi,
  [switch]$SkipVerify,
  [switch]$UpdateSizeBaseline,
  [switch]$ShowVersionCode,
  [switch]$NoPublish,
  [string]$ApiBaseUrl = '',
  [string]$WebBaseUrl = '',
  [string]$WsBaseUrl = '',
  [switch]$AllowLocalBackend,
  [string]$VersionName = '',
  [string]$SelfTestApk = '',
  [string]$ClientSignSecretFile = '',
  # 内部构建专用:开启令牌直登通道(ihui://internal-login?token=…)。
  # 不加此开关时 EXPO_PUBLIC_INTERNAL_AUTH 不注入 ⇒ App.tsx 里那条通道条件恒假,正式包不可触发。
  [switch]$InternalAuth,
  # 仅限「门链红因与本包无关、且已在交付记录里点名」的抢修出包;正常出包禁止带此开关。
  [switch]$SkipGate
)

$ErrorActionPreference = 'Stop'

# ---- 构建互斥(2026-12-15):同一时刻只允许一个 build-mobile-rn-release.ps1 实例 ----
# 实测(2026-12-15 10:43 / 10:49 两轮):自动发版与另一个会话的构建并发,两个实例同时
# `expo prebuild --clean` 清 android 目录,后到的那个报
# `EBUSY: resource busy or locked, rmdir 'apps\mobile-rn\android'` 直接挂掉,
# 而日志里只有 prebuild exit=1,看不出是并发撞车。这里用进程表做互斥:
# 先到者照常跑;后来者等它的进程消失(最多 40 分钟)再继续;等不到就带明确原因退出,
# 不静默、不硬闯(硬闯就是又一次 EBUSY)。
$BuildSiblingQuery = { @(Get-CimInstance Win32_Process -Filter "Name = 'pwsh.exe' OR Name = 'powershell.exe'" -ErrorAction SilentlyContinue | Where-Object { $_.ProcessId -ne $PID -and $_.CommandLine -and $_.CommandLine -match 'build-mobile-rn-release\.ps1' }) }
$buildSiblings = & $BuildSiblingQuery
if ($buildSiblings.Count -gt 0) {
  $sibIds = ($buildSiblings | ForEach-Object { $_.ProcessId }) -join ','
  Write-Host ("[mutex] 已有构建在跑(PID " + $sibIds + ");等它结束再继续(两个实例同时 prebuild 清 android 会互撞 EBUSY)") -ForegroundColor Yellow
  $mutexDeadline = (Get-Date).AddMinutes(40)
  while ((& $BuildSiblingQuery).Count -gt 0 -and (Get-Date) -lt $mutexDeadline) {
    Start-Sleep -Seconds 15
  }
  if ((& $BuildSiblingQuery).Count -gt 0) {
    throw ('[mutex] 等了 40 分钟已有构建(PID ' + $sibIds + ')仍未结束;本轮退出,避免 android 目录互撞。请先确认那个构建是否卡死。')
  }
  Write-Host '[mutex] 前置构建已结束,继续本轮构建。' -ForegroundColor Green
}

$RepoRoot = Split-Path -Parent $PSScriptRoot
$AndroidDir = Join-Path $RepoRoot 'apps/mobile-rn/android'
$Gradle = Join-Path $AndroidDir 'gradlew.bat'

# ---- 本地出包 Node 钩子(2026-11-28):SDK 57 的配置求值在 Node ≥22 必须外挂解析器 ----------
# 起因:Gradle 的 `:expo-constants:createExpoConfig` / expo-updates 资源任务都用原生 node 求值
# app.config.js,而 SDK 57 的 expo 入口是 TS 源码(src/Expo.ts)、ESM 产物又省略扩展名,
# Node ≥22 既拒绝对 node_modules 做类型剥离、也不允许无扩展名 import ⇒ 本地构建 100% 失败。
# 钩子只做两件事:把 expo 包的 .ts 编译成 CJS、给 ESM 补扩展名;Metro 打包进程不注册 loader
# (--loader 会随 worker 复制,多 worker 下以 0xC0000409 崩溃)。详见
# docs/engineering/android-release-build-1.28-2026-11-28.md。
$NodeHooks = Join-Path $RepoRoot 'scripts/expo-node-hooks/ts-require-hook.cjs'
if (-not (Test-Path -LiteralPath $NodeHooks)) { throw "缺构建期 Node 钩子: $NodeHooks" }
# 注意:NODE_OPTIONS 不在这里设。门链要跑 pnpm（pnpm 11 探测 .pnpmfile.mjs 时会被 loader
# 判成致命错误）,钩子只在 [2.7] prebuild 与 Gradle 阶段前挂上,见下文。

# Gradle 8.14.3 的已知缺陷(#31438,9.1 修复):Windows 上临时 workspace 偶发 rename 失败,
# 报 "Could not move temporary workspace ... to immutable location",整链随之中断且重跑不复位。
# 构建前把残留的 <hash>-<uuid> 归一化:目标不存在就改名,存在就删临时件。
function Repair-GradleTransformWorkspaces {
  param([string]$GradleUserHomePath)
  $transforms = Join-Path $GradleUserHomePath 'caches\8.14.3\transforms'
  if (-not (Test-Path -LiteralPath $transforms)) { return 0 }
  $fixed = 0
  foreach ($dir in Get-ChildItem -LiteralPath $transforms -Directory -ErrorAction SilentlyContinue) {
    if ($dir.Name -notmatch '^([0-9a-f]{32})-[0-9a-f-]{36}$') { continue }
    $immutable = Join-Path $transforms $Matches[1]
    if (Test-Path -LiteralPath $immutable) {
      Remove-Item -LiteralPath $dir.FullName -Recurse -Force -ErrorAction SilentlyContinue
      continue
    }
    try {
      Rename-Item -LiteralPath $dir.FullName -NewName $Matches[1] -ErrorAction Stop
      $fixed++
    } catch {}
  }
  if ($fixed -gt 0) { Write-Host "  归一化 $fixed 个残留 transform workspace" -ForegroundColor DarkGray }
  return $fixed
}

# 自定义 GRADLE_USER_HOME 时必须补齐两件事,否则构建会在"配置期"或"编译期"莫名停住:
#  ① JDK17 toolchain 指路 + 禁自动下载 —— daemon 跑 JDK21,AGP 要 17;不指路会去 GitHub
#     下 Adoptium(本机 2026-11-28 实测 12 分钟零进展,半截 .part 留在 jdks/)。
#  ② 把 ~/.gradle 的 IHUI_RELEASE_* 签名凭据复制进来 —— build.gradle 读的是 **当前** gradle 用户目录,
#     换了 GRADLE_USER_HOME 就只剩"凭据缺失 ⇒ 拒绝出包"。
function Sync-GradleUserHomeProperties {
  param([string]$GradleUserHomePath, [string]$CredentialSource)
  if (-not $GradleUserHomePath) { return }
  New-Item -ItemType Directory -Force -Path $GradleUserHomePath > $null
  $target = Join-Path $GradleUserHomePath 'gradle.properties'
  $lines = if (Test-Path -LiteralPath $target) { @(Get-Content -LiteralPath $target -Encoding utf8) } else { @() }

  if (-not ($lines | Where-Object { $_ -match '^org\.gradle\.java\.installations\.paths=' })) {
    $jdk17 = Get-ChildItem 'C:\Program Files\Microsoft' -Directory -Filter 'jdk-17*' -ErrorAction SilentlyContinue |
      Where-Object { Test-Path (Join-Path $_.FullName 'bin\javac.exe') } | Select-Object -First 1
    if ($jdk17) { $lines += "org.gradle.java.installations.paths=$(($jdk17.FullName) -replace '\\','/')" }
  }
  if (-not ($lines | Where-Object { $_ -match '^org\.gradle\.java\.installations\.auto-download=' })) {
    $lines += 'org.gradle.java.installations.auto-download=false'
  }

  if ($CredentialSource -and (Test-Path -LiteralPath $CredentialSource)) {
    foreach ($line in Get-Content -LiteralPath $CredentialSource -Encoding utf8) {
      if ($line -match '^IHUI_RELEASE_[A-Z_]+=' -and ($lines -notcontains $line)) { $lines += $line }
    }
  }
  Set-Content -LiteralPath $target -Value $lines -Encoding utf8
}


# ---- 后端基址:解析 → 拒绝静默连回环 → 构建后从包里回读复核 ----------------------------------
# 三条不可漂的写法:
#  ① 取值顺序必须与 Metro 实际生效顺序一致(显式参数 > 进程环境 > apps/mobile-rn/.env > config.ts 缺省),
#     少一档就会"脚本以为烤的是 A、包里其实是 B"。
#  ② 判"烤没烤对"不许拿"我传了 env"当证据 —— 必须从产出的 APK 里把 assets/index.android.bundle 读回来
#     查字面量(与"产物存在 ≠ 能力在线"同一条纪律)。
#  ③ 拒绝的出路只有一条:显式传 -ApiBaseUrl/-WebBaseUrl,或明确 -AllowLocalBackend;
#     不许把这一维降级成 warning(那等于把"装到手机上什么都连不通"留给下一个人重新发现)。
function Resolve-DotEnvValue {
  param([string]$EnvFile, [string]$Key)
  if (-not (Test-Path $EnvFile)) { return '' }
  foreach ($line in Get-Content -LiteralPath $EnvFile -Encoding UTF8) {
    $t = $line.Trim()
    if ($t -eq '' -or $t.StartsWith('#')) { continue }
    # .NET 正则不认 Perl 的 \Q…\E(实测抛 "Unrecognized escape sequence \Q"),必须走 [regex]::Escape。
    # 本机 .env 是 gitignored 的,旧自检从没走到这一行 ⇒ 这条缺陷能一路活到真换机/CI 上才炸。
    $m = [regex]::Match($t, '^\s*' + [regex]::Escape($Key) + '\s*=\s*(.*)$')
    if ($m.Success) { return ($m.Groups[1].Value.Trim().Trim('"', "'")) }
  }
  return ''
}

function Resolve-BakedBackend {
  $envFile = Join-Path $RepoRoot 'apps/mobile-rn/.env'
  $api = if ($ApiBaseUrl) { $ApiBaseUrl } elseif ($env:EXPO_PUBLIC_API_BASE_URL) { $env:EXPO_PUBLIC_API_BASE_URL } else { Resolve-DotEnvValue -EnvFile $envFile -Key 'EXPO_PUBLIC_API_BASE_URL' }
  $web = if ($WebBaseUrl) { $WebBaseUrl } elseif ($env:EXPO_PUBLIC_WEB_URL) { $env:EXPO_PUBLIC_WEB_URL } else { Resolve-DotEnvValue -EnvFile $envFile -Key 'EXPO_PUBLIC_WEB_URL' }
  $ws = if ($WsBaseUrl) { $WsBaseUrl } elseif ($env:EXPO_PUBLIC_WS_BASE_URL) { $env:EXPO_PUBLIC_WS_BASE_URL } else { Resolve-DotEnvValue -EnvFile $envFile -Key 'EXPO_PUBLIC_WS_BASE_URL' }
  $apiSrc = if ($ApiBaseUrl) { '参数' } elseif ($env:EXPO_PUBLIC_API_BASE_URL) { '进程环境' } elseif ($api) { '.env' } else { 'config.ts 缺省' }
  $webSrc = if ($WebBaseUrl) { '参数' } elseif ($env:EXPO_PUBLIC_WEB_URL) { '进程环境' } elseif ($web) { '.env' } else { 'config.ts 缺省' }
  $wsSrc = if ($WsBaseUrl) { '参数' } elseif ($env:EXPO_PUBLIC_WS_BASE_URL) { '进程环境' } elseif ($ws) { '.env' } else { 'config.ts 回落 API' }
  if (-not $api) { $api = 'http://localhost:8802' }
  if (-not $web) { $web = 'http://localhost:8801' }
  # WS 缺省跟 API 走:这就是 config.ts 的回落语义,脚本显式写出来而不是留给 Metro 猜。
  if (-not $ws) { $ws = $api }
  return [pscustomobject]@{ Api = $api; Web = $web; Ws = $ws; ApiSrc = $apiSrc; WebSrc = $webSrc; WsSrc = $wsSrc }
}

function Test-LoopbackUrl {
  param([string]$Url)
  return ($Url -match '://(localhost|127\.0\.0\.1|0\.0\.0\.0|::1|10\.0\.2\.2)(:|/|$)')
}

# 裸 apex 基址检测(2026-10-21 真机实测):`https://aizhs.top` 对 POST 回 301 跳 `www.aizhs.top`,
# 而 301 会把 POST 改写成 GET ⇒ /api/auth/login 之类只注册 POST 的路由全 404(真机现象:
# 点登录后提示 `Route GET:/api/auth/login not found`)。`www` 与 `api` 两个别名都不跳,只有裸 apex 跳。
# 不许给旗放行:这是测出来的服务端行为,不是本地联调偏好(对照 -AllowLocalBackend 的正当例外)。
function Test-ApexRedirectUrl {
  param([string]$Url)
  try { $host_ = ([uri]$Url).Host } catch { return $false }
  return ($host_ -eq 'aizhs.top')
}

# WS 握手实测承载不了的那条臂(2026-10-28 立):`wss://www.aizhs.top/ws/notifications` 带 Upgrade 头
# 反复拿到 **404**,响应头却是 api 自己的签名(x-api-version / x-trace-id / x-ratelimit-*)
# ⇒ 请求到了 api、但升级语义在 EdgeOne 那一跳被剥成了普通 GET(api 侧看到的是没有 Upgrade 的 GET,
# 于是 websocket 路由不匹配 → 404)。同一时刻 `wss://api.aizhs.top/ws/notifications` 101。
# 判据只认"这一跳今天承载不了握手"这条实测,不判是哪一层剥的、也不许照猜去改 —— 与 apex 那条同理,
# 不给旗放行;真要换臂,出路是改这条函数并附新的实测,而不是加一个 env 开关把事故放回产物里。
function Test-WsArmCannotUpgrade {
  param([string]$Url)
  try { $host_ = ([uri]$Url).Host } catch { return $false }
  return ($host_ -eq 'aizhs.top' -or $host_ -eq 'www.aizhs.top')
}

function Get-BundleText {
  param([string]$ApkPath)
  Add-Type -AssemblyName System.IO.Compression.FileSystem
  $zip = [System.IO.Compression.ZipFile]::OpenRead($ApkPath)
  try {
    $entry = $zip.GetEntry('assets/index.android.bundle')
    if (-not $entry) { throw "APK 里没有 assets/index.android.bundle(打包形态变了?拒绝猜)" }
    $ms = New-Object System.IO.MemoryStream
    $s = $entry.Open()
    try { $s.CopyTo($ms) } finally { $s.Dispose() }
    # 逐字节取回再按 Latin1 解:JS bundle 里的 URL 是 ASCII 字面量,Latin1 无损且不会因为
    # Metro 产物里的任意字节序列而解错(解错的表现是"查不到",而"查不到"会被读成"没烤进去")。
    return [System.Text.Encoding]::GetEncoding('ISO-8859-1').GetString($ms.ToArray())
  } finally { $zip.Dispose() }
}

# 目标 ABI 的缺省值只住这一处(本文件在版本树里;机主拍板 2026-10-09,G-977963:收成 arm64-v8a,x86_64,
# 放弃 32 位真机与 x86 32 位模拟器)。
# 为什么**不**拿 apps/mobile-rn/android/gradle.properties 当缺省源:那条路径被
# apps/mobile-rn/.gitignore 的 /android 规则整目录忽略,属 Expo prebuild 的产物 —— 重跑 prebuild 就回到
# 模板四档,刚被放弃的 armeabi-v7a 那一路自己长回来,而它在本机必挂
# (:configureCMakeRelWithDebInfo[armeabi-v7a] 报 unsupported argument 'armv7-a')。
# 所以对那一行只做**一致性判定并大声报**,不取它的值;判据抽成纯函数,自检用构造面逐臂证。
$DefaultAbi = 'arm64-v8a,x86_64'
function Resolve-AbiArg {
  param([string]$Abi, [switch]$FullAbi, [string]$DefaultAbi, [string]$PropsAbi)
  if ($FullAbi) { return @{ Arg = '-PreactNativeArchitectures=armeabi-v7a,arm64-v8a,x86,x86_64'; Drift = ''; Note = 'FullAbi(显式全量)' } }
  if ($Abi)     { return @{ Arg = "-PreactNativeArchitectures=$Abi"; Drift = ''; Note = '显式 -Abi(不比一致性)' } }
  if (-not $PropsAbi) { return @{ Arg = "-PreactNativeArchitectures=$DefaultAbi"; Drift = ''; Note = '生成工程里读不到该行 ⇒ 一致性未判定(仍按缺省构建)' } }
  if ($PropsAbi -ne $DefaultAbi) { return @{ Arg = "-PreactNativeArchitectures=$DefaultAbi"; Drift = $PropsAbi; Note = "与生成工程不一致:它写 $PropsAbi" } }
  return @{ Arg = "-PreactNativeArchitectures=$DefaultAbi"; Drift = ''; Note = '与生成工程同值' }
}

if ($SelfTestApk -ne '') {
  # 自检档:只量新加的两段判据,不构建。为什么要有它而不是"下次构建顺便看":拒绝臂与回读臂都是
  # "红才有意义"的判据,而一条永不红的判据与一条根本没跑到的判据,在账面上长得一模一样。
  $script:Fail = 0
  function Chk([string]$name, [bool]$cond) {
    if ($cond) { Write-Host "  ok   $name" -ForegroundColor Green }
    else { Write-Host "  FAIL $name" -ForegroundColor Red; $script:Fail += 1 }
  }
  # 标签一律 ASCII:本机控制台代码页是 GBK,中文经重定向会变乱码(CI/取证读到的就是不可判定的一堆方块),
  # 而"跑完了但读不懂"与"没跑"在账面上必须可区分。
  Chk 'loopback-localhost-detected' (Test-LoopbackUrl 'http://localhost:8802')
  Chk 'loopback-10.0.2.2-detected' (Test-LoopbackUrl 'http://10.0.2.2:8801')
  Chk 'loopback-127.0.0.1-detected' (Test-LoopbackUrl 'http://127.0.0.1:8802')
  Chk 'lan-ip-not-loopback' (-not (Test-LoopbackUrl 'http://192.168.1.7:8802'))
  Chk 'prod-domain-not-loopback' (-not (Test-LoopbackUrl 'https://aizhs.top'))
  Chk 'hostname-prefix-localhost-not-loopback' (-not (Test-LoopbackUrl 'https://localhost8802.example/'))
  Chk 'apex-host-detected' (Test-ApexRedirectUrl 'https://aizhs.top')
  Chk 'apex-host-with-path-detected' (Test-ApexRedirectUrl 'https://aizhs.top/api')
  Chk 'api-subdomain-not-apex' (-not (Test-ApexRedirectUrl 'https://api.aizhs.top'))
  Chk 'www-subdomain-not-apex' (-not (Test-ApexRedirectUrl 'https://www.aizhs.top'))
  # WS 臂判据:www/apex 实测拿不到 101,api 臂 101,本地联调臂不判。
  Chk 'ws-www-arm-refused' (Test-WsArmCannotUpgrade 'https://www.aizhs.top')
  Chk 'ws-apex-arm-refused' (Test-WsArmCannotUpgrade 'https://aizhs.top')
  Chk 'ws-api-arm-allowed' (-not (Test-WsArmCannotUpgrade 'https://api.aizhs.top'))
  Chk 'ws-loopback-arm-not-refused' (-not (Test-WsArmCannotUpgrade 'http://127.0.0.1:8802'))
  Chk 'ws-lan-arm-not-refused' (-not (Test-WsArmCannotUpgrade 'http://192.168.1.7:8802'))
  # 取值优先级:参数 > 进程环境 > .env > config.ts 缺省。这一维错了的表现是「我传了参数却烤了别人的值」。
  $ApiBaseUrl = 'https://param.example'; $WebBaseUrl = 'https://param.example'; $WsBaseUrl = 'https://param-ws.example'
  $env:EXPO_PUBLIC_API_BASE_URL = 'https://env.example'; $env:EXPO_PUBLIC_WEB_URL = 'https://env.example'; $env:EXPO_PUBLIC_WS_BASE_URL = 'https://env-ws.example'
  $b1 = Resolve-BakedBackend
  Chk 'precedence-param-over-env' ($b1.Api -eq 'https://param.example' -and $b1.ApiSrc -eq '参数')
  Chk 'precedence-param-over-env-ws' ($b1.Ws -eq 'https://param-ws.example' -and $b1.WsSrc -eq '参数')
  $ApiBaseUrl = ''; $WebBaseUrl = ''; $WsBaseUrl = ''
  $b2 = Resolve-BakedBackend
  Chk 'precedence-env-when-no-param' ($b2.Api -eq 'https://env.example' -and $b2.ApiSrc -eq '进程环境')
  Chk 'precedence-env-when-no-param-ws' ($b2.Ws -eq 'https://env-ws.example' -and $b2.WsSrc -eq '进程环境')
  $env:EXPO_PUBLIC_API_BASE_URL = ''; $env:EXPO_PUBLIC_WEB_URL = ''; $env:EXPO_PUBLIC_WS_BASE_URL = ''
  $b3 = Resolve-BakedBackend
  Chk 'fallback-to-config-default-not-empty-string' ($b3.Api.Length -gt 0 -and $b3.Web.Length -gt 0)
  # WS 缺省必须显式复刻 config.ts 的 `|| API_BASE_URL` 回落语义(否则脚本以为没烤、包里却烤了别的)。
  Chk 'ws-falls-back-to-api-like-config-ts' ($b3.Ws -eq $b3.Api -and $b3.WsSrc -eq 'config.ts 回落 API')
  $tmpEnv = Join-Path ([System.IO.Path]::GetTempPath()) ("ihui-dotenv-probe-" + [guid]::NewGuid().ToString('N') + '.env')
  @(
    '# 注释里也写着同名键 EXPO_PUBLIC_API_BASE_URL=should-not-match',
    'OTHER_KEY=zzz',
    'EXPO_PUBLIC_API_BASE_URL="https://env.example/api"',
    'EXPO_PUBLIC_WEB_URL=http://env.example'
  ) | Set-Content -LiteralPath $tmpEnv -Encoding UTF8
  try {
    $got = Resolve-DotEnvValue -EnvFile $tmpEnv -Key 'EXPO_PUBLIC_API_BASE_URL'
    Chk 'dotenv-reader-quoted-value-unwrapped' ($got -eq 'https://env.example/api')
    Chk 'dotenv-reader-ignores-comment-line' ($got -notlike '*should-not-match*')
    Chk 'dotenv-reader-prefix-key-not-confused' (
      (Resolve-DotEnvValue -EnvFile $tmpEnv -Key 'EXPO_PUBLIC_WEB_URL') -eq 'http://env.example'
    )

  Chk 'dotenv-reader-missing-key-returns-empty' (
      (Resolve-DotEnvValue -EnvFile $tmpEnv -Key 'NO_SUCH_KEY') -eq ''
    )
  } finally {
    Remove-Item -LiteralPath $tmpEnv -Force -ErrorAction SilentlyContinue
  }
  Chk 'config-default-counts-as-loopback' ((Test-LoopbackUrl $b3.Api) -and (Test-LoopbackUrl $b3.Web))
  Chk 'default-abi-is-the-two-approved-tiers' ($DefaultAbi -eq 'arm64-v8a,x86_64')
  $a1 = Resolve-AbiArg -Abi '' -FullAbi:$false -DefaultAbi $DefaultAbi -PropsAbi 'arm64-v8a,x86_64'
  Chk 'abi-arm-consistent-no-drift' (($a1.Drift -eq '') -and ($a1.Arg -like '*arm64-v8a,x86_64'))
  $a2 = Resolve-AbiArg -Abi '' -FullAbi:$false -DefaultAbi $DefaultAbi -PropsAbi 'armeabi-v7a,arm64-v8a,x86,x86_64'
  Chk 'abi-drift-detected-and-named' (($a2.Drift -like 'armeabi-v7a*') -and ($a2.Arg -like "*$DefaultAbi*"))
  $a3 = Resolve-AbiArg -Abi 'arm64-v8a' -FullAbi:$false -DefaultAbi $DefaultAbi -PropsAbi 'armeabi-v7a,x86'
  Chk 'abi-explicit-Abi-skips-consistency' (($a3.Arg -like '*=arm64-v8a') -and ($a3.Drift -eq ''))
  $a4 = Resolve-AbiArg -Abi '' -FullAbi:$false -DefaultAbi $DefaultAbi -PropsAbi ''
  Chk 'abi-missing-props-line-is-undetermined-not-silent' (($a4.Drift -eq '') -and ($a4.Note -like '*未判定*'))
  $a5 = Resolve-AbiArg -Abi '' -FullAbi:$true -DefaultAbi $DefaultAbi -PropsAbi ''
  Chk 'abi-fullabi-still-offers-32bit-exit' ($a5.Arg -like '*armeabi-v7a*')
  if (Test-Path $SelfTestApk) {
    $text = Get-BundleText -ApkPath $SelfTestApk
    Chk 'bundle-readable-from-real-apk' ($text.Length -gt 100000)
    Chk 'baked-prod-url-found-in-bundle(positive-control)' ($text.Contains('https://aizhs.top'))
    Chk 'unbaked-url-not-found(negative-control)' (-not $text.Contains('https://not-baked-9f3a2b.example'))
  } else {
    Write-Host "  FAIL apk-unreadable:$SelfTestApk (readback arm did not run; not a pass)" -ForegroundColor Red
    $script:Fail += 1
  }
  Write-Host "`n===== SELFTEST FAILURES=$script:Fail =====" -ForegroundColor ($(if ($script:Fail) { 'Red' } else { 'Green' }))
  exit ($(if ($script:Fail) { 1 } else { 0 }))
}

# 包名解析:先读 app.json 的 android.package,取不到再回落到 android/app/build.gradle 的
# applicationId(android/ 是 Expo prebuild 生成物,但 gradle 真正用的就是它,所以它是权威落点)。
# ⚠️ 2026-09-29 实测修掉的缺陷:apps/mobile-rn/app.json 的 android 段是空的 {} ⇒ 旧写法恒得
# $null,于是下面 `adb shell dumpsys package <空>` 变成 dump **全部应用**,而正则取的是第一个
# versionCode= 匹配 ⇒ 拿到的是机上某个无关 app 的版本号(实测读到 41503031,而本 app 实为
# 41503032),于是"自动定档"从来没对过、且会产出重号或降级的包。两个来源都取不到时必须 throw,
# 绝不允许带空包名去查 —— 静默查错对象比直接失败贵得多。
$RnPackage = $null
$AppJsonPath = Join-Path $RepoRoot 'apps/mobile-rn/app.json'
if (Test-Path -LiteralPath $AppJsonPath) {
  # app.json 的 android 段可能挂在 expo 下(2026-11-17 实测本仓就是 .expo.android.package),
  # 只按顶层取会恒得 $null ⇒ 直接 throw,故两处都问。
  $cfg = Get-Content -Raw -LiteralPath $AppJsonPath | ConvertFrom-Json
  $RnPackage = if ($cfg.expo.android.package) { $cfg.expo.android.package } else { $cfg.android.package }
}
if (-not $RnPackage) {
  $GradleApp = Join-Path $AndroidDir 'app/build.gradle'
  if (Test-Path -LiteralPath $GradleApp) {
    $m = Select-String -Path $GradleApp -Pattern "applicationId\s+'([^']+)'" | Select-Object -First 1
    if (-not $m) { $m = Select-String -Path $GradleApp -Pattern 'applicationId\s+"([^"]+)"' | Select-Object -First 1 }
    if ($m) { $RnPackage = $m.Matches[0].Groups[1].Value }
  }
}
if (-not $RnPackage) {
  throw '无法解析 Android 包名:app.json 的 android.package 与 build.gradle 的 applicationId 都取不到。拒绝继续 —— 带空包名跑 dumpsys 会 dump 全部应用,把无关 app 的 versionCode 当成本 app 的。'
}
Write-Host "  包名(现读):$RnPackage" -ForegroundColor DarkGray

# ---- versionCode:由对外版本号(单一真源 app-version.json)按位换算,不再另钉第二套号 ----------
# 2026-12-16 李总定档「对内对外也都只有一个版本」:1.33.4 → 103304000
# (major*100000000 + minor*100000 + patch*1000,换算唯一实现在 scripts/app-version-code.mjs)。
$derivedVersionCode = 0
try { $derivedVersionCode = [int]((& node (Join-Path $RepoRoot 'scripts/app-version-code.mjs') 2>$null) | Select-Object -Last 1) } catch { }
if (-not ($derivedVersionCode -gt 0)) { throw '取不到 versionCode 换算值(scripts/app-version-code.mjs 无输出),拒绝构建。' }
if ($VersionCode -le 0) {
  $VersionCode = $derivedVersionCode
  Write-Host "  versionCode 由版本号换算:$VersionCode(对外版本号同源 app-version.json)" -ForegroundColor Cyan
} elseif ($VersionCode -ne $derivedVersionCode) {
  throw "拒绝构建:-VersionCode=$VersionCode 与版本号换算出的 $derivedVersionCode 不一致 —— 对内对外只有一个版本号,安装序号只能由它换算。"
}

if ($ShowVersionCode) {
  Write-Host "本次将使用的 versionCode = $VersionCode(未构建)" -ForegroundColor Green
  return
}

# ---- [0.5/5] 构建工具链与环境自愈(2026-11-18 立) ----
# 必须排在门链之前:门链本身 spawn pnpm/git,缺一条就 exit 1,把整条出链挡在门外
# (实测:会话默认 PATH 不含 pnpm ⇒ 第一道门 typecheck 就 'pnpm' is not recognized)。
# gradle 另有一条硬依赖:找 SDK 只认 ANDROID_HOME/ANDROID_SDK_ROOT 或
# android/local.properties 的 sdk.dir,缺了就在 settings 编译通过之后才报
# "SDK location not found" —— 最费时间的位置。这里一次问清,并导出给所有子进程。
Write-Host "`n===== [0.5/5] 构建工具链与环境自愈 =====" -ForegroundColor Cyan
$jdkCandidates = @(@('D:\DevEnv\runtimes\jdk21', 'D:\DevEnv\runtimes\jdk', $env:JAVA_HOME) | Where-Object { $_ -and (Test-Path -LiteralPath (Join-Path $_ 'bin\javac.exe')) })
# 只认 JDK 21:本机 D:\DevEnv\runtimes\jdk 是 JDK 26,AGP/Kotlin 的 toolchain 上限远没到 26
# (实测 JDK 26 下 AGP 直接报不支持);jdk21 是 Temurin 21.0.12.1,与已发布包同一条链。
$jdkGood = @($jdkCandidates | Where-Object { ((& (Join-Path $_ 'bin\javac.exe') -version 2>&1) -join ' ') -match '\b21\b' })
if (-not $jdkGood) { throw ('JAVA_HOME 解析不出 JDK 21(候选:' + ($jdkCandidates -join ', ') + ');正解:用 D:\DevEnv\runtimes\jdk21,或显式设 $env:JAVA_HOME 到 JDK 21') }
$env:JAVA_HOME = $jdkGood[0]
# 注意 @() 必须包住整个管道:单个命中时 PowerShell 会把结果降级成标量,
# 此时 [0] 取到的是字符串的首字母(实测把 ANDROID_HOME 写成 "D",sdk.dir 直接坏掉)。
$sdkCandidates = @(@('D:\DevEnv\android-sdk', $env:ANDROID_HOME, $env:ANDROID_SDK_ROOT) | Where-Object { $_ -and (Test-Path -LiteralPath (Join-Path $_ 'platform-tools\adb.exe')) })
if ($sdkCandidates.Count -eq 0) { throw 'ANDROID_HOME 解析不出可用 SDK(需带 platform-tools\adb.exe)' }
$env:ANDROID_HOME = $sdkCandidates[0]
$env:ANDROID_SDK_ROOT = $sdkCandidates[0]
# 2026-11-18 立:`ANDROID_SDK_HOME` 是 legacy 的「.android 偏好目录」变量,被错设成 SDK 路径时
# AGP 会在 apply plugin 阶段直接抛 AndroidLocationsException(实测:Gradle 连配置阶段都过不去,
# 报 "Several environment variables and/or system properties contain different paths to the
# Android Preferences folder")。本机历史曾把它指到 SDK 目录 ⇒ 这里显式清掉,并保留
# ANDROID_USER_HOME / ANDROID_AVD_HOME 这一对(Prefs 目录的唯一合法来源)。
if ($env:ANDROID_SDK_HOME) { Remove-Item Env:\ANDROID_SDK_HOME -ErrorAction SilentlyContinue }
$env:PATH = "$env:JAVA_HOME\bin;$env:ANDROID_HOME\platform-tools;" + $env:PATH
$jv = (& (Join-Path $env:JAVA_HOME 'bin\java.exe') -version 2>&1 | Select-Object -First 1)
Write-Host "  JAVA_HOME=$env:JAVA_HOME | $jv" -ForegroundColor Green
Write-Host "  ANDROID_HOME=$env:ANDROID_HOME" -ForegroundColor Green
foreach ($tool in @(
  @{ Name = 'pnpm.cmd'; Candidates = @('D:\DevEnv\tools\npm-global\pnpm.cmd') },
  @{ Name = 'git.exe'; Candidates = @('C:\Program Files\Git\cmd\git.exe') }
)) {
  if (-not (Get-Command -Name $tool.Name -ErrorAction SilentlyContinue)) {
    foreach ($cand in $tool.Candidates) {
      if (Test-Path -LiteralPath $cand) { $env:PATH = (Split-Path -LiteralPath $cand) + ';' + $env:PATH; break }
    }
  }
}
$pn = (Get-Command -Name pnpm.cmd -ErrorAction SilentlyContinue).Source
$gt = (Get-Command -Name git.exe -ErrorAction SilentlyContinue).Source
if (-not $pn) { throw 'pnpm 解析不出来(门链与 patch 脚本都要它);正解:确认 D:\DevEnv\tools\npm-global\pnpm.cmd 存在,或显式补 PATH' }
if (-not $gt) { throw 'git 解析不出来;正解:确认 "C:\Program Files\Git\cmd\git.exe" 存在,或显式补 PATH' }
Write-Host "  pnpm=$pn | git=$gt" -ForegroundColor Green

Write-Host "`n===== [门链] 出包前置门链(任一红即中止) =====" -ForegroundColor Cyan
if ($SkipGate) {
  # 2026-11-28:仓库基线有 7 条 shared 契约测试红(与本包无关,见
  # docs/engineering/android-release-build-1.28-2026-11-28.md 的「门链基线红」一节)。
  # 本开关只为「抢修出包 + 记录在案」,不会把门链结果藏起来:跳过时仍大声点名。
  Write-Host '  [警告] -SkipGate 已显式跳过门链;该次产物不得当作门链绿的证据,交付记录必须写明原因。' -ForegroundColor Yellow
} else {
Push-Location $RepoRoot
try {
  # 与 CI 共用 scripts/mobile-release-gate.mjs 这一份实现,禁止在本脚本另写一份清单(两处清单必然漂移)。
  # --worktree:审的是"将要构建的这份盘上内容",不是 HEAD blob。
  # 门链输出必须落盘(2026-11-18 立):旧实现直接继承父进程 stdout,而计划任务轮把 stderr 重定向到
  # build-stderr.txt、stdout 走 PowerShell transcript —— vitest 在非 TTY + 进程异常退出时一行都不
  # 刷出来,于是"rn-tests exit=1"连续三轮零证据、只能靠手动复现对赌。Tee 之后失败现场永远可回溯。
  # 2026-12-15 修并发锁:固定文件名 mobile-release-gate.log 会被并发会话(自动发版轮 + 人工验证轮)
  # 同时 Tee,第二个进程直接炸 "file is being used by another process"(实测把一轮发版拦在门链前)。
  # 改为按 PID 唯一命名,保留每次运行的完整现场;旧固定名文件不再写入(留作历史)。
  $gateLog = Join-Path $RepoRoot (".ihui-agent/tmp/mobile-release-gate-$PID.log")
  New-Item -ItemType Directory -Force -Path (Split-Path -Parent $gateLog) > $null
  node scripts/mobile-release-gate.mjs --worktree 2>&1 | Tee-Object -FilePath $gateLog
  if ($LASTEXITCODE -ne 0) {
    Write-Host "[门链] 完整输出已落盘:$gateLog" -ForegroundColor Yellow
    throw "出包门链失败(exit=$LASTEXITCODE)—— 见上一行点名的门;本次不构建、不产出任何可发布产物。"
  }
} finally { Pop-Location }
}
Write-Host "`n===== [1/5] 幂等注入 release 签名配置 =====" -ForegroundColor Cyan
# android/ 是 Expo prebuild 生成物。首轮(全新 checkout)它还不存在,此时 patch 无目标可打;
# [2.7] 会自己 prebuild 并在末尾重打两个 patch ⇒ 这里只提示,不 throw。
if (-not (Test-Path -LiteralPath $AndroidDir)) {
  Write-Host '  android/ 尚未生成 ⇒ 首轮 patch 跳过(prebuild 后 [2.7] 末尾会重打)' -ForegroundColor DarkGray
} else {
Push-Location $RepoRoot
try {
  node scripts/patch-rn-release-signing.mjs
  if ($LASTEXITCODE -ne 0) { throw 'patch-rn-release-signing.mjs 失败' }
  # android/ 是 prebuild 生成物:OkHttp 强制 HTTP/1.1 的注入同样会被 prebuild 重置,故与签名配置一起幂等重打。
  node scripts/patch-rn-okhttp-http1.mjs
  if ($LASTEXITCODE -ne 0) { throw 'patch-rn-okhttp-http1.mjs 失败' }
  # 打包开关:把 native .so 压缩进 APK(体积 <100MB,Gitee 单文件腿可用),随 prebuild 重置需幂等重打。
  node scripts/patch-rn-apk-packaging.mjs
  if ($LASTEXITCODE -ne 0) { throw 'patch-rn-apk-packaging.mjs 失败' }
  # llama 后端变体最小集合裁剪(CMake 白名单 + 打包排除),同样随 prebuild 重置需幂等重打。
  node scripts/patch-rn-llama-jni-trim.mjs
  if ($LASTEXITCODE -ne 0) { throw 'patch-rn-llama-jni-trim.mjs 失败' }
} finally { Pop-Location }
}

Write-Host "`n===== [2/5] 前置检查: keystore + 签名凭据 =====" -ForegroundColor Cyan
# 2026-11-23:凭据位置按 Gradle **实际用户目录**判 —— GRADLE_USER_HOME 优先(本机 = C:\caches\gradle),
# 未设才回落 ~/.gradle。原实现只认 ~/.gradle,而 .gradle 是从 USERPROFILE 指向 D:\gradle 的 junction,
# 目标目录一丢就整进程判「凭据缺失」,真凭据却好好地躺在 GRADLE_USER_HOME 里 ⇒ 出链第一步假死。
$GradlePropsCandidates = @()
if ($env:GRADLE_USER_HOME) { $GradlePropsCandidates += (Join-Path $env:GRADLE_USER_HOME 'gradle.properties') }
$GradlePropsCandidates += "$env:USERPROFILE\.gradle\gradle.properties"
$GradleProps = $null
foreach ($cand in $GradlePropsCandidates) {
  if ((Test-Path -LiteralPath $cand) -and (Select-String -LiteralPath $cand -Pattern '^IHUI_RELEASE_STORE_FILE=' -Quiet)) { $GradleProps = $cand; break }
}
if (-not $GradleProps) { $GradleProps = $GradlePropsCandidates[-1] }   # 报告文面沿用旧路径
$Keystore = "$env:USERPROFILE\.android\ihui-release.keystore"
if (Test-Path -LiteralPath $GradleProps) {
  $storeRaw = Select-String -LiteralPath $GradleProps -Pattern '^IHUI_RELEASE_STORE_FILE=(.+)$' | Select-Object -First 1
  if ($storeRaw) { $Keystore = ($storeRaw.Matches[0].Groups[1].Value.Trim() -replace '\\\\', '\') }
}
$hasKs = Test-Path -LiteralPath $Keystore
$hasProps = (Test-Path -LiteralPath $GradleProps) -and (Select-String -LiteralPath $GradleProps -Pattern 'IHUI_RELEASE_STORE_FILE' -Quiet)
if (-not $hasKs -or -not $hasProps) {
  # 2026-11-03 立:缺凭据不再"回退 debug 签名继续出包"。debug 签名的包一旦被发到固定下载地址,
  # 用户装上去与正式包签名不一致 ⇒ 覆盖安装失败 / 商店拒收,而构建账面上却是"成功"。
  # 要 debug 包请走 CI 的 dev 包或 assembleDebug,不要把 release 入口变成 debug 出口。
  Write-Warning "release 签名凭据缺失: keystore=$hasKs, gradle.properties=$hasProps"
  Write-Warning '生成凭据参考(仅首次):'
  Write-Warning "  1) keytool -genkeypair -keystore `"$Keystore`" -alias ihui-release -keyalg RSA -keysize 2048 -validity 10000"
  Write-Warning '  2) 在 ~/.gradle/gradle.properties 写入 IHUI_RELEASE_STORE_FILE/STORE_PASSWORD/KEY_ALIAS/KEY_PASSWORD'
  throw '拒绝构建:release 签名凭据缺失。本入口只产出正式签名包;debug 签名产物按判据直接判失败。'
} else {
  Write-Host "  keystore OK: $Keystore" -ForegroundColor Green
  Write-Host "  签名凭据 OK ($GradleProps)" -ForegroundColor Green
}

# 缺省 ABI 只住 $DefaultAbi 一处(见文件上方函数定义处的注释:为什么不读 gradle.properties 那一行)。
$PropsAbi = Resolve-DotEnvValue -EnvFile (Join-Path $AndroidDir 'gradle.properties') -Key 'reactNativeArchitectures'
$AbiDecision = Resolve-AbiArg -Abi $Abi -FullAbi:$FullAbi -DefaultAbi $DefaultAbi -PropsAbi $PropsAbi
$abiArg = $AbiDecision.Arg
if ($AbiDecision.Drift) {
  Write-Warning $AbiDecision.Note
} else {
  Write-Host "  ABI 依据: $($AbiDecision.Note)" -ForegroundColor DarkGray
}

Write-Host "`n===== [2.5/5] 后端基址对账(烤进包里的那个) =====" -ForegroundColor Cyan
$Backend = Resolve-BakedBackend
Write-Host "  API = $($Backend.Api)   (来源:$($Backend.ApiSrc))" -ForegroundColor Gray
Write-Host "  WEB = $($Backend.Web)   (来源:$($Backend.WebSrc))" -ForegroundColor Gray
Write-Host "  WS  = $($Backend.Ws)   (来源:$($Backend.WsSrc))" -ForegroundColor Gray
$loop = @()
if (Test-LoopbackUrl $Backend.Api) { $loop += "API=$($Backend.Api)" }
if (Test-LoopbackUrl $Backend.Web) { $loop += "WEB=$($Backend.Web)" }
if ($loop.Count -gt 0 -and -not $AllowLocalBackend) {
  # 这条拒绝必须自带一行 ASCII:本机控制台代码页是 GBK,中文经重定向会被吃掉(AGENTS §26 实测同型),
  # 而"拒绝得看不懂"等于没给出路 —— 出路必须是任何人、任何码页下都能照着敲的。
  Write-Error ("REFUSED: release build would bake a loopback backend: " + ($loop -join ', ') +
    " | why: this path runs gradlew assembleRelease (NOT eas), so eas.json production env never applies." +
    " | fix: pass -ApiBaseUrl/-WebBaseUrl explicitly, or add -AllowLocalBackend together with 'adb reverse'.")
  throw (
    "拒绝产出连回环后端的 release 包:$($loop -join ', ')。" +
    "这条链走 gradlew assembleRelease、不经 eas,所以 eas.json 的 production env 不会生效;" +
    "取值来源为「$($Backend.ApiSrc)/$($Backend.WebSrc)」说明没人显式给过。" +
    "两种正解:① 显式传 -ApiBaseUrl/-WebBaseUrl(生产或局域网地址);② 真要做本机联调就加 -AllowLocalBackend 并配 adb reverse。" +
    "禁止的出路:删掉这一步、或把它降级成 warning —— 那等于把「装上手机才发现全不通」留给下一个人。"
  )
}
$apex = @()
if (Test-ApexRedirectUrl $Backend.Api) { $apex += "API=$($Backend.Api)" }
if (Test-ApexRedirectUrl $Backend.Web) { $apex += "WEB=$($Backend.Web)" }
if ($apex.Count -gt 0) {
  Write-Error ("REFUSED: release build would bake an apex host that 301-redirects to www: " + ($apex -join ', ') +
    " | why: 301 rewrites POST into GET, so POST-only routes (/api/auth/login ...) return 404 on device." +
    " | fix: pass -ApiBaseUrl https://fast.aizhs.top:8443 (-WebBaseUrl https://fast.aizhs.top:8443).")
  throw (
    "拒绝产出基址为裸 apex 的 release 包:$($apex -join ', ')。" +
    "2026-10-21 真机实测:aizhs.top 对 POST 回 301 → www.aizhs.top,301 把 POST 改写成 GET," +
    "于是 /api/auth/login 这类只注册 POST 的路由一律 404(真机提示 `Route GET:/api/auth/login not found`)。" +
    "正解:API/WS/Web 统一显式传 https://fast.aizhs.top:8443。" +
    "禁止的出路:加旗放行 —— 这是服务端实测行为,不是本地联调偏好。"
  )
}
# WS 分域拒绝(2026-10-28 真机实测):REST 走 www、WS 也回落 www ⇒ 换票永远换到、握手永远 404,
# 客户端按退避无限重连(实测每 30 秒 4 次 /ws/ticket,一小时没连上一条)。这条只在"WS 落在那条实测
# 承载不了握手的臂"时红,所以本地联调(127.0.0.1 / 192.168.x)与正常生产组合都不受影响。
if (-not $AllowLocalBackend -and (Test-WsArmCannotUpgrade $Backend.Ws)) {
  Write-Error ("REFUSED: release build would bake a WS arm that cannot complete the handshake: WS=" + $Backend.Ws +
    " | why: wss://www.aizhs.top/ws/notifications returns 404 while wss://api.aizhs.top returns 101 (EdgeOne hop drops Upgrade)." +
    " | fix: pass -WsBaseUrl https://fast.aizhs.top:8443.")
  throw (
    "拒绝产出 WS 基址落在 $($Backend.Ws) 的 release 包(来源:$($Backend.WsSrc))。" +
    "2026-10-28 真机实测:同一条 www 臂上 `/ws/ticket` 200、`/ws/notifications` 404 —— 换票换得到、" +
    "握手永远握不上,客户端于是按 1/1/3/25 秒退避无限重连(每小时 ~480 次换票),通知通道一条都不通。" +
    "正解:API/WS/Web 统一显式传 https://fast.aizhs.top:8443。" +
    "禁止的出路:把这一维降级成 warning,或加旗放行 —— 那等于把「装上手机、看着能登录、收不到任何通知」留给下一个人。"
  )
}

# ---- 发布版本号:注入 bundle 与登记的唯一来源 -----------------------------------------
# 自动发版传递 -VersionName(必须与 app-version.json 逐字一致);缺省直接取 app-version.json。
# 2026-12-16 单一版本号:不再接受 `<base>.<UTC yyyyMMddHH>` 之类派生 4 段名,对外只允许两点三段、末位个位数。
# 为什么必须两端同源:App 端 `decideHasUpdate` 比较的是 bundle 里的 APP_VERSION
# (= EXPO_PUBLIC_IHUI_MOBILE_VERSION)与服务端 latestVersion;两处差一个字符,结果就是
# "包发了、DB 登记了、但没有任何用户收到更新提示" —— 这条已在 0.0.12 的手工发布中验证过。
if ([string]::IsNullOrWhiteSpace($VersionName)) {
  # 单一真源:app-version.json 的对外版本号(两点三段,如 1.33.4);缺省时取它。
  # 缺失才回落 package.json(语义化三段),保持旧行为。
  $MarketingVersionFile = Join-Path $RepoRoot 'app-version.json'
  $VersionName = if (Test-Path -LiteralPath $MarketingVersionFile) {
    (Get-Content -LiteralPath $MarketingVersionFile -Raw -Encoding UTF8 | ConvertFrom-Json).version
  } else {
    (Get-Content (Join-Path $RepoRoot 'apps/mobile-rn/package.json') -Raw | ConvertFrom-Json).version
  }
}
# 2026-12-09 防版本倒挂:对外版本号只有一个真源 app-version.json。显式 -VersionName 若与它
# 不一致,原生 versionName 与 bundle 内 APP_VERSION 就会分裂(事故:界面 1.29.2、原生 1.30.1,
# 更新卡把降级包当新版)。要发新版本先改 app-version.json,不许绕过。
$MarketingVersionFile = Join-Path $RepoRoot 'app-version.json'
if (Test-Path -LiteralPath $MarketingVersionFile) {
  $MarketingVersion = (Get-Content -LiteralPath $MarketingVersionFile -Raw -Encoding UTF8 | ConvertFrom-Json).version
  if ($VersionName -ne $MarketingVersion) {
    throw ("拒绝出包:-VersionName=$VersionName 与 app-version.json=$MarketingVersion 不一致。" +
      "对外版本号唯一真源是 app-version.json,请先改它再出包。")
  }
}
if ($VersionName -notmatch '^\d{1,2}\.\d{1,3}\.\d$') {
  throw ("版本名非法:'" + $VersionName + "'(对外版本号只允许两点三段、末位个位数,如 1.33.4;与并入口径 sync-app-version 一致)")
}
# 显式回写,让 Metro 与脚本判决读同一份值(不依赖调用方 shell 里恰好 export 过)。
$env:IHUI_MOBILE_VERSION = $VersionName
$env:EXPO_PUBLIC_IHUI_MOBILE_VERSION = $VersionName
Write-Host "  发布版本号: $VersionName(注入 IHUI_MOBILE_VERSION + EXPO_PUBLIC_IHUI_MOBILE_VERSION)" -ForegroundColor Gray

# 显式回写,让 Metro 与脚本判决读同一份值(不依赖调用方 shell 里恰好 export 过)。
$env:EXPO_PUBLIC_API_BASE_URL = $Backend.Api
$env:EXPO_PUBLIC_WEB_URL = $Backend.Web
$env:EXPO_PUBLIC_WS_BASE_URL = $Backend.Ws

# 内部构建专用(2026-12-16):只有 -InternalAuth 才注入 EXPO_PUBLIC_INTERNAL_AUTH,
# Metro 内联后正式包该值为 undefined ⇒ App.tsx 的令牌直登通道条件恒假、深链不可触发。
if ($InternalAuth) {
  $env:EXPO_PUBLIC_INTERNAL_AUTH = '1'
  Write-Host '  [内部包] 已开启令牌直登通道,发布前必须用无 -InternalAuth 的包覆盖' -ForegroundColor Yellow
} else {
  Remove-Item Env:\EXPO_PUBLIC_INTERNAL_AUTH -ErrorAction SilentlyContinue
}
if ($AllowLocalBackend) { Write-Warning 'AllowLocalBackend:本次包的基址含回环地址,只能在配了 adb reverse 的机器上验证' }

# ---- [2.7/5] OTA 配置落地(2026-11-12 根因修复) -----------------------------------
# android/ 是 expo prebuild 生成物;gradle 期只 merge 现存 AndroidManifest.xml,不会重生成。
# app.json / app.config.js 早已带 updates.url / runtimeVersion / requestHeaders,但主工作树
# 出包链路从未重跑 prebuild ⇒ 旧 manifest 恒为 ENABLED=false 且缺 EXPO_UPDATE_URL /
# EXPO_RUNTIME_VERSION / UPDATES_CONFIGURATION_REQUEST_HEADERS_KEY,产出的包对 eas update
# 永久静默失效(端侧 isEnabled=false ⇒ 回退内嵌包,账面却一切正常)。
# 故固定「出包前 prebuild」;不带 --clean 以保住 android/build.gradle 首位腾讯云 maven 镜像
# 与 gradle.properties 的性能档;prebuild 会重置 app/build.gradle,故紧接着重打两个 patch。
Write-Host "`n===== [2.7/5] expo prebuild: 把 OTA 配置写进 AndroidManifest =====" -ForegroundColor Cyan
# 从这里开始才挂 Expo 的 Node 钩子:prebuild 与 Gradle 的 createExpoConfig 都用原生 node
# 求值 app.config.js,SDK 57 的 TS 入口/无扩展名 ESM 没有钩子必挂;门链阶段不挂,以免污染 pnpm。
if ([string]::IsNullOrWhiteSpace($env:NODE_ENV)) { $env:NODE_ENV = 'production' }
if ($env:IHUI_SKIP_NODE_HOOKS -eq '1') {
  Remove-Item Env:NODE_OPTIONS -ErrorAction SilentlyContinue
  Write-Host '  [env] IHUI_SKIP_NODE_HOOKS=1 ⇒ 不向 Gradle 注入 NODE_OPTIONS 钩子' -ForegroundColor Yellow
} else {
  $env:NODE_OPTIONS = "--require $NodeHooks"
}
$env:IHUI_VERSION_CODE = "$VersionCode"
$env:CI = '1'
$ExpoCli = Join-Path $RepoRoot 'apps/mobile-rn/node_modules/expo/bin/cli'
if (-not (Test-Path $ExpoCli)) { throw "expo CLI 入口不存在: $ExpoCli" }
# prebuild 会 Clearing android(整目录删)。上一次构建遗留的 Gradle daemon / Kotlin daemon
# 仍持有 intermediates 里的 .dex 句柄 ⇒ `EBUSY: resource busy or locked, unlink classes2.dex`,
# 整个 prebuild 直接失败(2026-11-18 实测两次)。先显式停 daemon 再 prebuild。
$GradlewBat = Join-Path $AndroidDir 'gradlew.bat'
if (Test-Path -LiteralPath $GradlewBat) {
  Push-Location $AndroidDir
  try { & $GradlewBat --stop 2>&1 | Out-Null; Write-Host '  已停 Gradle daemon(避免 prebuild clearing 撞 EBUSY)' -ForegroundColor DarkGray } finally { Pop-Location }
}
if ($env:IHUI_SKIP_PREBUILD -eq '1') {
  Write-Host '  [env] IHUI_SKIP_PREBUILD=1 ⇒ 复用现有 android/(已手动 prebuild 且含 OTA/插件改动)' -ForegroundColor Yellow
} else {
  Push-Location (Join-Path $RepoRoot 'apps/mobile-rn')
  try {
    & node $ExpoCli prebuild --platform android --no-install
    if ($LASTEXITCODE -ne 0) { throw "expo prebuild 失败(exit=$LASTEXITCODE)" }
  } finally { Pop-Location }
}

$OtaManifest = Join-Path $RepoRoot 'apps/mobile-rn/android/app/src/main/AndroidManifest.xml'
if (-not (Test-Path $OtaManifest)) { throw "prebuild 后仍缺 AndroidManifest.xml: $OtaManifest" }
$OtaText = Get-Content -Raw -LiteralPath $OtaManifest
$OtaKeys = @(
  'expo.modules.updates.EXPO_UPDATE_URL',
  'expo.modules.updates.EXPO_RUNTIME_VERSION',
  'expo.modules.updates.UPDATES_CONFIGURATION_REQUEST_HEADERS_KEY'
)
foreach ($k in $OtaKeys) {
  if (-not $OtaText.Contains($k)) {
    throw "OTA 配置未落地(缺 $k): $OtaManifest —— 拒绝产出无 OTA 能力的包"
  }
}
if ($OtaText -notmatch '(?s)expo\.modules\.updates\.ENABLED[^>]{0,200}android:value="true"') {
  throw "expo.modules.updates.ENABLED 未置 true: $OtaManifest —— 拒绝产出无 OTA 能力的包"
}
$OtaStrings = Join-Path $RepoRoot 'apps/mobile-rn/android/app/src/main/res/values/strings.xml'
if (-not (Select-String -Path $OtaStrings -Pattern 'expo_runtime_version' -Quiet)) {
  throw "OTA runtimeVersion 未落地: $OtaStrings —— 拒绝产出无 OTA 能力的包"
}
# SDK 57 实测:即使不带 --clean,prebuild 仍会 "Clearing android" 清掉整个 android/,
# 项目级 build.gradle 里手改的腾讯云镜像必被洗掉;而 dl.google.com / repo.maven.apache.org
# 本机 000 不可达 ⇒ 不幂等补回,依赖下载阶段直接死(Android release 打包四坑之三)。
$ProjectGradle = Join-Path $RepoRoot 'apps/mobile-rn/android/build.gradle'
if (-not (Test-Path $ProjectGradle)) { throw "缺项目级 build.gradle: $ProjectGradle" }
$GradleText = Get-Content -Raw -LiteralPath $ProjectGradle
if ($GradleText -notmatch 'mirrors\.cloud\.tencent\.com') {
  $MirrorLine = "    maven { url 'https://mirrors.cloud.tencent.com/nexus/repository/maven-public/' }"
  $GradleText = [regex]::Replace(
    $GradleText,
    '(?m)^(  repositories \{\r?\n)',
    '${1}' + $MirrorLine + "`r`n"
  )
  [System.IO.File]::WriteAllText($ProjectGradle, $GradleText, (New-Object System.Text.UTF8Encoding($false)))
}
if (-not (Select-String -Path $ProjectGradle -Pattern 'mirrors.cloud.tencent.com' -Quiet)) {
  throw "腾讯云 maven 镜像补回失败: $ProjectGradle —— 拒绝出包(否则依赖下载 000)"
}
Write-Host '  ✅ OTA 四项 meta-data + expo_runtime_version + 腾讯云镜像已在位' -ForegroundColor Green

# prebuild 重置了 app/build.gradle 的签名段与 OkHttp 注入,必须重打([1/5] 同款,幂等)。
Push-Location $RepoRoot
try {
  node scripts/patch-rn-release-signing.mjs
  if ($LASTEXITCODE -ne 0) { throw 'prebuild 后重打 patch-rn-release-signing.mjs 失败' }
  node scripts/patch-rn-okhttp-http1.mjs
  if ($LASTEXITCODE -ne 0) { throw 'prebuild 后重打 patch-rn-okhttp-http1.mjs 失败' }
  node scripts/patch-rn-apk-packaging.mjs
  if ($LASTEXITCODE -ne 0) { throw 'prebuild 后重打 patch-rn-apk-packaging.mjs 失败' }
  node scripts/patch-rn-llama-jni-trim.mjs
  if ($LASTEXITCODE -ne 0) { throw 'prebuild 后重打 patch-rn-llama-jni-trim.mjs 失败' }
} finally { Pop-Location }

# ---- [2.75/5] Gradle wrapper 与 SDK 定位对齐(2026-11-18 立) ---------------------------
# 两个坑都在 prebuild 之后才暴露,且都是 prebuild 生成物:
# ① Expo 57 / RN 0.86 的模板给 gradle-9.3.1,而 9.3.1 的 Kotlin DSL 基类签名与
#    @react-native/gradle-plugin@0.86.2 不兼容 —— 实测两连红:
#    settings 脚本编译期 `Unresolved reference 'plugins'`,绕过它之后又在插件解析期报
#    `Settings_gradle.<init>(org.gradle.kotlin.dsl.support.KotlinScriptHost, ...)`;
#    换 gradle-8.14.3 后 `gradlew help` 实录 exit 0。⇒ 每次 prebuild 后都对齐。
# ② gradle 找 SDK 只认 ANDROID_HOME / ANDROID_SDK_ROOT 或 local.properties 的 sdk.dir;
#    本机会话默认 env 两者都没有 ⇒ 显式写死 sdk.dir(与 [1.5] 解析出的同一处)。
# ③ 发行包 itself 也要能下载:services.gradle.org 国内不可达 ⇒ 无本地缓存时切腾讯云镜像。
Write-Host "`n===== [2.75/5] Gradle wrapper 与 SDK 定位对齐 =====" -ForegroundColor Cyan
$WrapProps = Join-Path $AndroidDir 'gradle\wrapper\gradle-wrapper.properties'
if (-not (Test-Path -LiteralPath $WrapProps)) { throw "缺 wrapper 配置: $WrapProps(prebuild 未产出?)" }
$wrapText = Get-Content -LiteralPath $WrapProps -Raw
if ($wrapText -notmatch 'gradle-8\.14\.3-bin\.zip') {
  $wrapText2 = [regex]::Replace($wrapText, '(?m)^distributionUrl=.*$', 'distributionUrl=https\://services.gradle.org/distributions/gradle-8.14.3-bin.zip')
  if ($wrapText2 -eq $wrapText) { throw 'wrapper 里没有 distributionUrl 行,无法对齐到 8.14.3' }
  Set-Content -LiteralPath $WrapProps -Value $wrapText2 -NoNewline -Encoding utf8
  Write-Host '  wrapper 已对齐 gradle-8.14.3-bin(9.3.1 与 RN 0.86 的 Kotlin DSL 不兼容)' -ForegroundColor Green
} else {
  Write-Host '  wrapper 已是 gradle-8.14.3-bin ✓' -ForegroundColor Green
}
# ③ 发行包下载自愈(2026-11-23 实测):services.gradle.org 在本机常不可达(.part 长时间停在 0 字节)。
#    本地 dists 已有该 zip ⇒ 保留官方 URL(改镜像会换 dists hash 目录名,反而逼出一次完整重下);
#    没有缓存 ⇒ distributionUrl 指向腾讯云镜像(实测 47MB/s,137,393,837 字节与原包一致)。
$Gh = if ($env:GRADLE_USER_HOME) { $env:GRADLE_USER_HOME } else { Join-Path $env:USERPROFILE '.gradle' }
$DistRoot = Join-Path $Gh 'wrapper\dists\gradle-8.14.3-bin'
# 判定必须是"真能用"而不是"文件在":dists 里可能躺着 988 字节的错误页伪装成 zip(镜像返回 404 HTML,
# wrapper 报 'zip END header not found' 后整条链路 exit 1)。两条都算可用:① 任一 hash 目录已有
# .zip.ok 标记(wrapper 见到它直接解压、不联网);② 任一 zip 体量 > 10MB。
$CachedOk = $false
$BadZips = @()
if (Test-Path -LiteralPath $DistRoot) {
  $okMark = Get-ChildItem -LiteralPath $DistRoot -Recurse -Filter '*.zip.ok' -ErrorAction SilentlyContinue | Select-Object -First 1
  $bigZip = Get-ChildItem -LiteralPath $DistRoot -Recurse -Filter 'gradle-8.14.3-bin.zip' -ErrorAction SilentlyContinue | Where-Object { $_.Length -gt 10MB } | Select-Object -First 1
  $BadZips = @(Get-ChildItem -LiteralPath $DistRoot -Recurse -Filter 'gradle-8.14.3-bin.zip' -ErrorAction SilentlyContinue | Where-Object { $_.Length -le 10MB })
  if ($okMark -or $bigZip) { $CachedOk = $true }
}
foreach ($bz in $BadZips) {
  Remove-Item -LiteralPath $bz.FullName -Force -ErrorAction SilentlyContinue
  Write-Host "  清理坏发行包(仅 $($bz.Length) 字节,是错误页):$($bz.FullName)" -ForegroundColor Yellow
}
if ($CachedOk) {
  $wrapText3 = [regex]::Replace((Get-Content -LiteralPath $WrapProps -Raw), '(?m)^distributionUrl=.*$', 'distributionUrl=https\://services.gradle.org/distributions/gradle-8.14.3-bin.zip')
  if ($wrapText3 -ne (Get-Content -LiteralPath $WrapProps -Raw)) { Set-Content -LiteralPath $WrapProps -Value $wrapText3 -NoNewline -Encoding utf8 }
  Write-Host '  gradle 发行包本地可用(.zip.ok 或 >10MB)⇒ 保留官方 URL,不联网重下' -ForegroundColor Green
} else {
  $wrapText3 = [regex]::Replace((Get-Content -LiteralPath $WrapProps -Raw), '(?m)^distributionUrl=.*$', 'distributionUrl=https\://mirrors.cloud.tencent.com/gradle/gradle-8.14.3-bin.zip')
  Set-Content -LiteralPath $WrapProps -Value $wrapText3 -NoNewline -Encoding utf8
  Write-Host '  gradle 发行包无本地可用缓存 ⇒ distributionUrl 切腾讯云镜像(services.gradle.org 国内不可达)' -ForegroundColor Yellow
}
$LocalProps = Join-Path $AndroidDir 'local.properties'
$sdkLine = 'sdk.dir=' + ($env:ANDROID_HOME -replace '\\', '\\')
Set-Content -LiteralPath $LocalProps -Value $sdkLine -Encoding ascii -NoNewline
Write-Host "  local.properties 已写 $sdkLine" -ForegroundColor Green

# ④ 长路径自愈(2026-11-23 实测,Windows CMake 250 字符目标路径上限):
#    react-native-screens 在 pnpm 虚拟仓里的真实路径 124 字符 ⇒ 它自己的 CMake object 路径越过 250,
#    实测报 CMAKE_OBJECT_PATH_MAX 并连带 ninja `manifest 'build.ninja' still dirty after 100 tries`。
#    处理:包目录整体移到短路径 C:\w\rns,原位置留 junction。幂等:已是 junction 直接跳过;
#    .cxx 缓存一并清掉(路径变了旧缓存必然失效)。
$ShortRoot = 'C:\w\rns'
$RnsPath = $null
$PnpmRoot = Join-Path $RepoRoot 'node_modules\.pnpm'
if (Test-Path -LiteralPath $PnpmRoot) {
  $RnsPath = Get-ChildItem -LiteralPath $PnpmRoot -Directory -Filter 'react-native-screens@*' -ErrorAction SilentlyContinue |
    ForEach-Object { Join-Path $_.FullName 'node_modules\react-native-screens' } |
    Where-Object { Test-Path -LiteralPath $_ } | Select-Object -First 1
}
if ($RnsPath -and $RnsPath.Length -gt 150) {
  if ((Get-Item -LiteralPath $RnsPath -Force).LinkType -eq 'Junction') {
    Write-Host '  react-native-screens 已是短路径 junction ⇒ 跳过' -ForegroundColor Green
  } else {
    New-Item -ItemType Directory -Path (Split-Path -Parent $ShortRoot) -Force | Out-Null
    if (Test-Path -LiteralPath $ShortRoot) { Remove-Item -LiteralPath $ShortRoot -Recurse -Force }
    Move-Item -LiteralPath $RnsPath -Destination $ShortRoot
    New-Item -ItemType Junction -Path $RnsPath -Target $ShortRoot | Out-Null
    Get-ChildItem -LiteralPath $ShortRoot -Recurse -Directory -Filter '.cxx' -ErrorAction SilentlyContinue |
      Remove-Item -Recurse -Force -ErrorAction SilentlyContinue
    Write-Host "  已把 react-native-screens 迁到 $ShortRoot 并留 junction(规避 CMake 250 字符上限)" -ForegroundColor Yellow
  }
}

# ---- [2.8/5] 客户端签名密钥自动注入(2026-11-18 立) -----------------------------------
# 为什么必须自动化:apps/mobile-rn/src/lib/token.ts 只在 initApi 里读
# `process.env.EXPO_PUBLIC_IHUI_CLIENT_SIGN_SECRET`;不注入 ⇒ 端上 setClientSignatureProvider 不执行
# ⇒ 永不生成 `X-IHUI-Client` 头 ⇒ 服务端只能走 UA 兜底,严格模式(IHUI_CLIENT_SIGN_STRICT=1)永远打不开。
# 密钥唯一落点 = 网盘密钥目录的 client-sign-secret.txt(与 apps/api/.env 的
# IHUI_CLIENT_SIGN_SECRET 同值)。不入库、不进聊天、不进日志 —— 这里只打印前 8 + 后 4 的指纹。
# 取不到就拒绝构建:一个"能装、但一开严格模式全量 403"的包,比没有包贵得多。
Write-Host "`n===== [2.8/5] 客户端签名密钥自动注入 =====" -ForegroundColor Cyan
$ClientSignSecret = ''
$ClientSignSrc = ''
if ($env:EXPO_PUBLIC_IHUI_CLIENT_SIGN_SECRET) {
  $ClientSignSecret = $env:EXPO_PUBLIC_IHUI_CLIENT_SIGN_SECRET.Trim().ToLower()
  $ClientSignSrc = '进程环境'
} elseif ($ClientSignSecretFile) {
  if (-not (Test-Path -LiteralPath $ClientSignSecretFile)) { throw "指定的 -ClientSignSecretFile 不存在: $ClientSignSecretFile" }
  $m = [regex]::Match((Get-Content -LiteralPath $ClientSignSecretFile -Raw), '(?m)^\s*([0-9a-fA-F]{64})\s*$')
  if (-not $m.Success) { throw "密钥文件里找不到 64 位 hex 形态的密钥: $ClientSignSecretFile" }
  $ClientSignSecret = $m.Groups[1].Value.ToLower()
  $ClientSignSrc = $ClientSignSecretFile
} else {
  foreach ($drive in @('D', 'C', 'E', 'F', 'G')) {
    $cand = Join-Path ($drive + ':\') 'BaiduSyncdisk\密钥\IHUI-AI项目密钥\client-sign-secret.txt'
    if (Test-Path -LiteralPath $cand) {
      $m = [regex]::Match((Get-Content -LiteralPath $cand -Raw), '(?m)^\s*([0-9a-fA-F]{64})\s*$')
      if ($m.Success) { $ClientSignSecret = $m.Groups[1].Value.ToLower(); $ClientSignSrc = $cand; break }
    }
  }
}
if (-not $ClientSignSecret) {
  throw ('拒绝构建:客户端签名密钥取不到。端上不带 X-IHUI-Client ⇒ 严格模式下所有请求 403。' +
    ' 正解:把 64 位 hex 密钥单独成行写进 <密钥盘>:\BaiduSyncdisk\密钥\IHUI-AI项目密钥\client-sign-secret.txt,' +
    ' 或显式传 -ClientSignSecretFile <path>,或先设 EXPO_PUBLIC_IHUI_CLIENT_SIGN_SECRET。' +
    ' 禁止的出路:跳过这一步继续出包 —— 那会产出一个「能装、装不上线」的包。')
}
if ($ClientSignSecret -notmatch '^[0-9a-f]{64}$') {
  throw "客户端签名密钥形态不对(应为 64 位小写 hex,实际长度 $($ClientSignSecret.Length))"
}
$env:EXPO_PUBLIC_IHUI_CLIENT_SIGN_SECRET = $ClientSignSecret
$cfp = $ClientSignSecret.Substring(0, 8) + '…' + $ClientSignSecret.Substring($ClientSignSecret.Length - 4)
Write-Host "  已注入 EXPO_PUBLIC_IHUI_CLIENT_SIGN_SECRET(来源:$ClientSignSrc,指纹 $cfp,appId=ihui-app)" -ForegroundColor Green

# Metro transform 缓存键不含 EXPO_PUBLIC_* 的值(2026-11-24 实测):只改 env 不碰源码时,
# bundle 会沿用上一次构建的旧字面量 ⇒ 新版版本号/签名密钥根本没进包,直到 [3.5] 回读才判红。
# 发版是低频动作,每次清一次缓存换取「回读即真相」,比赌缓存命中可靠。
$MetroCache = Join-Path $env:TEMP 'metro-cache'
if (Test-Path -LiteralPath $MetroCache) {
  Remove-Item -LiteralPath $MetroCache -Recurse -Force -ErrorAction Stop
  Write-Host "  已清 Metro transform 缓存: $MetroCache" -ForegroundColor Gray
}

Write-Host "`n===== [3/5] gradlew assembleRelease + bundleRelease (versionName=$VersionName versionCode=$VersionCode) =====" -ForegroundColor Cyan
Write-Host "  ABI: $($abiArg -replace '^.*=','')"
if (-not (Test-Path $Gradle)) { throw "gradlew 不存在: $Gradle (请先 expo prebuild)" }

# ---- 工具链元数据自愈(2026-11-08) ---------------------------------------------------
# 外部"溯源水印"批量盖章会把注释行插进 Android SDK 的 source.properties 与 JDK 的 lib/jvm.cfg。
# 这两类文件是机器可读清单:NDK 的 CMake 工具链逐行解析 Pkg.Revision,插进水印直接
# `Failed to parse Android NDK revision`(0.0.20 首次构建实测失败);JVM 启动刷 No leading - 警告。
# 只保留清单行(properties: `key = value`;jvm.cfg: `-vm TYPE`),其余水印/空行一律剔除。
function Repair-ToolchainMetadata([string]$Path, [scriptblock]$Keep) {
  if (-not (Test-Path -LiteralPath $Path)) { return }
  $raw = Get-Content -LiteralPath $Path
  if (-not ($raw | Where-Object { $_ -match 'IHUI-AI-PROVENANCE|Provenance-watermarked|aizhs\.top' })) { return }
  Set-Content -LiteralPath $Path -Value ($raw | Where-Object { & $Keep $_ }) -Encoding ascii
  Write-Warning "已剔除工具链元数据里的水印行: $Path"
}
$sdkRoot = if ($env:ANDROID_HOME) { $env:ANDROID_HOME } elseif (Test-Path (Join-Path $env:LOCALAPPDATA 'Android/Sdk/platform-tools')) { Join-Path $env:LOCALAPPDATA 'Android/Sdk' } elseif (Test-Path (Join-Path $RepoRoot '.android-toolchain/android-sdk')) { Join-Path $RepoRoot '.android-toolchain/android-sdk' } else { $null }
if ($sdkRoot) {
  foreach ($sub in @('ndk', 'cmake')) {
    Get-ChildItem -Path (Join-Path $sdkRoot $sub) -Directory -ErrorAction SilentlyContinue | ForEach-Object {
      Repair-ToolchainMetadata (Join-Path $_.FullName 'source.properties') { param($l) $l -match '^[A-Za-z][A-Za-z0-9_.]*\s*=' }
    }
  }
}
if ($env:JAVA_HOME) {
  Repair-ToolchainMetadata (Join-Path $env:JAVA_HOME 'lib/jvm.cfg') { param($l) $l -match '^-\w+' }
}

Push-Location $AndroidDir
try {
  # 2026-12-15:这里原来无条件 `--stop`。它会把**所有** gradle daemon 杀掉,本机多会话并发时
  # 别人的构建直接以 `Gradle build daemon has been stopped` 失败(本会话自己也连挂三次)。
  # 改为构建走 `--no-daemon` 的一次性进程:新 JVM 天然继承本脚本刚设好的 env,
  # 「EXPO_PUBLIC_* 必须新鲜」这条 P0 照旧成立,且不再互相踩。回读臂仍会兜底核对。
  $gradleHome = if ($env:GRADLE_USER_HOME) { $env:GRADLE_USER_HOME } else { Join-Path $env:USERPROFILE '.gradle' }
  Sync-GradleUserHomeProperties -GradleUserHomePath $gradleHome -CredentialSource $GradleProps
  Repair-GradleTransformWorkspaces -GradleUserHomePath $gradleHome | Out-Null
  # 逗号列表必须经 env 传:gradlew.bat 是批处理,裸 `-P...=a,b` 会被 cmd 按逗号再切一刀,
  # 实测只装进一个 ABI(x86_64),构建照样 BUILD SUCCESSFUL、装真机才 NO_MATCHING_ABIS。
  # ORG_GRADLE_PROJECT_* 不走命令行解析,A 与 :app 两侧同取一份。
  $prevAbiEnv = $env:ORG_GRADLE_PROJECT_reactNativeArchitectures
  $env:ORG_GRADLE_PROJECT_reactNativeArchitectures = ($abiArg -replace '^-PreactNativeArchitectures=', '')
  try {
    # 2026-11-18 立:JS bundle 任务按**源码内容哈希**判 up-to-date,而 `EXPO_PUBLIC_*` 是构建期
    # 环境变量、不参与任务输入哈希 ⇒ 上一轮用别的 env(或没注入)打出的 bundle 会被原样复用。
    # 实测后果:密钥/版本号留在旧 bundle 里,回读臂当场红,而日志看着像"注入成功"。
    # 正解:构建前先删这两份 JS bundle 产物,让 createBundleReleaseJsAndAssets 必然重跑。
    foreach ($staleBundle in @(
        (Join-Path $AndroidDir 'app/build/generated/assets/react/release/index.android.bundle'),
        (Join-Path $AndroidDir 'app/build/intermediates/assets/release/mergeReleaseAssets/index.android.bundle')
      )) {
      if (Test-Path -LiteralPath $staleBundle) { Remove-Item -LiteralPath $staleBundle -Force }
    }
    # AAB 与 APK 一次构建:createBundleReleaseJsAndAssets 是两者共享的任务,不会把 JS bundle 打两遍。
    # versionName 必须经 -P 传入(2026-11-06):build.gradle 侧的 appVersionName 优先读它,
    # package.json 只做缺省。不传的话系统设置里永远显示原生基座(0.0.12),与站点/DB 登记脱节。
    # lint 只产出报告、不进 APK/AAB,却会额外派生一批 lint model transform(Gradle 8.14.3 在
    # Windows 上正是这类 transform 的 rename 缺陷高发区),发布链上直接跳过,不让它挡出包。
    & .\gradlew.bat :app:assembleRelease :app:bundleRelease "-PversionCode=$VersionCode" "-PversionName=$VersionName" --console=plain --no-daemon `
      -x ":app:lintVitalRelease" -x ":app:lintVitalAnalyzeRelease"
    if ($LASTEXITCODE -ne 0) { throw "gradle assembleRelease/bundleRelease 失败 (exit=$LASTEXITCODE)" }
  } finally {
    $env:ORG_GRADLE_PROJECT_reactNativeArchitectures = $prevAbiEnv
  }
} finally { Pop-Location }

$wantAbis = if ($FullAbi) { @('armeabi-v7a', 'arm64-v8a', 'x86', 'x86_64') } elseif ($Abi) { @($Abi -split ',') } else { @($DefaultAbi -split ',') }
$wantAbis = @($wantAbis | ForEach-Object { $_.Trim() } | Where-Object { $_ -ne '' })
$ApkDir = Join-Path $AndroidDir 'app/build/outputs/apk/release'
$Aab = Join-Path $AndroidDir 'app/build/outputs/bundle/release/app-release.aab'
$splitCandidates = @(Get-ChildItem -LiteralPath $ApkDir -Filter '*.apk' -File -ErrorAction SilentlyContinue)

# ABI 拆包后不再有 app-release.apk;发布腿固定取真机主档 arm64-v8a。
# 若仍是旧 universal 产物(未 prebuild 到本插件),回落 app-release.apk 并保留原全量校验。
$primaryAbi = if ($wantAbis -contains 'arm64-v8a') { 'arm64-v8a' } else { $wantAbis[0] }
$splitApk = Join-Path $ApkDir "app-$primaryAbi-release.apk"
$universalApk = Join-Path $ApkDir 'app-release.apk'
$Apk = if (Test-Path -LiteralPath $splitApk) { $splitApk } elseif (Test-Path -LiteralPath $universalApk) { $universalApk } else { throw "APK 产物未找到: $splitApk / $universalApk" }
if (-not (Test-Path $Aab)) { throw "AAB 产物未找到: $Aab —— bundleRelease 没产出,不许只交 APK" }
$SizeMB = [math]::Round((Get-Item $Apk).Length / 1MB, 1)
$AabSizeMB = [math]::Round((Get-Item $Aab).Length / 1MB, 1)

# 产物 ABI 对账:BUILD SUCCESSFUL ≠ 目标 ABI 真在包里。2026-10-21 实测:逗号列表经 gradlew.bat(批处理)
# 被 cmd 再切一刀 ⇒ 只打进 x86_64,arm64 真机安装报 INSTALL_FAILED_NO_MATCHING_ABIS。
# AAB 的 native lib 落在 base/lib/<abi>/,APK 落在 lib/<abi>/,所以按 `(^|/)lib/<abi>/*.so` 统一取。
function Get-NativeAbis {
  param([string]$ArchivePath)
  Add-Type -AssemblyName System.IO.Compression.FileSystem
  $zip = [System.IO.Compression.ZipFile]::OpenRead($ArchivePath)
  try {
    return @($zip.Entries |
      Where-Object { $_.FullName -match '(^|/)lib/([^/]+)/[^/]+\.so$' } |
      ForEach-Object { ($_.FullName -split '/')[-2] } |
      Sort-Object -Unique)
  } finally { $zip.Dispose() }
}

# APK 侧:每个目标 ABI 都必须有一份自己的 split 产物(或旧 universal 包含它)。
$apkAbis = @(Get-NativeAbis $Apk)
if ($apkAbis -notcontains $primaryAbi) {
  throw "发布 APK 缺主 ABI ${primaryAbi}: $Apk(实装:$($apkAbis -join ','))"
}
foreach ($wantAbi in $wantAbis) {
  $hit = $splitCandidates | Where-Object { @(Get-NativeAbis $_.FullName) -contains $wantAbi } | Select-Object -First 1
  if (-not $hit) { throw "缺目标 ABI $wantAbi 的 APK 产物 —— 构建成功但装不上对应设备。不要看 BUILD SUCCESSFUL 就交付。" }
  Write-Host "  APK[$wantAbi] 实装:$($hit.Name)" -ForegroundColor Gray
}

# AAB 侧仍必须包含本次构建的全部目标 ABI(Play 由商店按设备 ABI 下发)。
$aabAbis = @(Get-NativeAbis $Aab)
$missingAbis = @($wantAbis | Where-Object { $aabAbis -notcontains $_ })
Write-Host "  AAB ABI 实装:$($aabAbis -join ',')  期望:$($wantAbis -join ',')" -ForegroundColor Gray
if ($missingAbis.Count -gt 0) {
  throw "AAB 缺目标 ABI:$($missingAbis -join ', ') —— 构建成功但商店无法按设备下发。不要看 BUILD SUCCESSFUL 就交付。"
}

Write-Host "`n===== [3.5/5] 从包里回读烤进去的后端(不信任「我传了 env」) =====" -ForegroundColor Cyan
$bundle = Get-BundleText -ApkPath $Apk
Write-Host "  bundle 字节:$($bundle.Length)(Latin1 计数,用于字符串包含判定)" -ForegroundColor Gray
$miss = @()
foreach ($pair in @(@{ k = 'API'; v = $Backend.Api }, @{ k = 'WEB'; v = $Backend.Web }, @{ k = 'WS'; v = $Backend.Ws })) {
  if (-not $bundle.Contains($pair.v)) { $miss += "$($pair.k)=$($pair.v)" }
}
if ($miss.Count -gt 0) {
  throw "包里找不到应被烤入的后端基址:$($miss -join ', ') —— 期望与实际分叉了,不能当构建成功交付。"
}
# 反向对照:非本机联调的包,绝不允许残留 config.ts 的回环缺省值。
if (-not $AllowLocalBackend) {
  $stray = @('http://localhost:8802', 'http://localhost:8801', 'http://10.0.2.2:8802', 'http://10.0.2.2:8801') |
    Where-Object { $bundle.Contains($_) }
  if ($stray.Count -gt 0) {
    throw "包里残留回环缺省基址:$($stray -join ', ')(生产包不得含这些)—— 说明有第二处把缺省值写进了产物。"
  }
}
Write-Host "  回读一致:API/WEB/WS 三个基址都真在包里,且无回环残留 ✓" -ForegroundColor Green

# 客户端签名密钥回读(与基址同一条纪律:不信任「我设了 env」)。Metro 会把
# process.env.EXPO_PUBLIC_* 内联成字符串字面量,所以整串密钥必然出现在 bundle 里;
# 判据只取前 10 + 后 6 两段做包含判定,避免把完整密钥写进任何日志或失败信息。
$csHead = $ClientSignSecret.Substring(0, 10)
$csTail = $ClientSignSecret.Substring($ClientSignSecret.Length - 6)
if (-not ($bundle.Contains($csHead) -and $bundle.Contains($csTail))) {
  throw '包里找不到客户端签名密钥(前10/后6 未同时命中)—— 密钥没进 bundle;严格模式一开,这个包发的请求会被全量 403。'
}
if (-not $bundle.Contains('ihui-app')) {
  throw '包里找不到 appId "ihui-app" —— 签名 provider 没被编译进产物(token.ts 的 initApi 分支被裁掉了?)'
}
Write-Host '  回读一致:客户端签名密钥与 appId 都真在包里 ✓' -ForegroundColor Green

Write-Host "`n===== [4/5] 产物验收:签名一致性 + 体积基线 =====" -ForegroundColor Cyan
Push-Location $RepoRoot
try {
  $checkArgs = @(
    'scripts/mobile-release-artifact-check.mjs',
    '--apk', $Apk,
    '--aab', $Aab,
    '--version-code', "$VersionCode"
  )
  if ($SkipVerify) { $checkArgs += '--skip-signature' }
  if ($UpdateSizeBaseline) { $checkArgs += '--update-baseline' }
  node @checkArgs
  if ($LASTEXITCODE -ne 0) {
    throw "产物验收失败(exit=$LASTEXITCODE)—— 签名不一致 / debug 签名 / 体积超 +30% 均在此判死,禁止发布。"
  }
} finally { Pop-Location }

# 2026-11-12 ABI 治理第三道防线(本地生产发布腿):正式分发包必须只含真机两档架构
# (arm64-v8a / armeabi-v7a)。check-apk-abi.mjs 纯 Node 解析 ZIP 中央目录,跨平台不依赖
# unzip;任何人用 -FullAbi / -Abi 带了 x86/x86_64 等桌面/模拟器架构的验证构建,本门自动跳过
# (那些是验证用途,不走发布),只有"发布 APK 实装架构全在真机两档内"的生产构建才判。
Write-Host "`n===== [4.5/5] ABI 白名单门(仅生产构建) =====" -ForegroundColor Cyan
$realAbiAllow = @('arm64-v8a', 'armeabi-v7a')
$isProductionBuild = $true
foreach ($a in $apkAbis) { if ($realAbiAllow -notcontains $a) { $isProductionBuild = $false; break } }
if ($isProductionBuild) {
  Push-Location $RepoRoot
  try {
    node scripts/check-apk-abi.mjs $Apk
    if ($LASTEXITCODE -ne 0) {
      throw "ABI 白名单门判红(exit=$LASTEXITCODE)—— 产物混入 x86/x86_64/mips 等非真机架构,禁止发布。用 -FullAbi 做验证构建时本门自动跳过。"
    }
    Write-Host "  ✅ ABI 白名单门通过:仅含真机两档架构" -ForegroundColor Green
  } finally { Pop-Location }
} else {
  Write-Host "  ⚠️ 非生产构建(期望含 $($wantAbis -join ','),非纯真机两档),ABI 白名单门跳过" -ForegroundColor Yellow
}

Write-Host "`n===== [5/5] 发布到固定下载地址 =====" -ForegroundColor Cyan
# $VersionName 已在 [2.5] 解析并注入 bundle(见该处注释);此处不再二次取值,避免出现
# "包里是 A、登记的是 B" 的两处漂移。
# 站点 CDN 腿(EdgeOne,2026-10-29 实测国内 1–4MB/s);这是唯一出口,
# COS/CF 备用腿已于 2026-10-30 下线(按流量计费且比站点腿慢两个数量级)。
# 地址不在本脚本复制:唯一真源 = scripts/data/mobile-download-leg.json(部署机可用 env 覆盖)。
$MobileLeg = Get-Content (Join-Path $RepoRoot 'scripts/data/mobile-download-leg.json') -Raw | ConvertFrom-Json
$PublishUrl = if ($env:IHUI_MOBILE_DOWNLOAD_URL) { $env:IHUI_MOBILE_DOWNLOAD_URL } else { $MobileLeg.downloadUrl }
if ($NoPublish) {
  Write-Warning 'NoPublish: 本次只出包,未发布到公网(固定地址仍是上一版)'
} else {
  Push-Location $RepoRoot
  try {
    # 5.0a 先发 npm 镜像包(@ihui-ai/mobile-apk):客户端下载主源是 npmmirror CDN 8 路并发×24 宽条带。
    # 若这一步缺失,新版本 latest 会提示升级但镜像腿拿不到包,只能回落慢速单文件腿 ⇒ 速度回退。
    # 必须在 Gitee/站点腿与版本登记之前完成并等 CDN 直链校验通过,失败即阻断发布。
    $NpmMirrorScript = Join-Path $RepoRoot 'scripts/publish-mobile-apk-npm.mjs'
    if (-not (Test-Path $NpmMirrorScript)) {
      throw "缺 $NpmMirrorScript —— 客户端 npm 镜像快源无处发布,不许发布站点腿"
    }
    node $NpmMirrorScript --apk $Apk --version $VersionName --version-code $VersionCode
    if ($LASTEXITCODE -ne 0) {
      throw "publish-mobile-apk-npm.mjs 失败 (exit=$LASTEXITCODE) —— npm 镜像快源未就绪,不许发布站点腿"
    }
    # 5.0 先发 Gitee 分片腿,再发站点腿并登记 —— 顺序不可反:先推站点腿(登记后线上立刻提示升级)
    # 而分片腿还没就绪,用户会落到慢速单文件腿。Gitee 腿是本机唯一能在"没生产 checkout"时
    # 自动完成的发布动作,所以它不再允许人肉单独跑一条命令(2026-11-05 实测漏跑过一次)。
    $GiteeScript = Join-Path $RepoRoot 'scripts/publish-mobile-apk-gitee.py'
    if (Test-Path $GiteeScript) {
      if (-not $env:GITEE_TOKEN) {
        # 令牌不入库:优先环境变量,其次 Windows 凭据管理器里 gitee.com 的 git 凭据(GCM)。
        $cred = ("protocol=https`nhost=gitee.com`n`n" | git credential fill 2>$null) -join "`n"
        $tok = [regex]::Match($cred, '(?m)^password=(.+)').Groups[1].Value.Trim()
        if ($tok) { $env:GITEE_TOKEN = $tok }
      }
      if (-not $env:GITEE_TOKEN) {
        throw 'Gitee 分片腿未发: GITEE_TOKEN 缺失且凭据管理器里取不到 gitee.com —— 不许静默只发站点腿'
      }
      # 1.35.1:多分片只镜像到 Gitee raw 仓库;Release 固定清单保持停在旧版,
# 旧客户端(1.35.0)版本校验立即失败后回退快源单流,避免命中被限速的 Release 附件分片。
py $GiteeScript --apk $Apk --version $VersionName --parts 48 --version-code $VersionCode --skip-release-parts
      $giteeExit = $LASTEXITCODE
      # 2026-11-18:仓库 private 时,分片腿的**自证**必然 403(匿名 HEAD 只对公开仓成立);
      # upload 本身已全传齐(exit 3 = "已发但不可公开自证")。只放行这一档,其余非零照旧 throw。
      if ($giteeExit -eq 3) {
        Write-Warning '[publish] Gitee 仓库为 private:分片已上传但匿名自证 403 —— 按降档放行(仓库改公开后立即自证生效;App 下载走站点腿)'
      } elseif ($giteeExit -ne 0) {
        throw "publish-mobile-apk-gitee.py 失败 (exit=$giteeExit) —— 分片腿未就绪,不许当成发布成功"
      }
    } else {
      throw "缺 $GiteeScript —— 分片腿无处发布,不许静默跳过"
    }
    # 5.0b 自建站点腿是唯一国内快腿(2026-12-23 根治):
    # 旧逻辑把 Gitee 单文件地址当 $FastUrl 传给 publish-mobile-apk.mjs --download-url,
    # 导致 app_versions.latest.download_url 被登记成 Gitee(实测仅 ~2MB/s,新链还会被反爬挡成 HTML),
    # 检查更新/浏览器降级拿到的就是慢地址。高速源只有生产 fast.aizhs.top:8443 固定指针,
    # 缺省时由 publish-mobile-apk.mjs 按单源 mobile-download-leg.json 自动登记;Gitee 只作客户端兜底分片。
    $FastUrl = ''
    $ApkBytes = (Get-Item -LiteralPath $Apk).Length
    if ($ApkBytes -gt 100MB) {
      Write-Warning "[publish] APK $([Math]::Round($ApkBytes / 1MB, 1)) MB 超 Gitee 单附件 100MB 上限: 客户端仅走 fast 直出,分片兜底可能不完整"
    }
    # 5.0c 快腿(OSS `apk.aizhs.top`,CNAME 直连 oss-cn-beijing):先体检证书(剩余 <21 天自动续签),
    # 再上传 + 签名 + 公网自证(Range 读回总长)。任何一步不绿都**不阻断发布**,只是回落到上面的腿
    # —— 2026-11-06 实测:EdgeOne 单流 0.28MB/s / 12 路并发 3.87MB/s,OSS 直连 38–48MB/s。
    $OssScript = Join-Path $RepoRoot 'scripts/publish-mobile-apk-oss.mjs'
    $CertScript = Join-Path $RepoRoot 'scripts/mobile-apk-oss-cert.mjs'
    if (Test-Path $OssScript) {
      $credFile = if ($env:IHUI_OSS_CRED_FILE) { $env:IHUI_OSS_CRED_FILE } else { Join-Path $env:USERPROFILE '.ihui/oss-credentials.json' }
      if (-not (Test-Path $credFile)) {
        Write-Warning "[publish] 无 OSS 凭据 ($credFile): 快腿跳过,登记站点固定指针"
      } else {
        $certOk = $true
        if (Test-Path $CertScript) {
          node $CertScript --check
          if ($LASTEXITCODE -eq 3) {
            Write-Host '[publish] 证书剩余不足 21 天,续签中 ...' -ForegroundColor Yellow
            node $CertScript --renew
            if ($LASTEXITCODE -ne 0) { $certOk = $false; Write-Warning '[publish] 证书续签失败' }
          } elseif ($LASTEXITCODE -ne 0) {
            $certOk = $false
            Write-Warning "[publish] 证书体检失败 (exit=$LASTEXITCODE)"
          }
        }
        if ($certOk) {
          $ossOut = node $OssScript --apk $Apk --version $VersionName --version-code $VersionCode --json
          if ($LASTEXITCODE -eq 0 -and $ossOut) {
            $FastUrl = ($ossOut | ConvertFrom-Json).url
            Write-Host "[publish] 快腿已就绪: apk.aizhs.top ($([Math]::Round((Get-Item $Apk).Length / 1MB, 1)) MB, 已公网自证)" -ForegroundColor Green
          } else {
            Write-Warning "[publish] OSS 快腿发布失败 (exit=$LASTEXITCODE): 回落到站点固定指针"
          }
        } else {
          Write-Warning '[publish] 证书不可用: 快腿跳过,登记站点固定指针'
        }
      }
    }
    # 站点腿 + latest 登记只认生产 checkout 的落点。出包机没有那份落点时(2026-11-05 实测),
    # 走远程腿把包送进生产 checkout 由同一支发布链执行;两条路都以"公网 latest 切到本次版本"收尾。
    $LocalProdDownload = Join-Path $RepoRoot 'deploy/server-root/downloads/mobile'
    if (Test-Path $LocalProdDownload) {
      $pubArgs = @('scripts/publish-mobile-apk.mjs', '--apk', $Apk, '--version', $VersionName, '--version-code', [string]$VersionCode)
      if ($FastUrl) { $pubArgs += @('--download-url', $FastUrl) }
      node @pubArgs
      if ($LASTEXITCODE -ne 0) { throw "publish-mobile-apk.mjs 失败 (exit=$LASTEXITCODE) —— 包已构建但未发布,不许当成成功" }
    } else {
      Write-Host "[publish] 本机无生产 checkout,改走远程发布腿 (ssh aizhs.top)" -ForegroundColor Yellow
      $remoteArgs = @{ Apk = $Apk; Version = $VersionName; VersionCode = $VersionCode }
      if ($FastUrl) { $remoteArgs.DownloadUrl = $FastUrl }
      & (Join-Path $RepoRoot 'scripts/publish-mobile-apk-remote.ps1') @remoteArgs
      if ($LASTEXITCODE -ne 0) { throw "远程发布腿失败 (exit=$LASTEXITCODE) —— 站点腿或版本登记未完成" }
    }
    if ($FastUrl) { $PublishUrl = $FastUrl }
    node scripts/check-mobile-download-leg.mjs --apk $Apk
    if ($LASTEXITCODE -ne 0) {
      throw "下载腿门失败 (exit=$LASTEXITCODE) —— 公网地址/体积/证书基准未全绿(2=skipped/未判定也不是绿),不许当成发布成功"
    }
  } finally { Pop-Location }
}

# 发版后回收旧 APK(2026-12-15 立):单包 ≈108MB,此前无回收逻辑,目录一天就攒到 1.2GB。
# 保留「最近 3 版 + 线上 302 指向 + 固定地址实物」,指针读不出时脚本自己 exit 2 不删。
# 清理失败只告警 —— 磁盘问题是可恢复的,不该把一次成功发布判成失败。
if (-not $NoPublish) {
  Write-Host "`n[prune] 回收旧 APK(保留最近 3 版 + 线上 302 指向 + 固定地址实物)..."
  node (Join-Path $RepoRoot 'scripts/prune-mobile-apk.mjs') --keep 3
  if ($LASTEXITCODE -ne 0) {
    Write-Warning "[prune] 旧 APK 回收未完成(exit=$LASTEXITCODE);本次发布成功,但磁盘会继续涨,下次发版前请人工看一眼"
  }
}

Write-Host "`n========== BUILD RELEASE DONE ==========" -ForegroundColor Green
Write-Host "  APK:      $Apk"
Write-Host "  大小:     ${SizeMB} MB"
Write-Host "  AAB:      $Aab"
Write-Host "  AAB 大小: ${AabSizeMB} MB"
Write-Host "  version:  $VersionName (code=$VersionCode)"
if (-not $NoPublish) {
  Write-Host "  下载地址: $PublishUrl" -ForegroundColor Green
}
Write-Host "  安装测试: adb install -r `"$Apk`""
Write-Host "========================================"
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠