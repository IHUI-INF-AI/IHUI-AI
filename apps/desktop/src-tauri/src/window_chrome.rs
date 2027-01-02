// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

//! 原生窗控按钮:独立分层透明窗自绘(2026-10-18 定型)。
//!
//! ## 背景
//! main 窗 tauri.conf `decorations:false` 下,Windows 不画任何原生窗框,右上角
//! 最小化/最大化/关闭三个按钮全靠网页 `GlobalTopBar.tsx` 的 React 组件渲染。
//! 按钮门控 `useTauriIpcReady()` 轮询 `__TAURI_INTERNALS__` 注入(100~500ms),
//! 窗口亮了之后按钮还要等页面 JS/渲染才冒出来 —— 用户报"按钮跟壳一起出来,
//! 不要等渲染"。
//!
//! ## 为什么不用 DWM 原生按钮
//! 让 DWM 自己画标题栏按钮,必须先存在真实非客户区(NCCALCSIZE inset 顶部
//! 一条),真机实测那条就是标准标题栏(黑/白纯色、带窗口标题/图标,高 44
//! 物理 @133DPI)——用户明确拒绝任何额外条带。反过来"客户区铺满整窗 +
//! DwmExtendFrameIntoClientArea"的官方无条带形态,在 Win11 25H2 上 DWM 就
//! 是不画按钮(最小 Win32 原生程序同样复现,与 tao/WebView2 无关);
//! uxtheme 能画的只剩 Win7 Aero 旧样式。Chrome/Edge/Electron 也都是
//! Chromium views 自绘按钮,并非 DWM 绘制。
//!
//! ## 方案(与 Chromium 同款:自己画)
//! 创建一枚 WS_POPUP + WS_EX_LAYERED(per-pixel alpha)+ WS_EX_NOACTIVATE
//! + WS_EX_TOOLWINDOW 的透明宿主窗,owner 为主窗口,贴在主窗口右上角原
//! HTML 按钮位置;用 GDI+ 在 32bpp PARGB 位图上画系统自带 **Segoe Fluent
//! Icons** 字形(E921/E922/E923/E8BB,与系统标题栏同源字形),经
//! UpdateLayeredWindow 提交。宿主窗在 setup 阶段、网页加载之前就创建并
//! 显示,因此按钮随壳即刻出现,与网页渲染完全无关。
//!
//! - 主窗口 subclass 监听 WM_WINDOWPOSCHANGED(移动/缩放/最大化跟随)、
//!   WM_ACTIVATE(失焦灰态)、WM_SHOWWINDOW(随主窗显隐)、WM_DPICHANGED
//!   (跨 DPI 重建几何)。
//! - 点击:最小化/最大化发 WM_SYSCOMMAND(SC_MINIMIZE/SC_MAXIMIZE/SC_RESTORE);
//!   关闭发 WM_CLOSE,继续走 tao CloseRequested 拦截(询问弹窗/托盘)。
//! - 失败只 warn,不阻塞启动;原生按钮缺失时网页侧隐藏 CSS 不注入,
//!   HTML 按钮继续兜底。
//!
//! ## 几何:唯一真相源是网页设计要求,不是 Win11 系统标题栏(2026-10-26 订正)
//! 原生自绘只是"把网页那套按钮提前画出来",**不是另立一套皮肤**。故尺寸/圆角/
//! 边距必须与 `GlobalTopBar` 的 `[data-window-controls]` 逐项等值:
//! 单钮 36×36、圆角 6px、钮间 2px、容器 112、右避让 8、顶偏移 8。
//! 旧口径抄的是系统标题栏(46×32 直角、右避让 7、最大化贴角 0),用户实拍
//! "长方形没圆角 + 关闭按钮贴右边"就是两套规格打架的表现。改动这几项数值时,
//! 必须同步核对 `apps/web/src/components/layout/GlobalTopBar.tsx` 与
//! `apps/web/e2e/desktop-window-controls-dim.spec.ts`。
//!
//! ## 平台
//! 仅 Windows。macOS 走 `titleBarStyle:Overlay`(tauri.conf 已配),Linux 无此 API。

#[cfg(target_os = "windows")]
use windows::core::{w, BOOL, PCWSTR};
#[cfg(target_os = "windows")]
use windows::Win32::Foundation::{
    COLORREF, HINSTANCE, HMODULE, HWND, LPARAM, LRESULT, POINT, RECT, SIZE, WPARAM,
};
#[cfg(target_os = "windows")]
use windows::Win32::Graphics::Gdi::{
    AC_SRC_ALPHA, AC_SRC_OVER, BI_RGB, BLENDFUNCTION, BITMAPINFO, BITMAPINFOHEADER,
    CreateCompatibleDC, CreateDIBSection, DeleteDC, DeleteObject, DIB_RGB_COLORS,
    GetDC, GetPixel, HGDIOBJ, HDC, ReleaseDC, SelectObject, HBITMAP,
    // 【windows crate 归组坑,实测 E0432】`ClientToScreen` 挂在 `Graphics::Gdi`,
    // 而 `GetClientRect` 才在 `WindowsAndMessaging` —— 同一个 Win32 API 家族被 metadata
    // 拆到两处,一起写进 WindowsAndMessaging 就编不过。
    ClientToScreen,
};
#[cfg(target_os = "windows")]
use windows::Win32::Graphics::GdiPlus::{
    GdipCreateBitmapFromScan0, GdipCreateFont, GdipCreateFontFamilyFromName,
    GdipCreateSolidFill, GdipCreateStringFormat, GdipDeleteBrush, GdipDeleteFont,
    GdipDeleteFontFamily, GdipDeleteGraphics, GdipDeleteStringFormat, GdipDisposeImage,
    GdipDrawString, GdipFillRectangle, GdipGetImageGraphicsContext, GdipGraphicsClear,
    GdipSetStringFormatAlign, GdipSetStringFormatLineAlign, GdipSetTextRenderingHint,
    GdiplusStartup, GdiplusStartupInput, RectF, StringAlignmentCenter, TextRenderingHintAntiAliasGridFit,
    UnitPixel, GpBitmap, GpBrush, GpFont, GpFontFamily, GpGraphics, GpImage, GpSolidFill,
    GpStringFormat, Status,
};

#[cfg(target_os = "windows")]
fn gdi_ok(s: Status) -> bool {
    s == Status(0)
}
#[cfg(target_os = "windows")]
use windows::Win32::System::LibraryLoader::GetModuleHandleW;
#[cfg(target_os = "windows")]
use windows::Win32::UI::HiDpi::GetDpiForWindow;
#[cfg(target_os = "windows")]
use windows::Win32::UI::Input::KeyboardAndMouse::{
    ReleaseCapture, SetCapture, TrackMouseEvent, TME_LEAVE, TRACKMOUSEEVENT,
};
#[cfg(target_os = "windows")]
use windows::Win32::UI::Shell::{DefSubclassProc, SetWindowSubclass};
#[cfg(target_os = "windows")]
use windows::Win32::UI::WindowsAndMessaging::{
    CreateWindowExW, DefWindowProcW, GetAncestor, GetClientRect, GetForegroundWindow,
    GetWindowLongPtrW,
    GetWindowRect, IsIconic, IsWindowVisible, IsZoomed, KillTimer, LoadCursorW, RegisterClassW, SendMessageW,
    SetForegroundWindow, SetTimer,
    SetWindowLongPtrW, SetWindowPos, ShowWindow, UpdateLayeredWindow, GWLP_USERDATA, GWL_EXSTYLE,
    IDC_ARROW,
    SC_MAXIMIZE, SC_MINIMIZE, SC_RESTORE, SW_HIDE, SW_SHOWNOACTIVATE,
    SWP_ASYNCWINDOWPOS, SWP_NOACTIVATE, SWP_NOMOVE, SWP_NOSIZE, SWP_NOZORDER, ULW_ALPHA,
    WINDOW_EX_STYLE, WINDOW_STYLE,
    WNDCLASSW, WM_ACTIVATE, WM_CAPTURECHANGED, WM_CLOSE, WM_DESTROY, WM_DPICHANGED,
    HWND_NOTOPMOST, HWND_TOPMOST,
    WM_LBUTTONDOWN, WM_LBUTTONUP, WM_MOUSEMOVE, WM_SETCURSOR, WM_SHOWWINDOW, WM_SYSCOMMAND,
    WM_TIMER, WM_WINDOWPOSCHANGED, WS_CLIPSIBLINGS, WS_EX_LAYERED, WS_EX_NOACTIVATE, WS_EX_TOOLWINDOW,
    WS_EX_TOPMOST,
    GA_ROOT,
    WS_POPUP,
};

// KeyboardAndMouse feature 下无 WM_MOUSELEAVE 常量,用数值(user32 固定值)。
#[cfg(target_os = "windows")]
const WM_MOUSELEAVE: u32 = 0x02A3;

#[cfg(target_os = "windows")]
const SUBCLASS_ID_BASE: usize = 0x4948_5543; // 'IHUC'

// Segoe Fluent Icons 标题栏字形(本机实测,2026-10-18)。
#[cfg(target_os = "windows")]
const GLYPH_MINIMIZE: u16 = 0xE921;
#[cfg(target_os = "windows")]
const GLYPH_MAXIMIZE: u16 = 0xE922; // 单方框
#[cfg(target_os = "windows")]
const GLYPH_RESTORE: u16 = 0xE923; // 双叠方框
#[cfg(target_os = "windows")]
const GLYPH_CLOSE: u16 = 0xE8BB;

// 100% DPI 基准几何(逻辑像素)。
//
// 【2026-10-26 订正:对齐项目设计要求,不再照抄 Win11 系统标题栏】
// 设计要求的唯一真相源 = 网页侧 `apps/web/src/components/layout/GlobalTopBar.tsx`
// 的 `[data-window-controls]`(窗口按钮容器的原始设计,守门 e2e
// `apps/web/e2e/desktop-window-controls-dim.spec.ts` 也按它断言):
//   · 单钮 36×36 正方形  ← `TOPBAR_BTN_BASE` h-full + `TOPBAR_BTN_W9` w-9,内层行 h-9=36
//   · 圆角 6px          ← `rounded-md`
//   · 钮间 2px          ← 容器 `gap-0.5`
//   · 容器总宽 112      ← 36×3 + 2×2(与 HTML 实测 getBoundingClientRect 112 逐字一致)
//   · 右避让 8px        ← 顶栏外层 `pr-2`,**最大化时同样 8px**(CSS padding 不随最大化消失)
//   · 顶偏移 8px        ← 顶栏外层 `pt-2`,按钮行占 y=8..44
// 此前这套原生参数写的是 Win11 系统标题栏口径(46×32 长方形、直角、右避让 7、
// 最大化归 0 贴角),与网页自绘设计要求是两套规格,用户实拍"长方形没圆角 + 关闭
// 按钮贴右边"即由此而来。原生自绘保留(用户要求按钮随壳即时出现、不等网页渲染),
// 但几何/圆角/边距必须与 HTML 设计规格逐项等值。
#[cfg(target_os = "windows")]
const BASE_BTN_W: i32 = 36;
#[cfg(target_os = "windows")]
const BASE_BTN_H: i32 = 36;
/// 钮间距(HTML `gap-0.5` = 2px)。该列在绘制上留空,但保持 1/255 alpha 以可命中。
#[cfg(target_os = "windows")]
const BASE_BTN_GAP: i32 = 2;
/// 容器右缘到窗口右缘(HTML 顶栏 `pr-2` = 8px)。**最大化态不归零**:
/// 网页侧 pr-2 在最大化时依然生效,归零会让原生按钮比 HTML 多贴 8px(用户可见跳变)。
#[cfg(target_os = "windows")]
const BASE_EDGE_GAP: i32 = 8;
/// 圆角半径(HTML `rounded-md` = 6px)。
#[cfg(target_os = "windows")]
const BASE_RADIUS: i32 = 6;
#[cfg(target_os = "windows")]
const BASE_GLYPH_PX: i32 = 10;
// 顶部 Y 偏移(逻辑像素)= 顶栏外层 pt-2。36px 盒顶落在 y=8,与 HTML 按钮盒
// (y=8..44)严格重合,故偏移直接取 8(旧口径 32px 盒要用 12 才能把字形顶到 y=26,
// 那是"盒矮一截、靠偏移凑中心"的补丁,盒高对齐后不再需要)。
#[cfg(target_os = "windows")]
const BASE_TOP_OFFSET: i32 = 8;
// 字形光学居中微调(逻辑像素):Segoe Fluent Icons 的 ink 在行盒内偏上约 1.5px
// (旧实现实测 32px 盒内 ink 中心 14.5 而非 16)。36px 盒内行盒中心 18 ⇒ ink 16.5,
// 下移 1.5 后 ink 中心 = 18 ⇒ 绝对 y = 8 + 18 = 26,与 HTML 14px 图标中心 26 重合。
#[cfg(target_os = "windows")]
const BASE_GLYPH_NUDGE_Y: f32 = 1.5;

#[cfg(target_os = "windows")]
struct OverlayState {
    owner: HWND,
    /// 窗口标签（main/admin）。实测顶栏深浅要按窗口落到同一条主题槽，
    /// 离线页导航才能读到“用户眼前这块像素”的真实档，而不是过期上报。
    label: String,
    btn_w: i32,
    btn_h: i32,
    gap: i32,
    total_w: i32,
    hover: i32,
    pressed: i32,
    tracking: bool,
    /// 主题档:true=深底白字(暗色主题 / 壳离线占位页),false=浅底深字。
    dark_bg: bool,
    /// `dark_bg` 是不是**网页显式上报**来的。false 时绘制端改用顶栏像素实测
    /// (见 `sample_topbar_dark`)—— 线上旧 bundle 不会上报,不实测就永远看不见暗色。
    theme_reported: bool,
    /// 几何自证是否已打过(每枚 overlay / 每次最大化态翻转各一次,别把日志刷满)。
    geom_logged: bool,
    /// 上一次打过自证日志时的最大化态(翻转就要再打一次,最大化那一档正是出过事的形态)。
    zoom_logged: bool,
    /// 上一次打深浅自证日志的键:dark*2 + 来源档(0=上报 1=实测 2=回落 slot),-1=没打过。
    dark_log_key: i32,
    /// 是否允许读取屏幕像素做主题实测。首帧(窗口刚由 setup 亮起、消息循环未跑)先关,
    /// 避免 `GetPixel` 同步等 DWM 合成(真机冷启动实测 1.25s);首帧绘制后打开,
    /// 之后的定时重估/交互/主题变更照常实测。
    allow_sampling: bool,
}

#[cfg(target_os = "windows")]
#[derive(Clone, Copy)]
struct Palette {
    /// 普通钮 hover 底。
    hover: u32,
    /// 普通钮按下底。
    pressed: u32,
    /// close 专用档(网页写死,与深浅主题无关)。
    close_hover: u32,
    close_pressed: u32,
    /// 未 hover 的"仅命中不可见"底(1/255,取底色同族色相,不影响观感)。
    hit_invisible: u32,
    /// 窗激活时字形。
    glyph_active: u32,
    /// 窗未激活时字形。
    glyph_inactive: u32,
    /// close hover/按下时的字形(红底上白字,深浅同值)。
    glyph_on_accent: u32,
}

#[cfg(target_os = "windows")]
impl Palette {
    /// 浅档 = 白底顶栏(`--color-shell-panel` 亮档 `#fff`);
    /// 暗档 = 深底顶栏(`dark:bg-shell-panel` = `hsl(220 12% 5%)`)。
    /// 逐档对齐 `packages/design-tokens/src/styles/tokens.css`:
    ///  · hover 取该主题 `--color-accent`(亮 hsl(0 0% 88) = `#E0E0E0` /
    ///    暗 hsl(0 0% 24) = `#3D3D3D`);网页侧按钮走 `TOPBAR_BTN_BASE` 的
    ///    `hover:bg-accent`,close 变体网页显式覆盖为 `hover:bg-red-600` /
    ///    `active:bg-red-700`,两档同值(深浅主题不换红)。
    ///  · 字形取该主题 `--color-primary-foreground` 的墨/纸翻转,非激活按网页
    ///    `[data-window-inactive='true']` 的 60% 衰减。
    /// 此前暗档写的是**半透明白**(0x1D/0x29 = 11%/16% 白),叠在深底上只有
    /// #2E2E2E/#3B3B3B,比网页实值淡两档(hover 几乎看不出来)—— 与本文件头注
    /// "两套规格各写一遍必然漂移"同型,故改成与浅档对称的**实底**色。
    const fn light() -> Self {
        Self {
            hover: 0xFF_E0E0E0_u32,
            pressed: 0xFF_D4D4D4_u32,
            close_hover: 0xFF_DC2626_u32,
            close_pressed: 0xFF_B91C1C_u32,
            hit_invisible: 0x01_000000_u32,
            glyph_active: 0xD9_00_00_00_u32,
            glyph_inactive: 0x99_00_00_00_u32,
            glyph_on_accent: 0xFF_FF_FF_FF_u32,
        }
    }

    const fn dark() -> Self {
        Self {
            hover: 0xFF_3D_3D_3D_u32,
            pressed: 0xFF_4D_4D_4D_u32,
            close_hover: 0xFF_DC2626_u32,
            close_pressed: 0xFF_B91C1C_u32,
            hit_invisible: 0x01_FF_FF_FF_u32,
            glyph_active: 0xF2_FA_FA_FA_u32,
            glyph_inactive: 0x99_FA_FA_FA_u32,
            glyph_on_accent: 0xFF_FF_FF_FF_u32,
        }
    }
}

/// overlay 主题实测的重估节拍(毫秒)。
///
/// **只在还没收到网页上报时挂着**:线上旧 bundle 不会上报,暗色只能靠实测顶栏像素看见;
/// 首次上报一到当场摘表,不留一张没人消费的定时器(§"工作队列必须有死亡机制")。
#[cfg(target_os = "windows")]
const THEME_PROBE_MS: u32 = 1_000;
#[cfg(target_os = "windows")]
const THEME_PROBE_TIMER: usize = 0x4948_5448; // 'IHTH'

#[cfg(target_os = "windows")]
#[derive(Clone, Copy)]
struct ThemePick {
    dark: bool,
    /// 判定来源(只用于自证日志与单测断言,不参与配色)。
    source: &'static str,
    /// 实测档时的顶栏亮度中位数(上报/回落档没有这个数)。
    median: Option<u64>,
}

/// 深浅来源标识(自证日志与单测共用同一批字面量,避免各处手写飘掉)。
#[cfg(target_os = "windows")]
const THEME_SRC_REPORTED: &str = "网页上报";
#[cfg(target_os = "windows")]
const THEME_SRC_SAMPLED: &str = "顶栏像素实测";
#[cfg(target_os = "windows")]
const THEME_SRC_SLOT: &str = "回落slot";

/// 一摞顶栏亮度 → 深/浅判定。**纯函数**(不碰 GDI),故可单测。
///
/// 三态(§0.3):中位数 < `BAND_DARK`(80)⇒ 深;> `BAND_LIGHT`(175)⇒ 浅;
/// 落在模糊带 ⇒ `None` **不判** —— 判不准时宁可沿用上一档,也不要画出一个"看不清"的档。
/// 用**中位数**而不是均值:那一横条上除了顶栏底色还有网页自己的图标笔画
/// (白底上几笔深色就能把均值拖过阈值,深底同理反向),中位数对少量离群点免疫。
/// 返回 `(判定, 中位数)`;空输入 ⇒ `None`。
#[cfg(target_os = "windows")]
fn classify_topbar_luminances(mut lums: Vec<u64>) -> Option<(bool, u64)> {
    if lums.is_empty() {
        return None;
    }
    lums.sort_unstable();
    let median = lums[lums.len() / 2];
    if median < BAND_DARK_LUMINANCE {
        Some((true, median))
    } else if median > BAND_LIGHT_LUMINANCE {
        Some((false, median))
    } else {
        None
    }
}

/// 模糊带:中位数低于此值判深、高于此值判浅,中间一律不判。
/// 80/175 是按网页顶栏两种底色(暗档 `--color-shell-panel` = `hsl(220 12% 5%)` ≈ 13、
/// 亮档 = `#fff` = 255)各留一倍以上余量取的,不是凑整数。
#[cfg(target_os = "windows")]
const BAND_DARK_LUMINANCE: u64 = 80;
#[cfg(target_os = "windows")]
const BAND_LIGHT_LUMINANCE: u64 = 175;

/// 采样上限与让开自绘钮左缘的距离(逻辑像素)。
#[cfg(target_os = "windows")]
const PROBE_MAX_SAMPLES: usize = 8;
#[cfg(target_os = "windows")]
const PROBE_AVOID_BTN_PX: i32 = 6;
#[cfg(target_os = "windows")]
const PROBE_STEP_PX: i32 = 2;

#[cfg(target_os = "windows")]
impl OverlayState {
    /// 这一帧该用哪一档深浅,以及**为什么**。**取数只此一出口**,绘制路径不许再各自问一遍。
    ///
    /// 三档次序(2026-10-26 定):
    ///  1. **网页显式上报**(`set_caption_button_theme`)⇒ 直接用,网页是权威面;
    ///  2. 没上报过 ⇒ **实测顶栏像素**(`sample_topbar_dark`)。自绘钮压在网页顶栏上,
    ///     底色就是它背后那块像素;不实测就只能拿"按域名猜"的默认档,用户切暗色后
    ///     原生继续深字压深底(实拍"根本看不清")。
    ///     ⚠ 这一档**绝不许**改成"从远程页面 eval 一段脚本反查主题":那等于给远程域
    ///     开一条够得着 `__TAURI_INTERNALS__` 的原生口子(`embedded_browser.rs` 把
    ///     `__TAURI` / `invoke(` / `__TAURI_INTERNALS__` 列为禁用词正是为此)。
    ///     GetPixel 读的是**已经合成到屏幕上的像素**,不新增任何 IPC 面。
    ///  3. 实测也判不出(钮还没定位/采样全失败/亮度落在模糊带)⇒ 回落 slot 那档,
    ///     不猜第三值(§0.3)。
    fn dark_pick(&self, dc: HDC, overlay: HWND) -> ThemePick {
        if self.theme_reported {
            return ThemePick {
                dark: self.dark_bg,
                source: THEME_SRC_REPORTED,
                median: None,
            };
        }
        // SAFETY: 调用方(render_overlay)已持有屏幕 DC,且 overlay/owner 均为本模块创建的存活句柄。
        match unsafe { sample_topbar_dark(dc, overlay, self.owner) } {
            Some((dark, median)) => {
                // 像素实测比任何“上报/域名/系统”都更贴近用户眼前这块顶栏。
                // 记到按窗口的实测槽，离线页导航时优先读它，避免旧浅色上报带出白页。
                sampled_theme_slot(&self.label)
                    .store(dark, std::sync::atomic::Ordering::Relaxed);
                sampled_valid_slot(&self.label)
                    .store(true, std::sync::atomic::Ordering::Relaxed);
                persist_theme_if_changed(&self.label, dark);
                ThemePick {
                    dark,
                    source: THEME_SRC_SAMPLED,
                    median: Some(median),
                }
            }
            None => ThemePick {
                dark: self.dark_bg,
                source: THEME_SRC_SLOT,
                median: None,
            },
        }
    }

/// 深浅 → 配色档:两档成对,禁止在绘制循环里挑字面量。
/// 返回 `(配色档, 判定)`——判定只供自证日志,配色取值只有 Palette 两档。
fn palette(&self, dc: HDC, overlay: HWND) -> (Palette, ThemePick) {
    let pick = if self.allow_sampling {
        self.dark_pick(dc, overlay)
    } else if self.theme_reported {
        ThemePick {
            dark: self.dark_bg,
            source: THEME_SRC_REPORTED,
            median: None,
        }
    } else {
        ThemePick {
            dark: self.dark_bg,
            source: THEME_SRC_SLOT,
            median: None,
        }
    };
    let p = if pick.dark {
        Palette::dark()
    } else {
        Palette::light()
    };
    (p, pick)
}

/// 把"这一帧实际用到的档与几何"打进日志(真机自证)。
///
/// 为什么要程序自己报数:沙箱/自动化里 GetPixel 与截图拿到的合成像素本就不可信
/// (本文件头注记过"窗口在位、参数全对、屏幕一个像素都没有"那一型),所以
/// "右缘对不对 / 暗色有没有生效"必须由跑在用户机器上的这个进程自己说出来,
/// 而不是靠外部量的二手读数。
///
/// 节流:几何行只在**第一次**与**最大化态翻转**时打;深浅行只在**档位或来源变化**时打
/// ⇒ 一秒一次的实测不会把日志刷满(§5e 告警面的同款教训)。
/// 取不到输入就**不记已打过**(下次还得再试)—— 不拿"没判成"冒充"判过了"(§0.3)。
fn note_chrome_state(&mut self, overlay: HWND) {
    let owner = self.owner;
    let zoomed = unsafe { IsZoomed(owner).as_bool() };
    if !self.geom_logged || self.zoom_logged != zoomed {
        let bounds = unsafe { client_bounds(owner) };
        let mut o = RECT::default();
        let got_rect = unsafe { GetWindowRect(overlay, &mut o).is_ok() };
        if let (Some((client_left, client_top, client_right)), true) = (bounds, got_rect) {
            let m = metrics_for(owner);
            log::info!(
                "[window-chrome] 几何自证 最大化={} dpi={} 客户区 x={}..{} 顶边={} | overlay x={}..{} 顶边={} 宽={} | 右缘间距={} 顶边间距={} | 期望(右缘=顶边)={} 期望宽={} | 让开钮缘={} 采样上限={}",
                zoomed,
                unsafe { GetDpiForWindow(owner) },
                client_left,
                client_right,
                client_top,
                o.left,
                o.right,
                o.top,
                o.right - o.left,
                client_right - o.right,
                o.top - client_top,
                m.edge_gap,
                m.total_w,
                PROBE_AVOID_BTN_PX,
                PROBE_MAX_SAMPLES
            );
            self.geom_logged = true;
            self.zoom_logged = zoomed;
        }
    }

    let dc = unsafe { GetDC(None) };
    if dc.is_invalid() {
        return; // 取不到屏幕 DC ⇒ 深浅判不了,不记 key(下次还要再试)
    }
    let pick = self.dark_pick(dc, overlay);
    let _ = unsafe { ReleaseDC(None, dc) };
    let key = (pick.dark as i32) * 2
        + match pick.source {
            THEME_SRC_REPORTED => 0,
            THEME_SRC_SAMPLED => 1,
            _ => 2,
        };
    if key != self.dark_log_key {
        log::info!(
            "[window-chrome] 深浅自证 档位={} 来源={} 顶栏亮度中位={:?} slot兜底档={}",
            if pick.dark { "暗(白字)" } else { "浅(深字)" },
            pick.source,
            pick.median,
            if self.dark_bg { "暗" } else { "浅" }
        );
        self.dark_log_key = key;
    }
}
}

/// 采样 + 判定:在**自绘钮左侧**的顶栏带内取若干屏幕亮度,交给纯函数
/// `classify_topbar_luminances` 出三态结论(采样在这里,GDI 之外无逻辑,便于单测)。
///
/// 采样左移让开钮缘 `PROBE_AVOID_BTN_PX`(别把自己画的像素算进样本),最多
/// `PROBE_MAX_SAMPLES` 点、步长 `PROBE_STEP_PX` 逻辑像素,越过客户区左缘即停;
/// `CLR_INVALID`(全 F)= 采样失败,停止本轮。取不到 overlay/客户区 ⇒ `None`(不判)。
#[cfg(target_os = "windows")]
unsafe fn sample_topbar_dark(dc: HDC, overlay: HWND, owner: HWND) -> Option<(bool, u64)> {
    let mut o = RECT::default();
    if GetWindowRect(overlay, &mut o).is_err() {
        return None;
    }
    let (client_left, _client_top, _client_right) = client_bounds(owner)?;
    let dpi = GetDpiForWindow(owner).max(96);
    let y = o.top + (o.bottom - o.top) / 2;
    let step = scale(PROBE_STEP_PX, dpi).max(1);
    let mut x = o.left - scale(PROBE_AVOID_BTN_PX, dpi);
    let mut lums: Vec<u64> = Vec::with_capacity(PROBE_MAX_SAMPLES);
    while x > client_left && lums.len() < PROBE_MAX_SAMPLES {
        let c = GetPixel(dc, x, y);
        if c.0 == u32::MAX {
            break;
        }
        let r = (c.0 & 0xFF) as u64;
        let g = ((c.0 >> 8) & 0xFF) as u64;
        let b = ((c.0 >> 16) & 0xFF) as u64;
        lums.push((r * 299 + g * 587 + b * 114) / 1000);
        x -= step;
    }
    classify_topbar_luminances(lums)
}

// 自定义消息(WM_APP+1):主题(深浅)变更,通知 overlay 重绘。
#[cfg(target_os = "windows")]
const WM_THEME_CHANGED: u32 = 0x8001;

#[cfg(target_os = "windows")]
struct Metrics {
    btn_w: i32,
    btn_h: i32,
    gap: i32,
    radius: i32,
    total_w: i32,
    edge_gap: i32,
    glyph_px: i32,
    glyph_nudge_y: f32,
    top_offset: i32,
}

#[cfg(target_os = "windows")]
fn scale(base: i32, dpi: u32) -> i32 {
    ((base * dpi as i32) + 48) / 96
}

#[cfg(target_os = "windows")]
fn metrics_for(owner: HWND) -> Metrics {
    let dpi = unsafe { GetDpiForWindow(owner) }.max(96);
    let btn_w = scale(BASE_BTN_W, dpi);
    let btn_h = scale(BASE_BTN_H, dpi);
    let gap = scale(BASE_BTN_GAP, dpi);
    let edge_gap = scale(BASE_EDGE_GAP, dpi);
    let glyph_px = scale(BASE_GLYPH_PX, dpi);
    let top_offset = scale(BASE_TOP_OFFSET, dpi);
    // 圆角至少 1px,且不得超过半边长(极端 DPI 下避免算出退化圆角)。
    let radius = scale(BASE_RADIUS, dpi).clamp(1, btn_h.min(btn_w) / 2);
    let glyph_nudge_y = BASE_GLYPH_NUDGE_Y * (dpi as f32 / 96.0);
    Metrics {
        btn_w,
        btn_h,
        gap,
        radius,
        // 与 HTML 容器逐字等宽:36×3 + 2×2 = 112 @96DPI。
        total_w: btn_w * 3 + gap * 2,
        edge_gap,
        glyph_px,
        glyph_nudge_y,
        top_offset,
    }
}

/// tauri::Window(on_window_event 给的)与 tauri::WebviewWindow(setup 里拿的)
/// 都有 label/hwnd/is_maximized,用同一套适配抽象掉,避免公开函数写两份。
#[cfg(target_os = "windows")]
pub(crate) trait CaptionWindowOps {
    fn cap_label(&self) -> &str;
    fn cap_hwnd(&self) -> Option<HWND>;
    fn cap_is_maximized(&self) -> bool;
    /// 真全屏态(菜单「全屏」)。全屏时三枚自绘按钮整体收起(2026-12-10 立)。
    fn cap_is_fullscreen(&self) -> bool;
}

#[cfg(target_os = "windows")]
macro_rules! impl_caption_window_ops {
    ($($t:ty),+ $(,)?) => {$(
        impl CaptionWindowOps for $t {
            fn cap_label(&self) -> &str { self.label() }
            fn cap_hwnd(&self) -> Option<HWND> {
                match self.hwnd() {
                    Ok(h) => Some(HWND(h.0)),
                    Err(e) => {
                        log::warn!("[window-chrome] 获取 HWND 失败: {e} ⇒ 原生窗控按钮跳过");
                        None
                    }
                }
            }
            // 2026-12-10 立(李总实报"全屏/不全屏时图标不切换"):原来问 tauri 的
            // `is_maximized()`,而它在这扇无边框主窗上恒 false(与网页侧 `plugin:window|is_maximized`
            // 同一个坑,壳内早有注释)。判据永远是"没变过" ⇒ 按钮一辈子画单方框。
            // 改问 Win32 IsZoomed(root) —— 与窗口真实最大化态同源。
            fn cap_is_maximized(&self) -> bool {
                match self.cap_hwnd() {
                    Some(h) => unsafe {
                        let root = GetAncestor(h, GA_ROOT);
                        !root.0.is_null() && IsZoomed(root).as_bool()
                    },
                    None => false,
                }
            }
            fn cap_is_fullscreen(&self) -> bool { self.is_fullscreen().unwrap_or(false) }
        }
    )+}
}

#[cfg(target_os = "windows")]
impl_caption_window_ops!(tauri::WebviewWindow, tauri::Window);

/// 把窗口按**真实句柄**从 Windows 置顶层(WS_EX_TOPMOST)里摘出来。
///
/// 为什么不能只靠 `WebviewWindow::set_always_on_top(false)`:tao 的置顶状态是
/// 「进程内标志 + 真实 EX 样式」两本账,只有标志发生变化才会发 `SetWindowPos`。
/// 若窗口早先被旧版本/外部工具设成 TOPMOST 而 tao 标志本来就是 false,那次调用
/// 的 diff 为空 —— 什么都不会发生,窗口照样盖着别的程序。启动路径必须先按句柄
/// 强制清一次,再按用户偏好决定是否重新打开(2026-11-18 立,用户实报
/// "切其他程序根本就看不到")。
#[cfg(target_os = "windows")]
pub fn force_not_topmost<W: CaptionWindowOps>(window: &W) {
    let Some(hwnd) = window.cap_hwnd() else {
        log::warn!("[window-chrome] force_not_topmost 取不到 HWND ⇒ 本次未清理置顶层");
        return;
    };
    unsafe {
        let _ = SetWindowPos(
            hwnd,
            Some(HWND_NOTOPMOST),
            0,
            0,
            0,
            0,
            SWP_ASYNCWINDOWPOS | SWP_NOACTIVATE | SWP_NOMOVE | SWP_NOSIZE,
        );
    }
}

/// 非 Windows 平台没有 WS_EX_TOPMOST 这一层,无需兜底。
#[cfg(not(target_os = "windows"))]
pub fn force_not_topmost<W>(_window: &W) {}

/// 把窗口按**真实句柄**放上 Windows 置顶层(WS_EX_TOPMOST)。
///
/// 2026-12-30 立:开启置顶不能走 `WebviewWindow::set_always_on_top(true)`。
/// 那条路经 tao 的标志账 -> `apply_diff`:主窗是 `visible:false` 建成、由原生 Win32
/// 点亮的,tao 的 VISIBLE 标志可能还是 false,一旦有标志差异它就先 `ShowWindow(SW_HIDE)`
/// 再重写 GWL_STYLE —— 实测点置顶/最大化会直接把窗口藏没(用户看到"缩回任务栏")。
/// 这里绕开 tao,直接 SetWindowPos 改 Z 序;与 `force_not_topmost` 同一套原生实现配对。
#[cfg(target_os = "windows")]
pub fn force_topmost<W: CaptionWindowOps>(window: &W) {
    let Some(hwnd) = window.cap_hwnd() else {
        log::warn!("[window-chrome] force_topmost 取不到 HWND ⇒ 本次未设置置顶层");
        return;
    };
    unsafe {
        let _ = SetWindowPos(
            hwnd,
            Some(HWND_TOPMOST),
            0,
            0,
            0,
            0,
            SWP_ASYNCWINDOWPOS | SWP_NOACTIVATE | SWP_NOMOVE | SWP_NOSIZE,
        );
    }
}

/// 非 Windows 平台没有置顶层 ⇒ 无操作。
#[cfg(not(target_os = "windows"))]
pub fn force_topmost<W>(_window: &W) {}

/// 读**真实**的 `WS_EX_TOPMOST`(不读 tao 的进程内标志账)。
///
/// 立项原因:`force_not_topmost` 是"无论如何都清",而焦点校正那种高频路径不能盲清
/// (每次切窗口都发一次 SetWindowPos 会白抖 Z 序、还刷日志)。所以先量一眼真实样式位,
/// 只在"确实在置顶层、而用户偏好是不置顶"时才动手(2026-11-18 立,同族第二道清零点)。
///
/// 取不到 HWND 或读不到样式 ⇒ `None` = **未判定**,调用方不得把它读成"不置顶"。
#[cfg(target_os = "windows")]
pub fn real_topmost<W: CaptionWindowOps>(window: &W) -> Option<bool> {
    let hwnd = window.cap_hwnd()?;
    let ex = unsafe { GetWindowLongPtrW(hwnd, GWL_EXSTYLE) } as u32;
    Some((ex & WS_EX_TOPMOST.0) != 0)
}

/// 非 Windows 平台没有置顶层这一维 ⇒ 恒为未判定(调用方据此不动手)。
#[cfg(not(target_os = "windows"))]
pub fn real_topmost<W>(_window: &W) -> Option<bool> {
    None
}

#[cfg(target_os = "windows")]
pub fn enable_native_caption_buttons<W: CaptionWindowOps>(window: &W) {
    let t_all = std::time::Instant::now();
    let label = window.cap_label().to_string();
    let Some(owner) = window.cap_hwnd() else {
        active_slot(&label).store(false, std::sync::atomic::Ordering::Relaxed);
        return;
    };
    let m_hwnd = t_all.elapsed().as_millis();

    if ensure_gdiplus().is_err() {
        log::warn!("[window-chrome] GDI+ 初始化失败 ⇒ 原生窗控按钮跳过,保留 HTML 按钮兜底");
        active_slot(&label).store(false, std::sync::atomic::Ordering::Relaxed);
        return;
    }
    let m_gdi = t_all.elapsed().as_millis();

    // 深浅初值取 slot(不是 false):网页上报可能**早于**建窗(远端站点先渲染完),
    // 写死 false 会把已上报的暗档冲回浅档 ⇒ 首帧又是一张"看不清"的脸。
    let dark_bg = theme_slot(&label).load(std::sync::atomic::Ordering::Relaxed);
    let theme_reported = reported_slot(&label).load(std::sync::atomic::Ordering::Relaxed);
    let overlay = unsafe { create_overlay(owner, dark_bg, theme_reported, label.clone()) };
    let Some(overlay) = overlay else {
        active_slot(&label).store(false, std::sync::atomic::Ordering::Relaxed);
        return;
    };
    let m_overlay = t_all.elapsed().as_millis();
    overlay_slot(&label)
        .store(overlay.0 as isize, std::sync::atomic::Ordering::Relaxed);

    // 主窗口 subclass:移动/激活/显隐/DPI 变化时同步宿主。
    let id = if label == "admin" {
        SUBCLASS_ID_BASE + 2
    } else {
        SUBCLASS_ID_BASE + 1
    };
    let ok_subclass = unsafe {
        SetWindowSubclass(
            owner,
            Some(owner_subclass_proc),
            id,
            overlay.0 as usize,
        )
    };
    log::debug!("[window-chrome] SetWindowSubclass owner={owner:?} id={id} overlay={overlay:?} ok={}", ok_subclass.as_bool());
    if !ok_subclass.as_bool() {
        log::warn!("[window-chrome] SetWindowSubclass 失败 ⇒ 原生窗控按钮不可用,保留 HTML 按钮兜底");
        active_slot(&label).store(false, std::sync::atomic::Ordering::Relaxed);
        return;
    }

    unsafe {
        sync_overlay_initial(overlay);
        if IsWindowVisible(owner).as_bool() && !is_suppressed(&label) {
            let _ = ShowWindow(overlay, SW_SHOWNOACTIVATE);
        }
    }
    let m_sync = t_all.elapsed().as_millis();
    active_slot(&label).store(true, std::sync::atomic::Ordering::Relaxed);
    maximized_slot(&label)
        .store(window.cap_is_maximized(), std::sync::atomic::Ordering::Relaxed);
    fullscreen_slot(&label).store(window.cap_is_fullscreen(), std::sync::atomic::Ordering::Relaxed);
    log::info!(
        "[window-chrome] 原生窗控按钮已启用(分层透明窗自绘 Segoe Fluent Icons) 分段(ms): hwnd={m_hwnd} gdiplus={} overlay={} sync={} state={} total={}",
        m_gdi.saturating_sub(m_hwnd),
        m_overlay.saturating_sub(m_gdi),
        m_sync.saturating_sub(m_overlay),
        t_all.elapsed().as_millis().saturating_sub(m_sync),
        t_all.elapsed().as_millis()
    );
}

/// 原生窗控是否已确认可用(决定网页侧 HTML 按钮要不要隐藏)。
#[cfg(target_os = "windows")]
pub fn native_controls_active(label: &str) -> bool {
    active_slot(label).load(std::sync::atomic::Ordering::Relaxed)
}

#[cfg(not(target_os = "windows"))]
pub fn native_controls_active(_label: &str) -> bool {
    false
}

/// 取当前 label 对应的原生窗控 overlay 句柄（0=尚未创建）。供冷启动紧急关闭监视线程读矩形。
#[cfg(target_os = "windows")]
pub fn caption_overlay_hwnd(label: &str) -> isize {
    overlay_slot(label).load(std::sync::atomic::Ordering::Relaxed)
}

/// 对原生窗控 overlay 做 DWM cloak（不可见合成）开关。冷启动主线程被 WebView2 创建
/// 堵住时，紧急关闭线程用它让三键层立刻从屏幕上消失；下一次显示前须解除。
#[cfg(target_os = "windows")]
pub fn set_caption_overlay_cloak(label: &str, on: bool) {
    use windows::Win32::Graphics::Dwm::{DwmSetWindowAttribute, DWMWA_CLOAK};
    let raw = overlay_slot(label).load(std::sync::atomic::Ordering::Relaxed);
    if raw == 0 {
        return;
    }
    let hwnd = HWND(raw as *mut core::ffi::c_void);
    let value: i32 = if on { 1 } else { 0 };
    unsafe {
        let _ = DwmSetWindowAttribute(
            hwnd,
            DWMWA_CLOAK,
            &value as *const i32 as *const core::ffi::c_void,
            std::mem::size_of::<i32>() as u32,
        );
    }
}

/// 把原生窗控 overlay 抬到非置顶 Z 序最前（用于冷启动全窗缓存预览盖住窗控后抬回最前）。
/// 实测两个同属主窗的拥有者弹窗之间 SetWindowPos(hWndInsertAfter=兄弟预览窗) 无效
/// （EnumWindows 仍预览在前），必须 HWND_TOP 才生效；overlay 仍是非置顶层，
/// 主窗退后时随属主一起退后，不会变成全系统置顶。
#[cfg(target_os = "windows")]
pub fn raise_caption_overlay_above(label: &str, _below: isize) {
    let raw = overlay_slot(label).load(std::sync::atomic::Ordering::Relaxed);
    if raw == 0 {
        return;
    }
    let overlay = HWND(raw as *mut core::ffi::c_void);
    if !unsafe { IsWindowVisible(overlay).as_bool() } {
        return;
    }
    unsafe {
        let _ = SetWindowPos(
            overlay,
            Some(windows::Win32::UI::WindowsAndMessaging::HWND_TOP),
            0,
            0,
            0,
            0,
            SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE,
        );
    }
}

/// 几何/最大化态变化后重定位并重绘(供 tauri 事件兜底,subclass 已实时处理大部分)。
#[cfg(target_os = "windows")]
pub fn refresh_native_caption_buttons<W: CaptionWindowOps>(window: &W) {
    let raw = overlay_slot(window.cap_label())
        .load(std::sync::atomic::Ordering::Relaxed);
    if raw != 0 && window.cap_hwnd().is_some() {
        unsafe { sync_overlay(HWND(raw as *mut core::ffi::c_void), true) };
    }
}

/// Resized 事件入口:最大化态或全屏态翻转才重绘/收放(翻转字形 最大化↔还原)。
///
/// 2026-12-10 立:判据换成 Win32 `IsZoomed`(见 `cap_is_maximized`);另外真全屏时
/// 三枚自绘按钮整体收起 —— 全屏下面那条"最大化"在系统层面无处可去,留着只会
/// 让李总点了没反应(实报"全屏不全屏图标不切换"的另一半)。
#[cfg(target_os = "windows")]
pub fn refresh_on_maximize_toggle<W: CaptionWindowOps>(window: &W) {
    let label = window.cap_label().to_string();
    let now_max = window.cap_is_maximized();
    let max_flipped = maximized_slot(&label).swap(now_max, std::sync::atomic::Ordering::Relaxed) != now_max;
    let now_full = window.cap_is_fullscreen();
    let full_flipped =
        fullscreen_slot(&label).swap(now_full, std::sync::atomic::Ordering::Relaxed) != now_full;
    let raw = overlay_slot(&label).load(std::sync::atomic::Ordering::Relaxed);
    if raw == 0 {
        return;
    }
    let owner = window.cap_hwnd();
    let owner_iconic = owner
        .map(|h| unsafe { IsIconic(h).as_bool() })
        .unwrap_or(false);
    let owner_visible = owner
        .map(|h| unsafe { IsWindowVisible(h).as_bool() })
        .unwrap_or(false);
    let overlay = HWND(raw as *mut core::ffi::c_void);
    let suppressed = is_suppressed(&label);
    // 2026-12-30 修正(最小化时原生窗控幽灵可见):窗口最小化/隐藏时 owner 被系统移到
    // -32000 屏外,其 owned overlay 本应随之隐藏;但旧逻辑一看到"最大化 false"就把
    // overlay 重新 ShowWindow(SW_SHOWNOACTIVATE),结果最小化后 overlay 仍 vis=True 跟着
    // 跑到屏外(-31935,-31986),从任务栏恢复时又会和宿主显隐不同步。所有显示分支
    // 必须先过 owner 可见且未最小化这一关。
    // 2026-12-31 追加:网页模态/全屏遮罩压住顶栏期间(suppressed)同样一律隐藏,
    // 否则窗口最小化恢复/最大化切换会把三键重新亮到遮罩最前。
    if now_full || owner_iconic || !owner_visible || suppressed {
        if unsafe { IsWindowVisible(overlay).as_bool() } {
            unsafe {
                let _ = ShowWindow(overlay, SW_HIDE);
            }
        }
        if max_flipped || full_flipped {
            log::info!(
                "[window-chrome] 窗控字形同步:最大化={now_max} 全屏={now_full} iconic={owner_iconic} owner可见={owner_visible} suppressed={suppressed} 重绘=false(overlay 已隐藏)"
            );
        }
        return;
    }
    if !max_flipped && !full_flipped {
        // 最大化态/普通态没翻转,但窗口可能刚从最小化或隐藏恢复:overlay 若被藏着就补亮。
        if !unsafe { IsWindowVisible(overlay).as_bool() } {
            unsafe {
                let _ = ShowWindow(overlay, SW_SHOWNOACTIVATE);
                sync_overlay(overlay, true);
            }
            log::info!(
                "[window-chrome] 窗控随宿主恢复显示:最大化={now_max} iconic={owner_iconic}"
            );
        }
        return;
    }
    unsafe {
        let _ = ShowWindow(overlay, SW_SHOWNOACTIVATE);
        sync_overlay(overlay, true);
    }
    log::info!(
        "[window-chrome] 窗控字形同步:最大化={now_max} 全屏={now_full} 重绘={}",
        !now_full
    );
}

/// 模态/全屏遮罩打开时收起原生三键,遮罩关闭后按宿主状态恢复(2026-12-31 立,李总实报
/// 「右上角三个按钮不分层级,任何界面都高亮最前显示」)。
///
/// 立因:三键是独立 `WS_EX_LAYERED` 顶层窗,天然压在网页所有层级之上;网页侧
/// `modal-overlay-watcher` 已能实时判出「全视口模态遮罩正在显示」(HTML 兜底按钮靠
/// `data-window-controls-dim` 等效压暗),但原生 overlay 窗不认这条状态 ⇒ 遮罩越亮它越
/// 显眼。桥接单一真相源 = 网页 modalDim.active:遮罩在网页里本就铺满整个视口(含按钮区),
/// 这里把 overlay 整窗隐藏,露出来的正是被遮罩压暗的顶栏(与普通内容同层);遮罩一关立刻恢复。
/// 恢复显示必须与 `refresh_on_maximize_toggle` 同规则:非全屏、宿主未最小化且可见。
#[cfg(target_os = "windows")]
pub fn set_caption_buttons_suppressed(label: &str, suppressed: bool) {
    let prev = suppressed_slot(label).swap(suppressed, std::sync::atomic::Ordering::Relaxed);
    if prev == suppressed {
        return;
    }
    let raw = overlay_slot(label).load(std::sync::atomic::Ordering::Relaxed);
    if raw == 0 {
        return;
    }
    let overlay = HWND(raw as *mut core::ffi::c_void);
    unsafe {
        if suppressed {
            if IsWindowVisible(overlay).as_bool() {
                let _ = ShowWindow(overlay, SW_HIDE);
            }
            return;
        }
        let now_full = fullscreen_slot(label).load(std::sync::atomic::Ordering::Relaxed);
        let owner_ok = state_of(overlay)
            .map(|p| {
                let owner = (*p).owner;
                IsWindowVisible(owner).as_bool() && !IsIconic(owner).as_bool()
            })
            .unwrap_or(false);
        if !now_full && owner_ok {
            let _ = ShowWindow(overlay, SW_SHOWNOACTIVATE);
            sync_overlay(overlay, true);
        }
    }
}

/// 非 Windows 平台没有原生分层窗控 ⇒ 无操作。
#[cfg(not(target_os = "windows"))]
pub fn set_caption_buttons_suppressed(_label: &str, _suppressed: bool) {}

#[cfg(target_os = "windows")]
fn fullscreen_slot(label: &str) -> &'static std::sync::atomic::AtomicBool {
    static MAIN: std::sync::OnceLock<std::sync::atomic::AtomicBool> = std::sync::OnceLock::new();
    static ADMIN: std::sync::OnceLock<std::sync::atomic::AtomicBool> = std::sync::OnceLock::new();
    match label {
        "admin" => ADMIN.get_or_init(|| std::sync::atomic::AtomicBool::new(false)),
        _ => MAIN.get_or_init(|| std::sync::atomic::AtomicBool::new(false)),
    }
}

#[cfg(target_os = "windows")]
fn maximized_slot(label: &str) -> &'static std::sync::atomic::AtomicBool {
    static MAIN: std::sync::OnceLock<std::sync::atomic::AtomicBool> = std::sync::OnceLock::new();
    static ADMIN: std::sync::OnceLock<std::sync::atomic::AtomicBool> = std::sync::OnceLock::new();
    match label {
        "admin" => ADMIN.get_or_init(|| std::sync::atomic::AtomicBool::new(false)),
        _ => MAIN.get_or_init(|| std::sync::atomic::AtomicBool::new(false)),
    }
}

#[cfg(target_os = "windows")]
fn active_slot(label: &str) -> &'static std::sync::atomic::AtomicBool {
    static MAIN: std::sync::OnceLock<std::sync::atomic::AtomicBool> = std::sync::OnceLock::new();
    static ADMIN: std::sync::OnceLock<std::sync::atomic::AtomicBool> = std::sync::OnceLock::new();
    match label {
        "admin" => ADMIN.get_or_init(|| std::sync::atomic::AtomicBool::new(false)),
        _ => MAIN.get_or_init(|| std::sync::atomic::AtomicBool::new(false)),
    }
}

/// 模态/全屏遮罩压住顶栏时,原生三键是否应整窗收起(2026-12-31 立)。
/// 状态由网页 `set_caption_buttons_suppressed` 命令写入;所有"该不该显示 overlay"的
/// 分支都必须先问这一维,否则宿主移动/恢复显示时又会把被遮罩压住的三键重新亮到最前。
#[cfg(target_os = "windows")]
fn suppressed_slot(label: &str) -> &'static std::sync::atomic::AtomicBool {
    static MAIN: std::sync::OnceLock<std::sync::atomic::AtomicBool> = std::sync::OnceLock::new();
    static ADMIN: std::sync::OnceLock<std::sync::atomic::AtomicBool> = std::sync::OnceLock::new();
    match label {
        "admin" => ADMIN.get_or_init(|| std::sync::atomic::AtomicBool::new(false)),
        _ => MAIN.get_or_init(|| std::sync::atomic::AtomicBool::new(false)),
    }
}

#[cfg(target_os = "windows")]
fn is_suppressed(label: &str) -> bool {
    suppressed_slot(label).load(std::sync::atomic::Ordering::Relaxed)
}

#[cfg(target_os = "windows")]
unsafe fn overlay_is_suppressed(overlay: HWND) -> bool {
    state_of(overlay)
        .map(|p| is_suppressed(&(*p).label))
        .unwrap_or(false)
}

#[cfg(target_os = "windows")]
fn overlay_slot(label: &str) -> &'static std::sync::atomic::AtomicIsize {
    static MAIN: std::sync::OnceLock<std::sync::atomic::AtomicIsize> = std::sync::OnceLock::new();
    static ADMIN: std::sync::OnceLock<std::sync::atomic::AtomicIsize> = std::sync::OnceLock::new();
    match label {
        "admin" => ADMIN.get_or_init(|| std::sync::atomic::AtomicIsize::new(0)),
        _ => MAIN.get_or_init(|| std::sync::atomic::AtomicIsize::new(0)),
    }
}

#[cfg(target_os = "windows")]
fn theme_slot(label: &str) -> &'static std::sync::atomic::AtomicBool {
    static MAIN: std::sync::OnceLock<std::sync::atomic::AtomicBool> = std::sync::OnceLock::new();
    static ADMIN: std::sync::OnceLock<std::sync::atomic::AtomicBool> = std::sync::OnceLock::new();
    match label {
        "admin" => ADMIN.get_or_init(|| std::sync::atomic::AtomicBool::new(false)),
        _ => MAIN.get_or_init(|| std::sync::atomic::AtomicBool::new(false)),
    }
}

/// 该窗是否已被**网页侧显式上报过**深浅(前端 invoke `set_caption_button_theme`)。
///
/// 需要这一维的原因:`theme_is_dark_for_url` 只能按地址粗判,线上 `https://aizhs.top`
/// 恒判"浅顶栏";用户在应用内切暗色时粗判这一路**结构上看不到**。若每次页面加载
/// 都用粗判覆盖,上报的暗色会被冲掉(刷新即失效,实拍就是"暗色模式根本看不清")。
#[cfg(target_os = "windows")]
fn reported_slot(label: &str) -> &'static std::sync::atomic::AtomicBool {
    static MAIN: std::sync::OnceLock<std::sync::atomic::AtomicBool> = std::sync::OnceLock::new();
    static ADMIN: std::sync::OnceLock<std::sync::atomic::AtomicBool> = std::sync::OnceLock::new();
    match label {
        "admin" => ADMIN.get_or_init(|| std::sync::atomic::AtomicBool::new(false)),
        _ => MAIN.get_or_init(|| std::sync::atomic::AtomicBool::new(false)),
    }
}

/// 顶栏像素实测的深浅。它比网页上报更接近用户眼前的底色，尤其能纠正
/// “网页已切暗色但上报没送达 / 上报仍是上一轮浅色”的陈旧档。
#[cfg(target_os = "windows")]
fn sampled_theme_slot(label: &str) -> &'static std::sync::atomic::AtomicBool {
    static MAIN: std::sync::OnceLock<std::sync::atomic::AtomicBool> = std::sync::OnceLock::new();
    static ADMIN: std::sync::OnceLock<std::sync::atomic::AtomicBool> = std::sync::OnceLock::new();
    match label {
        "admin" => ADMIN.get_or_init(|| std::sync::atomic::AtomicBool::new(false)),
        _ => MAIN.get_or_init(|| std::sync::atomic::AtomicBool::new(false)),
    }
}

#[cfg(target_os = "windows")]
fn sampled_valid_slot(label: &str) -> &'static std::sync::atomic::AtomicBool {
    static MAIN: std::sync::OnceLock<std::sync::atomic::AtomicBool> = std::sync::OnceLock::new();
    static ADMIN: std::sync::OnceLock<std::sync::atomic::AtomicBool> = std::sync::OnceLock::new();
    match label {
        "admin" => ADMIN.get_or_init(|| std::sync::atomic::AtomicBool::new(false)),
        _ => MAIN.get_or_init(|| std::sync::atomic::AtomicBool::new(false)),
    }
}

#[cfg(target_os = "windows")]
fn persisted_write_slot(label: &str) -> &'static std::sync::atomic::AtomicI8 {
    static MAIN: std::sync::OnceLock<std::sync::atomic::AtomicI8> = std::sync::OnceLock::new();
    static ADMIN: std::sync::OnceLock<std::sync::atomic::AtomicI8> = std::sync::OnceLock::new();
    match label {
        "admin" => ADMIN.get_or_init(|| std::sync::atomic::AtomicI8::new(-1)),
        _ => MAIN.get_or_init(|| std::sync::atomic::AtomicI8::new(-1)),
    }
}

/// 上一次真实工作区的明暗档落盘：进程重启后、项目尚未启动时，离线页也能
/// 沿用用户熟悉的主题，而不是盲猜系统主题。
#[cfg(target_os = "windows")]
fn persisted_theme_path(label: &str) -> std::path::PathBuf {
    let base = std::env::var_os("APPDATA")
        .map(std::path::PathBuf::from)
        .unwrap_or_else(|| std::path::PathBuf::from("."));
    base.join(crate::app_identity::get())
        .join(format!("ui-theme-{label}.json"))
}

#[cfg(target_os = "windows")]
fn persist_theme(label: &str, dark: bool) {
    let path = persisted_theme_path(label);
    if let Some(parent) = path.parent() {
        let _ = std::fs::create_dir_all(parent);
    }
    let body = if dark {
        "{\"dark\":true}"
    } else {
        "{\"dark\":false}"
    };
    let _ = std::fs::write(path, body);
}

#[cfg(target_os = "windows")]
fn persisted_theme_is_dark(label: &str) -> Option<bool> {
    let text = std::fs::read_to_string(persisted_theme_path(label)).ok()?;
    if text.contains("\"dark\":true") {
        Some(true)
    } else if text.contains("\"dark\":false") {
        Some(false)
    } else {
        None
    }
}

#[cfg(target_os = "windows")]
fn persist_theme_if_changed(label: &str, dark: bool) {
    let value = dark as i8;
    let slot = persisted_write_slot(label);
    if slot.load(std::sync::atomic::Ordering::Relaxed) != value {
        slot.store(value, std::sync::atomic::Ordering::Relaxed);
        persist_theme(label, dark);
    }
}

/// 按加载 URL 判定顶栏深浅:壳自有页必须从 `?theme=` 取真实主题;
/// 线上 `/` 为浅色顶栏只是缺省,最终仍以网页上报 / 顶栏像素实测为准。
///
/// 离线页此前恒判深色(`#242424`);页面改成亮色后,这个粗判会让原生窗控
/// 继续画浅色底上的白字。现在离线页导航固定带 `?theme=light|dark`,
/// 只有旧地址不带主题时才回落到历史深色档。
#[cfg(target_os = "windows")]
pub fn theme_is_dark_for_url(url: &str) -> bool {
    let u = url.to_ascii_lowercase();
    if u.contains("offline.localhost") {
        if let Some((_, query)) = u.split_once('?') {
            for part in query.split('&') {
                if let Some(value) = part.strip_prefix("theme=") {
                    match value.trim() {
                        "light" => return false,
                        "dark" => return true,
                        _ => {}
                    }
                }
            }
        }
        return true;
    }
    u.starts_with("tauri://") || u.contains("tauri.localhost")
}

/// 网页最近一次显式上报的深浅;没上报过返回 `None`。
/// 离线页导航/带参重试要把工作区当前主题带过去,不能只按系统主题猜。
#[cfg(target_os = "windows")]
pub fn reported_theme_is_dark(label: &str) -> Option<bool> {
    if reported_slot(label).load(std::sync::atomic::Ordering::Relaxed) {
        Some(theme_slot(label).load(std::sync::atomic::Ordering::Relaxed))
    } else {
        None
    }
}

/// 最近一次顶栏像素实测的深浅;还没测到过返回 `None`。
///
/// 与 `reported_theme_is_dark` 分开:上报是网页“说的”,实测是窗口“长成的”。
/// 离线页必须优先用后者,否则旧上报（例如浅色首帧）会把暗色工作区带成白页。
#[cfg(target_os = "windows")]
pub fn sampled_theme_is_dark(label: &str) -> Option<bool> {
    if sampled_valid_slot(label).load(std::sync::atomic::Ordering::Relaxed) {
        Some(sampled_theme_slot(label).load(std::sync::atomic::Ordering::Relaxed))
    } else {
        // 冷启动时进程内还没有像素样本，但上一次工作区的档位已落盘；
        // 项目尚未启动就走离线页时，应以它为第一依据。
        persisted_theme_is_dark(label)
    }
}

/// 网页侧显式上报深浅(前端切主题时调用):记为"上报过"并重绘。
#[cfg(target_os = "windows")]
pub fn set_caption_theme(label: &str, dark_bg: bool) {
    theme_slot(label).store(dark_bg, std::sync::atomic::Ordering::Relaxed);
    reported_slot(label).store(true, std::sync::atomic::Ordering::Relaxed);
    // 显式上报是当前页面的事实，同步写进实测槽：离线页优先读实测槽，
    // 不能因为“上一轮还没采到像素”而回退到过期档。
    sampled_theme_slot(label).store(dark_bg, std::sync::atomic::Ordering::Relaxed);
    sampled_valid_slot(label).store(true, std::sync::atomic::Ordering::Relaxed);
    persisted_write_slot(label).store(dark_bg as i8, std::sync::atomic::Ordering::Relaxed);
    persist_theme(label, dark_bg);
    apply_theme_to_overlay(label, dark_bg, true);
}

/// 页面加载完成时的深浅判序。两条档位各有权威面,不能互相盖:
///  · **壳自有页**(离线兜底 / 占位页):页面里没人会上报,深底是页面本身的事实
///    ⇒ URL 判定权威,同时清掉 `reported`(回线上页后以新一轮上报为准);
///  · **线上页**:深浅由用户主题决定,URL 判不出来(恒同一域名)⇒ 以网页上报为准,
///    没上报过则留给绘制端的顶栏像素实测(见 `OverlayState::dark_now`)。
/// 此前这里是"每次 page_load 无条件按 URL 粗判覆盖",线上暗色被冲成浅档 ⇒
/// 原生侧把深字画在深底上。
#[cfg(target_os = "windows")]
pub fn apply_theme_on_page_load(label: &str, url: &str) {
    let reported = reported_slot(label).load(std::sync::atomic::Ordering::Relaxed);
    let dark = if theme_is_dark_for_url(url) {
        reported_slot(label).store(false, std::sync::atomic::Ordering::Relaxed);
        true
    } else if reported {
        theme_slot(label).load(std::sync::atomic::Ordering::Relaxed)
    } else {
        // 线上页且还没收到上报:这一档只当"实测取不到时"的兜底值(实测优先,见 dark_now)
        theme_slot(label).load(std::sync::atomic::Ordering::Relaxed)
    };
    theme_slot(label).store(dark, std::sync::atomic::Ordering::Relaxed);
    let from_report = reported_slot(label).load(std::sync::atomic::Ordering::Relaxed);
    apply_theme_to_overlay(label, dark, from_report);
}

#[cfg(target_os = "windows")]
fn apply_theme_to_overlay(label: &str, dark_bg: bool, reported: bool) {
    let raw = overlay_slot(label).load(std::sync::atomic::Ordering::Relaxed);
    if raw != 0 {
        let hwnd = HWND(raw as *mut core::ffi::c_void);
        unsafe {
            // wparam=深浅,lparam=是不是上报值:overlay 若建得比上报晚,
            // 这两个事实必须随消息一起带过去,不能只带一个。
            let _ = windows::Win32::UI::WindowsAndMessaging::PostMessageW(
                Some(hwnd),
                WM_THEME_CHANGED,
                WPARAM(dark_bg as usize),
                LPARAM(reported as isize),
            );
        }
    }
}

#[cfg(not(target_os = "windows"))]
pub fn theme_is_dark_for_url(_url: &str) -> bool {
    false
}

#[cfg(not(target_os = "windows"))]
pub fn reported_theme_is_dark(_label: &str) -> Option<bool> {
    None
}

#[cfg(not(target_os = "windows"))]
pub fn set_caption_theme(_label: &str, _dark_bg: bool) {}

#[cfg(not(target_os = "windows"))]
pub fn apply_theme_on_page_load(_label: &str, _url: &str) {}

/// GDI+ 进程级一次性初始化（任务栏未读角标复用同一份初始化，避免二次 GdiplusStartup）。
#[cfg(target_os = "windows")]
pub(crate) fn ensure_gdiplus() -> Result<(), String> {
    static TOKEN: std::sync::OnceLock<Result<usize, String>> = std::sync::OnceLock::new();
    TOKEN
        .get_or_init(|| unsafe {
            let mut token: usize = 0;
            let input = GdiplusStartupInput {
                GdiplusVersion: 1,
                DebugEventCallback: 0,
                SuppressBackgroundThread: BOOL(0),
                SuppressExternalCodecs: BOOL(0),
            };
            let status = GdiplusStartup(&mut token, &input, std::ptr::null_mut());
            if status == windows::Win32::Graphics::GdiPlus::Status(0) {
                Ok(token)
            } else {
                Err(format!("GdiplusStartup status={:?}", status))
            }
        })
        .as_ref()
        .map(|_| ())
        .map_err(|e| e.clone())
}

/// 注册宿主窗类(幂等)。
#[cfg(target_os = "windows")]
fn ensure_overlay_class() -> bool {
    static REGISTERED: std::sync::OnceLock<bool> = std::sync::OnceLock::new();
    *REGISTERED.get_or_init(|| unsafe {
        let module = GetModuleHandleW(None).unwrap_or(HMODULE::default());
        let cursor = LoadCursorW(None, IDC_ARROW).unwrap_or_default();
        let class = WNDCLASSW {
            style: windows::Win32::UI::WindowsAndMessaging::WNDCLASS_STYLES(
                windows::Win32::UI::WindowsAndMessaging::CS_HREDRAW.0
                    | windows::Win32::UI::WindowsAndMessaging::CS_VREDRAW.0,
            ),
            lpfnWndProc: Some(overlay_wnd_proc),
            hInstance: HINSTANCE(module.0),
            hCursor: cursor,
            lpszClassName: w!("IhuiCaptionOverlay"),
            ..Default::default()
        };
        let atom = RegisterClassW(&class);
        if atom == 0 {
            log::warn!("[window-chrome] RegisterClassW 失败: {:?}", windows::Win32::Foundation::WIN32_ERROR(0));
            false
        } else {
            true
        }
    })
}

/// 创建分层透明宿主窗(初始定位,由主窗 WM_SHOWWINDOW 显示)。
#[cfg(target_os = "windows")]
unsafe fn create_overlay(owner: HWND, dark_bg: bool, theme_reported: bool, label: String) -> Option<HWND> {
    if !ensure_overlay_class() {
        return None;
    }
    let m = metrics_for(owner);
    let ex = WINDOW_EX_STYLE(WS_EX_LAYERED.0 | WS_EX_TOOLWINDOW.0 | WS_EX_NOACTIVATE.0);
    let style = WINDOW_STYLE(WS_POPUP.0 | WS_CLIPSIBLINGS.0);
    let module = GetModuleHandleW(None).ok()?;
    let overlay = CreateWindowExW(
        ex,
        w!("IhuiCaptionOverlay"),
        w!(""),
        style,
        0,
        0,
        m.total_w,
        m.btn_h,
        Some(owner),
        None,
        Some(HINSTANCE(module.0)),
        None,
    )
    .map_err(|e| log::warn!("[window-chrome] CreateWindowExW 失败: {e}"))
    .ok()?;

    let state = Box::new(OverlayState {
        owner,
        label,
        btn_w: m.btn_w,
        btn_h: m.btn_h,
        gap: m.gap,
        total_w: m.total_w,
        hover: -1,
        pressed: -1,
        tracking: false,
        dark_bg,
        theme_reported,
        // 自证日志的三把节流闸:初值一律"没打过",第一帧必然报一次数。
        geom_logged: false,
        zoom_logged: false,
        dark_log_key: -1,
        // 首帧亮窗时不读屏幕像素(见字段说明);首帧 sync_overlay_initial 后打开。
        allow_sampling: false,
    });
    SetWindowLongPtrW(overlay, GWLP_USERDATA, Box::into_raw(state) as isize);
    // 还没收到网页上报 ⇒ 挂上实测节拍(上报一到在 WM_THEME_CHANGED 里当场摘表)。
    if !theme_reported {
        let _ = SetTimer(Some(overlay), THEME_PROBE_TIMER, THEME_PROBE_MS, None);
    }
    Some(overlay)
}

/// 宿主窗**客户区**在屏幕上的左缘 / 顶边 / 右缘(物理像素)。
///
/// 【为什么基准必须是客户区,而不是窗口矩形或显示器矩形(2026-10-26 实测订正)】
/// 原生三钮要对齐的是**网页视口**的右缘(顶栏 `pr-2` 从视口起算),而视口 == 客户区:
///  · 取 `GetWindowRect`:含 DWM 边框/投影,外缘比客户区更靠外,右缘多吃一截
///    ⇒ 实测 overlay 右缘距客户区右缘只剩 2 物理像素,而工作区卡片是 14(用户实拍
///    "关闭按钮容器的右侧跟工作区的右侧距屏幕右侧不一样");
///  · 取 `rcMonitor`(上一版专为最大化打的补丁):最大化时窗口 rect 确实溢出屏幕,
///    要绕开 rect,但拿显示器当基准在**还原态**又错回去,多屏/跨缩放边界再错一次。
/// 客户区一次覆盖三种形态(还原 / 最大化 / 跨屏),不必再按 `IsZoomed` 分支。
/// 任一 API 失败 ⇒ `None`:调用方保持原位,**不回落窗口矩形**(§0.3 取不到输入不得
/// 用另一套近似值冒判)。
#[cfg(target_os = "windows")]
unsafe fn client_bounds(owner: HWND) -> Option<(i32, i32, i32)> {
    let mut client = RECT::default();
    if GetClientRect(owner, &mut client).is_err() || client.right <= 0 {
        log::warn!("[window-chrome] sync_overlay GetClientRect 失败或宽度为 0");
        return None;
    }
    let mut origin = POINT { x: 0, y: 0 };
    // ClientToScreen 返回 BOOL(FALSE 才是失败;写成 .is_err() 直接编译不过,E0599 实测)。
    if !ClientToScreen(owner, &mut origin).as_bool() {
        log::warn!("[window-chrome] sync_overlay ClientToScreen 失败");
        return None;
    }
    Some((origin.x, origin.y, origin.x + client.right))
}

/// 重定位(必要时改尺寸)+ 重绘。
#[cfg(target_os = "windows")]
unsafe fn sync_overlay_initial(overlay: HWND) {
    // 首帧只定位+绘制,不做屏幕像素采样(窗口刚 ShowWindow,DWM 未合成时 GetPixel 会
    // 同步等到合成完成,冷启动实测 1.25s)。绘制完立即放开采样,交给定时器/交互正常重估。
    sync_overlay_inner(overlay, true, false);
    if let Some(p) = state_of(overlay) {
        (*p).allow_sampling = true;
    }
}

unsafe fn sync_overlay(overlay: HWND, resize: bool) {
    sync_overlay_inner(overlay, resize, true);
}

unsafe fn sync_overlay_inner(overlay: HWND, resize: bool, sample_theme: bool) {
    let state_ptr = GetWindowLongPtrW(overlay, GWLP_USERDATA) as *mut OverlayState;
    if state_ptr.is_null() {
        return;
    }
    let state = &mut *state_ptr;
    let owner = state.owner;
    let m = metrics_for(owner);
    state.btn_w = m.btn_w;
    state.btn_h = m.btn_h;
    state.gap = m.gap;
    state.total_w = m.total_w;

    let Some((_client_left, client_top, client_right)) = client_bounds(owner) else {
        return;
    };
    // 右避让恒定 = 顶栏 pr-2(8px)。**最大化不归零**:网页侧 padding 在最大化态
    // 依然存在,归零会让原生按钮比 HTML 多贴 8px(用户实拍"关闭按钮贴右侧程序的边")。
    let x = client_right - m.total_w - m.edge_gap;
    let y = client_top + m.top_offset;

    let flags = SWP_NOACTIVATE | SWP_NOZORDER;
    let flags = if resize {
        flags
    } else {
        flags | SWP_NOSIZE
    };
    let pos_result = SetWindowPos(
        overlay,
        None,
        x,
        y,
        if resize { m.total_w } else { 0 },
        if resize { m.btn_h } else { 0 },
        flags,
    );
    let _ = pos_result;
    // 自证(真机自己报数,内部节流):右缘对齐这类事不该只靠外部量 —— SetWindowPos 之后现取一次实际矩形。
    if sample_theme {
        state.note_chrome_state(overlay);
    }
    render_overlay(overlay);
}

#[cfg(target_os = "windows")]
unsafe fn state_of(hwnd: HWND) -> Option<*mut OverlayState> {
    let p = GetWindowLongPtrW(hwnd, GWLP_USERDATA) as *mut OverlayState;
    if p.is_null() { None } else { Some(p) }
}

#[cfg(target_os = "windows")]
unsafe fn render_overlay(overlay: HWND) {
    let Some(state_ptr) = state_of(overlay) else {
        return;
    };
    let state = &*state_ptr;
    let owner = state.owner;
    let m = metrics_for(owner);
    let w = m.total_w;
    let h = m.btn_h;
    if w <= 0 || h <= 0 {
        return;
    }

    let screen_dc = GetDC(None);
    let mem_dc = CreateCompatibleDC(Some(screen_dc));
    if mem_dc.is_invalid() {
        let _ = ReleaseDC(None, screen_dc);
        return;
    }

    // 32bpp 自顶向下 DIB。
    let mut bmi = BITMAPINFO::default();
    bmi.bmiHeader = BITMAPINFOHEADER {
        biSize: std::mem::size_of::<BITMAPINFOHEADER>() as u32,
        biWidth: w,
        biHeight: -h,
        biPlanes: 1,
        biBitCount: 32,
        biCompression: BI_RGB.0,
        ..Default::default()
    };
    let mut bits: *mut core::ffi::c_void = std::ptr::null_mut();
    let hbm: HBITMAP = match CreateDIBSection(
        Some(mem_dc),
        &bmi,
        DIB_RGB_COLORS,
        &mut bits,
        None,
        0,
    ) {
        Ok(b) => b,
        Err(_) => {
            let _ = DeleteDC(mem_dc);
            let _ = ReleaseDC(None, screen_dc);
            return;
        }
    };
    if bits.is_null() {
        let _ = DeleteObject(HGDIOBJ(hbm.0));
        let _ = DeleteDC(mem_dc);
        let _ = ReleaseDC(None, screen_dc);
        return;
    }
    let old_obj = SelectObject(mem_dc, HGDIOBJ(hbm.0));

    // GDI+ 画到同一块 PARGB 内存。
    let pixel_format_pargb: i32 = 0x0026_200A;
    let mut bitmap: *mut GpBitmap = std::ptr::null_mut();
    let mut graphics: *mut GpGraphics = std::ptr::null_mut();
    let mut family: *mut GpFontFamily = std::ptr::null_mut();
    let mut font: *mut GpFont = std::ptr::null_mut();
    let mut format: *mut GpStringFormat = std::ptr::null_mut();
    let mut brush: *mut GpSolidFill = std::ptr::null_mut();

    if gdi_ok(GdipCreateBitmapFromScan0(
        w,
        h,
        w * 4,
        pixel_format_pargb,
        Some(bits as *const u8),
        &mut bitmap,
    )) {
        if gdi_ok(GdipGetImageGraphicsContext(bitmap as *mut GpImage, &mut graphics)) {
            let _ = GdipSetTextRenderingHint(graphics, TextRenderingHintAntiAliasGridFit);
            let _ = GdipGraphicsClear(graphics, 0); // 全透明

            if gdi_ok(GdipCreateFontFamilyFromName(
                w!("Segoe Fluent Icons"),
                std::ptr::null_mut(),
                &mut family,
            )) && gdi_ok(GdipCreateFont(family, m.glyph_px as f32, 0, UnitPixel, &mut font))
                && gdi_ok(GdipCreateStringFormat(0, 0, &mut format))
            {
                let _ = GdipSetStringFormatAlign(format, StringAlignmentCenter);
                let _ = GdipSetStringFormatLineAlign(format, StringAlignmentCenter);
            }

            let active = GetForegroundWindow() == owner;
            let maximized = IsZoomed(owner).as_bool();
            // 配色档与判定在**循环外**取一次:深浅判定要不要读屏幕像素,不该按按钮数重复采样。
            // 自证日志(几何/深浅来源)不在这里打 —— 那需要可变借用,统一交 `note_chrome_state`。
            let (p, _pick) = state.palette(screen_dc, overlay);

            for i in 0..3i32 {
                // 钮间留 gap(HTML gap-0.5 = 2px),三钮 + 两道缝 = 容器总宽 112。
                let x = i * (m.btn_w + m.gap);
                let is_close = i == 2;
                let hovered = state.hover == i;
                let pressed = state.pressed == i;

                // 背景态。注意:UpdateLayeredWindow 下全透明像素会被
                // WindowFromPoint 视为穿透(点击落到下方网页),所以每个按钮
                // 矩形必须至少有 1/255 alpha 保证整块 36×36 都可命中;
                // 1/255 肉眼不可见。四角超出圆角的部分由下方圆角遮罩统一压到
                // 1/255(既保住命中,又不画出直角)。
                // 取值一律来自 `p`(深浅两档成对住在 Palette,见其头注与 `dark_now` 的三档取数次序)。
                let bg = if is_close && (hovered || pressed) {
                    if pressed {
                        p.close_pressed
                    } else {
                        p.close_hover
                    }
                } else if pressed {
                    p.pressed
                } else if hovered {
                    p.hover
                } else {
                    p.hit_invisible
                };
                let mut bg_brush: *mut GpSolidFill = std::ptr::null_mut();
                if gdi_ok(GdipCreateSolidFill(bg, &mut bg_brush)) {
                    let _ = GdipFillRectangle(
                        graphics,
                        bg_brush as *mut GpBrush,
                        x as f32,
                        0.0,
                        m.btn_w as f32,
                        m.btn_h as f32,
                    );
                    let _ = GdipDeleteBrush(bg_brush as *mut GpBrush);
                }

                // 字形。
                let glyph = match i {
                    0 => GLYPH_MINIMIZE,
                    1 if maximized => GLYPH_RESTORE,
                    1 => GLYPH_MAXIMIZE,
                    _ => GLYPH_CLOSE,
                };
                let glyph_color = if is_close && (hovered || pressed) {
                    p.glyph_on_accent
                } else if active {
                    p.glyph_active
                } else {
                    p.glyph_inactive
                };
                if !font.is_null()
                    && !format.is_null()
                    && gdi_ok(GdipCreateSolidFill(glyph_color, &mut brush))
                {
                    let mut buf = [glyph, 0];
                    let text = PCWSTR(buf.as_mut_ptr());
                    // Y 加光学微调:让 Segoe Fluent Icons 的 ink 中心落在 36px 盒
                    // 的几何中心(y=18),与 HTML 14px 图标中心逐像素重合。
                    let rect = RectF {
                        X: x as f32,
                        Y: m.glyph_nudge_y,
                        Width: m.btn_w as f32,
                        Height: m.btn_h as f32,
                    };
                    let _ = GdipDrawString(graphics, text, -1, font, &rect, format, brush as *mut GpBrush);
                    let _ = GdipDeleteBrush(brush as *mut GpBrush);
                    brush = std::ptr::null_mut();
                }
            }
        }
    }

    if !graphics.is_null() {
        let _ = GdipDeleteGraphics(graphics);
    }
    if !bitmap.is_null() {
        let _ = GdipDisposeImage(bitmap as *mut GpImage);
    }
    if !format.is_null() {
        let _ = GdipDeleteStringFormat(format);
    }
    if !font.is_null() {
        let _ = GdipDeleteFont(font);
    }
    if !family.is_null() {
        let _ = GdipDeleteFontFamily(family);
    }

    // 圆角遮罩 + 预乘 alpha。
    // ① 圆角(2026-10-26 立):设计要求 `rounded-md` = 6px 圆角,GDI+ 这里用的是
    //    `GdipFillRectangle`(直角),故在提交前对像素做圆角裁剪 —— 四角落在
    //    「圆心到像素距离 > r」的像素按覆盖率衰减 alpha(0.5px 外扩做抗锯齿),
    //    视觉与 CSS border-radius 一致。遮罩按**每个按钮自己的盒子**算,不动钮间
    //    缝隙(gap 属于相邻按钮的命中区,不参与圆角)。
    // ② 命中兜底:任何像素 alpha 至少 1/255。UpdateLayeredWindow 下 alpha=0 会被
    //    WindowFromPoint 判为穿透,四角/缝隙若归零,点击会漏到下方网页。
    // ③ 预乘(实测 2026-10-18):GDI+ 对外部 scan0 的 PARGB 位图**不做**预乘
    //    (低 alpha 白色仍写 RGB=255,A=1);UpdateLayeredWindow(AC_SRC_ALPHA)
    //    按预乘值合成,会把它当不透明白块。黑色因为预乘后仍是 0 掩盖了这个问题。
    //    提交前统一把 BGRA 逐像素预乘,保证深浅两套配色都正确。
    {
        let total = (w * h) as usize;
        let base = bits as *mut u8;
        let premul = |c: u8, a: u8| ((c as u32 * a as u32 + 127) / 255) as u8;
        let bw = m.btn_w;
        let bh = m.btn_h;
        let stride = m.btn_w + m.gap;
        let r = m.radius as f32;
        // 盒内右/下边缘的最后一个像素坐标(圆角圆心所在)
        let max_x = (bw - 1) as f32 - r;
        let max_y = (bh - 1) as f32 - r;
        for n in 0..total {
            let px = (n as i32) % w;
            let py = (n as i32) / w;
            let p = base.add(n * 4);
            let mut a = *p.add(3) as f32;

            // 定位到所属按钮的局部坐标(缝隙列归左边按钮,与 hit_test 同口径)。
            let idx = (px / stride).min(2);
            let lx = (px - idx * stride) as f32;
            if lx < bw as f32 && py < bh {
                let fx = lx;
                let fy = py as f32;
                let dx = if fx < r {
                    r - fx
                } else if fx > max_x {
                    fx - max_x
                } else {
                    0.0
                };
                let dy = if fy < r {
                    r - fy
                } else if fy > max_y {
                    fy - max_y
                } else {
                    0.0
                };
                if dx > 0.0 && dy > 0.0 {
                    // 覆盖率:圆心距离在 r 处为 1,r+0.5 处为 0。
                    let dist = (dx * dx + dy * dy).sqrt();
                    let cov = (r + 0.5 - dist).clamp(0.0, 1.0);
                    a *= cov;
                }
            }

            let a: u8 = if a < 1.0 { 1 } else { a.round() as u8 };
            *p = premul(*p, a);
            *p.add(1) = premul(*p.add(1), a);
            *p.add(2) = premul(*p.add(2), a);
            *p.add(3) = a;
        }
    }

    // 提交分层窗。注意:UpdateLayeredWindow 的 pptDst/psize 非空时会**重设**
    // 窗口位置与尺寸(每次渲染都重置),所以这里必须读 SetWindowPos 之后的
    // 真实窗口矩形回传,而不是写死 (0,0)。
    let mut win_rect = RECT::default();
    let _ = GetWindowRect(overlay, &mut win_rect);
    let dst = POINT {
        x: win_rect.left,
        y: win_rect.top,
    };
    let size = SIZE { cx: w, cy: h };
    let src = POINT { x: 0, y: 0 };
    let blend = BLENDFUNCTION {
        BlendOp: AC_SRC_OVER as u8,
        BlendFlags: 0,
        SourceConstantAlpha: 255,
        AlphaFormat: AC_SRC_ALPHA as u8,
    };
    let upd = UpdateLayeredWindow(
        overlay,
        Some(screen_dc),
        Some(&dst as *const POINT),
        Some(&size as *const SIZE),
        Some(mem_dc),
        Some(&src as *const POINT),
        COLORREF(0),
        Some(&blend as *const BLENDFUNCTION),
        ULW_ALPHA,
    );

    // 2026-10-26 诊断:自绘链路每一步的实测返回值。沙箱/合成器环境下曾出现
    // 「窗口在位、内存参数全对、屏幕却一个像素都没有」—— 只有把 font/format/
    // UpdateLayeredWindow 的成败打出来,才能分清是"没画"还是"画了没提交"。
    log::debug!(
        "[window-chrome] render w={w} h={h} btn={}x{} gap={} radius={} glyph={} font_ok={} format_ok={} upd_ok={}",
        m.btn_w,
        m.btn_h,
        m.gap,
        m.radius,
        m.glyph_px,
        !font.is_null(),
        !format.is_null(),
        upd.is_ok()
    );

    let _ = SelectObject(mem_dc, old_obj);
    let _ = DeleteObject(HGDIOBJ(hbm.0));
    let _ = DeleteDC(mem_dc);
    let _ = ReleaseDC(None, screen_dc);
}

/// 主窗口 subclass:同步宿主的位置、显隐、激活态、DPI。
#[cfg(target_os = "windows")]
unsafe extern "system" fn owner_subclass_proc(
    hwnd: HWND,
    msg: u32,
    wparam: WPARAM,
    lparam: LPARAM,
    _id: usize,
    ref_data: usize,
) -> LRESULT {
    let result = DefSubclassProc(hwnd, msg, wparam, lparam);
    if ref_data != 0 {
        let overlay = HWND(ref_data as *mut core::ffi::c_void);
        match msg {
            WM_WINDOWPOSCHANGED => {
                // 2026-12-30:最小化/隐藏时 owner 被移到屏外,overlay 必须跟着藏起来;
                // 否则它保持 WS_VISIBLE 悬在屏外,-32000 坐标的"幽灵窗"在恢复时和宿主
                // 不同步。显示回到前台由 WM_SHOWWINDOW / refresh_on_maximize_toggle 补亮。
                if IsIconic(hwnd).as_bool() || !IsWindowVisible(hwnd).as_bool() {
                    if IsWindowVisible(overlay).as_bool() {
                        let _ = ShowWindow(overlay, SW_HIDE);
                    }
                } else {
                    sync_overlay(overlay, false);
                }
            }
            WM_ACTIVATE => render_overlay(overlay),
            WM_DPICHANGED => {
                if IsWindowVisible(hwnd).as_bool() && !IsIconic(hwnd).as_bool() {
                    sync_overlay(overlay, true);
                }
            }
            WM_SHOWWINDOW => {
                // WM_SHOWWINDOW 是"即将显示"通知,此刻 IsWindowVisible(hwnd) 仍可能为
                // false;不能再拿它当条件,否则恢复显示时反而把 overlay 藏掉(从托盘/
                // 隐藏恢复后顶栏三钮消失)。只认 wparam 显示意图 + 非最小化。
                // 2026-12-31:模态/全屏遮罩压住顶栏期间(suppressed)不许补亮,保持隐藏。
                if wparam.0 != 0 && !IsIconic(hwnd).as_bool() && !overlay_is_suppressed(overlay) {
                    let _ = ShowWindow(overlay, SW_SHOWNOACTIVATE);
                    sync_overlay(overlay, true);
                } else {
                    let _ = ShowWindow(overlay, SW_HIDE);
                }
            }
            _ => {}
        }
    }
    result
}

#[cfg(target_os = "windows")]
unsafe fn hit_test(state: &OverlayState, x: i32, y: i32) -> i32 {
    if y < 0 || y >= state.btn_h || x < 0 || x >= state.total_w {
        return -1;
    }
    // 三钮之间有 gap(2px)。缝隙列归左边按钮:整块 caption 区都可点,
    // 与 Windows 原生标题栏"整条可点"的语义一致(点缝不会漏到网页)。
    let i = x / (state.btn_w + state.gap);
    if (0..3).contains(&i) {
        i
    } else {
        -1
    }
}

#[cfg(target_os = "windows")]
unsafe fn request_hover_tracking(hwnd: HWND, state: &mut OverlayState) {
    if state.tracking {
        return;
    }
    let mut tme = TRACKMOUSEEVENT {
        cbSize: std::mem::size_of::<TRACKMOUSEEVENT>() as u32,
        dwFlags: TME_LEAVE,
        hwndTrack: hwnd,
        dwHoverTime: 0,
    };
    if TrackMouseEvent(&mut tme).is_ok() {
        state.tracking = true;
    }
}

#[cfg(target_os = "windows")]
pub(crate) unsafe fn invoke_button(owner: HWND, index: i32) {
    match index {
        0 => {
            let _ = SendMessageW(
                owner,
                WM_SYSCOMMAND,
                Some(WPARAM(SC_MINIMIZE as usize)),
                Some(LPARAM(0)),
            );
        }
        1 => {
            let cmd = if IsZoomed(owner).as_bool() {
                SC_RESTORE
            } else {
                SC_MAXIMIZE
            };
            let _ = SendMessageW(
                owner,
                WM_SYSCOMMAND,
                Some(WPARAM(cmd as usize)),
                Some(LPARAM(0)),
            );
        }
        2 => {
            // 2027-01-01 李总实报关闭按钮点不动/卡顿：这里以前先同步调
            // SetForegroundWindow(owner) 再 PostMessage(WM_CLOSE)。主窗在其他应用后面时，
            // 跨进程 SetForegroundWindow 会受前台锁影响阻塞数百毫秒甚至数秒，导致
            // WM_CLOSE 迟迟发不出去、用户以为关闭按钮吞了。关闭隐藏到托盘根本不需要抢前台，
            // 直接投递 WM_CLOSE，让 tao 的 CloseRequested 拦截立即执行。
            let _ = windows::Win32::UI::WindowsAndMessaging::PostMessageW(
                Some(owner),
                WM_CLOSE,
                WPARAM(0),
                LPARAM(0),
            );
        }
        _ => {}
    }
}

/// 宿主窗消息处理:仅负责 hover/按下/点击绘制与命中。
#[cfg(target_os = "windows")]
unsafe extern "system" fn overlay_wnd_proc(
    hwnd: HWND,
    msg: u32,
    wparam: WPARAM,
    lparam: LPARAM,
) -> LRESULT {
    let Some(state_ptr) = state_of(hwnd) else {
        return DefWindowProcW(hwnd, msg, wparam, lparam);
    };
    let state = &mut *state_ptr;

    match msg {
        WM_MOUSEMOVE => {
            let x = (lparam.0 & 0xFFFF) as i16 as i32;
            let y = ((lparam.0 >> 16) & 0xFFFF) as i16 as i32;
            let idx = hit_test(state, x, y);
            request_hover_tracking(hwnd, state);
            if idx != state.hover {
                state.hover = idx;
                render_overlay(hwnd);
            }
            return LRESULT(0);
        }
        WM_LBUTTONDOWN => {
            let x = (lparam.0 & 0xFFFF) as i16 as i32;
            let y = ((lparam.0 >> 16) & 0xFFFF) as i16 as i32;
            let idx = hit_test(state, x, y);
            if idx >= 0 {
                // 不再在鼠标按下时同步 SetForegroundWindow：焦点在别的应用时该调用可能
                // 阻塞数百毫秒~数秒；直接 SetCapture 记录按下态，抬起即执行按钮动作。
                let _ = SetCapture(hwnd);
                state.pressed = idx;
                render_overlay(hwnd);
            }
            return LRESULT(0);
        }
        WM_LBUTTONUP => {
            let x = (lparam.0 & 0xFFFF) as i16 as i32;
            let y = ((lparam.0 >> 16) & 0xFFFF) as i16 as i32;
            let idx = hit_test(state, x, y);
            let fired = state.pressed;
            if state.pressed >= 0 {
                let _ = ReleaseCapture();
                state.pressed = -1;
            }
            if fired >= 0 && idx == fired {
                state.hover = -1;
                invoke_button(state.owner, fired);
            }
            render_overlay(hwnd);
            return LRESULT(0);
        }
        WM_MOUSELEAVE => {
            state.tracking = false;
            state.hover = -1;
            state.pressed = -1;
            render_overlay(hwnd);
            return LRESULT(0);
        }
        WM_CAPTURECHANGED => {
            state.pressed = -1;
            render_overlay(hwnd);
            return LRESULT(0);
        }
        WM_THEME_CHANGED => {
            state.dark_bg = wparam.0 != 0;
            state.theme_reported = lparam.0 != 0;
            // 上报到位 ⇒ 摘掉实测定时器(绝不留一张没人消费的表);
            // 退回"未上报"(切回壳自有页时 reported 被清)⇒ 重新挂上。
            if state.theme_reported {
                let _ = KillTimer(Some(hwnd), THEME_PROBE_TIMER);
            } else {
                let _ = SetTimer(Some(hwnd), THEME_PROBE_TIMER, THEME_PROBE_MS, None);
            }
            state.hover = -1;
            state.pressed = -1;
            render_overlay(hwnd);
            return LRESULT(0);
        }
        WM_TIMER => {
            // 只认自己那张表,别的计时器原样交回 DefWindowProc。
            if wparam.0 == THEME_PROBE_TIMER {
                if state.theme_reported {
                    let _ = KillTimer(Some(hwnd), THEME_PROBE_TIMER);
                } else {
                    // 重绘即重采样:深浅取数住在 `OverlayState::dark_now`,这里不另算一份。
                    render_overlay(hwnd);
                }
                return LRESULT(0);
            }
        }
        WM_SETCURSOR => {
            // 鼠标在按钮区域保持箭头(默认即箭头)。
            return DefWindowProcW(hwnd, msg, wparam, lparam);
        }
        WM_DESTROY => {
            let _ = SetWindowLongPtrW(hwnd, GWLP_USERDATA, 0);
            drop(Box::from_raw(state_ptr));
            return LRESULT(0);
        }
        _ => {}
    }
    DefWindowProcW(hwnd, msg, wparam, lparam)
}

#[cfg(not(target_os = "windows"))]
pub fn enable_native_caption_buttons<W>(_window: &W) {
    // macOS: tauri.conf titleBarStyle:Overlay 原生支持;Linux: 无对应 API。
}

#[cfg(not(target_os = "windows"))]
pub fn refresh_native_caption_buttons<W>(_window: &W) {}

#[cfg(not(target_os = "windows"))]
pub fn refresh_on_maximize_toggle<W>(_window: &W) {}

/// 深浅判定与配色档的单测(2026-10-26 立)。
///
/// 为什么在这儿测而不是在外面截图测:沙箱/自动化里 GetPixel 与屏幕合成本就不可信
/// (本文件头注记过"窗口在位、参数全对、屏幕一个像素都没有"那一型),而"三态判定"
/// 与"两档成对"是**纯数值**问题——拆成 `classify_topbar_luminances` 后任何机器都能判;
/// 真机上的观感则由 `note_chrome_state` 的自证日志留数。两边合起来才算证完。
#[cfg(all(test, target_os = "windows"))]
mod theme_classify_tests {
    use super::*;

    /// 1. 暗档顶栏(`dark:bg-shell-panel` = hsl(220 12% 5%) ≈ 亮度 13)必须判深。
    #[test]
    fn dark_topbar_is_judged_dark() {
        let got = classify_topbar_luminances(vec![13, 13, 13, 13, 13]);
        assert_eq!(got, Some((true, 13)), "暗档顶栏必须判成深底,实际 {got:?}");
    }

    /// 2. 亮档顶栏(#fff = 255)必须判浅。
    #[test]
    fn light_topbar_is_judged_light() {
        let got = classify_topbar_luminances(vec![255, 255, 255]);
        assert_eq!(got, Some((false, 255)), "亮档顶栏必须判成浅底,实际 {got:?}");
    }

    /// 3. 阳性对照:图标笔画(少数极暗点)不得翻转判定 ——
    ///    这正是"用中位数不用均值"的全部价值:均值会被拖过阈值,中位数不会。
    #[test]
    fn icon_strokes_do_not_flip_the_call() {
        // 5 个白底点 + 3 笔深色图标笔画:均值 = 123(会被误判成"不判"甚至深),中位数 = 244
        let lums = vec![244u64, 250, 248, 252, 246, 18, 22, 30];
        let got = classify_topbar_luminances(lums.clone());
        assert_eq!(got.map(|x| x.0), Some(false), "白底被笔画翻成深档: {got:?}");
        let mean = lums.iter().sum::<u64>() / lums.len() as u64;
        assert!(
            mean < BAND_LIGHT_LUMINANCE,
            "夹具必须真的让均值落进模糊带(否则本例没在防什么):mean={mean}"
        );
    }

    /// 4. 深底同理:几笔浅色像素不得把暗档翻成浅档。
    #[test]
    fn light_strokes_do_not_flip_dark() {
        let got = classify_topbar_luminances(vec![12u64, 13, 13, 20, 13, 230, 240, 250]);
        assert_eq!(got.map(|x| x.0), Some(true), "暗档被浅色笔画翻成浅档: {got:?}");
    }

    /// 5. 模糊带(半深、渐变、图标密集)一律**不判** —— 判不准时沿用上一档,
    ///    不画出一个"看不清"的档(§0.3:取不到输入不得冒判)。
    #[test]
    fn ambiguous_band_is_not_judged() {
        for v in [BAND_DARK_LUMINANCE, 120, BAND_LIGHT_LUMINANCE] {
            assert_eq!(
                classify_topbar_luminances(vec![v, v, v]),
                None,
                "亮度 {v} 落在模糊带内必须不判"
            );
        }
    }

    /// 6. 空样本 ⇒ 不判(采样全失败时不得给结论)。
    #[test]
    fn empty_samples_are_not_judged() {
        assert_eq!(classify_topbar_luminances(vec![]), None);
    }

    /// 7. 带外沿必须真的在带外:深/浅两档的可用区间非空,
    ///    且边界值本身归"不判"(阈值写成 <= / >= 就是回归)。
    #[test]
    fn band_edges_are_exclusive() {
        assert_eq!(
            classify_topbar_luminances(vec![BAND_DARK_LUMINANCE - 1]).map(|x| x.0),
            Some(true)
        );
        assert_eq!(
            classify_topbar_luminances(vec![BAND_LIGHT_LUMINANCE + 1]).map(|x| x.0),
            Some(false)
        );
    }

    /// 8. 配色必须**成对**存在且浅深互异:缺一档 = 那个主题没有配色(本票的原始缺陷),
    ///    同值 = 两档其实是同一张脸(用户仍然"看不清")。
    #[test]
    fn palette_pairs_are_distinct_per_role() {
        let l = Palette::light();
        let d = Palette::dark();
        assert_ne!(l.hover, d.hover, "浅深 hover 同值 ⇒ 暗档等于没适配");
        assert_ne!(l.pressed, d.pressed, "浅深 press 同值 ⇒ 暗档等于没适配");
        assert_ne!(l.glyph_active, d.glyph_active, "浅深字形同值 ⇒ 暗档等于没适配");
        assert_ne!(l.glyph_inactive, d.glyph_inactive);
        assert_ne!(l.hit_invisible, d.hit_invisible);
        // close 档网页侧不分深浅(red-600 / red-700),两档必须**同值**(异值就是又漂出第二套规格)
        assert_eq!(l.close_hover, d.close_hover);
        assert_eq!(l.close_pressed, d.close_pressed);
        assert_eq!(l.glyph_on_accent, d.glyph_on_accent);
    }

    /// 9. 暗档 hover 必须真的比暗档底色亮、但又不是纯白块
    ///    (旧实现半透明白叠深底只有 #2E2E2E,肉眼看不出 hover;
    ///     而 GDI+ 不预乘那一型又曾整块发白 —— 两头都不许踩)。
    #[test]
    fn dark_hover_is_visible_but_not_a_white_block() {
        let d = Palette::dark();
        let hover_r = (d.hover & 0xFF) as u8;
        assert!(hover_r > 0x2F, "暗档 hover 太暗就等于没 hover:{:#X}", d.hover);
        assert!(hover_r < 0x80, "暗档 hover 过亮会盖住网页顶栏:{:#X}", d.hover);
        assert_eq!(d.hover, 0xFF_3D_3D_3D_u32, "暗档 hover 必须等于网页 --color-accent 暗档实值");
    }

    /// 浅档 hover 同一条:等于网页 `--color-accent` 亮档 #E0E0E0,且字形色不撞 hover 底色。
    #[test]
    fn light_hover_matches_web_token() {
        let l = Palette::light();
        assert_eq!(l.hover, 0xFF_E0E0E0_u32);
        assert_ne!(l.glyph_active, l.hover, "字形色不得等于 hover 底色");
    }
}

/// 注入网页侧 CSS:隐藏 HTML 窗控按钮(与原生按钮重叠)。
///
/// 在 on_page_load Finished 时 eval 执行(仅当 Rust 侧确认原生按钮已启用)。
/// 用 `visibility:hidden` 而非 `display:none`:容器保留占位,标签栏/搜索框不会
/// 滑到原生按钮下方被盖住。min-width = **112px**,与 HTML 容器自身设计宽度逐字
/// 等值(36×3 + gap-0.5×2 = 112,2026-10-26 订正:此前写 138 是旧原生 46×3 口径,
/// 比 HTML 容器宽 26px,会在顶栏右侧凭空多留一截空白);原生宿主按 DPI 缩放,
/// CSS 侧恒为 112。pointer-events:none 双保险。
/// 每次导航都重注(幂等,靠 __ihuiHtmlControlsHidden 去重)。
pub const HIDE_HTML_WINDOW_CONTROLS_JS: &str = r#"
(function(){
  try {
    if (window.__ihuiHtmlControlsHidden) return;
    var s = document.createElement('style');
    s.textContent = '[data-window-controls]{visibility:hidden !important;min-width:112px !important;pointer-events:none !important;}';
    document.head.appendChild(s);
    window.__ihuiHtmlControlsHidden = true;
  } catch(e) {}
})();
"#;
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
