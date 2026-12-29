// © 2026 IHUI AI (智汇AI) · 原生桌面壁纸宿主（WebView2，无任何浏览器 UI）v2 双模式
// 原理：WinForms 无边框窗口承载 WebView2，SetParent 到 Explorer 的 SHELLDLL_DefView（桌面图标层），
//       铺满工作区（避让任务栏）、真实接收鼠标键盘、Win+D 后依然显示。
//       无标题栏、无地址栏、无任何浏览器元素 —— 页面内容直接从 0 像素开始。
//
// 两种模式（2026-12-13 立，权限隔离）：
//   admin 模式（默认）：加载监控大屏 /admin/monitor/panels?view=wallboard，读取同目录 .admin-token（10 年 JWT），
//                      注入 auth_token cookie + localStorage 登录快照，数据目录 wv2，CDP 9224。
//                      由系统服务自动装配（ensure-wallpaper.ps1 + session-boot.ps1），仅 admin 电脑。
//   user  模式（--user）：加载首页 https://www.aizhs.top/，**不注入任何令牌**，用户在页面里登录
//                      自己的账号，数据目录 wv2-user，CDP 9225，日志前缀 [wv2-user]。
//                      由桌面端设置「首页常驻桌面」一键开关调用（普通用户自助功能）。
//
// 用法：
//   WallWebViewer.exe                          admin 守护运行（桌面内嵌，可交互）
//   WallWebViewer.exe --user                   普通用户首页壁纸
//   WallWebViewer.exe --url=<url>              覆盖加载地址（两种模式通用）
//   WallWebViewer.exe --install-autostart      写登录自启快捷方式（按模式命名）
//   WallWebViewer.exe --remove-autostart       删登录自启快捷方式
//   WallWebViewer.exe --toggle / --stop        切换 / 恢复桌面原状并退出（桌面模式下 --toggle 回到大屏壁纸）
//   WallWebViewer.exe --taskbar-black|--restore 任务栏纯黑/恢复
// 日志：%LOCALAPPDATA%\IHUIWallpaper\host.log（[wv2] / [wv2-user]）
// 运行标记：%LOCALAPPDATA%\IHUIWallpaper\mode.txt（admin/user，正常退出即删）

using System;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.IO;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace IHUIWallpaper
{
    /// <summary>运行配置：admin（监控大屏）/ user（首页壁纸）两套完全隔离的参数。</summary>
    internal static class Cfg
    {
        internal static bool UserMode;
        internal static string Url = "https://www.aizhs.top/admin/monitor/panels?view=wallboard&wallpaper=1";
        internal static string LogPrefix = "[wv2]";
        internal static string DataDirName = "wv2";
        internal static int CdpPort = 9224;
        internal static string MutexName = @"Local\IHUI.Wallboard.WebView2.Host";
        internal static string ToggleEventName = @"Local\IHUI.Wallboard.WebView2.Toggle";
        internal static string StopEventName = @"Local\IHUI.Wallboard.WebView2.Stop";
        internal static string SwitchEventName = @"Local\IHUI.Wallboard.WebView2.Switch";
        internal static string AutostartLnkName = "IHUI 数据大屏壁纸.lnk";
        internal static bool InjectToken = true;

        internal static void ApplyUser()
        {
            UserMode = true;
            Url = "https://www.aizhs.top/";
            LogPrefix = "[wv2-user]";
            DataDirName = "wv2-user";
            CdpPort = 9225;
            MutexName = @"Local\IHUI.Wallboard.WebView2.Host.User";
            ToggleEventName = @"Local\IHUI.Wallboard.WebView2.Toggle.User";
            StopEventName = @"Local\IHUI.Wallboard.WebView2.Stop.User";
            SwitchEventName = @"Local\IHUI.Wallboard.WebView2.Switch.User";
            AutostartLnkName = "IHUI 桌面首页壁纸.lnk";
            InjectToken = false;
        }

        internal static string ModeName { get { return UserMode ? "user" : "admin"; } }
    }

    internal static class Program
    {
        internal static readonly string LogDir = Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "IHUIWallpaper");
        internal static readonly string LogPath = Path.Combine(LogDir, "host.log");
        internal static readonly string ModeFile = Path.Combine(LogDir, "mode.txt");
        internal static readonly string DataDir = Path.Combine(LogDir, Cfg.DataDirName);
        internal static readonly string TokenPath = Path.Combine(
            AppDomain.CurrentDomain.BaseDirectory, ".admin-token");

        [DllImport("user32.dll")] private static extern bool SetProcessDPIAware();
        [DllImport("user32.dll")] private static extern bool SetProcessDpiAwarenessContext(IntPtr value);
        [DllImport("user32.dll")] private static extern bool SystemParametersInfo(uint uiAction, uint uiParam, out RECT pvParam, uint fWinIni);
        [StructLayout(LayoutKind.Sequential)] internal struct RECT { public int Left, Top, Right, Bottom; }
        private const int SPI_GETWORKAREA = 0x0030;

        internal static RECT WorkArea()
        {
            RECT r;
            SystemParametersInfo(SPI_GETWORKAREA, 0, out r, 0);
            return r;
        }

        [STAThread]
        private static void Main(string[] args)
        {
            try { SetProcessDpiAwarenessContext(new IntPtr(-4)); }
            catch (Exception) { try { SetProcessDPIAware(); } catch (Exception) { } }

            bool userMode = false;
            bool installAutostart = false;
            bool removeAutostart = false;
            string url = null;
            string cmd = "";
            foreach (string raw in args)
            {
                string a = (raw ?? "").Trim();
                string lower = a.ToLowerInvariant();
                if (lower == "--user") { userMode = true; continue; }
                if (lower == "--install-autostart") { installAutostart = true; continue; }
                if (lower == "--remove-autostart") { removeAutostart = true; continue; }
                if (lower.StartsWith("--url=")) { url = a.Substring(6).Trim(); continue; }
                if (lower.StartsWith("--") && cmd.Length == 0) { cmd = lower; }
            }
            if (userMode) Cfg.ApplyUser();
            if (!string.IsNullOrEmpty(url)) Cfg.Url = url;

            if (installAutostart) { Autostart.Install(); return; }
            if (removeAutostart) { Autostart.Remove(); return; }

            if (cmd == "--toggle") { SetEventIfExists(Cfg.ToggleEventName); return; }
            if (cmd == "--switch-view") { SetEventIfExists(Cfg.SwitchEventName); return; }
            if (cmd == "--stop")
            {
                // 停止两种模式的宿主（谁在跑就停谁），并清掉运行标记
                SetEventIfExists(Cfg.StopEventName);
                SetEventIfExists(@"Local\IHUI.Wallboard.WebView2.Stop");
                return;
            }
            if (cmd == "--taskbar-black") { TaskbarBlack.ApplyBlack(); return; }
            if (cmd == "--taskbar-restore") { TaskbarBlack.Restore(); return; }

            bool createdNew;
            using (var mutex = new Mutex(true, Cfg.MutexName, out createdNew))
            {
                if (!createdNew)
                {
                    // 单实例互斥：进程自重启或登录时计划任务+启动项同时拉起会有短暂交接，
                    // 最多等 5 秒接管（旧进程退出即获锁继续跑），等不到才认为已有实例在跑。
                    bool acquired = false;
                    for (int i = 0; i < 20 && !acquired; i++) acquired = mutex.WaitOne(250);
                    if (!acquired) { Log("another " + Cfg.ModeName + " host is running; exit"); return; }
                }
                RunHost();
            }
        }

        private static void SetEventIfExists(string name)
        {
            try
            {
                using (var ev = EventWaitHandle.OpenExisting(name)) { ev.Set(); }
            }
            catch (Exception) { }
        }

        private static void RunHost()
        {
            Log("=== host start (mode=" + Cfg.ModeName + ", url=" + Cfg.Url + ") ===");
            Directory.CreateDirectory(DataDir);

            EventWaitHandle toggleEvent, stopEvent, switchEvent;
            try
            {
                toggleEvent = new EventWaitHandle(false, EventResetMode.AutoReset, Cfg.ToggleEventName);
                stopEvent = new EventWaitHandle(false, EventResetMode.AutoReset, Cfg.StopEventName);
                switchEvent = new EventWaitHandle(false, EventResetMode.AutoReset, Cfg.SwitchEventName);
            }
            catch (Exception ex) { Log("event init failed: " + ex.Message); return; }

            RECT wa = WorkArea();
            var form = new HostForm();
            form.StartPosition = FormStartPosition.Manual;
            form.Bounds = new Rectangle(0, 0, wa.Right - wa.Left, wa.Bottom - wa.Top);

            var eventThread = new Thread(delegate()
            {
                try
                {
                    while (true)
                    {
                        int idx = WaitHandle.WaitAny(new WaitHandle[] { toggleEvent, stopEvent, switchEvent });
                        if (idx == 1)
                        {
                            Log("stop requested -> restore desktop");
                            try { form.BeginInvoke(new MethodInvoker(form.StopHost)); } catch (Exception) { }
                            return;
                        }
                        if (idx == 2)
                        {
                            try { form.BeginInvoke(new MethodInvoker(form.SwitchView)); } catch (Exception) { }
                            continue;
                        }
                        try { form.BeginInvoke(new MethodInvoker(form.Toggle)); } catch (Exception) { }
                    }
                }
                catch (Exception ex) { Log("event thread error: " + ex.Message); }
            });
            eventThread.IsBackground = true;
            eventThread.Start();

            // 热键：admin 用 Ctrl+Alt+B；user 用 Ctrl+Alt+H（避免与 admin 冲突）
            int vk = Cfg.UserMode ? 0x48 : 0x42;
            var hotkeyThread = new Thread(delegate()
            {
                try
                {
                    bool ok = Native.RegisterHotKey(IntPtr.Zero, 1, Native.MOD_CONTROL | Native.MOD_ALT, vk);
                    Log("hotkey registered: " + ok);
                    if (Cfg.InjectToken)
                    {
                        // Ctrl+Alt+V：在生产监控大屏与模型成本利润大屏之间切换
                        bool ok2 = Native.RegisterHotKey(IntPtr.Zero, 2, Native.MOD_CONTROL | Native.MOD_ALT, 0x56);
                        Log("hotkey switch registered: " + ok2);
                    }
                    Native.MSG msg;
                    while (Native.GetMessage(out msg, IntPtr.Zero, 0, 0) > 0)
                    {
                        if (msg.message == Native.WM_HOTKEY)
                        {
                            if (msg.wParam.ToInt64() == 2)
                            {
                                try { form.BeginInvoke(new MethodInvoker(form.SwitchView)); } catch (Exception) { }
                            }
                            else
                            {
                                try { form.BeginInvoke(new MethodInvoker(form.Toggle)); } catch (Exception) { }
                            }
                        }
                    }
                }
                catch (Exception ex) { Log("hotkey thread error: " + ex.Message); }
            });
            hotkeyThread.IsBackground = true;
            hotkeyThread.Start();

            Application.Run(form);
            Log("=== host exit (mode=" + Cfg.ModeName + ") ===");
        }

        internal static void WriteModeMark()
        {
            try
            {
                Directory.CreateDirectory(LogDir);
                File.WriteAllText(ModeFile, Cfg.ModeName, Encoding.UTF8);
            }
            catch (Exception) { }
        }

        internal static void ClearModeMark()
        {
            try
            {
                if (File.Exists(ModeFile) &&
                    File.ReadAllText(ModeFile).Trim() == Cfg.ModeName) File.Delete(ModeFile);
            }
            catch (Exception) { }
        }

        /// <summary>浏览器主进程不可恢复退出时拉起一个新宿主（参数原样带入，模式不变）。</summary>
        internal static void RestartSelf()
        {
            try
            {
                string exe = Application.ExecutablePath;
                string[] rawArgs = Environment.GetCommandLineArgs();
                var sb = new StringBuilder();
                for (int i = 1; i < rawArgs.Length; i++)
                {
                    string a = rawArgs[i] ?? "";
                    if (a.Length == 0) continue;
                    sb.Append('"').Append(a.Replace("\"", "\\\"")).Append("\" ");
                }
                var psi = new ProcessStartInfo(exe, sb.ToString().Trim());
                psi.WorkingDirectory = AppDomain.CurrentDomain.BaseDirectory;
                psi.UseShellExecute = false;
                Process.Start(psi);
                Log("restart host spawned");
            }
            catch (Exception ex) { Log("restart host error: " + ex.Message); }
        }

        internal static void Log(string msg)
        {
            try
            {
                Directory.CreateDirectory(LogDir);
                var fi = new FileInfo(LogPath);
                if (fi.Exists && fi.Length > 1024 * 1024) fi.Delete();
                File.AppendAllText(LogPath,
                    DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss") + " " + Cfg.LogPrefix + " " + msg + Environment.NewLine,
                    Encoding.UTF8);
            }
            catch (Exception) { }
        }
    }

    /// <summary>登录自启快捷方式：admin 写「IHUI 数据大屏壁纸.lnk」，user 写「IHUI 桌面首页壁纸.lnk」。</summary>
    internal static class Autostart
    {
        private static string LnkPath()
        {
            return Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.Startup), Cfg.AutostartLnkName);
        }

        public static void Install()
        {
            try
            {
                string exe = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "WallWebViewer.exe");
                string lnk = LnkPath();
                Type shellType = Type.GetTypeFromProgID("WScript.Shell");
                object shell = Activator.CreateInstance(shellType);
                object shortcut = shellType.InvokeMember("CreateShortcut",
                    BindingFlags.InvokeMethod, null, shell, new object[] { lnk });
                Type scType = shortcut.GetType();
                scType.InvokeMember("TargetPath", BindingFlags.SetProperty, null, shortcut, new object[] { exe });
                scType.InvokeMember("WorkingDirectory", BindingFlags.SetProperty, null, shortcut,
                    new object[] { AppDomain.CurrentDomain.BaseDirectory });
                scType.InvokeMember("Arguments", BindingFlags.SetProperty, null, shortcut,
                    new object[] { Cfg.UserMode ? "--user" : "" });
                scType.InvokeMember("Description", BindingFlags.SetProperty, null, shortcut,
                    new object[] { Cfg.UserMode ? "IHUI 桌面首页壁纸（普通用户）" : "IHUI 数据大屏可交互桌面壁纸" });
                scType.InvokeMember("Save", BindingFlags.InvokeMethod, null, shortcut, null);
                Program.Log("autostart lnk written: " + lnk);
            }
            catch (Exception ex) { Program.Log("autostart install error: " + ex.Message); }
        }

        public static void Remove()
        {
            try
            {
                string lnk = LnkPath();
                if (File.Exists(lnk)) { File.Delete(lnk); Program.Log("autostart lnk removed: " + lnk); }
                else Program.Log("autostart lnk absent");
            }
            catch (Exception ex) { Program.Log("autostart remove error: " + ex.Message); }
        }
    }

    internal static class Native
    {
        internal delegate bool EnumWindowsProc(IntPtr hWnd, IntPtr lParam);

        [DllImport("user32.dll")] internal static extern bool EnumWindows(EnumWindowsProc lpEnumFunc, IntPtr lParam);
        [DllImport("user32.dll")] internal static extern bool EnumChildWindows(IntPtr parent, EnumWindowsProc cb, IntPtr l);
        [DllImport("user32.dll", CharSet = CharSet.Unicode)] internal static extern int GetClassName(IntPtr hWnd, StringBuilder lpClassName, int nMaxCount);
        [DllImport("user32.dll")] internal static extern bool IsWindow(IntPtr hWnd);
        [DllImport("user32.dll")] internal static extern bool IsWindowVisible(IntPtr hWnd);
        [DllImport("user32.dll")] internal static extern IntPtr GetParent(IntPtr hWnd);
        [DllImport("user32.dll", CharSet = CharSet.Unicode)] internal static extern IntPtr FindWindowEx(IntPtr parent, IntPtr childAfter, string className, string windowName);
        [DllImport("user32.dll")] internal static extern IntPtr SetParent(IntPtr hWndChild, IntPtr hWndNewParent);
        [DllImport("user32.dll")] internal static extern bool MoveWindow(IntPtr hWnd, int x, int y, int nWidth, int nHeight, bool bRepaint);
        [DllImport("user32.dll")] internal static extern int GetWindowLong(IntPtr hWnd, int nIndex);
        [DllImport("user32.dll")] internal static extern int SetWindowLong(IntPtr hWnd, int nIndex, int dwNewLong);
        [DllImport("user32.dll")] internal static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);
        [DllImport("user32.dll")] internal static extern bool SetForegroundWindow(IntPtr hWnd);
        [DllImport("user32.dll")] internal static extern bool GetWindowRect(IntPtr hWnd, out Program.RECT lpRect);
        [DllImport("user32.dll")] internal static extern bool RegisterHotKey(IntPtr hWnd, int id, int fsModifiers, int vk);
        [DllImport("user32.dll")] internal static extern uint GetDpiForWindow(IntPtr hwnd);
        [DllImport("user32.dll")] internal static extern sbyte GetMessage(out MSG lpMsg, IntPtr hWnd, uint wMsgFilterMin, uint wMsgFilterMax);

        [StructLayout(LayoutKind.Sequential)]
        internal struct MSG
        {
            public IntPtr hwnd; public uint message; public IntPtr wParam; public IntPtr lParam;
            public uint time; public int ptX; public int ptY;
        }

        internal const int GWL_STYLE = -16;
        internal const int GWL_EXSTYLE = -20;
        internal const int WS_CHILD = 0x40000000;
        internal const int WS_VISIBLE = 0x10000000;
        internal const int WS_CAPTION = 0x00C00000;
        internal const int WS_THICKFRAME = 0x00040000;
        internal const int WS_SYSMENU = 0x00080000;
        internal const int WS_MINIMIZEBOX = 0x00020000;
        internal const int WS_MAXIMIZEBOX = 0x00010000;
        internal const int WS_POPUP = unchecked((int)0x80000000);
        internal const int WS_BORDER = 0x00800000;
        internal const int WS_DLGFRAME = 0x00400000;
        internal const int WS_EX_TOOLWINDOW = 0x00000080;
        internal const int WS_EX_APPWINDOW = 0x00040000;
        internal const int SW_SHOWNORMAL = 1;
        internal const int SW_SHOW = 5;
        internal const int SW_HIDE = 0;
        internal const int MOD_ALT = 0x0001;
        internal const int MOD_CONTROL = 0x0002;
        internal const int WM_HOTKEY = 0x0312;

        internal static void FindDefView(out IntPtr host, out IntPtr defView)
        {
            IntPtr h = IntPtr.Zero;
            IntPtr dv = IntPtr.Zero;
            EnumWindowsProc cb = delegate(IntPtr w, IntPtr l)
            {
                IntPtr d = FindWindowEx(w, IntPtr.Zero, "SHELLDLL_DefView", null);
                if (d != IntPtr.Zero) { h = w; dv = d; return false; }
                return true;
            };
            EnumWindows(cb, IntPtr.Zero);
            host = h;
            defView = dv;
        }

        internal static IntPtr IconList(IntPtr defView)
        {
            IntPtr lv = FindWindowEx(defView, IntPtr.Zero, "SysListView32", "FolderView");
            if (lv == IntPtr.Zero) lv = FindWindowEx(defView, IntPtr.Zero, "SysListView32", null);
            return lv;
        }
    }

    internal sealed class HostForm : Form
    {
        private readonly WebView2 _webView = new WebView2();
        private readonly System.Windows.Forms.Timer _timer = new System.Windows.Forms.Timer();
        private readonly System.Windows.Forms.Timer _navRetryTimer = new System.Windows.Forms.Timer();
        private int _navRetryCount;
        private IntPtr _defView = IntPtr.Zero;
        private IntPtr _iconList = IntPtr.Zero;
        private int _origStyle = int.MinValue;
        private int _origEx;
        private bool _mounted;
        private bool _interactive;
        // 页面顶栏「桌面」按钮触发的正常桌面模式：隐藏壁纸窗口、恢复资源管理器桌面图标层（带快捷方式图标的桌面），
        // 巡检不得把图标再藏回去；Ctrl+Alt+B / --toggle 回到大屏壁纸。
        private bool _desktopMode;
        private Form _returnForm;
        private ReturnPill _returnButton;
        private DateTime _lastAuthRecover = DateTime.MinValue;
        private DateTime _lastAutoReload = DateTime.Now;
        private DateTime _lastContentCheck = DateTime.Now;
        private int _contentMisses;
        private bool _contentCheckInFlight;
        private bool _recoveryAttempted;
        private DateTime _recoveryAt = DateTime.MinValue;
        private DateTime _lastGuardReload = DateTime.MinValue;

        // admin 模式注入登录态与侧边栏折叠 cookie（初始化与「落到统一登录页」自愈共用这一处）
        private void InjectAuthState(CoreWebView2 core)
        {
            string token = "";
            try { token = File.ReadAllText(Program.TokenPath).Trim(); }
            catch (Exception ex) { Program.Log("token read error: " + ex.Message); }
            if (token.Length <= 20) return;
            var cm = core.CookieManager;
            var c = cm.CreateCookie("auth_token", token, ".aizhs.top", "/");
            c.IsHttpOnly = true;
            c.IsSecure = true;
            c.SameSite = CoreWebView2CookieSameSiteKind.Lax;
            c.Expires = DateTime.Now.AddYears(10);
            cm.AddOrUpdateCookie(c);
            Program.Log("cookie injected len=" + token.Length);

            // 壁纸显示监控大屏：首屏即折叠左侧导航（与页面 sidebar-preference 同键同名 cookie）
            try
            {
                var sc = cm.CreateCookie("sidebar-collapsed", "true", ".aizhs.top", "/");
                sc.IsHttpOnly = false;
                sc.IsSecure = true;
                sc.SameSite = CoreWebView2CookieSameSiteKind.Lax;
                sc.Expires = DateTime.Now.AddYears(1);
                cm.AddOrUpdateCookie(sc);
            }
            catch (Exception ex) { Program.Log("sidebar cookie error: " + ex.Message); }
        }

        // 登录快照（仅 admin 模式注入；与 cdp-inject.js 保持一致；JSON 内联，避免转义）
        private const string LocalStorageScript =
            "try{localStorage.setItem('ihui-auth',JSON.stringify({\"state\":{\"isAuthenticated\":true,\"user\":{\"id\":\"30763d9f-a4c4-4f0c-84c3-16d6b8a67c35\",\"username\":\"admin\",\"nickname\":\"系统管理员\",\"phone\":\"18643389808\",\"avatar\":\"https://www.aizhs.top/uploads/e27376d8-33eb-4f9c-8a45-7c2059d4f88f.jpeg\",\"roleId\":1,\"status\":1}},\"version\":0}));}catch(e){}";

        // 壁纸模式标记（仅 admin 大屏）：新文档创建即给 html 写 data-wallpaper='1' 与首屏防闪 class；
        // 壳层样式归 web 端 globals.css，侧栏折叠 / AI 面板最小化 / 视图记忆 / 视图切换事件全部由页面原生代码
        // (apps/web/src/lib/wallpaper-mode.ts + monitor panels page)接手，宿主不再注入布局 CSS 或模拟点击。
        private const string WallpaperLayoutScript =
            "(function(){function mark(){if(!document.documentElement)return false;" +
            "try{document.documentElement.setAttribute('data-wallpaper','1');" +
            "document.documentElement.classList.add('ihui-wallpaper-boot');}catch(e){}return true;}" +
            "if(!mark()&&typeof MutationObserver!=='undefined'){var o=new MutationObserver(function(){" +
            "if(mark())o.disconnect();});o.observe(document,{childList:true,subtree:true});}})();";

        public HostForm()
        {
            FormBorderStyle = FormBorderStyle.None;
            ShowInTaskbar = false;
            Text = "";
            BackColor = Color.Black;
            DoubleBuffered = true;
            _webView.Dock = DockStyle.Fill;
            Controls.Add(_webView);
            Load += OnFormLoad;
            FormClosing += delegate(object s, FormClosingEventArgs e)
            {
                // 系统关机/注销必须放行，绝不能拦关机（任务管理器结束任务走 TerminateProcess 不经这里）；
                // 壁纸模式下（已挂进桌面层）只拒绝普通关闭（例如误按 Alt+F4、外部 WM_CLOSE），保持桌面大屏常驻；
                // 交互窗口模式（未挂载）正常关闭时清掉运行标记。
                if (e.CloseReason == CloseReason.WindowsShutDown
                    || e.CloseReason == CloseReason.ApplicationExitCall)
                {
                    // 注意: 不能放行 TaskManagerClosing——WinForms 把普通 WM_CLOSE 也归类为它，放行等于关掉防误退
                    Program.ClearModeMark();
                    return;
                }
                if (_mounted) { e.Cancel = true; Program.Log("close ignored (wallpaper mounted)"); return; }
                Program.ClearModeMark();
            };
            _timer.Interval = 3000;
            _timer.Tick += OnTick;
            // 导航失败重试（如刚登录时网络/Wi-Fi 还没就绪）：每 5 秒重试，最多 24 次（约 2 分钟）
            _navRetryTimer.Interval = 5000;
            _navRetryTimer.Tick += OnNavRetryTick;
        }

        private void OnNavRetryTick(object sender, EventArgs e)
        {
            try
            {
                if (_interactive) { _navRetryTimer.Stop(); return; }
                if (_navRetryCount >= 24)
                {
                    _navRetryTimer.Stop();
                    Program.Log("nav retry give up after " + _navRetryCount);
                    return;
                }
                var core = _webView.CoreWebView2;
                if (core == null) return;
                _navRetryCount++;
                Program.Log("nav retry #" + _navRetryCount);
                core.Navigate(Cfg.Url);
            }
            catch (Exception ex) { Program.Log("nav retry error: " + ex.Message); }
        }

        private void OnFormLoad(object sender, EventArgs e)
        {
            Program.Log("form load");
            _origStyle = Native.GetWindowLong(Handle, Native.GWL_STYLE);
            _origEx = Native.GetWindowLong(Handle, Native.GWL_EXSTYLE);
            Mount();
            _timer.Start();
            InitWebViewAsync();
        }

        private async void InitWebViewAsync()
        {
            try
            {
                var options = new CoreWebView2EnvironmentOptions(
                    "--remote-debugging-port=" + Cfg.CdpPort +
                    " --disable-features=CalculateNativeWinOcclusion" +
                    " --disk-cache-size=104857600");
                var env = await CoreWebView2Environment.CreateAsync(null, Program.DataDir, options);
                await _webView.EnsureCoreWebView2Async(env);
                var core = _webView.CoreWebView2;
                core.Settings.AreDefaultContextMenusEnabled = false;
                core.Settings.IsStatusBarEnabled = false;
                core.Settings.AreBrowserAcceleratorKeysEnabled = false;

                if (Cfg.InjectToken)
                {
                    // 0) 大屏壁纸按 90% 页面缩放显示：1920x1080@150% 下可多露出一截面板，字号仍清晰
                    _webView.ZoomFactor = 0.9;
                    // 1) 注入长效 cookie（仅 admin 模式）
                    InjectAuthState(core);

                    // 2) 登录快照（每次文档创建时写入 localStorage）
                    await core.AddScriptToExecuteOnDocumentCreatedAsync(LocalStorageScript);
                    // 3) 壁纸模式标记（每次文档创建时先于页面脚本写入；壳层样式/交互均归 web 端原生壁纸模式）
                    await core.AddScriptToExecuteOnDocumentCreatedAsync(WallpaperLayoutScript);
                }
                else
                {
                    Program.Log("user mode: no token injected, page will ask for login");
                }

                // 页面顶栏「桌面」按钮：WebView2 postMessage 通知宿主切到带快捷方式图标的正常 Windows 桌面
                core.WebMessageReceived += delegate(object s4, CoreWebView2WebMessageReceivedEventArgs e4)
                {
                    try
                    {
                        string msg = e4.TryGetWebMessageAsString() ?? "";
                        if (msg == "ihui:wallpaper-show-desktop")
                        {
                            try { BeginInvoke(new MethodInvoker(ShowDesktop)); } catch (Exception) { }
                        }
                    }
                    catch (Exception ex) { Program.Log("web message error: " + ex.Message); }
                };
                core.NavigationCompleted += delegate(object s2, CoreWebView2NavigationCompletedEventArgs e2)
                {
                    Program.Log("nav done ok=" + e2.IsSuccess + " err=" + e2.WebErrorStatus);
                    if (!e2.IsSuccess)
                    {
                        // 导航失败（开机网络未就绪、站点临时不可达等）：启动 5 秒重试定时器，成功后自动停
                        if (!_navRetryTimer.Enabled) _navRetryTimer.Start();
                        return;
                    }
                    _navRetryTimer.Stop();
                    _navRetryCount = 0;
                    if (Cfg.InjectToken)
                    {
                        _lastContentCheck = DateTime.Now;
                        _contentMisses = 0;
                        _contentCheckInFlight = false;
                        _recoveryAttempted = false;
                        try
                        {
                            // 登录态被清/失效时会 307 到 /sso/login：补种 cookie 并回大屏（5 分钟最多一次，防死循环）
                            string src = core.Source ?? "";
                            if (src.IndexOf("/sso/login", StringComparison.OrdinalIgnoreCase) >= 0)
                            {
                                if ((DateTime.Now - _lastAuthRecover).TotalSeconds >= 300)
                                {
                                    _lastAuthRecover = DateTime.Now;
                                    Program.Log("landed on sso login -> re-inject auth state and retry wallboard");
                                    InjectAuthState(core);
                                    core.Navigate(Cfg.Url);
                                }
                                return;
                            }
                        }
                        catch (Exception ex) { Program.Log("layout script error: " + ex.Message); }
                    }
                };
                // 长挂机容错：WebView2 渲染进程异常退出/无响应时自动重载页面，避免壁纸变空白
                core.ProcessFailed += delegate(object s3, CoreWebView2ProcessFailedEventArgs e3)
                {
                    Program.Log("webview process failed: " + e3.ProcessFailedKind);
                    if (e3.ProcessFailedKind == CoreWebView2ProcessFailedKind.BrowserProcessExited)
                    {
                        // 浏览器主进程没了，当前 WebView2 实例无法复用：恢复桌面图标后拉起新宿主接替（等旧进程释放互斥锁）
                        Program.Log("browser process exited -> restart host");
                        try
                        {
                            if (Native.IsWindow(_defView))
                            {
                                IntPtr lv = Native.IconList(_defView);
                                if (Native.IsWindow(lv)) Native.ShowWindow(lv, Native.SW_SHOW);
                            }
                        }
                        catch (Exception) { }
                        Program.ClearModeMark();
                        Program.RestartSelf();
                        Environment.Exit(3);
                        return;
                    }
                    try { core.Reload(); }
                    catch (Exception ex) { Program.Log("reload after fail error: " + ex.Message); }
                };
                core.Navigate(Cfg.Url);
                Program.WriteModeMark();
                Program.Log("ready, navigating (mode=" + Cfg.ModeName + ")");
            }
            catch (Exception ex)
            {
                Program.Log("init error: " + ex.Message);
                if (!IsDisposed)
                {
                    var retry = new System.Windows.Forms.Timer();
                    retry.Interval = 5000;
                    retry.Tick += delegate(object s2, EventArgs e2)
                    {
                        retry.Stop();
                        retry.Dispose();
                        if (!IsDisposed) InitWebViewAsync();
                    };
                    retry.Start();
                }
            }
        }

        internal void Toggle()
        {
            if (!Native.IsWindow(Handle)) return;
            // 正常桌面模式下按切换热键先回到大屏壁纸（而不是直接弹交互窗口）
            if (_desktopMode) { ExitDesktopMode(); return; }
            _interactive = !_interactive;
            if (_interactive) Unmount(); else Mount();
            Program.Log("toggle interactive=" + _interactive);
        }

        // 正常桌面模式下在桌面顶部居中浮一个圆角胶囊按钮「返回监控大屏」，不靠记快捷键也能点回大屏
        private static GraphicsPath RoundRectPath(RectangleF r, float radius)
        {
            var p = new GraphicsPath();
            float d = Math.Min(radius * 2f, Math.Min(r.Width, r.Height));
            p.AddArc(r.X, r.Y, d, d, 180, 90);
            p.AddArc(r.Right - d, r.Y, d, d, 270, 90);
            p.AddArc(r.Right - d, r.Bottom - d, d, d, 0, 90);
            p.AddArc(r.X, r.Bottom - d, d, d, 90, 90);
            p.CloseFigure();
            return p;
        }

        private sealed class ReturnPill : Control
        {
            private const string LabelText = "返回监控大屏";
            private bool _hover;
            public event EventHandler Activated;
            public ReturnPill()
            {
                SetStyle(ControlStyles.AllPaintingInWmPaint | ControlStyles.UserPaint
                    | ControlStyles.OptimizedDoubleBuffer | ControlStyles.ResizeRedraw, true);
                BackColor = Color.FromArgb(16, 16, 19);
                Cursor = Cursors.Hand;
                TabStop = false;
            }
            private static Font CreateFont()
            {
                return new Font("Microsoft YaHei UI", 10.5f, FontStyle.Bold, GraphicsUnit.Point);
            }
            // 按实际屏幕 DPI 量出文字宽度再决定胶囊尺寸，避免右缘裁字
            public Size PreferredPillSize()
            {
                using (var g = CreateGraphics())
                using (var font = CreateFont())
                {
                    var sz = g.MeasureString(LabelText, font);
                    int w = (int)Math.Ceiling(sz.Width) + 12 + 9 + 26 + 26;
                    int h = Math.Max(46, (int)Math.Ceiling(sz.Height) + 20);
                    return new Size(w, h);
                }
            }
            protected override void OnMouseEnter(EventArgs e) { _hover = true; Invalidate(); base.OnMouseEnter(e); }
            protected override void OnMouseLeave(EventArgs e) { _hover = false; Invalidate(); base.OnMouseLeave(e); }
            protected override void OnMouseDown(MouseEventArgs e)
            {
                base.OnMouseDown(e);
                if (e.Button == MouseButtons.Left && Activated != null) Activated(this, EventArgs.Empty);
            }
            protected override void OnPaint(PaintEventArgs e)
            {
                var g = e.Graphics;
                g.SmoothingMode = SmoothingMode.AntiAlias;
                g.TextRenderingHint = System.Drawing.Text.TextRenderingHint.AntiAliasGridFit;
                g.Clear(BackColor);
                var rect = new RectangleF(1.5f, 1.5f, Width - 3f, Height - 3f);
                using (var path = RoundRectPath(rect, rect.Height / 2f))
                using (var fill = new SolidBrush(_hover ? Color.FromArgb(40, 40, 46) : Color.FromArgb(22, 22, 26)))
                using (var edge = new Pen(_hover ? Color.FromArgb(150, 255, 255, 255) : Color.FromArgb(70, 255, 255, 255), 1.2f))
                {
                    g.FillPath(fill, path);
                    g.DrawPath(edge, path);
                }
                using (var font = CreateFont())
                {
                    var sz = g.MeasureString(LabelText, font);
                    const float arrowW = 12f;
                    const float gap = 9f;
                    float contentW = arrowW + gap + sz.Width;
                    float startX = Math.Max(18f, (Width - contentW) / 2f);
                    float cy = Height / 2f;
                    using (var arrow = new Pen(Color.FromArgb(240, 240, 245), 1.7f))
                    {
                        arrow.StartCap = LineCap.Round;
                        arrow.EndCap = LineCap.Round;
                        arrow.LineJoin = LineJoin.Round;
                        g.DrawLine(arrow, startX + arrowW, cy, startX, cy);
                        g.DrawLines(arrow, new PointF[] {
                            new PointF(startX + 6f, cy - 5.5f), new PointF(startX, cy), new PointF(startX + 6f, cy + 5.5f)
                        });
                    }
                    using (var textBrush = new SolidBrush(Color.FromArgb(246, 246, 250)))
                    using (var sf = new StringFormat())
                    {
                        sf.Alignment = StringAlignment.Near;
                        sf.LineAlignment = StringAlignment.Center;
                        sf.FormatFlags = StringFormatFlags.NoWrap;
                        g.DrawString(LabelText, font, textBrush, new RectangleF(startX + arrowW + gap, 0f, sz.Width + 6f, Height), sf);
                    }
                }
            }
        }

        private void EnsureReturnButton()
        {
            if (_returnForm != null && !_returnForm.IsDisposed) return;
            var f = new Form();
            f.FormBorderStyle = FormBorderStyle.None;
            f.ShowInTaskbar = false;
            f.StartPosition = FormStartPosition.Manual;
            f.TopMost = true;
            f.Text = "返回监控大屏";
            f.BackColor = Color.FromArgb(16, 16, 19);
            var pill = new ReturnPill();
            var pillSize = pill.PreferredPillSize();
            f.Size = pillSize;
            pill.Dock = DockStyle.Fill;
            pill.Activated += delegate
            {
                try { BeginInvoke(new MethodInvoker(ExitDesktopMode)); } catch (Exception) { }
            };
            f.Controls.Add(pill);
            using (var regionPath = RoundRectPath(new RectangleF(0, 0, f.Width, f.Height), f.Height / 2f))
            {
                f.Region = new Region(regionPath);
            }
            Program.Log("return pill size=" + pillSize.Width + "x" + pillSize.Height);
            _returnForm = f;
            _returnButton = pill;
        }

        private void ShowReturnButton()
        {
            try
            {
                EnsureReturnButton();
                var wa = Screen.PrimaryScreen.WorkingArea;
                _returnForm.Location = new Point(wa.Left + (wa.Width - _returnForm.Width) / 2, wa.Top + 16);
                if (!_returnForm.Visible) _returnForm.Show();
                _returnForm.TopMost = true;
                _returnForm.BringToFront();
            }
            catch (Exception ex) { Program.Log("return button show error: " + ex.Message); }
        }

        private void HideReturnButton()
        {
            try
            {
                if (_returnForm != null && !_returnForm.IsDisposed && _returnForm.Visible) _returnForm.Hide();
            }
            catch (Exception) { }
        }

        // 页面「桌面」按钮：切到带快捷方式图标的正常 Windows 桌面（壁纸窗口隐藏、桌面图标层恢复）
        internal void ShowDesktop()
        {
            if (!Cfg.InjectToken) return;
            if (!_mounted || _interactive) { Program.Log("show desktop skipped (mounted=" + _mounted + ", interactive=" + _interactive + ")"); return; }
            try
            {
                if (!Native.IsWindow(_defView) || Native.GetParent(Handle) != _defView) return;
                if (!Native.IsWindow(_iconList)) _iconList = Native.IconList(_defView);
                if (Native.IsWindow(Handle)) Native.ShowWindow(Handle, Native.SW_HIDE);
                if (Native.IsWindow(_iconList)) Native.ShowWindow(_iconList, Native.SW_SHOW);
                _desktopMode = true;
                ShowReturnButton();
                Program.Log("show desktop -> icons visible");
            }
            catch (Exception ex) { Program.Log("show desktop error: " + ex.Message); }
        }

        internal void ExitDesktopMode()
        {
            if (!_desktopMode) return;
            _desktopMode = false;
            HideReturnButton();
            try
            {
                if (Native.IsWindow(_iconList)) Native.ShowWindow(_iconList, (int)0);
                if (Native.IsWindow(Handle)) Native.ShowWindow(Handle, Native.SW_SHOW);
                Program.Log("exit desktop -> wallboard");
            }
            catch (Exception ex) { Program.Log("exit desktop error: " + ex.Message); }
        }

        // Ctrl+Alt+V / --switch-view：在两个大屏视图间切换（只派发语义事件，由页面原生壁纸模式监听并切换/记忆视图）
        internal void SwitchView()
        {
            if (!Cfg.InjectToken) return;
            // 正常桌面模式下按切换热键先回到大屏壁纸，不翻页
            if (_desktopMode) { ExitDesktopMode(); return; }
            try
            {
                var core = _webView.CoreWebView2;
                if (core == null) return;
                core.ExecuteScriptAsync(
                    "window.dispatchEvent(new CustomEvent('ihui:wallpaper-switch-view'))");
                Program.Log("switch view requested");
            }
            catch (Exception ex) { Program.Log("switch view error: " + ex.Message); }
        }

        internal void StopHost()
        {
            try
            {
                _timer.Stop();
                if (Native.IsWindow(Handle) && _mounted)
                {
                    Native.SetParent(Handle, IntPtr.Zero);
                    if (_origStyle != int.MinValue) Native.SetWindowLong(Handle, Native.GWL_STYLE, _origStyle);
                    Native.SetWindowLong(Handle, Native.GWL_EXSTYLE, _origEx);
                }
                IntPtr host, dv;
                Native.FindDefView(out host, out dv);
                IntPtr lv = dv != IntPtr.Zero ? Native.IconList(dv) : IntPtr.Zero;
                if (Native.IsWindow(lv)) Native.ShowWindow(lv, Native.SW_SHOW);
                if (_returnForm != null && !_returnForm.IsDisposed) { try { _returnForm.Close(); _returnForm.Dispose(); } catch (Exception) { } }
                try { _webView.Dispose(); } catch (Exception) { }
                Program.ClearModeMark();
                Program.Log("stop -> restore desktop (mode=" + Cfg.ModeName + ")");
            }
            catch (Exception ex) { Program.Log("stop error: " + ex.Message); }
            Environment.Exit(0);
        }

        private void Mount()
        {
            if (!Native.IsWindow(Handle)) return;
            if (!Native.IsWindow(_defView))
            {
                IntPtr host;
                Native.FindDefView(out host, out _defView);
            }
            if (!Native.IsWindow(_defView)) { Program.Log("defview not found"); return; }

            if (!Native.IsWindow(_iconList)) _iconList = Native.IconList(_defView);
            if (Native.IsWindow(_iconList)) Native.ShowWindow(_iconList, (int)0);

            int style = Native.GetWindowLong(Handle, Native.GWL_STYLE);
            style = (style | Native.WS_CHILD | Native.WS_VISIBLE)
                    & ~(Native.WS_POPUP | Native.WS_CAPTION | Native.WS_THICKFRAME | Native.WS_SYSMENU
                        | Native.WS_MINIMIZEBOX | Native.WS_MAXIMIZEBOX | Native.WS_BORDER | Native.WS_DLGFRAME);
            Native.SetWindowLong(Handle, Native.GWL_STYLE, style);
            int ex = Native.GetWindowLong(Handle, Native.GWL_EXSTYLE);
            Native.SetWindowLong(Handle, Native.GWL_EXSTYLE, (ex | Native.WS_EX_TOOLWINDOW) & ~Native.WS_EX_APPWINDOW);

            Native.SetParent(Handle, _defView);
            Program.RECT wa = Program.WorkArea();
            Native.MoveWindow(Handle, 0, 0, wa.Right - wa.Left, wa.Bottom - wa.Top, true);
            Native.ShowWindow(Handle, Native.SW_SHOW);
            _mounted = true;
            Program.Log("mounted defview=" + _defView + " " + (wa.Right - wa.Left) + "x" + (wa.Bottom - wa.Top));
        }

        private void Unmount()
        {
            if (!Native.IsWindow(Handle)) return;
            Native.SetParent(Handle, IntPtr.Zero);
            if (_origStyle != int.MinValue) Native.SetWindowLong(Handle, Native.GWL_STYLE, _origStyle);
            Native.SetWindowLong(Handle, Native.GWL_EXSTYLE, _origEx);
            if (Native.IsWindow(_defView))
            {
                IntPtr lv = Native.IconList(_defView);
                if (Native.IsWindow(lv)) Native.ShowWindow(lv, Native.SW_SHOW);
            }
            Program.RECT wa = Program.WorkArea();
            int waW = wa.Right - wa.Left;
            int waH = wa.Bottom - wa.Top;
            // 交互窗口按系统 DPI 缩放取逻辑尺寸 1100x720（150% 缩放下物理约 1650x1080），并居中到工作区、避让任务栏
            double scale = 1.0;
            try
            {
                uint dpi = Native.GetDpiForWindow(Handle);
                if (dpi > 0) scale = dpi / 96.0;
            }
            catch (Exception) { }
            int w = (int)Math.Round(1100 * scale);
            int h = (int)Math.Round(720 * scale);
            if (w > waW - 80) w = waW - 80;
            if (h > waH - 80) h = waH - 80;
            int x = wa.Left + Math.Max(0, (waW - w) / 2);
            int y = wa.Top + Math.Max(0, (waH - h) / 2);
            Native.MoveWindow(Handle, x, y, w, h, true);
            Native.ShowWindow(Handle, Native.SW_SHOWNORMAL);
            Native.SetForegroundWindow(Handle);
            _mounted = false;
            Program.Log("unmounted -> normal window");
        }

        private void OnTick(object sender, EventArgs e)
        {
            try
            {
                if (_interactive) return;
                if (!Native.IsWindow(Handle)) return;
                // 正常桌面模式：保持壁纸窗口隐藏、桌面图标层可见；资源管理器重挂桌面层时重新挂载后再切回桌面。
                // 此模式下不走尺寸校正/隐藏图标/内容看门狗，避免把刚切出来的正常桌面又盖回去。
                if (_desktopMode)
                {
                    if (!Native.IsWindow(_defView))
                    {
                        IntPtr host0;
                        Native.FindDefView(out host0, out _defView);
                    }
                    if (Native.IsWindow(_defView) && Native.GetParent(Handle) != _defView)
                    {
                        _mounted = false;
                        Mount();
                        if (Native.IsWindow(Handle)) Native.ShowWindow(Handle, Native.SW_HIDE);
                        if (Native.IsWindow(_iconList)) Native.ShowWindow(_iconList, Native.SW_SHOW);
                        return;
                    }
                    if (!Native.IsWindow(_iconList)) _iconList = Native.IconList(_defView);
                    if (Native.IsWindow(_iconList) && !Native.IsWindowVisible(_iconList))
                        Native.ShowWindow(_iconList, Native.SW_SHOW);
                    if (Native.IsWindowVisible(Handle)) Native.ShowWindow(Handle, Native.SW_HIDE);
                    if (_returnForm == null || _returnForm.IsDisposed || !_returnForm.Visible) ShowReturnButton();
                    return;
                }
                // 长挂机保活：每 6 小时整页重载一次，清掉长期运行的渲染内存与脚本状态（重载后收起脚本会自动再执行）
                if (Cfg.InjectToken && (DateTime.Now - _lastAutoReload).TotalHours >= 6)
                {
                    _lastAutoReload = DateTime.Now;
                    try
                    {
                        var core = _webView.CoreWebView2;
                        if (core != null) { Program.Log("periodic reload (6h)"); core.Reload(); }
                    }
                    catch (Exception ex) { Program.Log("periodic reload error: " + ex.Message); }
                }
                if (!_mounted || !Native.IsWindow(_defView) || Native.GetParent(Handle) != _defView)
                {
                    _mounted = false;
                    Mount();
                    return;
                }
                Program.RECT wa = Program.WorkArea();
                Program.RECT rc;
                if (Native.GetWindowRect(Handle, out rc))
                {
                    int w = wa.Right - wa.Left;
                    int h = wa.Bottom - wa.Top;
                    if (rc.Left != 0 || rc.Top != 0 || (rc.Right - rc.Left) != w || (rc.Bottom - rc.Top) != h)
                    {
                        Native.MoveWindow(Handle, 0, 0, w, h, true);
                        Program.Log("resize -> " + w + "x" + h);
                    }
                }
                if (!Native.IsWindow(_iconList)) _iconList = Native.IconList(_defView);
                if (Native.IsWindow(_iconList) && Native.IsWindowVisible(_iconList))
                    Native.ShowWindow(_iconList, (int)0);
                // 内容看门狗：每 30 秒确认页面确实渲染出了大屏正文（两个大屏的标题锚点任一在场），
                // 页面还在加载(readyState!=complete)不计 miss；连续 3 次都没有（卡管理员权限校验、白屏等）就自动整页重载/导航回大屏恢复；
                // 恢复后 45 秒仍无内容（WebView2 实例失效）则重启宿主进程接替，避免黑屏壁纸一直挂着。
                if (Cfg.InjectToken && !_contentCheckInFlight && (DateTime.Now - _lastContentCheck).TotalSeconds >= 30)
                {
                    _lastContentCheck = DateTime.Now;
                    var core2 = _webView.CoreWebView2;
                    if (core2 != null)
                    {
                        _contentCheckInFlight = true;
                        try
                        {
                            core2.ExecuteScriptAsync("(function(){var t=document.body?document.body.innerText:'';if(t.indexOf('生产在线监控大屏')>=0||t.indexOf('模型成本利润实时监控')>=0)return 'ok';if(document.readyState!=='complete')return 'loading';if(t.indexOf('正在校验管理员权限')>=0)return 'guard';return 'miss';})()")
                                .ContinueWith(delegate(Task<string> t)
                                {
                                    _contentCheckInFlight = false;
                                    try
                                    {
                                        string res = (t.Status == TaskStatus.RanToCompletion && t.Result != null) ? t.Result : "";
                                        if (res.IndexOf("\"ok\"", StringComparison.Ordinal) >= 0)
                                        {
                                            _contentMisses = 0;
                                            _recoveryAttempted = false;
                                            return;
                                        }
                                        if (res.IndexOf("\"loading\"", StringComparison.Ordinal) >= 0)
                                        {
                                            // 页面还在加载中（网络慢等）：本轮不计 miss，避免误判卡死
                                            return;
                                        }
                                        if (res.IndexOf("\"guard\"", StringComparison.Ordinal) >= 0
                                            && !_recoveryAttempted
                                            && (DateTime.Now - _lastGuardReload).TotalSeconds >= 300)
                                        {
                                            // 卡在「正在校验管理员权限…」加载态页面（前端 auth 引导偶发卡死，手动刷新即恢复）：
                                            // 第一次发现不等 3 次 miss，直接刷新一次（5 分钟最多一次），避免开机后长时间停在加载态
                                            _lastGuardReload = DateTime.Now;
                                            _contentMisses = 0;
                                            _recoveryAttempted = true;
                                            _recoveryAt = DateTime.Now;
                                            try
                                            {
                                                if (!IsDisposed && IsHandleCreated)
                                                {
                                                    BeginInvoke(new MethodInvoker(delegate()
                                                    {
                                                        try { Program.Log("stuck on admin verify -> reload"); core2.Reload(); }
                                                        catch (Exception ex4) { Program.Log("guard reload error: " + ex4.Message); }
                                                    }));
                                                }
                                            }
                                            catch (Exception ex4) { Program.Log("guard reload invoke error: " + ex4.Message); }
                                            return;
                                        }
                                        _contentMisses++;
                                        Program.Log("content watchdog miss=" + _contentMisses);
                                        if (!_recoveryAttempted && _contentMisses >= 3)
                                        {
                                            _contentMisses = 0;
                                            _recoveryAttempted = true;
                                            _recoveryAt = DateTime.Now;
                                            try
                                            {
                                                if (!IsDisposed && IsHandleCreated)
                                                {
                                                    BeginInvoke(new MethodInvoker(delegate()
                                                    {
                                                        try
                                                        {
                                                            string src = core2.Source ?? "";
                                                            bool onBigScreen = src.IndexOf("/admin/monitor/panels", StringComparison.OrdinalIgnoreCase) >= 0
                                                                && (src.IndexOf("view=wallboard", StringComparison.OrdinalIgnoreCase) >= 0
                                                                    || src.IndexOf("view=pnl", StringComparison.OrdinalIgnoreCase) >= 0);
                                                            if (!onBigScreen)
                                                            {
                                                                // 被带到别的页面或回落到「监控面板」默认页（交互模式误点导航等）→ 回大屏；视图记忆脚本会还原上次选的大屏
                                                                Program.Log("content watchdog -> navigate back to wallboard from " + src);
                                                                core2.Navigate(Cfg.Url);
                                                            }
                                                            else
                                                            {
                                                                Program.Log("content watchdog -> reload");
                                                                core2.Reload();
                                                            }
                                                        }
                                                        catch (Exception ex3) { Program.Log("content watchdog reload error: " + ex3.Message); }
                                                    }));
                                                }
                                            }
                                            catch (Exception ex3) { Program.Log("content watchdog invoke error: " + ex3.Message); }
                                        }
                                        else if (_recoveryAttempted && (DateTime.Now - _recoveryAt).TotalSeconds >= 45)
                                        {
                                            // 重载/导航发出 45 秒后仍没有大屏内容（WebView2 实例已失效：浏览器进程被静默带走/无响应/控件已释放）：
                                            // 当前进程里的 WebView2 已救不回来，恢复桌面图标并拉起新宿主接替（新宿主会等旧进程释放互斥锁）
                                            _contentMisses = 0;
                                            Program.Log("content watchdog -> recovery failed, restart host");
                                            try
                                            {
                                                if (Native.IsWindow(_defView))
                                                {
                                                    IntPtr lv = Native.IconList(_defView);
                                                    if (Native.IsWindow(lv)) Native.ShowWindow(lv, Native.SW_SHOW);
                                                }
                                            }
                                            catch (Exception) { }
                                            Program.ClearModeMark();
                                            Program.RestartSelf();
                                            Environment.Exit(3);
                                        }
                                    }
                                    catch (Exception ex2) { Program.Log("content watchdog callback error: " + ex2.Message); }
                                });
                        }
                        catch (Exception ex2) { _contentCheckInFlight = false; Program.Log("content watchdog error: " + ex2.Message); }
                    }
                }
            }
            catch (Exception ex) { Program.Log("tick error: " + ex.Message); }
        }
    }

    /// <summary>任务栏纯黑：AccentColor=纯黑 + 任务栏使用强调色 + 关闭透明效果。</summary>
    internal static class TaskbarBlack
    {
        private const string Pers = @"Software\Microsoft\Windows\CurrentVersion\Themes\Personalize";
        private const string Dwm = @"Software\Microsoft\Windows\DWM";
        private const string Accent = @"Software\Microsoft\Windows\CurrentVersion\Explorer\Accent";

        private static void SetDword(string sub, string name, int value)
        {
            try
            {
                using (var k = Microsoft.Win32.Registry.CurrentUser.CreateSubKey(sub))
                {
                    if (k != null) k.SetValue(name, value, Microsoft.Win32.RegistryValueKind.DWord);
                }
            }
            catch (Exception) { }
        }

        public static void ApplyBlack()
        {
            SetDword(Dwm, "AccentColor", unchecked((int)0xFF000000));
            SetDword(Accent, "AccentColorMenu", unchecked((int)0xFF000000));
            SetDword(Pers, "ColorPrevalence", 1);
            SetDword(Pers, "EnableTransparency", 0);
            Console.WriteLine("taskbar black applied; restart explorer to take effect");
        }

        public static void Restore()
        {
            SetDword(Dwm, "AccentColor", unchecked((int)0xFF810068));
            SetDword(Accent, "AccentColorMenu", unchecked((int)0xFF810068));
            SetDword(Accent, "StartColorMenu", unchecked((int)0xFFA73A8E));
            SetDword(Pers, "ColorPrevalence", 0);
            SetDword(Pers, "EnableTransparency", 1);
            Console.WriteLine("taskbar color restored to previous values");
        }
    }
}
