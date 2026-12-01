$ErrorActionPreference = 'Stop'

function Get-ClickerNode {
    $installed = Get-Command node.exe -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($installed) {
        $version = & $installed.Source --version
        if ($LASTEXITCODE -eq 0 -and $version -match '^v([0-9]+)\.' -and [int]$Matches[1] -ge 22) {
            return $installed.Source
        }
    }

    $architecture = $env:PROCESSOR_ARCHITEW6432
    if (-not $architecture) { $architecture = $env:PROCESSOR_ARCHITECTURE }
    $nodeArchitecture = switch ($architecture) {
        'AMD64' { 'x64' }
        'ARM64' { 'arm64' }
        'x86' { 'x86' }
        default { throw "Unsupported Windows architecture: $architecture" }
    }

    $manifest = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'node-runtime.txt')
    $runtimeVersion = $manifest[0]
    $artifact = "win-$nodeArchitecture/node.exe"
    $runtimeFolder = Join-Path $env:LOCALAPPDATA "Clicker\runtime\$runtimeVersion\win-$nodeArchitecture"
    $runtimeBinary = Join-Path $runtimeFolder 'node.exe'
    if (Test-Path -LiteralPath $runtimeBinary -PathType Leaf) { return $runtimeBinary }

    $expected = foreach ($line in $manifest) {
        $hash, $file = $line -split '\s+', 2
        if ($file -eq $artifact) { $hash }
    }
    if ($expected -notmatch '^[a-f0-9]{64}$') { throw 'Clicker is missing the Node.js checksum for this PC.' }

    New-Item -ItemType Directory -Path $runtimeFolder -Force | Out-Null
    $download = Join-Path $runtimeFolder ('.download-' + [guid]::NewGuid().ToString('N'))
    try {
        Write-Host 'Downloading Node.js for Clicker. This only happens on first launch.'
        $ProgressPreference = 'SilentlyContinue'
        [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
        Invoke-WebRequest -UseBasicParsing -TimeoutSec 180 -Uri "https://nodejs.org/dist/$runtimeVersion/$artifact" -OutFile $download
        if ((Get-FileHash -LiteralPath $download -Algorithm SHA256).Hash -ne $expected) {
            throw 'The Node.js checksum did not match. Download stopped.'
        }
        try {
            [IO.File]::Move($download, $runtimeBinary)
        } catch [IO.IOException] {
            if (-not (Test-Path -LiteralPath $runtimeBinary -PathType Leaf)) { throw }
        }
    } finally {
        if (Test-Path -LiteralPath $download) { Remove-Item -LiteralPath $download }
    }
    return $runtimeBinary
}

try {
    $node = Get-ClickerNode
    & $node (Join-Path $PSScriptRoot '..\src\main.js') @args
    exit $LASTEXITCODE
} catch {
    Write-Host "Clicker could not start. $($_.Exception.Message)" -ForegroundColor Red
    exit 1
}
