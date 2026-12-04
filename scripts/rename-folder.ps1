<#
.SYNOPSIS
    Renames this project folder once nothing keeps it open (VS Code, terminals, agent sessions).

.DESCRIPTION
    Windows cannot rename a folder that another process has open. Run this script from OUTSIDE
    the folder (it copies itself to %TEMP% when started with -Detach) and close VS Code: it retries
    every 10 seconds until the rename succeeds or the timeout expires. Progress goes to a log file.
    Git does not depend on the folder path, so the repository keeps working after the rename.

.EXAMPLE
    ./scripts/rename-folder.ps1 -Detach
    ./scripts/rename-folder.ps1 -Path C:\repos\old-name -NewName live-demo-ia-github-actions
#>
[CmdletBinding(SupportsShouldProcess)]
param(
    [Parameter()]
    [string]$Path = (Split-Path -Parent $PSScriptRoot),

    [Parameter()]
    [ValidatePattern('^[A-Za-z0-9._-]+$')]
    [string]$NewName = 'live-demo-ia-github-actions',

    [Parameter()]
    [ValidateRange(1, 1440)]
    [int]$TimeoutMinutes = 120,

    [Parameter()]
    [string]$LogPath = (Join-Path ([IO.Path]::GetTempPath()) 'rename-live-demo.log'),

    [Parameter()]
    [switch]$Detach
)

$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest

$Path = (Resolve-Path -LiteralPath $Path).Path
$target = Join-Path (Split-Path -Parent $Path) $NewName

if ($Detach) {
    # Run a copy from %TEMP% in its own process so neither this shell nor the script file lock the folder.
    $copy = Join-Path ([IO.Path]::GetTempPath()) 'rename-folder.ps1'
    Copy-Item -LiteralPath $PSCommandPath -Destination $copy -Force
    $shell = (Get-Process -Id $PID).Path
    $arguments = @('-NoProfile', '-NonInteractive', '-File', $copy, '-Path', $Path, '-NewName', $NewName, '-TimeoutMinutes', $TimeoutMinutes, '-LogPath', $LogPath)
    if ($PSCmdlet.ShouldProcess($Path, "Start background rename to $NewName")) {
        $process = Start-Process -FilePath $shell -ArgumentList $arguments -WorkingDirectory ([IO.Path]::GetTempPath()) -WindowStyle Hidden -PassThru
        Write-Output "Background rename started (PID $($process.Id)). Close VS Code; log: $LogPath"
    }
    return
}

function Add-RenameLog {
    [CmdletBinding()]
    param([Parameter(Mandatory)][string]$Message)
    "$(Get-Date -Format s) $Message" | Add-Content -LiteralPath $LogPath -Encoding utf8
}

if ($Path -ieq $target) { Add-RenameLog "Already named $NewName."; return }
if (Test-Path -LiteralPath $target) { Add-RenameLog "ERROR: $target already exists."; throw "$target already exists." }

Set-Location -LiteralPath ([IO.Path]::GetTempPath())
Add-RenameLog "Waiting to rename $Path -> $target (timeout $TimeoutMinutes min)."
$deadline = (Get-Date).AddMinutes($TimeoutMinutes)
while ((Get-Date) -lt $deadline) {
    try {
        if ($PSCmdlet.ShouldProcess($Path, "Rename to $NewName")) {
            Rename-Item -LiteralPath $Path -NewName $NewName
            Add-RenameLog "OK: renamed to $target."
        }
        return
    }
    catch {
        Add-RenameLog "Folder still in use: $($_.Exception.Message)"
        Start-Sleep -Seconds 10
    }
}
Add-RenameLog 'TIMEOUT: the folder was not released in time. Close VS Code and run the script again.'
