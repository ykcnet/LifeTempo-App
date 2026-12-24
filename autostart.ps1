# LifeTempo auto-start watchdog (portable)
#
# Runs hidden at logon (see autostart.vbs). Every N seconds:
#   - TCP port (default 4173) not listening -> start server.mjs
#   - ngrok process missing                 -> start ngrok with the fixed URL
#
# Paths and URL come from sync-config.ps1 (derived from this script's folder)
# and ngrok-url.txt; no drive letter is hardcoded.
# A manual start-sync.ps1 run creates autostart.pause while switching
# processes so the watchdog does not race it.
#
# Log: <this folder>\autostart.log (rotated at 1 MB, keeps .1-.3)

param(
    [string]$AppDir = $PSScriptRoot,
    [int]$Port = 0,
    [int]$IntervalSec = 60
)

$ErrorActionPreference = "SilentlyContinue"

if (-not $AppDir) { $AppDir = Split-Path -Parent $MyInvocation.MyCommand.Path }
. (Join-Path $PSScriptRoot 'sync-config.ps1')
$cfg = Get-LifeTempoConfig -Root $AppDir -DefaultPort 4173
if ($Port -le 0) { $Port = $cfg.Port }

$log = Join-Path $AppDir "autostart.log"
$pause = Join-Path $AppDir "autostart.pause"
$maxLogBytes = 1MB

function Rotate-LogIfNeeded {
    if (-not (Test-Path -LiteralPath $log)) { return }
    if ((Get-Item -LiteralPath $log).Length -lt $maxLogBytes) { return }
    for ($i = 3; $i -ge 1; $i--) {
        $src = if ($i -eq 1) { $log } else { "$log.$($i - 1)" }
        $dst = "$log.$i"
        if (Test-Path -LiteralPath $src) { Move-Item -LiteralPath $src -Destination $dst -Force }
    }
}

function Write-Log([string]$message) {
    Rotate-LogIfNeeded
    "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')  $message" | Add-Content -LiteralPath $log
}

$serverJs = Join-Path $AppDir "server.mjs"
if (-not (Test-Path -LiteralPath $serverJs)) {
    Write-Log "server.mjs not found in $AppDir - exit"
    exit 1
}

$node = $cfg.Node
if (-not $node) {
    Write-Log "node.exe not found - exit"
    exit 1
}

$ngrok = $cfg.Ngrok
$ngrokUrl = $cfg.NgrokUrl

# single instance
$mutex = New-Object System.Threading.Mutex($false, "Local\LifeTempoAutoStart")
$hasMutex = $false
try { $hasMutex = $mutex.WaitOne(0) }
catch [System.Threading.AbandonedMutexException] { $hasMutex = $true }
if (-not $hasMutex) { exit 0 }

try {
    Write-Log "watchdog started (dir=$AppDir port=$Port node=$node)"

    $pausedLogged = $false
    while ($true) {
        if (Test-Path -LiteralPath $pause) {
            if (-not $pausedLogged) { Write-Log "pause file present - skipping checks"; $pausedLogged = $true }
            Start-Sleep -Seconds $IntervalSec
            continue
        }
        $pausedLogged = $false

        try {
            $client = New-Object System.Net.Sockets.TcpClient
            $portUp = $false
            try {
                $iar = $client.BeginConnect("127.0.0.1", $Port, $null, $null)
                $portUp = $iar.AsyncWaitHandle.WaitOne(1000) -and $client.Connected
            } catch { $portUp = $false }
            finally { $client.Close() }

            if (-not $portUp) {
                Write-Log "port $Port down -> starting server.mjs"
                $env:PORT = "$Port"
                $env:HOST = $cfg.Host
                Start-Process -FilePath $node -ArgumentList "server.mjs" `
                    -WorkingDirectory $AppDir -WindowStyle Hidden `
                    -RedirectStandardOutput (Join-Path $AppDir "server.out.log") `
                    -RedirectStandardError  (Join-Path $AppDir "server.err.log")
                Start-Sleep -Seconds 3
            }

            $ngrokProc = Get-Process ngrok -ErrorAction SilentlyContinue
            if (-not $ngrokProc) {
                if ($ngrok -and $ngrokUrl) {
                    Write-Log "ngrok missing -> starting $ngrokUrl"
                    Start-Process -FilePath $ngrok `
                        -ArgumentList "http", "--url=$ngrokUrl", "$Port" `
                        -WindowStyle Hidden `
                        -RedirectStandardOutput (Join-Path $AppDir "ngrok.out.log") `
                        -RedirectStandardError  (Join-Path $AppDir "ngrok.err.log")
                    Start-Sleep -Seconds 5
                } elseif (-not $ngrok) {
                    Write-Log "ngrok not found - skip tunnel"
                } else {
                    Write-Log "ngrok-url.txt missing and LIFETEMPO_NGROK_URL unset - skip tunnel"
                }
            }
        } catch {
            Write-Log ("check failed: " + $_.Exception.Message)
        }

        Start-Sleep -Seconds $IntervalSec
    }
} finally {
    try { $mutex.ReleaseMutex() } catch {}
    try { $mutex.Dispose() } catch {}
}
