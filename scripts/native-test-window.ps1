param(
  [Parameter(Mandatory)][ValidateSet('snapshot','restore','request-close','terminate')][string]$Action,
  [Parameter(Mandatory)][int]$TargetProcessId,
  [Parameter(Mandatory)][string]$ExpectedExecutable,
  [Parameter(Mandatory)][long]$LaunchedAfterUnixMs,
  [string]$ExpectedStartTicks = '',
  [string]$ExpectedProfile = '',
  [int]$DebugPort = 0
)
$ErrorActionPreference = 'Stop'
$target = Get-Process -Id $TargetProcessId -ErrorAction SilentlyContinue
if (-not $target) { @{ exists = $false } | ConvertTo-Json -Compress; exit 0 }
$expectedPath = [IO.Path]::GetFullPath($ExpectedExecutable)
if (-not [StringComparer]::OrdinalIgnoreCase.Equals($target.Path, $expectedPath)) { throw 'Native test process executable identity changed.' }
$started = $target.StartTime.ToUniversalTime()
if ($started -lt [DateTimeOffset]::FromUnixTimeMilliseconds($LaunchedAfterUnixMs - 1500).UtcDateTime) { throw 'Refusing a native process that predates this test launch.' }
if ($ExpectedStartTicks -and $started.Ticks.ToString() -ne $ExpectedStartTicks) { throw 'Native test process start identity changed.' }
Add-Type -TypeDefinition @'
using System;
using System.Text;
using System.Runtime.InteropServices;
public static class AdminDeskNativeTestWindow {
  public delegate bool EnumWindowCallback(IntPtr handle, IntPtr parameter);
  [DllImport("user32.dll")] public static extern bool EnumWindows(EnumWindowCallback callback, IntPtr parameter);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr handle, out uint processId);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr handle);
  [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr handle);
  [DllImport("user32.dll")] public static extern bool IsZoomed(IntPtr handle);
  [DllImport("user32.dll")] public static extern bool ShowWindowAsync(IntPtr handle, int command);
  [DllImport("user32.dll")] public static extern bool PostMessage(IntPtr handle, uint message, IntPtr wParam, IntPtr lParam);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern int GetWindowText(IntPtr handle, StringBuilder text, int count);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr handle, out Rectangle rectangle);
  public struct Rectangle { public int Left; public int Top; public int Right; public int Bottom; }
  public static IntPtr Find(int processId) {
    IntPtr found = IntPtr.Zero;
    EnumWindows((handle, parameter) => {
      uint owner; GetWindowThreadProcessId(handle, out owner);
      var title = new StringBuilder(256); GetWindowText(handle, title, title.Capacity);
      if (owner == processId && IsWindowVisible(handle) && title.ToString() == "Silug AdminDesk") { found = handle; return false; }
      return true;
    }, IntPtr.Zero);
    return found;
  }
}
'@
$handle = [AdminDeskNativeTestWindow]::Find($TargetProcessId)
if ($Action -eq 'terminate') { Stop-Process -Id $TargetProcessId; @{ terminated = $true } | ConvertTo-Json -Compress; exit 0 }
if ($handle -eq [IntPtr]::Zero) { @{ exists = $true; handle = '0'; startTicks = $started.Ticks.ToString() } | ConvertTo-Json -Compress; exit 0 }
if ($Action -eq 'restore') { [AdminDeskNativeTestWindow]::ShowWindowAsync($handle, 9) | Out-Null }
if ($Action -eq 'request-close') { [AdminDeskNativeTestWindow]::PostMessage($handle, 0x0010, [IntPtr]::Zero, [IntPtr]::Zero) | Out-Null }
$title = [Text.StringBuilder]::new(256)
[AdminDeskNativeTestWindow]::GetWindowText($handle, $title, $title.Capacity) | Out-Null
$rectangle = [AdminDeskNativeTestWindow+Rectangle]::new()
[AdminDeskNativeTestWindow]::GetWindowRect($handle, [ref]$rectangle) | Out-Null
$debugOwned = $null
if ($DebugPort -gt 0) {
  $listeners = @(foreach ($line in (& "$env:SystemRoot\System32\netstat.exe" -ano -p tcp)) {
    $parts = $line.Trim().Split([char[]]" `t", [StringSplitOptions]::RemoveEmptyEntries)
    if ($parts.Length -eq 5 -and $parts[0] -eq 'TCP' -and $parts[1] -match ":$DebugPort$" -and $parts[3] -eq 'LISTENING') {
      @{ LocalAddress=$parts[1].Substring(0, $parts[1].LastIndexOf(':')).Trim('[',']'); OwningProcess=[int]$parts[4] }
    }
  })
  $debugOwned = $listeners.Count -gt 0
  foreach ($listener in $listeners) {
    if ($listener.LocalAddress -notin @('127.0.0.1','::1')) { throw 'Native test debug endpoint is not loopback-only.' }
    $ancestorId = [int]$listener.OwningProcess
    $owned = $false
    for ($level = 0; $level -lt 12 -and $ancestorId -gt 0; $level++) {
      if ($ancestorId -eq $TargetProcessId) { $owned = $true; break }
      $ancestor = Get-CimInstance Win32_Process -Filter "ProcessId=$ancestorId" -ErrorAction SilentlyContinue
      if (-not $ancestor) { break }
      if ($level -eq 0 -and (-not $ExpectedProfile -or $ancestor.CommandLine.IndexOf($ExpectedProfile, [StringComparison]::OrdinalIgnoreCase) -lt 0)) { throw 'The native WebView is not using the isolated test profile.' }
      $ancestorId = [int]$ancestor.ParentProcessId
    }
    if (-not $owned) { throw 'Refusing a debug endpoint outside this native test process tree.' }
  }
}
@{
  exists = $true
  processId = $TargetProcessId
  executable = $target.Path
  startTicks = $started.Ticks.ToString()
  handle = $handle.ToInt64().ToString()
  title = $title.ToString()
  minimized = [AdminDeskNativeTestWindow]::IsIconic($handle)
  maximized = [AdminDeskNativeTestWindow]::IsZoomed($handle)
  debugLoopbackOwned = $debugOwned
  isolatedProfileVerified = $(if ($DebugPort -gt 0) { [bool]$debugOwned } else { $null })
  bounds = @{ left=$rectangle.Left; top=$rectangle.Top; right=$rectangle.Right; bottom=$rectangle.Bottom }
} | ConvertTo-Json -Depth 3 -Compress
