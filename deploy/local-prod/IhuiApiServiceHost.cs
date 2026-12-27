// 【装车状态 2026-12-14 — 读之前先看这三行】
// 本宿主**尚未被生产采用**：生产服务 IHUI-API 的 ImagePath 指向 nssm.exe，由 NSSM 包装
// run-api*.ps1 执行（服务清单见 deploy/win/autonomy-manifest.json 的 IHUI-API-BLUE / IHUI-API-GREEN）。
// 若要改用它，必须先解决三处硬编码：ServiceName 只能服务一个实例、_entry 写死 8805 启动器、
// _workDir/_log 写死开发机路径 —— 蓝绿两套需要参数化。在此之前，请勿据此判断"项目已有自研服务宿主可用"。
using System;
using System.Diagnostics;
using System.IO;
using System.ServiceProcess;
using System.Timers;

public sealed class IhuiApiServiceHost : ServiceBase
{
    private readonly string _pwsh = @"C:\Program Files\PowerShell\7\pwsh.exe";
    private readonly string _entry = @"C:\IHUI-AI\deploy\local-prod\run-api-8805-service.ps1";
    private readonly string _workDir = @"C:\IHUI-AI";
    private readonly string _log = @"C:\IHUI-AI\logs\api-service-host.log";
    private Process _child;
    private Timer _timer;
    private volatile bool _stopping;

    public IhuiApiServiceHost()
    {
        ServiceName = "IHUI-API";
        CanStop = true;
        CanShutdown = true;
        AutoLog = true;
    }

    protected override void OnStart(string[] args)
    {
        _stopping = false;
        Log("OnStart");
        StartChild();
        _timer = new Timer(5000);
        _timer.AutoReset = true;
        _timer.Elapsed += OnTimer;
        _timer.Start();
    }

    private void StartChild()
    {
        try
        {
            var psi = new ProcessStartInfo(_pwsh,
                "-NoLogo -NoProfile -NonInteractive -ExecutionPolicy Bypass -File \"" + _entry + "\"");
            psi.UseShellExecute = false;
            psi.CreateNoWindow = true;
            psi.WorkingDirectory = _workDir;
            _child = Process.Start(psi);
            Log("child started pid=" + (_child == null ? "null" : _child.Id.ToString()));
        }
        catch (Exception ex)
        {
            _child = null;
            Log("start child error: " + ex.Message);
        }
    }

    private void OnTimer(object sender, ElapsedEventArgs e)
    {
        if (_stopping) return;
        try
        {
            if (_child == null || _child.HasExited)
            {
                int code = -1;
                try { if (_child != null) code = _child.ExitCode; } catch { }
                Log("child exited code=" + code + ", restarting in-place");
                try { if (_child != null) _child.Dispose(); } catch { }
                _child = null;
                StartChild();
            }
        }
        catch (Exception ex)
        {
            Log("timer error: " + ex.Message);
        }
    }

    protected override void OnStop()
    {
        Log("OnStop");
        _stopping = true;
        if (_timer != null)
        {
            _timer.Stop();
            _timer.Dispose();
            _timer = null;
        }
        StopChild();
    }

    protected override void OnShutdown()
    {
        Log("OnShutdown");
        _stopping = true;
        if (_timer != null)
        {
            _timer.Stop();
            _timer.Dispose();
            _timer = null;
        }
        StopChild();
        base.OnShutdown();
    }

    private void StopChild()
    {
        if (_child == null) return;
        try
        {
            if (!_child.HasExited)
            {
                string taskkill = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.System), "taskkill.exe");
                var psi = new ProcessStartInfo(taskkill, "/PID " + _child.Id + " /T /F");
                psi.UseShellExecute = false;
                psi.CreateNoWindow = true;
                Process.Start(psi);
                _child.WaitForExit(5000);
            }
        }
        catch (Exception ex)
        {
            Log("stop child error: " + ex.Message);
        }
        finally
        {
            try { _child.Dispose(); } catch { }
            _child = null;
        }
    }

    private void Log(string text)
    {
        try
        {
            Directory.CreateDirectory(Path.GetDirectoryName(_log));
            File.AppendAllText(_log, DateTime.Now.ToString("o") + " " + text + Environment.NewLine);
        }
        catch { }
    }

    public static void Main()
    {
        ServiceBase.Run(new IhuiApiServiceHost());
    }
}
