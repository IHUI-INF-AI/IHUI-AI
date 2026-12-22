# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# Copy a read-only snapshot of Doubao's locked Cookies DB from the running NetworkService process.
# Duplicates the already-open file handle and maps its bytes; never closes the client or edits the source DB.
# Output is only pid/byte count; no cookie plaintext is read or printed.
param(
  [Parameter(Mandatory = $true)][string]$SourcePath,
  [Parameter(Mandatory = $true)][string]$OutPath
)

$ErrorActionPreference = 'Stop'

$code = @'
using System;
using System.Runtime.InteropServices;
using System.Text;
using System.IO;

public static class DoubaoHandleSnap {
  const int SystemExtendedHandleInformation = 64;
  const uint PROCESS_DUP_HANDLE = 0x0040;
  const uint DUPLICATE_SAME_ACCESS = 0x0002;
  const uint FILE_NAME_NORMALIZED = 0x0;
  const uint VOLUME_NAME_DOS = 0x0;
  const uint PAGE_READONLY = 0x02;
  const uint FILE_MAP_READ = 0x0004;

  [StructLayout(LayoutKind.Sequential)]
  struct SYSTEM_HANDLE_ENTRY_EX {
    public IntPtr Object;
    public UIntPtr UniqueProcessId;
    public UIntPtr HandleValue;
    public uint GrantedAccess;
    public ushort CreatorBackTraceIndex;
    public ushort ObjectTypeIndex;
    public uint HandleAttributes;
    public uint Reserved;
  }

  [DllImport("ntdll.dll")]
  static extern int NtQuerySystemInformation(int infoClass, IntPtr info, int len, out int retLen);
  [DllImport("kernel32.dll", SetLastError = true)]
  static extern IntPtr OpenProcess(uint access, bool inherit, uint pid);
  [DllImport("kernel32.dll", SetLastError = true)]
  static extern bool CloseHandle(IntPtr h);
  [DllImport("kernel32.dll", SetLastError = true)]
  static extern bool DuplicateHandle(IntPtr srcProc, IntPtr srcHandle, IntPtr dstProc, out IntPtr dup, uint access, bool inherit, uint options);
  [DllImport("kernel32.dll", SetLastError = true, CharSet = CharSet.Unicode)]
  static extern uint GetFinalPathNameByHandle(IntPtr h, StringBuilder buf, uint len, uint flags);
  [DllImport("kernel32.dll", SetLastError = true)]
  static extern bool GetFileSizeEx(IntPtr h, out long size);
  [DllImport("kernel32.dll", SetLastError = true, CharSet = CharSet.Unicode)]
  static extern IntPtr CreateFileMapping(IntPtr h, IntPtr secAttr, uint protect, uint maxHigh, uint maxLow, string name);
  [DllImport("kernel32.dll", SetLastError = true)]
  static extern IntPtr MapViewOfFile(IntPtr map, uint access, uint offHigh, uint offLow, UIntPtr bytes);
  [DllImport("kernel32.dll", SetLastError = true)]
  static extern bool UnmapViewOfFile(IntPtr addr);

  static IntPtr QuerySnapshot() {
    int len = 1 << 20;
    for (int attempt = 0; attempt < 8; attempt++) {
      IntPtr buf = Marshal.AllocHGlobal(len);
      int ret;
      int status = NtQuerySystemInformation(SystemExtendedHandleInformation, buf, len, out ret);
      if (status == 0) return buf;
      Marshal.FreeHGlobal(buf);
      if (status == unchecked((int)0xC0000004)) { len *= 2; continue; }
      throw new Exception("NtQuerySystemInformation failed 0x" + status.ToString("X8"));
    }
    throw new Exception("NtQuerySystemInformation buffer too small");
  }

  public static string CopyFromProcess(uint pid, string wantedPath, string outPath) {
    IntPtr snap = QuerySnapshot();
    IntPtr proc = IntPtr.Zero;
    try {
      int count = Marshal.ReadInt32(snap);
      IntPtr p = IntPtr.Add(snap, IntPtr.Size * 2);
      int entrySize = Marshal.SizeOf(typeof(SYSTEM_HANDLE_ENTRY_EX));
      proc = OpenProcess(PROCESS_DUP_HANDLE, false, pid);
      if (proc == IntPtr.Zero) throw new Exception("OpenProcess failed " + Marshal.GetLastWin32Error());
      string normalized = Path.GetFullPath(wantedPath).ToLowerInvariant();
      for (int i = 0; i < count; i++) {
        var e = (SYSTEM_HANDLE_ENTRY_EX)Marshal.PtrToStructure(p, typeof(SYSTEM_HANDLE_ENTRY_EX));
        p = IntPtr.Add(p, entrySize);
        if (e.UniqueProcessId.ToUInt64() != pid) continue;
        IntPtr dup;
        if (!DuplicateHandle(proc, new IntPtr((long)e.HandleValue.ToUInt64()), new IntPtr(-1), out dup, 0, false, DUPLICATE_SAME_ACCESS)) continue;
        try {
          var sb = new StringBuilder(1024);
          uint n = GetFinalPathNameByHandle(dup, sb, (uint)sb.Capacity, FILE_NAME_NORMALIZED | VOLUME_NAME_DOS);
          if (n == 0 || n >= sb.Capacity) continue;
          string name = sb.ToString();
          if (name.StartsWith(@"\\?\")) name = name.Substring(4);
          if (!string.Equals(name, wantedPath, StringComparison.OrdinalIgnoreCase)) continue;
          long size;
          if (!GetFileSizeEx(dup, out size)) throw new Exception("GetFileSizeEx failed " + Marshal.GetLastWin32Error());
          IntPtr map = CreateFileMapping(dup, IntPtr.Zero, PAGE_READONLY, 0, 0, null);
          if (map == IntPtr.Zero) throw new Exception("CreateFileMapping failed " + Marshal.GetLastWin32Error());
          try {
            IntPtr view = MapViewOfFile(map, FILE_MAP_READ, 0, 0, UIntPtr.Zero);
            if (view == IntPtr.Zero) throw new Exception("MapViewOfFile failed " + Marshal.GetLastWin32Error());
            try {
              byte[] bytes = new byte[size];
              Marshal.Copy(view, bytes, 0, checked((int)size));
              File.WriteAllBytes(outPath, bytes);
              return "OK pid=" + pid + " bytes=" + size;
            } finally { UnmapViewOfFile(view); }
          } finally { CloseHandle(map); }
        } catch (Exception ex) {
          if (ex.Message.Contains("CreateFileMapping") || ex.Message.Contains("MapViewOfFile") || ex.Message.Contains("GetFileSizeEx")) throw;
        } finally { CloseHandle(dup); }
      }
      return "NOT_FOUND pid=" + pid;
    } finally {
      if (proc != IntPtr.Zero) CloseHandle(proc);
      Marshal.FreeHGlobal(snap);
    }
  }
}
'@

Add-Type -TypeDefinition $code -Language CSharp
$procs = Get-CimInstance Win32_Process | Where-Object {
  $_.Name -eq 'Doubao.exe' -and $_.CommandLine -match 'network\.mojom\.NetworkService'
}
if (-not $procs) {
  Write-Output 'NO_NETWORK_SERVICE'
  exit 1
}
foreach ($p in $procs) {
  $r = [DoubaoHandleSnap]::CopyFromProcess([uint32]$p.ProcessId, $SourcePath, $OutPath)
  Write-Output $r
  if ($r -like 'OK*') { exit 0 }
}
exit 1
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
