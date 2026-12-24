# Rebuild LifeTempo release APK from the latest baseline APK by replacing web assets.
# Preserves baseline native code (speech, widgets) and signs with the existing release key.
param(
    [string]$BaselineApk = (Join-Path (Split-Path $PSScriptRoot -Parent) 'android-apk-kit\output\LifeTempo-1.1.18-calendarfix.apk'),
    [string]$FromVersionName = '1.1.18',
    [int]$FromVersionCode = 29,
    [string]$VersionName = '1.1.19',
    [int]$VersionCode = 30
)

$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$kit = Join-Path $root 'android-apk-kit'
$out = Join-Path $kit 'output'
$stage = Join-Path $out "rebuild-$VersionName"
New-Item -ItemType Directory -Force -Path $stage | Out-Null
Add-Type -AssemblyName System.IO.Compression.FileSystem

$buildTools = Join-Path $kit 'toolchain\android-sdk\build-tools\35.0.0'
if (-not (Test-Path (Join-Path $buildTools 'apksigner.bat'))) {
    $buildTools = Join-Path (Split-Path (Split-Path $kit -Parent) -Parent) 'tools\android-sdk\build-tools\35.0.0'
}
if (-not (Test-Path -LiteralPath $BaselineApk)) { throw "Baseline APK not found: $BaselineApk" }

# Verify baseline uses the expected release certificate.
$signature = & (Join-Path $buildTools 'apksigner.bat') verify --print-certs $BaselineApk
if ($LASTEXITCODE -ne 0 -or ($signature -join "`n") -notmatch '208672b8161fec806673848ec7136a2a39c2f95bb33a07528dc6faf8a37a5c25') {
    throw 'Baseline signature mismatch（不是預期的 LifeTempo release 簽章）'
}

$sourceZip = [IO.Compression.ZipFile]::OpenRead((Resolve-Path -LiteralPath $BaselineApk))
try {
    $manifestEntry = $sourceZip.GetEntry('AndroidManifest.xml')
    if (-not $manifestEntry) { throw 'AndroidManifest.xml not found in baseline' }
    $manifestPath = Join-Path $stage 'manifest.bin'
    [IO.Compression.ZipFileExtensions]::ExtractToFile($manifestEntry, $manifestPath, $true)
} finally { $sourceZip.Dispose() }

& node (Join-Path $PSScriptRoot 'bump-manifest-version.mjs') $manifestPath $FromVersionName $FromVersionCode $VersionName $VersionCode
if ($LASTEXITCODE -ne 0) { throw 'Manifest version patch failed' }

$sourceZip = [IO.Compression.ZipFile]::OpenRead((Resolve-Path -LiteralPath $BaselineApk))
$unsigned = Join-Path $stage 'unsigned.apk'
$stream = [IO.File]::Open($unsigned, [IO.FileMode]::Create)
$destZip = [IO.Compression.ZipArchive]::new($stream, [IO.Compression.ZipArchiveMode]::Create)
$written = New-Object 'System.Collections.Generic.HashSet[string]'
try {
    foreach ($entry in $sourceZip.Entries) {
        if ($entry.FullName -match '^META-INF/(MANIFEST\.MF|[^/]+\.(SF|RSA|DSA|EC))$') { continue }
        if ($entry.FullName -match '^assets/ai-(browser|planner|request|request-core)\.js$') { continue }
        $replacement = $null
        if ($entry.FullName -eq 'AndroidManifest.xml') {
            $replacement = $manifestPath
        } elseif ($entry.FullName -like 'assets/*') {
            $relative = $entry.FullName.Substring('assets/'.Length)
            $local = Join-Path $root ($relative -replace '/', '\')
            if (Test-Path -LiteralPath $local -PathType Leaf) { $replacement = $local }
        }
        $dest = $destZip.CreateEntry($entry.FullName, [IO.Compression.CompressionLevel]::NoCompression)
        $writer = $dest.Open()
        $inputStream = if ($replacement) { [IO.File]::OpenRead($replacement) } else { $entry.Open() }
        try { $inputStream.CopyTo($writer) } finally { $inputStream.Dispose(); $writer.Dispose() }
        [void]$written.Add($entry.FullName)
    }
    # Files referenced by the current web app but absent from the baseline APK.
    foreach ($name in @('speech-session.js')) {
        $entryName = "assets/$name"
        if ($written.Contains($entryName)) { continue }
        $local = Join-Path $root $name
        if (-not (Test-Path -LiteralPath $local)) { throw "Required asset missing in repo: $name" }
        $dest = $destZip.CreateEntry($entryName, [IO.Compression.CompressionLevel]::NoCompression)
        $writer = $dest.Open()
        $inputStream = [IO.File]::OpenRead($local)
        try { $inputStream.CopyTo($writer) } finally { $inputStream.Dispose(); $writer.Dispose() }
    }
} finally {
    $destZip.Dispose(); $stream.Dispose(); $sourceZip.Dispose()
}

$aligned = Join-Path $stage 'aligned.apk'
& (Join-Path $buildTools 'zipalign.exe') -f -p 4 $unsigned $aligned
if ($LASTEXITCODE -ne 0) { throw 'Alignment failed' }

$secrets = Get-Content (Join-Path $kit 'private\lifetempo-release-secrets.json') -Raw | ConvertFrom-Json
$storePtr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR((ConvertTo-SecureString $secrets.storePassword))
$keyPtr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR((ConvertTo-SecureString $secrets.keyPassword))
$outputApk = Join-Path $out "LifeTempo-$VersionName-release.apk"
try {
    $env:LIFETEMPO_REBUILD_STORE_PASSWORD = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($storePtr)
    $env:LIFETEMPO_REBUILD_KEY_PASSWORD = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($keyPtr)
    & (Join-Path $buildTools 'apksigner.bat') sign --ks (Join-Path $kit 'private\keys\lifetempo-release.keystore') --ks-key-alias $secrets.keyAlias --ks-pass env:LIFETEMPO_REBUILD_STORE_PASSWORD --key-pass env:LIFETEMPO_REBUILD_KEY_PASSWORD --out $outputApk $aligned
    if ($LASTEXITCODE -ne 0) { throw 'Signing failed' }
} finally {
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($storePtr)
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($keyPtr)
    Remove-Item Env:\LIFETEMPO_REBUILD_STORE_PASSWORD,Env:\LIFETEMPO_REBUILD_KEY_PASSWORD -ErrorAction SilentlyContinue
}
& (Join-Path $buildTools 'apksigner.bat') verify --verbose --print-certs $outputApk
if ($LASTEXITCODE -ne 0) { throw 'Signature verification failed' }
& (Join-Path $buildTools 'zipalign.exe') -c 4 $outputApk
if ($LASTEXITCODE -ne 0) { throw 'Final alignment verification failed' }
Write-Output "APK ready: $outputApk"
