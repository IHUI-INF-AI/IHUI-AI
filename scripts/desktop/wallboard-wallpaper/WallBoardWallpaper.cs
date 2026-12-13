// © 2026 IHUI AI (智汇AI) · 数据大屏可交互桌面守护程序 v2
// 原理：把 Chrome --app 窗口 SetParent 到 Explorer 的 SHELLDLL_DefView（桌面图标层），
//       使其成为"桌面本体"：铺满工作区（避让任务栏）、真实接收鼠标键盘、Win+D 后依然显示。
//       壁纸模式下隐藏桌面图标列表，退出/切换时恢复。
// 用法：
//   WallBoardWallpaper.exe            守护运行（默认，桌面内嵌，可交互）
//   WallBoardWallpaper.exe --toggle   切换：桌面内嵌 <-> 普通窗口（等同 Ctrl+Alt+B）
//   WallBoardWallpaper.exe --stop     恢复桌面原状并退出
//   WallBoardWallpaper.exe --taskbar-black    任务栏纯黑（写注册表，需重启 Explorer 生效）
//   WallBoardWallpaper.exe --taskbar-restore  任务栏颜色恢复原值
// 日志：%LOCALAPPDATA%\IHUIWallpaper\host.log

using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;

namespace IHUIWallpaper
{
    internal static class Program
    {
        // ===== 配置 =====
        private const string Url = "https://www.aizhs.top/admin/monitor/wallboard";
        private const string ChromePath = @"C:\Users\Administrator\AppData\Local\Google\Chrome\Application\chrome.exe";
        private const string MutexName = @"Local\IHUI.Wallboard.Paper.Host";
        private const string ToggleEventName = @"Local\IHUI.Wallboard.Paper.Toggle";
        private const string StopEventName = @"Local\IHUI.Wallboard.Paper.Stop";
        private static readonly string[] TitleHints = new string[] { "监控", "大屏", "wallboard" };
        private static readonly string LogDir = Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "IHUIWallpaper");
        private static readonly string LogPath = Path.Combine(LogDir, "host.log");
        // 壁纸专用 Chrome 配置目录(2026-12-13):与用户日常 Chrome 完全隔离,
        // admin 长效 token(cookie)与登录快照(ihui-auth)只落在这里 —— "只有本机这个壁纸窗口永久登录"。
        // 注意:该目录由 cdp-inject.js 注入一次后长期复用,不要删除(删了会退回未登录)。
        private static readonly string ProfileDir = Path.Combine(LogDir, "profile");

        // ===== Win32 =====
        private delegate bool EnumWindowsProc(IntPtr hWnd, IntPtr lParam);

        [DllImport("user32.dll")] private static extern bool EnumWindows(EnumWindowsProc lpEnumFunc, IntPtr lParam);
        [DllImport("user32.dll")] private static extern bool EnumChildWindows(IntPtr parent, EnumWindowsProc cb, IntPtr l);
        [DllImport("user32.dll", CharSet = CharSet.Unicode)] private static extern int GetClassName(IntPtr hWnd, StringBuilder lpClassName, int nMaxCount);
        [DllImport("user32.dll", CharSet = CharSet.Unicode)] private static extern int GetWindowText(IntPtr hWnd, StringBuilder lpString, int nMaxCount);
        [DllImport("user32.dll")] private static extern int GetWindowTextLength(IntPtr hWnd);
        [DllImport("user32.dll")] private static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint lpdwProcessId);
        [DllImport("user32.dll")] private static extern bool IsWindow(IntPtr hWnd);
        [DllImport("user32.dll")] private static extern bool IsWindowVisible(IntPtr hWnd);
        [DllImport("user32.dll")] private static extern bool IsIconic(IntPtr hWnd);
        [DllImport("user32.dll")] private static extern IntPtr GetParent(IntPtr hWnd);
        [DllImport("user32.dll", CharSet = CharSet.Unicode)] private static extern IntPtr FindWindow(string cls, string name);
        [DllImport("user32.dll", CharSet = CharSet.Unicode)] private static extern IntPtr FindWindowEx(IntPtr parent, IntPtr childAfter, string className, string windowName);
        [DllImport("user32.dll")] private static extern IntPtr SetParent(IntPtr hWndChild, IntPtr hWndNewParent);
        [DllImport("user32.dll")] private static extern bool MoveWindow(IntPtr hWnd, int x, int y, int nWidth, int nHeight, bool bRepaint);
        [DllImport("user32.dll")] private static extern int GetWindowLong(IntPtr hWnd, int nIndex);
        [DllImport("user32.dll")] private static extern int SetWindowLong(IntPtr hWnd, int nIndex, int dwNewLong);
        [DllImport("user32.dll")] private static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);
        [DllImport("user32.dll")] private static extern bool SetForegroundWindow(IntPtr hWnd);
        [DllImport("user32.dll")] private static extern bool GetWindowRect(IntPtr hWnd, out RECT lpRect);
        [DllImport("user32.dll")] private static extern bool SystemParametersInfo(uint uiAction, uint uiParam, out RECT pvParam, uint fWinIni);
        [DllImport("user32.dll")] private static extern bool RegisterHotKey(IntPtr hWnd, int id, int fsModifiers, int vk);
        [DllImport("user32.dll")] private static extern sbyte GetMessage(out MSG lpMsg, IntPtr hWnd, uint wMsgFilterMin, uint wMsgFilterMax);

        [StructLayout(LayoutKind.Sequential)] private struct RECT { public int Left, Top, Right, Bottom; }
        [StructLayout(LayoutKind.Sequential)]
        private struct MSG
        {
            public IntPtr hwnd; public uint message; public IntPtr wParam; public IntPtr lParam;
            public uint time; public int ptX; public int ptY;
        }

        // 常量
        private const int GWL_STYLE = -16;
        private const int GWL_EXSTYLE = -20;
        // Chrome --app 窗口自绘标题栏高度（px）。系统层去不掉（Chrome 按创建时样式自绘），
        // 故把窗口整体上移该高度、高度加回同值：标题栏被 SHELLDLL_DefView 裁剪出可见区，
        // 页面内容正好从工作区 0 像素开始铺满（2026-12-13 机主要求去掉浏览器顶栏）。
        // 36 = 自绘标题栏 30 + Chrome app 窗口上下细边框 6（CDP 实测 outer-client=36）。
        private const int CaptionH = 36;
        private const int WS_CHILD = 0x40000000;
        private const int WS_VISIBLE = 0x10000000;
        private const int WS_CAPTION = 0x00C00000;
        private const int WS_THICKFRAME = 0x00040000;
        private const int WS_SYSMENU = 0x00080000;
        private const int WS_MINIMIZEBOX = 0x00020000;
        private const int WS_MAXIMIZEBOX = 0x00010000;
        private const int WS_POPUP = unchecked((int)0x80000000);
        private const int WS_BORDER = 0x00800000;
        private const int WS_DLGFRAME = 0x00400000;
        private const int WS_EX_TOOLWINDOW = 0x00000080;
        private const int WS_EX_APPWINDOW = 0x00040000;
        private const int SW_HIDE = 0;
        private const int SW_SHOWNORMAL = 1;
        private const int SW_SHOW = 5;
        private const int SPI_GETWORKAREA = 0x0030;
        private const int MOD_ALT = 0x0001;
        private const int MOD_CONTROL = 0x0002;
        private const int WM_HOTKEY = 0x0312;
        private const int VK_B = 0x42;

        private static readonly object Gate = new object();
        private static EnumWindowsProc _callback;
        private static IntPtr _chrome = IntPtr.Zero;
        private static IntPtr _defView = IntPtr.Zero;
        private static IntPtr _iconList = IntPtr.Zero;
        private static int _origStyle = int.MinValue;
        private static int _origEx;
        private static bool _interactive;

        private static void Main(string[] args)
        {
            string mode = args.Length > 0 ? args[0].Trim().ToLowerInvariant() : "";
            if (mode == "--toggle") { SetEventIfExists(ToggleEventName); return; }
            if (mode == "--stop") { SetEventIfExists(StopEventName); return; }
            if (mode == "--taskbar-black") { TaskbarBlack.ApplyBlack(); return; }
            if (mode == "--taskbar-restore") { TaskbarBlack.Restore(); return; }

            bool createdNew;
            using (var mutex = new Mutex(true, MutexName, out createdNew))
            {
                if (!createdNew)
                {
                    Log("another host is running; exit");
                    return;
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
            Log("=== host v2 start ===");

            EventWaitHandle toggleEvent, stopEvent;
            try
            {
                toggleEvent = new EventWaitHandle(false, EventResetMode.AutoReset, ToggleEventName);
                stopEvent = new EventWaitHandle(false, EventResetMode.AutoReset, StopEventName);
            }
            catch (Exception ex)
            {
                Log("event init failed: " + ex.Message);
                return;
            }

            var eventThread = new Thread(delegate()
            {
                try
                {
                    while (true)
                    {
                        int idx = WaitHandle.WaitAny(new WaitHandle[] { toggleEvent, stopEvent });
                        if (idx == 1)
                        {
                            Log("stop requested -> restore desktop");
                            lock (Gate) { RestoreAll(); }
                            Environment.Exit(0);
                        }
                        Toggle();
                    }
                }
                catch (Exception ex) { Log("event thread error: " + ex.Message); }
            });
            eventThread.IsBackground = true;
            eventThread.Start();

            var hotkeyThread = new Thread(delegate()
            {
                try
                {
                    bool ok = RegisterHotKey(IntPtr.Zero, 1, MOD_CONTROL | MOD_ALT, VK_B);
                    Log("hotkey ctrl+alt+b registered: " + ok);
                    MSG msg;
                    while (GetMessage(out msg, IntPtr.Zero, 0, 0) > 0)
                    {
                        if (msg.message == WM_HOTKEY) { Toggle(); }
                    }
                }
                catch (Exception ex) { Log("hotkey thread error: " + ex.Message); }
            });
            hotkeyThread.IsBackground = true;
            hotkeyThread.Start();

            while (true)
            {
                try { Tick(); }
                catch (Exception ex) { Log("tick error: " + ex.Message); }
                Thread.Sleep(3000);
            }
        }

        private static void Tick()
        {
            lock (Gate)
            {
                if (!IsWindow(_chrome))
                {
                    _chrome = Acquire();
                    if (_chrome == IntPtr.Zero) return;
                    _interactive = false; // 新窗口默认回到桌面内嵌
                }

                if (_interactive) return;

                if (!IsWindow(_defView))
                {
                    IntPtr host;
                    FindDefView(out host, out _defView);
                    _iconList = IntPtr.Zero;
                    Log("defview=" + _defView);
                }
                if (!IsWindow(_defView)) return;

                if (GetParent(_chrome) != _defView)
                {
                    Mount();
                }
                else
                {
                    CorrectSize();
                }

                // 图标列表保持隐藏
                if (!IsWindow(_iconList))
                {
                    _iconList = IconList(_defView);
                }
                if (IsWindow(_iconList) && IsWindowVisible(_iconList))
                {
                    ShowWindow(_iconList, SW_HIDE);
                }
            }
        }

        private static IntPtr Acquire()
        {
            IntPtr w = FindWallboardWindow();
            if (w != IntPtr.Zero)
            {
                Log("wallboard found hwnd=" + w);
            }
            else
            {
                w = LaunchWallboard();
            }
            if (w != IntPtr.Zero)
            {
                _origStyle = GetWindowLong(w, GWL_STYLE);
                _origEx = GetWindowLong(w, GWL_EXSTYLE);
                _iconList = IntPtr.Zero;
                Log("acquired hwnd=" + w + " style=0x" + _origStyle.ToString("X8"));
            }
            return w;
        }

        private static void Toggle()
        {
            lock (Gate)
            {
                if (!IsWindow(_chrome))
                {
                    _chrome = Acquire();
                    if (_chrome == IntPtr.Zero) return;
                }
                _interactive = !_interactive;
                if (_interactive) Unmount();
                else Mount();
                Log("toggle interactive=" + _interactive);
            }
        }

        private static RECT WorkArea()
        {
            RECT r;
            SystemParametersInfo(SPI_GETWORKAREA, 0, out r, 0);
            return r;
        }

        private static void Mount()
        {
            if (!IsWindow(_chrome) || !IsWindow(_defView)) return;

            // 隐藏桌面图标
            if (!IsWindow(_iconList)) _iconList = IconList(_defView);
            if (IsWindow(_iconList)) ShowWindow(_iconList, SW_HIDE);

            int style = GetWindowLong(_chrome, GWL_STYLE);
            style = (style | WS_CHILD | WS_VISIBLE)
                    & ~(WS_POPUP | WS_CAPTION | WS_THICKFRAME | WS_SYSMENU
                        | WS_MINIMIZEBOX | WS_MAXIMIZEBOX | WS_BORDER | WS_DLGFRAME);
            SetWindowLong(_chrome, GWL_STYLE, style);

            int ex = GetWindowLong(_chrome, GWL_EXSTYLE);
            ex = (ex | WS_EX_TOOLWINDOW) & ~WS_EX_APPWINDOW;
            SetWindowLong(_chrome, GWL_EXSTYLE, ex);

            SetParent(_chrome, _defView);

            RECT wa = WorkArea();
            int mountW = wa.Right - wa.Left;
            int mountH = wa.Bottom - wa.Top;
            // 负偏移：Chrome 自绘标题栏移出 DefView 客户区（被裁剪不可见），页面内容顶到 0
            MoveWindow(_chrome, 0, -CaptionH, mountW, mountH + CaptionH, true);
            ShowWindow(_chrome, SW_SHOW);
            Log("mounted -> defview=" + _defView + " size=" + mountW + "x" + mountH + " (caption -" + CaptionH + ")");
        }

        private static void Unmount()
        {
            if (!IsWindow(_chrome)) return;

            SetParent(_chrome, IntPtr.Zero);
            if (_origStyle != int.MinValue) SetWindowLong(_chrome, GWL_STYLE, _origStyle);
            SetWindowLong(_chrome, GWL_EXSTYLE, _origEx);

            // 恢复桌面图标
            if (IsWindow(_defView))
            {
                IntPtr lv = IconList(_defView);
                if (IsWindow(lv)) ShowWindow(lv, SW_SHOW);
            }

            RECT wa = WorkArea();
            int w = Math.Min(1200, wa.Right - wa.Left - 80);
            int h = Math.Min(760, wa.Bottom - wa.Top - 80);
            MoveWindow(_chrome, 60, 50, w, h, true);
            ShowWindow(_chrome, SW_SHOWNORMAL);
            SetForegroundWindow(_chrome);
            Log("unmounted -> normal window");
        }

        private static void RestoreAll()
        {
            if (IsWindow(_chrome))
            {
                SetParent(_chrome, IntPtr.Zero);
                if (_origStyle != int.MinValue) SetWindowLong(_chrome, GWL_STYLE, _origStyle);
                SetWindowLong(_chrome, GWL_EXSTYLE, _origEx);
                ShowWindow(_chrome, SW_SHOWNORMAL);
            }
            IntPtr host, dv;
            FindDefView(out host, out dv);
            IntPtr lv = dv != IntPtr.Zero ? IconList(dv) : IntPtr.Zero;
            if (IsWindow(lv)) ShowWindow(lv, SW_SHOW);
            Log("restore done");
        }

        private static void CorrectSize()
        {
            if (!IsWindow(_chrome)) return;
            RECT wa = WorkArea();
            RECT rc;
            if (GetWindowRect(_chrome, out rc))
            {
                int cw = rc.Right - rc.Left;
                int ch = rc.Bottom - rc.Top;
                int w = wa.Right - wa.Left;
                int h = wa.Bottom - wa.Top;
                if (cw != w || ch != h + CaptionH)
                {
                    MoveWindow(_chrome, 0, -CaptionH, w, h + CaptionH, true);
                    Log("resize " + cw + "x" + ch + " -> " + w + "x" + (h + CaptionH));
                }
            }
        }

        private static IntPtr IconList(IntPtr defView)
        {
            IntPtr lv = FindWindowEx(defView, IntPtr.Zero, "SysListView32", "FolderView");
            if (lv == IntPtr.Zero) lv = FindWindowEx(defView, IntPtr.Zero, "SysListView32", null);
            return lv;
        }

        private static void FindDefView(out IntPtr host, out IntPtr defView)
        {
            IntPtr h = IntPtr.Zero;
            IntPtr dv = IntPtr.Zero;
            _callback = delegate(IntPtr w, IntPtr l)
            {
                IntPtr d = FindWindowEx(w, IntPtr.Zero, "SHELLDLL_DefView", null);
                if (d != IntPtr.Zero)
                {
                    h = w;
                    dv = d;
                    return false;
                }
                return true;
            };
            EnumWindows(_callback, IntPtr.Zero);
            host = h;
            defView = dv;
        }

        private static bool MatchWallboard(IntPtr h)
        {
            if (!IsWindow(h) || !IsWindowVisible(h) || IsIconic(h)) return false;
            var cls = new StringBuilder(256);
            GetClassName(h, cls, cls.Capacity);
            if (cls.ToString() != "Chrome_WidgetWin_1") return false;
            uint pid;
            GetWindowThreadProcessId(h, out pid);
            try
            {
                if (!string.Equals(Process.GetProcessById((int)pid).ProcessName, "chrome", StringComparison.OrdinalIgnoreCase)) return false;
            }
            catch (Exception) { return false; }

            RECT rc;
            if (!GetWindowRect(h, out rc)) return false;
            if (rc.Right - rc.Left < 400 || rc.Bottom - rc.Top < 300) return false;

            int len = GetWindowTextLength(h);
            if (len <= 0) return false;
            var sb = new StringBuilder(len + 2);
            GetWindowText(h, sb, sb.Capacity);
            string title = sb.ToString();
            for (int i = 0; i < TitleHints.Length; i++)
            {
                if (title.IndexOf(TitleHints[i], StringComparison.OrdinalIgnoreCase) >= 0) return true;
            }
            return false;
        }

        private static IntPtr FindWallboardWindow()
        {
            IntPtr best = IntPtr.Zero;
            long bestArea = 0;
            _callback = delegate(IntPtr h, IntPtr l)
            {
                if (!MatchWallboard(h)) return true;
                RECT rc;
                GetWindowRect(h, out rc);
                long area = (long)(rc.Right - rc.Left) * (rc.Bottom - rc.Top);
                if (area > bestArea)
                {
                    bestArea = area;
                    best = h;
                }
                return true;
            };
            EnumWindows(_callback, IntPtr.Zero);
            return best;
        }

        private static List<IntPtr> AllChromeWindows()
        {
            var list = new List<IntPtr>();
            _callback = delegate(IntPtr h, IntPtr l)
            {
                if (!IsWindowVisible(h)) return true;
                var cls = new StringBuilder(256);
                GetClassName(h, cls, cls.Capacity);
                if (cls.ToString() != "Chrome_WidgetWin_1") return true;
                uint pid;
                GetWindowThreadProcessId(h, out pid);
                try
                {
                    if (string.Equals(Process.GetProcessById((int)pid).ProcessName, "chrome", StringComparison.OrdinalIgnoreCase))
                    {
                        list.Add(h);
                    }
                }
                catch (Exception) { }
                return true;
            };
            EnumWindows(_callback, IntPtr.Zero);
            return list;
        }

        private static IntPtr LaunchWallboard()
        {
            var before = new HashSet<IntPtr>(AllChromeWindows());
            try
            {
                var psi = new ProcessStartInfo(ChromePath);
                psi.Arguments =
                    "--app=" + Url +
                    " --user-data-dir=\"" + ProfileDir + "\"" +
                    " --no-first-run --no-default-browser-check" +
                    " --disable-background-timer-throttling --disable-backgrounding-occluded-windows" +
                    " --disable-renderer-backgrounding --disable-features=CalculateNativeWinOcclusion" +
                    " --remote-debugging-port=9223";
                psi.UseShellExecute = false;
                Process.Start(psi);
                Log("chrome launch requested");
            }
            catch (Exception ex)
            {
                Log("launch error: " + ex.Message);
                return IntPtr.Zero;
            }

            for (int i = 0; i < 60; i++)
            {
                Thread.Sleep(500);
                IntPtr byTitle = FindWallboardWindow();
                if (byTitle != IntPtr.Zero) return byTitle;
                var now = AllChromeWindows();
                foreach (IntPtr h in now)
                {
                    if (!before.Contains(h))
                    {
                        Log("new chrome window via diff: " + h);
                        return h;
                    }
                }
            }
            Log("wallboard window not found after launch");
            return IntPtr.Zero;
        }

        private static void Log(string msg)
        {
            try
            {
                Directory.CreateDirectory(LogDir);
                var fi = new FileInfo(LogPath);
                if (fi.Exists && fi.Length > 1024 * 1024) fi.Delete();
                File.AppendAllText(LogPath,
                    DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss") + " " + msg + Environment.NewLine,
                    Encoding.UTF8);
            }
            catch (Exception) { }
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
