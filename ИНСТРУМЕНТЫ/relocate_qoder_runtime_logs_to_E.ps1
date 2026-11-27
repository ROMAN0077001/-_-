$ErrorActionPreference = 'Stop'

$sourceLogs = 'C:\Users\ragim\.qoder\logs'
$sourceProjects = 'C:\Users\ragim\.qoder\projects'
$sourceHistory = 'C:\Users\ragim\.qoder\file-history'
$sourceTmp = 'C:\Users\ragim\.qoder\tmp'
$sourceTemp = 'C:\Users\ragim\AppData\Local\Temp\qoder-cli'
$archiveRoot = Join-Path (Split-Path -Parent $PSScriptRoot) '_ARCHIVE_QODER_C'
$targetLogs = Join-Path $archiveRoot 'logs\runtime'
$targetProjects = Join-Path $archiveRoot 'projects_live'
$targetHistory = Join-Path $archiveRoot 'file_history_live'
$targetTmp = Join-Path $archiveRoot 'qoder_runtime_tmp_live'
$targetTemp = Join-Path $archiveRoot 'qoder_cli_temp_live'

function Get-TreeStats {
    param([Parameter(Mandatory = $true)][string]$Path)
    $files = @(Get-ChildItem -LiteralPath $Path -Recurse -File -Force -ErrorAction Stop)
    $bytes = 0L
    foreach ($file in $files) { $bytes += $file.Length }
    [pscustomobject]@{ Files = $files.Count; Bytes = $bytes }
}

function Assert-JunctionTarget {
    param([string]$Path, [string]$ExpectedTarget)
    $item = Get-Item -LiteralPath $Path -Force -ErrorAction Stop
    if (-not ($item.Attributes -band [System.IO.FileAttributes]::ReparsePoint)) {
        throw "Path is not a junction: $Path"
    }
    $actual = [System.IO.Path]::GetFullPath([string]$item.Target).TrimEnd('\')
    $expected = [System.IO.Path]::GetFullPath($ExpectedTarget).TrimEnd('\')
    if ($actual -ine $expected) {
        throw "Unexpected junction target. Actual: $actual; expected: $expected"
    }
}

function Move-TreeAndLink {
    param([string]$Source, [string]$Target)

    if (Test-Path -LiteralPath $Source) {
        $item = Get-Item -LiteralPath $Source -Force -ErrorAction Stop
        if ($item.Attributes -band [System.IO.FileAttributes]::ReparsePoint) {
            Assert-JunctionTarget -Path $Source -ExpectedTarget $Target
            Write-Host "Already linked: $Source -> $Target"
            return
        }
        if (Test-Path -LiteralPath $Target) {
            throw "Both source and destination exist; refusing to overwrite: $Source / $Target"
        }
        $before = Get-TreeStats -Path $Source
        Write-Host ("Moving {0} -> {1} ({2} files, {3:N0} bytes)" -f $Source, $Target, $before.Files, $before.Bytes)
        New-Item -ItemType Directory -Path (Split-Path -Parent $Target) -Force | Out-Null
        Move-Item -LiteralPath $Source -Destination $Target -ErrorAction Stop
        if (-not (Test-Path -LiteralPath $Target)) {
            throw "Destination is missing after move: $Target"
        }
        $after = Get-TreeStats -Path $Target
        if ($after.Files -ne $before.Files -or $after.Bytes -ne $before.Bytes) {
            throw ("Tree verification failed after move. Before: {0}/{1}; after: {2}/{3}. Files remain at {4}" -f $before.Files, $before.Bytes, $after.Files, $after.Bytes, $Target)
        }
        Write-Host ("Verified: {0} files, {1:N0} bytes" -f $after.Files, $after.Bytes)
    } elseif (Test-Path -LiteralPath $Target) {
        Write-Host "Source is absent; destination already contains the moved tree: $Target"
    } else {
        throw "Neither source nor destination exists: $Source / $Target"
    }

    if (-not (Test-Path -LiteralPath $Source)) {
        New-Item -ItemType Directory -Path (Split-Path -Parent $Source) -Force | Out-Null
        New-Item -ItemType Junction -Path $Source -Target $Target -ErrorAction Stop | Out-Null
    }
    Assert-JunctionTarget -Path $Source -ExpectedTarget $Target
    Write-Host "Linked: $Source -> $Target"
}

$running = @(Get-Process -Name Qoder -ErrorAction SilentlyContinue)
if ($running.Count -gt 0) {
    Write-Host 'Qoder is still running. Close every Qoder window and run this script again.'
    $running | Select-Object Id, ProcessName, Path | Format-Table -AutoSize
    exit 2
}

New-Item -ItemType Directory -Path $archiveRoot -Force | Out-Null
$transcript = Join-Path $archiveRoot ('relocate_qoder_runtime_logs_' + (Get-Date -Format 'yyyyMMdd_HHmmss') + '.log')
Start-Transcript -Path $transcript | Out-Null
try {
    Move-TreeAndLink -Source $sourceLogs -Target $targetLogs
    Move-TreeAndLink -Source $sourceProjects -Target $targetProjects
    Move-TreeAndLink -Source $sourceHistory -Target $targetHistory
    Move-TreeAndLink -Source $sourceTmp -Target $targetTmp
    Move-TreeAndLink -Source $sourceTemp -Target $targetTemp
    Write-Host 'Relocation completed and verified.'
} finally {
    Stop-Transcript | Out-Null
}
