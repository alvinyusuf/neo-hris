# Run from PowerShell with: .\restart-neora.ps1
$ErrorActionPreference = 'Stop'

$webDir = $PSScriptRoot
$repoDir = (Resolve-Path (Join-Path $webDir '../..')).Path
$apiDir = Join-Path $repoDir 'apps/api'
$envFile = Join-Path $repoDir '.env'
$nodePath = Join-Path $env:LOCALAPPDATA 'Author Software/nvm/installs/v24.24.0/node.exe'
if (!(Test-Path -LiteralPath $nodePath)) {
    $nodePath = (Get-Command node.exe -ErrorAction Stop).Source
}

foreach ($file in @($envFile, (Join-Path $apiDir 'dist/main.js'), (Join-Path $webDir 'node_modules/next/dist/bin/next'))) {
    if (!(Test-Path -LiteralPath $file -PathType Leaf)) {
        throw "Required file missing: $file"
    }
}

function Test-DockerEngine {
    $ErrorActionPreference = 'Continue'
    docker info --format '{{.ServerVersion}}' 2>$null | Out-Null
    return $LASTEXITCODE -eq 0
}

if (!(Test-DockerEngine)) {
    $dockerDesktop = Join-Path $env:ProgramFiles 'Docker/Docker/Docker Desktop.exe'
    if (!(Test-Path -LiteralPath $dockerDesktop)) {
        throw 'Docker is unavailable. Start Docker Desktop before retrying.'
    }
    Start-Process -FilePath $dockerDesktop -WindowStyle Hidden
    $deadline = (Get-Date).AddSeconds(90)
    while (!(Test-DockerEngine)) {
        if ((Get-Date) -ge $deadline) { throw 'Docker Desktop did not become ready.' }
        Start-Sleep -Seconds 2
    }
}

Push-Location $repoDir
try {
    docker compose up -d postgres
    if ($LASTEXITCODE -ne 0) { throw 'PostgreSQL failed to start.' }
    $deadline = (Get-Date).AddSeconds(30)
    do {
        docker compose exec -T postgres pg_isready -q
        if ($LASTEXITCODE -eq 0) { break }
        if ((Get-Date) -ge $deadline) { throw 'PostgreSQL did not become ready.' }
        Start-Sleep -Seconds 1
    } while ($true)
} finally {
    Pop-Location
}

$servicePids = foreach ($port in @(3000, 3001)) {
    $listener = Get-NetTCPConnection -State Listen -LocalPort $port -ErrorAction SilentlyContinue |
        Select-Object -First 1
    if (!$listener) { continue }

    $worker = Get-CimInstance Win32_Process -Filter "ProcessId=$($listener.OwningProcess)"
    $parent = Get-CimInstance Win32_Process -Filter "ProcessId=$($worker.ParentProcessId)"
    $commandLine = "$($worker.CommandLine) $($parent.CommandLine)"
    if ($worker.Name -ne 'node.exe' -or
        ($port -eq 3000 -and $commandLine -notmatch 'next') -or
        ($port -eq 3001 -and $worker.CommandLine -notmatch 'dist[\\/]main\.js')) {
        throw "Port $port is occupied by an unexpected process (PID $($listener.OwningProcess))."
    }

    if ($port -eq 3000 -and $parent.Name -eq 'node.exe' -and $parent.CommandLine -match 'next.*dev') {
        $parent.ProcessId
    } else {
        $worker.ProcessId
    }
}

foreach ($servicePid in $servicePids | Sort-Object -Unique) {
    taskkill.exe /PID $servicePid /T /F | Out-Null
    if ($LASTEXITCODE -ne 0) { throw "Could not stop process $servicePid." }
}

$env:API_PORT = '3001'
$env:WEB_ORIGIN = 'http://localhost:3000'
$env:NEXT_PUBLIC_API_URL = 'http://localhost:3001/api/v1'
$refreshKeysConfigured = $env:AUTH_REFRESH_SUCCESSOR_KEYS -or
    $env:AUTH_REFRESH_SUCCESSOR_KEY_ACTIVE_VERSION -or
    (Select-String -LiteralPath $envFile -Pattern '^\s*(?:export\s+)?AUTH_REFRESH_SUCCESSOR_(?:KEYS|KEY_ACTIVE_VERSION)\s*=' -Quiet)
if (!$refreshKeysConfigured) {
    $bytes = New-Object byte[] 32
    $rng = [Security.Cryptography.RandomNumberGenerator]::Create()
    try { $rng.GetBytes($bytes) } finally { $rng.Dispose() }
    $env:AUTH_REFRESH_SUCCESSOR_KEYS = '[[1,"' + [Convert]::ToBase64String($bytes) + '"]]'
    $env:AUTH_REFRESH_SUCCESSOR_KEY_ACTIVE_VERSION = '1'
}

$apiProcess = Start-Process -FilePath $nodePath -ArgumentList '--env-file=../../.env', 'dist/main.js' `
    -WorkingDirectory $apiDir -WindowStyle Hidden -PassThru `
    -RedirectStandardOutput "$env:TEMP/neora-dev-api-3001.out.log" `
    -RedirectStandardError "$env:TEMP/neora-dev-api-3001.err.log"

$webProcess = Start-Process -FilePath $nodePath `
    -ArgumentList 'node_modules/next/dist/bin/next', 'dev', '--hostname', 'localhost', '--port', '3000' `
    -WorkingDirectory $webDir -WindowStyle Hidden -PassThru `
    -RedirectStandardOutput "$env:TEMP/neora-dev-web-3000.out.log" `
    -RedirectStandardError "$env:TEMP/neora-dev-web-3000.err.log"

$deadline = (Get-Date).AddSeconds(75)
do {
    $apiStatus = curl.exe -s --max-time 3 -o NUL -w '%{http_code}' http://localhost:3001/api/v1/health
    $webStatus = curl.exe -s --max-time 5 -o NUL -w '%{http_code}' http://localhost:3000/login
    if ($apiStatus -eq '200' -and $webStatus -eq '200') {
        Write-Host 'Frontend siap: http://localhost:3000/login'
        Write-Host 'Backend siap:  http://localhost:3001/api/v1/health'
        return
    }
    if ($apiProcess.HasExited -or $webProcess.HasExited) { break }
    Start-Sleep -Seconds 1
} while ((Get-Date) -lt $deadline)

throw "Startup failed (frontend HTTP $webStatus, backend HTTP $apiStatus). Logs: $env:TEMP\neora-dev-*.log"
