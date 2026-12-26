; 智汇AI (IHUI AI) — NSIS 安装器自定义 Hooks
; 由 tauri.conf.json 的 bundle.windows.nsis.installerHooks 引用。
;
; 职责一(本文件自身):安装落盘阶段的兜底宏。
; 职责二(UI 接线):include IHUI 自定义向导 UI 库 ihui-ui.nsi ——
;   模板通过 {{installer_hooks}} 在页面声明之前 include 本文件,
;   因此 ihui-ui.nsi 里的 Page custom / 宏 / 函数定义先于模板展开,
;   欢迎页/目录页/安装页/完成页/重装页主题与 .onInit 开屏动画在此接线。
;
; 资产路径:构建机无关解析(2026-09-20 CI 实证修复)。
; NSIS 3 的 ${__FILEDIR__} 在被绝对路径 include 的文件内返回本文件所在目录的绝对路径
; (真机实验:DIR=[G:\tmp-probe\...] 精确命中),因此无需烧死任何绝对路径 ——
; 仓库迁移/换机/CI(runner 为 D:\a\IHUI-AI\IHUI-AI)均零改动。
; 相对 !include 按 makensis 主脚本目录(target\release\nsis\<arch>)解析,此处不可用。
!define IHUI_WIN_DIR "${__FILEDIR__}"
; IHUI_ASSETROOT 派生自 hooks.nsi 自身目录(= src-tauri/windows),构建机无关。
; ihui-assets-path.nsh 仅保留防御性 !ifndef 断言(ihui-ui.nsi 编译期校验用),不再烧路径。
!define IHUI_ASSETROOT "${IHUI_WIN_DIR}\installer-assets"
!include "${IHUI_WIN_DIR}\ihui-assets-path.nsh"
!include "${IHUI_WIN_DIR}\ihui-ui.nsi"

; =====================================================================
; 文件关联(2026-12-15 李总实报「各种格式文档文件不支持用我们桌面端打开」)
;
; 三条硬约束:
;  1. 目标 exe 只许是**根目录 Launcher**($INSTDIR\${PRODUCTNAME}.exe)。
;     versions\<ver>\ihui-app.exe 随升级换代消失,注册到它 = 下次升级后关联全废;
;     Launcher 的 passthrough_args 会把文件路径原样透传给 ihui-app。
;  2. 只写「打开方式」候选(OpenWithProgids),**不改**扩展名默认值 ——
;     不抢用户已有的默认程序,由用户主动选一次才设默认。
;  3. 全部落 HKCU:免管理员,卸载可清干净。
; =====================================================================
!macro IHUI_ASSOC_PROGID progId label
  WriteRegStr HKCU "Software\Classes\${progId}" "" "${label}"
  WriteRegStr HKCU "Software\Classes\${progId}" "FriendlyTypeName" "${label}"
  WriteRegStr HKCU "Software\Classes\${progId}\DefaultIcon" "" "$INSTDIR\${PRODUCTNAME}.exe,0"
  WriteRegStr HKCU "Software\Classes\${progId}\shell\open" "" "用${PRODUCTNAME} 打开"
  WriteRegStr HKCU "Software\Classes\${progId}\shell\open\command" "" '"$INSTDIR\${PRODUCTNAME}.exe" "%1"'
!macroend

!macro IHUI_ASSOC_EXT ext progId
  WriteRegStr HKCU "Software\Classes\${ext}\OpenWithProgids" "${progId}" ""
  WriteRegStr HKCU "Software\Classes\Applications\${PRODUCTNAME}.exe\SupportedTypes" "${ext}" ""
  WriteRegStr HKCU "Software\IHUI\Capabilities\FileAssociations" "${ext}" "${progId}"
!macroend

; RegisteredApplications + Capabilities(2026-12-27 李总实报「打开方式也没有」):
; 没有这一段,「设置 → 默认应用」和 Win11「打开方式」推荐列表里根本没有智汇AI。
; FileAssociations 由 IHUI_ASSOC_EXT 同步写入,与扩展名清单天然同集。
!macro IHUI_ASSOC_CAPABILITIES
  WriteRegStr HKCU "Software\IHUI\Capabilities" "ApplicationName" "${PRODUCTNAME}"
  WriteRegStr HKCU "Software\IHUI\Capabilities" "ApplicationDescription" "${PRODUCTNAME} — 统一办公文件查看"
  WriteRegStr HKCU "Software\IHUI\Capabilities" "ApplicationIcon" "$INSTDIR\${PRODUCTNAME}.exe,0"
  WriteRegStr HKCU "Software\RegisteredApplications" "${PRODUCTNAME}" "Software\IHUI\Capabilities"
!macroend

; Applications\<exe> 本体(2026-12-15 李总实报"各种格式文档不支持用桌面端打开")。
; 光写 SupportedTypes 不够:Windows 枚举"打开方式"候选时,对 Applications 下的可执行
; 还要求 ① shell\open\command 存在(否则它不是一个"能打开文件"的程序条目)
; ② FriendlyAppName 存在(否则菜单里显示成一串裸 exe 名,用户根本认不出来)。
; 这两项缺失时,OpenWithProgids 虽在,右键"打开方式"里也看不到智汇AI —— 实测本机即如此。
; 只进候选、不抢默认:不写 .<ext> 的 (default),用户既有默认程序一律不动。
!macro IHUI_ASSOC_APP
  WriteRegStr HKCU "Software\Classes\Applications\${PRODUCTNAME}.exe" "" "${PRODUCTNAME}"
  WriteRegStr HKCU "Software\Classes\Applications\${PRODUCTNAME}.exe" "FriendlyAppName" "${PRODUCTNAME}"
  WriteRegStr HKCU "Software\Classes\Applications\${PRODUCTNAME}.exe\DefaultIcon" "" "$INSTDIR\${PRODUCTNAME}.exe,0"
  WriteRegStr HKCU "Software\Classes\Applications\${PRODUCTNAME}.exe\shell\open\command" "" '"$INSTDIR\${PRODUCTNAME}.exe" "%1"'
!macroend

!macro IHUI_ASSOC_EXT_DEL ext progId
  DeleteRegValue HKCU "Software\Classes\${ext}\OpenWithProgids" "${progId}"
  DeleteRegValue HKCU "Software\Classes\Applications\${PRODUCTNAME}.exe\SupportedTypes" "${ext}"
  DeleteRegValue HKCU "Software\IHUI\Capabilities\FileAssociations" "${ext}"
!macroend

; 清掉早期版本(1.33.1 首版)写下的压缩包关联残留。
; 背景:首版把 zip/7z/rar/tar/gz 也注册进了"打开方式",但桌面端没有解压预览能力,
; 点开只会得到空白窗 —— 实测后从注册清单移除。安装器只增不删,老机器上那几条
; 必须由本宏显式回收,否则用户升级后仍能在右键里看到这个坏候选。
!macro IHUI_ASSOC_ARCHIVE_PURGE
  !insertmacro IHUI_ASSOC_EXT_DEL ".zip" "IHUI.Archive"
  !insertmacro IHUI_ASSOC_EXT_DEL ".7z" "IHUI.Archive"
  !insertmacro IHUI_ASSOC_EXT_DEL ".rar" "IHUI.Archive"
  !insertmacro IHUI_ASSOC_EXT_DEL ".tar" "IHUI.Archive"
  !insertmacro IHUI_ASSOC_EXT_DEL ".gz" "IHUI.Archive"
  DeleteRegKey HKCU "Software\Classes\IHUI.Archive"
!macroend

; 清掉 1.38.6 及之前误注册的 AVI/MKV 视频关联。
; 浏览器内核无法解码这两种容器,点开只会看到"该文件类型不支持预览"; 不再登记为
; 可打开候选,并在升级安装时主动回收老机器上的 IHUI.Media 残留(运行时启动也会幂等清一次)。
!macro IHUI_ASSOC_UNSUPPORTED_VIDEO_PURGE
  !insertmacro IHUI_ASSOC_EXT_DEL ".avi" "IHUI.Media"
  !insertmacro IHUI_ASSOC_EXT_DEL ".mkv" "IHUI.Media"
!macroend

; 文件复制前确保 $INSTDIR 存在(向导"选择安装位置"页用户改过的路径同样覆盖)。
; 正常路径下 NSIS 会由 SetOutPath 自动建目录,这里显式创建以便路径被占用/异常时更早暴露。
!macro NSIS_HOOK_PREINSTALL
  ; 进度起点(安装页百分比为阶段驱动,见 ihui-ui.nsi IHUI_PROGRESS 注释)
  !insertmacro IHUI_PROGRESS 8 "正在准备安装目录"
  CreateDirectory $INSTDIR
!macroend

; 卸载清理:完成页"开机自动启动"写入的 HKCU Run 值
; (值名与 ihui-ui.nsi IHUI_RUNVALUE 一致,改动必须同步)
!macro NSIS_HOOK_POSTUNINSTALL
  ; 卸载进度末段(埋点 20/45/65/85 见模板 U 系列补丁,此处收口到 95%)
  !insertmacro IHUI_UNPROGRESS 95 "正在完成卸载"
  ; ⚠️ 这里**不设** SetAutoClose —— 卸载跑完要停在品牌完成页等用户点「完成」
  ; (模板补丁 U4 的 MUI_UNPAGE_FINISH + un.IHUIFinishShow 负责那一页)。
  ; passive / 更新模式由上游 Section 尾部自行 SetAutoClose true,无人值守不卡窗口。
  ; 历史教训(2026-09-22):instfiles 跑完原地停住且整页零可点出口(原生 1 被
  ; IHUI_HIDE_ALL 移屏、原生 2 完成态被置 disabled 画成灰底,真包 UIA + CPU 增量 0 实锤),
  ; 当时在此无条件 SetAutoClose 只是把"没有完成页"这件事盖掉,真正的收口是把完成页做好。
  DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "IHUI-AI-Desktop"

  ; =====================================================================
  ; 零残留收口(2026-09-22)—— 每一条都先证明"坏状态真实可达"才写:
  ; 上游 Section Uninstall 只覆盖「安装目录 + 卸载键 + 厂商键 + 快捷方式 +
  ; $UNDATA 勾选后的 bundle id 数据目录」,以下四类是逐条比对"写入点 vs 清理点"
  ; 后确认无人回收的。
  ; =====================================================================

  ; ① 安装器自己丢进 %TEMP% 的 WebView2 引导包。
  ;    写入点 = installer.nsi 的 embedBootstrapper / offlineInstaller 分支
  ;    (上游只在 **写之前** Delete 一次做幂等,装完从不回收)。
  ;    两条都删:实际命中哪条取决于 tauri.conf 的 webviewInstallMode。
  Delete "$TEMP\MicrosoftEdgeWebview2Setup.exe"
  Delete "$TEMP\MicrosoftEdgeWebView2RuntimeInstaller.exe"

  ; ② 厂商名目录。本机实测 `%LOCALAPPDATA%\智汇AI` 残留为空目录 —— 卸载器只按
  ;    bundle id(com.ihui.desktop)删,厂商名那一层不在清单里。
  ;    用**不带 /r 的 RMDir**:目录非空(别家产品/其他组件在里面有数据)时
  ;    Windows 直接拒绝删除,原样留着 → 零误伤,只在真的空时收掉。
  RMDir "$APPDATA\${MANUFACTURER}"
  RMDir "$LOCALAPPDATA\${MANUFACTURER}"

  ; ③ 托盘「常驻」开关写过的 Explorer 条目。
  ;    写入点 = src/lib.rs apply_tray_promotion():它按 ExecutablePath 反查
  ;    HKCU\Control Panel\NotifyIconSettings\<n> 并置 IsPromoted。程序卸载后
  ;    Explorer 不会自己回收这些编号项,属永久孤儿。
  ;    ⚠️ 判据必须是**整串相等**(LogicLib 的 == 走 StrCmp,大小写不敏感):
  ;    绝不用前缀/子串匹配,否则同名 exe 的别的应用会被连带删掉托盘设置。
  ;    删掉一项会让后续编号前移 → 同步 $8 - 1,不然会跳过相邻一项。
  StrCpy $8 0
  ${Do}
    IntOp $8 $8 + 1
    ${If} $8 > 512
      ${ExitDo}
    ${EndIf}
    EnumRegKey $9 HKCU "Control Panel\NotifyIconSettings" $8
    ${If} $9 == ""
      ${ExitDo}
    ${EndIf}
    ; $6 = 安装目录 + 分隔符(先落地再比较,避开"反斜杠紧贴引号"被当成转义引号的坑)
    StrCpy $6 "$INSTDIR\"
    ReadRegStr $7 HKCU "Control Panel\NotifyIconSettings\$9" "ExecutablePath"
    ; 判据 = "该条目的 ExecutablePath 里出现 `$INSTDIR\`"。
    ; 一条判据同时覆盖"当前二进制名"与"跨版本改过 MainBinaryName 的旧条目",
    ; 且不可能命中装在别处的同名 exe(取证里的两枚诱饵项都必须活下来)。
    ; StrStrW(原文, 子串) 返回子串所在地址,找不到返回 0 —— 一次调用即"是否含安装目录前缀"。
    ; 注意 System::Call 寄存器大小写:w r6 取的是 $6(不是 $R6),输出也只能落寄存器。
    System::Call "shlwapi::StrStrW(w r7, w r6) p .R5"
    ${If} $R5 <> 0
      DeleteRegKey HKCU "Control Panel\NotifyIconSettings\$9"
      IntOp $8 $8 - 1
    ${EndIf}
  ${Loop}

  ; ===== 文件关联注销(2026-12-15) =====
  ; 与安装期同一张清单:漏一条就是卸载后右键菜单里留幽灵项。
  !insertmacro IHUI_ASSOC_EXT_DEL ".doc" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT_DEL ".docx" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT_DEL ".xls" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT_DEL ".xlsx" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT_DEL ".ppt" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT_DEL ".pptx" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT_DEL ".pdf" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT_DEL ".txt" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT_DEL ".md" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT_DEL ".markdown" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT_DEL ".rtf" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT_DEL ".log" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT_DEL ".csv" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT_DEL ".tsv" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT_DEL ".json" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT_DEL ".jsonl" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT_DEL ".xml" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT_DEL ".yaml" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT_DEL ".yml" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT_DEL ".toml" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT_DEL ".ini" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT_DEL ".cfg" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT_DEL ".conf" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT_DEL ".html" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT_DEL ".htm" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT_DEL ".css" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT_DEL ".scss" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT_DEL ".less" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT_DEL ".js" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT_DEL ".jsx" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT_DEL ".mjs" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT_DEL ".cjs" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT_DEL ".ts" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT_DEL ".tsx" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT_DEL ".py" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT_DEL ".go" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT_DEL ".rs" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT_DEL ".java" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT_DEL ".kt" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT_DEL ".c" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT_DEL ".cpp" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT_DEL ".h" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT_DEL ".hpp" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT_DEL ".cs" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT_DEL ".php" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT_DEL ".rb" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT_DEL ".swift" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT_DEL ".sh" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT_DEL ".bash" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT_DEL ".sql" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT_DEL ".diff" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT_DEL ".patch" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT_DEL ".env" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT_DEL ".odt" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT_DEL ".odp" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT_DEL ".ods" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT_DEL ".epub" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT_DEL ".ibase" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT_DEL ".glb" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT_DEL ".gltf" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT_DEL ".obj" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT_DEL ".stl" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT_DEL ".png" "IHUI.Media"
  !insertmacro IHUI_ASSOC_EXT_DEL ".jpg" "IHUI.Media"
  !insertmacro IHUI_ASSOC_EXT_DEL ".jpeg" "IHUI.Media"
  !insertmacro IHUI_ASSOC_EXT_DEL ".gif" "IHUI.Media"
  !insertmacro IHUI_ASSOC_EXT_DEL ".webp" "IHUI.Media"
  !insertmacro IHUI_ASSOC_EXT_DEL ".bmp" "IHUI.Media"
  !insertmacro IHUI_ASSOC_EXT_DEL ".svg" "IHUI.Media"
  !insertmacro IHUI_ASSOC_EXT_DEL ".avif" "IHUI.Media"
  !insertmacro IHUI_ASSOC_EXT_DEL ".ico" "IHUI.Media"
  !insertmacro IHUI_ASSOC_EXT_DEL ".heic" "IHUI.Media"
  !insertmacro IHUI_ASSOC_EXT_DEL ".heif" "IHUI.Media"
  !insertmacro IHUI_ASSOC_EXT_DEL ".mp4" "IHUI.Media"
  !insertmacro IHUI_ASSOC_EXT_DEL ".webm" "IHUI.Media"
  !insertmacro IHUI_ASSOC_EXT_DEL ".mov" "IHUI.Media"
  !insertmacro IHUI_ASSOC_EXT_DEL ".m4v" "IHUI.Media"
  !insertmacro IHUI_ASSOC_EXT_DEL ".ogg" "IHUI.Media"
  !insertmacro IHUI_ASSOC_EXT_DEL ".m4a" "IHUI.Media"
  !insertmacro IHUI_ASSOC_EXT_DEL ".mp3" "IHUI.Media"
  !insertmacro IHUI_ASSOC_EXT_DEL ".wav" "IHUI.Media"
  !insertmacro IHUI_ASSOC_EXT_DEL ".aac" "IHUI.Media"
  !insertmacro IHUI_ASSOC_EXT_DEL ".flac" "IHUI.Media"
  !insertmacro IHUI_ASSOC_EXT_DEL ".avi" "IHUI.Media"
  !insertmacro IHUI_ASSOC_EXT_DEL ".mkv" "IHUI.Media"
  !insertmacro IHUI_ASSOC_EXT_DEL ".zip" "IHUI.Archive"
  !insertmacro IHUI_ASSOC_EXT_DEL ".7z" "IHUI.Archive"
  !insertmacro IHUI_ASSOC_EXT_DEL ".rar" "IHUI.Archive"
  !insertmacro IHUI_ASSOC_EXT_DEL ".tar" "IHUI.Archive"
  !insertmacro IHUI_ASSOC_EXT_DEL ".gz" "IHUI.Archive"
  DeleteRegKey HKCU "Software\Classes\IHUI.Document"
  DeleteRegKey HKCU "Software\Classes\IHUI.Media"
  DeleteRegKey HKCU "Software\Classes\IHUI.Archive"
  DeleteRegKey HKCU "Software\Classes\Applications\${PRODUCTNAME}.exe"
  DeleteRegValue HKCU "Software\RegisteredApplications" "${PRODUCTNAME}"
  DeleteRegKey HKCU "Software\IHUI\Capabilities"
  DeleteRegKey /ifempty HKCU "Software\IHUI"
  ; 让 Explorer 立刻重新读关联表(否则右键菜单要等下次登录才更新)。
  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, i 0, i 0)'
!macroend

; 完成态接管(R76):Section 落盘收尾 = instfiles 进入完成态的确切时刻
; (LEAVE 回调要到用户点击"继续"才跑,完成态处理挂 LEAVE 全是死代码 —— r74/r76 实锤)。
; 原生 1/2 挂外层 HWNDPARENT,BN_CLICKED 由 NSIS 核心 proc 原生路由(id=1→Next 推进,
; id=2→Cancel),把二者就地品牌化后点击直达核心,绕开"内层品牌按钮吞 WM_COMMAND"死结。
!macro NSIS_HOOK_POSTINSTALL
  !insertmacro IHUI_INST_DONE_THEME

  ; ===== 图标缓存刷新(2026-11-21 机主实报"图标变了") =====
  ; Windows 图标缓存按「exe 路径 + 文件时间戳」缓存,覆盖安装后 Explorer
  ; 常继续画旧图:0.1.81 曾把任务栏小图标改成透明底 ∞、0.1.82 当天回退成
  ; 黑底原图,但机器上一直显示回退前那版,直到手工清 iconcache 才恢复。
  ; 因此安装/更新收尾主动让 shell 重建图标,避免"新 exe + 旧图标"。
  ; SHCNE_ASSOCCHANGED = 0x08000000,SHCNF_IDLIST = 0。
  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, i 0, i 0)'
  ; ie4uinit -show 重建系统图标缓存(部分系统该文件缺失,Vista 前的老路径)。
  IfFileExists "$SYSDIR\ie4uinit.exe" ihui_ie4uinit_ok
  Goto ihui_icon_refresh_done
  ihui_ie4uinit_ok:
    ExecWait '"$SYSDIR\ie4uinit.exe" -show'
  ihui_icon_refresh_done:

  ; ===== 文件关联(2026-12-15) =====
  ; Applications\<exe> 本体必须先建:候选枚举要用它的 shell\open\command 与 FriendlyAppName
  !insertmacro IHUI_ASSOC_APP
  !insertmacro IHUI_ASSOC_CAPABILITIES
  !insertmacro IHUI_ASSOC_PROGID "IHUI.Document" "${PRODUCTNAME} 文档"
  !insertmacro IHUI_ASSOC_PROGID "IHUI.Media" "${PRODUCTNAME} 媒体"
  ; 压缩包关联已收口(见 IHUI_ASSOC_ARCHIVE_PURGE 注释),此处先清老机器残留
  !insertmacro IHUI_ASSOC_ARCHIVE_PURGE
  ; AVI/MKV 浏览器内核不支持预览,不再登记,并回收老机器残留
  !insertmacro IHUI_ASSOC_UNSUPPORTED_VIDEO_PURGE
  ; 文档/表格/演示/文本/代码(62 个,与 file-preview-kind.ts 的 TEXT_EXTS + 办公档 + 3D 档同集)
  !insertmacro IHUI_ASSOC_EXT ".doc" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT ".docx" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT ".xls" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT ".xlsx" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT ".ppt" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT ".pptx" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT ".pdf" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT ".txt" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT ".md" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT ".markdown" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT ".rtf" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT ".log" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT ".csv" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT ".tsv" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT ".json" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT ".jsonl" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT ".xml" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT ".yaml" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT ".yml" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT ".toml" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT ".ini" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT ".cfg" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT ".conf" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT ".html" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT ".htm" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT ".css" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT ".scss" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT ".less" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT ".js" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT ".jsx" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT ".mjs" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT ".cjs" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT ".ts" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT ".tsx" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT ".py" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT ".go" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT ".rs" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT ".java" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT ".kt" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT ".c" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT ".cpp" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT ".h" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT ".hpp" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT ".cs" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT ".php" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT ".rb" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT ".swift" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT ".sh" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT ".bash" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT ".sql" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT ".diff" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT ".patch" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT ".env" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT ".odt" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT ".odp" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT ".ods" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT ".epub" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT ".ibase" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT ".glb" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT ".gltf" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT ".obj" "IHUI.Document"
  !insertmacro IHUI_ASSOC_EXT ".stl" "IHUI.Document"
  ; 图片/音视频(21 个,与 IMAGE_EXTS / VIDEO_EXTS / AUDIO_EXTS 同集)
  !insertmacro IHUI_ASSOC_EXT ".png" "IHUI.Media"
  !insertmacro IHUI_ASSOC_EXT ".jpg" "IHUI.Media"
  !insertmacro IHUI_ASSOC_EXT ".jpeg" "IHUI.Media"
  !insertmacro IHUI_ASSOC_EXT ".gif" "IHUI.Media"
  !insertmacro IHUI_ASSOC_EXT ".webp" "IHUI.Media"
  !insertmacro IHUI_ASSOC_EXT ".bmp" "IHUI.Media"
  !insertmacro IHUI_ASSOC_EXT ".svg" "IHUI.Media"
  !insertmacro IHUI_ASSOC_EXT ".avif" "IHUI.Media"
  !insertmacro IHUI_ASSOC_EXT ".ico" "IHUI.Media"
  !insertmacro IHUI_ASSOC_EXT ".heic" "IHUI.Media"
  !insertmacro IHUI_ASSOC_EXT ".heif" "IHUI.Media"
  !insertmacro IHUI_ASSOC_EXT ".mp4" "IHUI.Media"
  !insertmacro IHUI_ASSOC_EXT ".webm" "IHUI.Media"
  !insertmacro IHUI_ASSOC_EXT ".mov" "IHUI.Media"
  !insertmacro IHUI_ASSOC_EXT ".m4v" "IHUI.Media"
  !insertmacro IHUI_ASSOC_EXT ".ogg" "IHUI.Media"
  !insertmacro IHUI_ASSOC_EXT ".m4a" "IHUI.Media"
  !insertmacro IHUI_ASSOC_EXT ".mp3" "IHUI.Media"
  !insertmacro IHUI_ASSOC_EXT ".wav" "IHUI.Media"
  !insertmacro IHUI_ASSOC_EXT ".aac" "IHUI.Media"
  !insertmacro IHUI_ASSOC_EXT ".flac" "IHUI.Media"
  ; 压缩包不注册(2026-12-15 实测后收口):桌面端没有解压预览能力,
  ; 注册进去只会给用户一个点开就空白/触发下载的窗口,属于添乱。
  ; 卸载段的注销清单仍保留这几条 —— 那是为了清掉旧版本可能写下的残留。
!macroend
