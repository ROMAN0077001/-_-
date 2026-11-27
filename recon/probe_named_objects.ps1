$ErrorActionPreference = 'Continue'
Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
public static class NObj {
  [DllImport("kernel32.dll", SetLastError=true, CharSet=CharSet.Unicode)]
  public static extern IntPtr OpenFileMapping(uint access, bool inherit, string name);
  [DllImport("kernel32.dll", SetLastError=true, CharSet=CharSet.Unicode)]
  public static extern IntPtr OpenEvent(uint access, bool inherit, string name);
  [DllImport("kernel32.dll", SetLastError=true, CharSet=CharSet.Unicode)]
  public static extern IntPtr OpenMutex(uint access, bool inherit, string name);
  [DllImport("kernel32.dll", SetLastError=true)]
  public static extern bool CloseHandle(IntPtr h);
  public const uint FILE_MAP_READ=0x0004, FILE_MAP_WRITE=0x0002;
  public const uint SYNCHRONIZE=0x00100000, EVENT_MODIFY_STATE=0x0002;
}
"@
function TryObj($kind, $name, $access, $accessName) {
  $h = [IntPtr]::Zero
  switch ($kind) {
    'section' { $h = [NObj]::OpenFileMapping($access, $false, $name) }
    'event'   { $h = [NObj]::OpenEvent($access, $false, $name) }
    'mutex'   { $h = [NObj]::OpenMutex($access, $false, $name) }
  }
  $err = [Runtime.InteropServices.Marshal]::GetLastWin32Error()
  if ($h -ne [IntPtr]::Zero) {
    Write-Output ("[OPEN]  {0,-8} {1,-45} {2}" -f $kind, $name, $accessName)
    [void][NObj]::CloseHandle($h)
  } else {
    Write-Output ("[DENY]  {0,-8} {1,-45} {2} (win32={3})" -f $kind, $name, $accessName, $err)
  }
}
$sections = @("Global\SteamClientService_SharedMemFile","Global\SecureDesktopInput_mem","Global\SecureDesktop_MovieStream")
$events   = @("Global\SteamClientService_SharedMemLock")
$mutexes  = @("Global\SteamServiceUpdateMutex")
Write-Output ("User: {0} | Admin: {1}" -f $env:USERNAME, ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator))
foreach ($s in $sections) { TryObj 'section' $s ([NObj]::FILE_MAP_READ) 'READ'; TryObj 'section' $s ([NObj]::FILE_MAP_WRITE) 'WRITE' }
foreach ($e in $events)   { TryObj 'event'   $e ([NObj]::SYNCHRONIZE) 'WAIT'; TryObj 'event' $e ([NObj]::EVENT_MODIFY_STATE) 'SIGNAL' }
foreach ($m in $mutexes)  { TryObj 'mutex'   $m ([NObj]::SYNCHRONIZE) 'WAIT' }
