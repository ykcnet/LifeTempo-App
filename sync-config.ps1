# Shared portable configuration for LifeTempo local sync scripts.
# Repo layout assumption: <drive>:\dev\projects\lifetempo-app and <drive>:\dev\tools.
# Overrides: LIFETEMPO_PORT, LIFETEMPO_HOST, LIFETEMPO_NGROK_URL,
#            LIFETEMPO_NODE, LIFETEMPO_NGROK.
# ngrok-url.txt is machine-specific and gitignored.

$script:LifeTempoAppDir = $PSScriptRoot

function Get-LifeTempoConfig {
    param(
        [string]$Root = $script:LifeTempoAppDir,
        [int]$DefaultPort = 4173
    )

    $devRoot = Split-Path (Split-Path $Root -Parent) -Parent
    $toolsDir = Join-Path $devRoot 'tools'

    $port = $DefaultPort
    if ($env:LIFETEMPO_PORT) {
        $parsed = 0
        if ([int]::TryParse($env:LIFETEMPO_PORT, [ref]$parsed) -and $parsed -gt 0) { $port = $parsed }
    }

    $hostAddress = if ($env:LIFETEMPO_HOST) { $env:LIFETEMPO_HOST } else { '0.0.0.0' }

    $ngrokUrl = $env:LIFETEMPO_NGROK_URL
    if (-not $ngrokUrl) {
        $urlFile = Join-Path $Root 'ngrok-url.txt'
        if (Test-Path -LiteralPath $urlFile) {
            $ngrokUrl = (Get-Content -LiteralPath $urlFile -First 1 -ErrorAction SilentlyContinue | Out-String).Trim()
        }
    }
    if ($ngrokUrl) { $ngrokUrl = $ngrokUrl.Trim() }

    $nodeCandidates = @(
        $env:LIFETEMPO_NODE,
        (Join-Path $toolsDir 'node\node.exe'),
        (Get-Command node -ErrorAction SilentlyContinue).Source,
        (Join-Path $env:ProgramFiles 'nodejs\node.exe')
    )
    $node = $nodeCandidates | Where-Object { $_ -and (Test-Path -LiteralPath $_) } | Select-Object -First 1

    $ngrokCandidates = @(
        $env:LIFETEMPO_NGROK,
        (Join-Path $toolsDir 'ngrok\ngrok.exe'),
        (Get-Command ngrok -ErrorAction SilentlyContinue).Source,
        (Join-Path $env:LOCALAPPDATA 'Microsoft\WindowsApps\ngrok.exe')
    )
    $ngrok = $ngrokCandidates | Where-Object { $_ -and (Test-Path -LiteralPath $_) } | Select-Object -First 1

    [pscustomobject]@{
        AppDir    = $Root
        ToolsDir  = $toolsDir
        Port      = $port
        Host      = $hostAddress
        NgrokUrl  = $ngrokUrl
        Node      = $node
        Ngrok     = $ngrok
    }
}
