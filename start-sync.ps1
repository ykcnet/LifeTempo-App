# Manually start LifeTempo sync server + ngrok in two visible windows.
# Portable: paths and URL come from sync-config.ps1 / ngrok-url.txt.
param()

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'sync-config.ps1')
$cfg = Get-LifeTempoConfig

if (-not $cfg.Node) {
    Write-Host '找不到 node.exe（請確認 <drive>:\dev\tools\node\node.exe 或設定 LIFETEMPO_NODE）。' -ForegroundColor Red
    exit 1
}
if (-not $cfg.Ngrok) {
    Write-Host '找不到 ngrok.exe（請確認 <drive>:\dev\tools\ngrok\ngrok.exe 或設定 LIFETEMPO_NGROK）。' -ForegroundColor Red
    exit 1
}
if (-not $cfg.NgrokUrl) {
    Write-Host '找不到 ngrok 網址（請建立 ngrok-url.txt 或設定 LIFETEMPO_NGROK_URL）。' -ForegroundColor Red
    exit 1
}

$pause = Join-Path $cfg.AppDir 'autostart.pause'
Set-Content -LiteralPath $pause -Value (Get-Date -Format o) -Encoding ASCII

try {
    Write-Host '================================================'
    Write-Host ' LifeTempo sync'
    Write-Host " Window 1 : LifeTempo server  http://$($cfg.Host):$($cfg.Port)"
    Write-Host " Window 2 : ngrok tunnel      $($cfg.NgrokUrl)"
    Write-Host '================================================'
    Write-Host ''

    Write-Host '[1/3] Closing old server / ngrok...'
    Get-Process ngrok -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
    $listeners = Get-NetTCPConnection -LocalPort $cfg.Port -State Listen -ErrorAction SilentlyContinue
    foreach ($listener in $listeners) {
        if ($listener.OwningProcess -gt 4) {
            Stop-Process -Id $listener.OwningProcess -Force -ErrorAction SilentlyContinue
        }
    }
    Start-Sleep -Seconds 1

    Write-Host '[2/3] Starting LifeTempo server...'
    $serverCommand = "title LifeTempo server & set `"PORT=$($cfg.Port)`" & set `"HOST=$($cfg.Host)`" & `"$($cfg.Node)`" server.mjs"
    Start-Process -FilePath $env:ComSpec -ArgumentList '/k', $serverCommand -WorkingDirectory $cfg.AppDir | Out-Null

    $ready = $false
    for ($attempt = 0; $attempt -lt 30 -and -not $ready; $attempt++) {
        $client = New-Object System.Net.Sockets.TcpClient
        try {
            $iar = $client.BeginConnect('127.0.0.1', $cfg.Port, $null, $null)
            $ready = $iar.AsyncWaitHandle.WaitOne(500) -and $client.Connected
        } catch { $ready = $false }
        finally { $client.Close() }
        if (-not $ready) { Start-Sleep -Milliseconds 500 }
    }
    if (-not $ready) { throw "伺服器沒有在 port $($cfg.Port) 啟動，請查看 server 視窗。" }

    Write-Host '[3/3] Starting ngrok tunnel...'
    $ngrokCommand = "title ngrok & `"$($cfg.Ngrok)`" http --url=$($cfg.NgrokUrl) $($cfg.Port)"
    Start-Process -FilePath $env:ComSpec -ArgumentList '/k', $ngrokCommand -WorkingDirectory $cfg.AppDir | Out-Null

    Write-Host ''
    Write-Host 'Two windows opened. Keep both open while syncing.'
    Write-Host "Phone URL: $($cfg.NgrokUrl)"
    if (Test-Path -LiteralPath (Join-Path $cfg.AppDir 'autostart.pause')) {
        Write-Host 'Watchdog paused during startup; it resumes when a process stops.'
    }
    Start-Sleep -Seconds 2
} catch {
    Write-Host $_.Exception.Message -ForegroundColor Red
    exit 1
} finally {
    Remove-Item -LiteralPath $pause -Force -ErrorAction SilentlyContinue
}
