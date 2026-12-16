// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { spawn, type ChildProcess } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join } from 'node:path'

/**
 * PowerShell 解释器:pwsh 7 优先、系统自带 powershell.exe 兜底。
 * 口径与仓内 scripts/lib/pwsh-bin.mjs 一致(该文件是脚本层单一源,包内独立运行不跨包 import)。
 */
function resolvePowerShell(): string {
  const override = String(process.env.IHUI_PWSH_PATH ?? '').trim()
  if (override) return override
  const programFiles = process.env.ProgramFiles || process.env.ProgramW6432 || 'C:\\Program Files'
  const localAppData = process.env.LOCALAPPDATA || ''
  const candidates = [
    join(programFiles, 'PowerShell', '7', 'pwsh.exe'),
    join(programFiles, 'PowerShell', '6', 'pwsh.exe'),
    ...(localAppData ? [join(localAppData, 'Microsoft', 'WindowsApps', 'pwsh.exe')] : []),
  ]
  for (const candidate of candidates) {
    if (existsSync(candidate)) return candidate
  }
  return join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe')
}

/**
 * Windows Job Object 看守进程。
 *
 * Node 本身没有 Win32 Job Object API,所以用一个极小的 PowerShell 看守进程:
 * 它按 worker PID 打开进程、创建带 KILL_ON_JOB_CLOSE 的 Job Object、把 worker
 * 分配进去,然后一直持有 Job 句柄直到宿主退出。宿主结束时杀掉看守进程,
 * Windows 关闭 Job 句柄时会终止 worker 及其全部后代——包括程序主动
 * `detached` 出来的进程,以及 worker 先 `process.exit` 后遗留的孙进程。
 *
 * 分配必须在发 init 之前完成,否则程序可能在 Job 建立前就 spawn 出逃逸进程。
 * 看守进程只持有 Job 句柄,不代理 worker 的 stdio/IPC;因此不会碰协议通道。
 */
export interface WindowsJobGuard {
  /** 看守进程;调用方只用于诊断,不直接向它写协议。 */
  readonly process: ChildProcess
  /** Job 是否已成功建立并分配;失败时调用方回退 taskkill。 */
  readonly assigned: Promise<boolean>
  /** 杀掉看守进程并等待 Job 关闭;返回是否曾经成功分配。 */
  terminate(): Promise<boolean>
}

const GUARD_TIMEOUT_MS = 2_000
const GUARD_EXIT_TIMEOUT_MS = 1_000

export function startWindowsJobGuard(
  worker: ChildProcess,
  scriptPath: string,
  parentPid = process.pid,
): WindowsJobGuard | undefined {
  const pid = worker.pid
  if (process.platform !== 'win32' || pid === undefined) return undefined

  const helper = spawn(
    resolvePowerShell(),
    [
      '-NoProfile',
      '-NonInteractive',
      '-ExecutionPolicy',
      'Bypass',
      '-File',
      scriptPath,
      '-WorkerPid',
      String(pid),
      '-ParentPid',
      String(parentPid),
    ],
    {
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe'],
    },
  )

  let assignedResolve: (value: boolean) => void = () => {}
  const assigned = new Promise<boolean>((resolve) => {
    assignedResolve = resolve
  })
  let settled = false
  const finishAssigned = (value: boolean): void => {
    if (settled) return
    settled = true
    assignedResolve(value)
  }

  const timer = setTimeout(() => finishAssigned(false), GUARD_TIMEOUT_MS)
  helper.stdout?.on('data', (chunk: Buffer | string) => {
    if (String(chunk).includes('ASSIGNED')) {
      clearTimeout(timer)
      finishAssigned(true)
    }
  })
  helper.once('error', () => {
    clearTimeout(timer)
    finishAssigned(false)
  })
  helper.once('exit', () => {
    clearTimeout(timer)
    finishAssigned(false)
  })

  let terminatePromise: Promise<boolean> | undefined
  const terminate = (): Promise<boolean> => {
    if (terminatePromise !== undefined) return terminatePromise
    terminatePromise = (async () => {
      const wasAssigned = await assigned
      try {
        helper.kill('SIGKILL')
      } catch {
        // 看守进程已经退出;Job 句柄随之关闭。
      }
      await waitForExit(helper, GUARD_EXIT_TIMEOUT_MS)
      return wasAssigned
    })()
    return terminatePromise
  }

  // 宿主若在 finish 前崩溃,看守进程自己看到父 PID 消失后退出,Job 随之关闭。
  return { process: helper, assigned, terminate }
}

function waitForExit(child: ChildProcess, timeoutMs: number): Promise<void> {
  if (child.exitCode !== null) return Promise.resolve()
  return new Promise((resolve) => {
    let done = false
    const settle = (): void => {
      if (done) return
      done = true
      clearTimeout(timer)
      resolve()
    }
    const timer = setTimeout(settle, timeoutMs)
    child.once('close', settle)
    child.once('exit', settle)
  })
}

/** PowerShell 源码;只负责建立/持有 Job,不碰 worker 的协议流。 */
export const PTC_JOB_GUARD_SCRIPT = String.raw`
param(
  [Parameter(Mandatory = $true)][int]$WorkerPid,
  [Parameter(Mandatory = $true)][int]$ParentPid
)

$code = @"
using System;
using System.Runtime.InteropServices;

public static class IhuiJobGuard {
  [StructLayout(LayoutKind.Sequential)]
  public struct JOBOBJECT_BASIC_LIMIT_INFORMATION {
    public long PerProcessUserTimeLimit;
    public long PerJobUserTimeLimit;
    public uint LimitFlags;
    public UIntPtr MinimumWorkingSetSize;
    public UIntPtr MaximumWorkingSetSize;
    public uint ActiveProcessLimit;
    public UIntPtr Affinity;
    public uint PriorityClass;
    public uint SchedulingClass;
  }

  [StructLayout(LayoutKind.Sequential)]
  public struct IO_COUNTERS {
    public ulong ReadOperationCount;
    public ulong WriteOperationCount;
    public ulong OtherOperationCount;
    public ulong ReadTransferCount;
    public ulong WriteTransferCount;
    public ulong OtherTransferCount;
  }

  [StructLayout(LayoutKind.Sequential)]
  public struct JOBOBJECT_EXTENDED_LIMIT_INFORMATION {
    public JOBOBJECT_BASIC_LIMIT_INFORMATION BasicLimitInformation;
    public IO_COUNTERS IoInfo;
    public UIntPtr ProcessMemoryLimit;
    public UIntPtr JobMemoryLimit;
    public UIntPtr PeakProcessMemoryUsed;
    public UIntPtr PeakJobMemoryUsed;
  }

  [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
  private static extern IntPtr CreateJobObject(IntPtr attributes, string name);

  [DllImport("kernel32.dll", SetLastError = true)]
  private static extern bool SetInformationJobObject(
    IntPtr job, int infoClass, IntPtr info, uint length);

  [DllImport("kernel32.dll", SetLastError = true)]
  private static extern bool AssignProcessToJobObject(IntPtr job, IntPtr process);

  [DllImport("kernel32.dll", SetLastError = true)]
  private static extern IntPtr OpenProcess(uint access, bool inherit, uint pid);

  [DllImport("kernel32.dll", SetLastError = true)]
  private static extern bool CloseHandle(IntPtr handle);

  public static IntPtr CreateAndAssign(int pid) {
    IntPtr job = CreateJobObject(IntPtr.Zero, null);
    if (job == IntPtr.Zero) return IntPtr.Zero;

    var info = new JOBOBJECT_EXTENDED_LIMIT_INFORMATION();
    info.BasicLimitInformation.LimitFlags = 0x2000; // KILL_ON_JOB_CLOSE
    int size = Marshal.SizeOf(typeof(JOBOBJECT_EXTENDED_LIMIT_INFORMATION));
    IntPtr buffer = Marshal.AllocHGlobal(size);
    try {
      Marshal.StructureToPtr(info, buffer, false);
      if (!SetInformationJobObject(job, 9, buffer, (uint)size)) {
        CloseHandle(job);
        return IntPtr.Zero;
      }
    } finally {
      Marshal.FreeHGlobal(buffer);
    }

    IntPtr process = OpenProcess(0x0100 | 0x0001 | 0x1000, false, (uint)pid);
    if (process == IntPtr.Zero) {
      CloseHandle(job);
      return IntPtr.Zero;
    }
    try {
      if (!AssignProcessToJobObject(job, process)) {
        CloseHandle(job);
        return IntPtr.Zero;
      }
    } finally {
      CloseHandle(process);
    }
    return job;
  }
}
"@

Add-Type -TypeDefinition $code -ErrorAction Stop
$job = [IhuiJobGuard]::CreateAndAssign($WorkerPid)
if ($job -eq [IntPtr]::Zero) {
  [Console]::Out.WriteLine('FAILED')
  [Console]::Out.Flush()
  exit 1
}
[Console]::Out.WriteLine('ASSIGNED')
[Console]::Out.Flush()

while (Get-Process -Id $ParentPid -ErrorAction SilentlyContinue) {
  Start-Sleep -Milliseconds 250
}
exit 0
`
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
