[CmdletBinding()]
param(
  [string]$DatabaseUrl,
  [string]$DeviceSerial,
  [switch]$Migrate,
  [switch]$Reseed,
  [switch]$InstallApk,
  [switch]$Stop
)

# Reusable local acceptance launcher. Runs from a normal founder terminal,
# independently of orchestrator shell sessions. No secrets are printed.

# Native tools (docker, pnpm, adb) write progress to stderr; exit codes are
# checked explicitly instead of relying on terminating errors.
$ErrorActionPreference = 'Continue'
$RepoRoot = Split-Path -Parent $PSScriptRoot
$StateDir = Join-Path $RepoRoot '.local-acceptance'
$LogDir = Join-Path $StateDir 'logs'
$PidFile = Join-Path $StateDir 'pids.json'
New-Item -ItemType Directory -Force -Path $LogDir | Out-Null

function Write-Status([string]$Message) { Write-Host "[acceptance] $Message" }

function Read-DotEnv([string]$Path) {
  $values = @{}
  if (Test-Path $Path) {
    Get-Content $Path | ForEach-Object {
      if ($_ -match '^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$') {
        $value = $Matches[2].Trim()
        if ($value.Length -ge 2 -and (($value[0] -eq '"' -and $value[-1] -eq '"') -or ($value[0] -eq "'" -and $value[-1] -eq "'"))) {
          $value = $value.Substring(1, $value.Length - 2)
        }
        $values[$Matches[1]] = $value
      }
    }
  }
  return $values
}

function Import-Env([hashtable]$Values) {
  foreach ($key in $Values.Keys) {
    if (-not (Test-Path "Env:$key")) { Set-Item -Path "Env:$key" -Value $Values[$key] }
  }
}

function Test-PortListening([int]$Port) {
  return [bool](Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue)
}

function Wait-Http([string]$Url, [int]$Attempts = 60) {
  for ($i = 0; $i -lt $Attempts; $i++) {
    try {
      $response = Invoke-WebRequest -UseBasicParsing -Uri $Url -TimeoutSec 2
      if ($response.StatusCode -ge 200 -and $response.StatusCode -lt 500) { return $true }
    } catch {
      # not ready yet
    }
    Start-Sleep -Seconds 1
  }
  return $false
}

function Save-Pids([hashtable]$Entries) {
  $existing = @{}
  if (Test-Path $PidFile) {
    (Get-Content $PidFile -Raw | ConvertFrom-Json).PSObject.Properties | ForEach-Object { $existing[$_.Name] = $_.Value }
  }
  foreach ($key in $Entries.Keys) { $existing[$key] = $Entries[$key] }
  $existing | ConvertTo-Json | Set-Content -Path $PidFile
}

if ($Stop) {
  if (-not (Test-Path $PidFile)) {
    Write-Status 'Tidak ada proses yang tercatat dari launcher ini.'
    exit 0
  }
  $entries = Get-Content $PidFile -Raw | ConvertFrom-Json
  foreach ($property in $entries.PSObject.Properties) {
    $processId = [int]$property.Value
    $process = Get-Process -Id $processId -ErrorAction SilentlyContinue
    if ($process) {
      Write-Status "Menghentikan $($property.Name) (PID $processId) beserta child process-nya."
      & taskkill /PID $processId /T /F | Out-Null
    }
  }
  Remove-Item $PidFile -Force
  Write-Status 'Selesai. Hanya proses milik launcher yang dihentikan.'
  exit 0
}

$envValues = Read-DotEnv (Join-Path $RepoRoot '.env')
Import-Env $envValues

# --- Database target validation (never print the URL) -----------------------
$targetUrl = if ($DatabaseUrl) { $DatabaseUrl } elseif ($env:DATABASE_URL) { $env:DATABASE_URL } else { $null }
if (-not $targetUrl) {
  Write-Status 'DATABASE_URL tidak ditemukan. Set lewat -DatabaseUrl atau .env.'
  exit 2
}
try {
  $uri = [Uri]$targetUrl
} catch {
  Write-Status 'DATABASE_URL bukan URL yang valid secara struktural.'
  exit 2
}
$databaseName = $uri.AbsolutePath.Trim('/')
$isPostgres = $uri.Scheme -in @('postgres', 'postgresql')
$isLocal = $uri.Host -in @('localhost', '127.0.0.1', '::1', '[::1]')
$isDesignated = $databaseName -match '^neo_hris_(test|e2e)$'
if (-not $isPostgres -or -not $isLocal -or -not $isDesignated) {
  Write-Status "Database ditolak: host=$($uri.Host) name=$databaseName. Wajib PostgreSQL lokal bernama neo_hris_test atau neo_hris_e2e."
  exit 2
}
$env:DATABASE_URL = $targetUrl
Write-Status "Database target: $databaseName (lokal)."

# --- Docker / PostgreSQL ----------------------------------------------------
docker info --format '{{.ServerVersion}}' 2>$null | Out-Null
if ($LASTEXITCODE -ne 0) {
  Write-Status 'Docker engine tidak berjalan.'
  Write-Status 'Buka Docker Desktop secara manual, tunggu sampai "Engine running", lalu jalankan ulang launcher ini.'
  exit 2
}
Push-Location $RepoRoot
try {
  docker compose up -d postgres 2>&1 | Out-Null
} finally {
  Pop-Location
}
Write-Status 'PostgreSQL container aktif.'

if ($Migrate) {
  & "$RepoRoot\apps\api\node_modules\.bin\prisma" migrate deploy --schema "$RepoRoot\apps\api\prisma\schema.prisma"
  if ($LASTEXITCODE -ne 0) { Write-Status 'Migrasi gagal.'; exit 3 }
  Write-Status 'Migrasi diterapkan.'
}

if ($Reseed) {
  $env:ALLOW_DEMO_SEED = 'true'
  & pnpm --filter @neo-hris/api seed:demo
  if ($LASTEXITCODE -ne 0) { Write-Status 'Reseed ditolak/gagal (lihat F-06 guard).'; exit 3 }
  Write-Status 'Fixture demo di-seed ulang atas permintaan eksplisit.'
}

# --- API --------------------------------------------------------------------
$started = @{}
if (Test-PortListening 3001) {
  Write-Status 'API sudah berjalan di port 3001 (reuse).'
} else {
  if (-not (Test-Path "$RepoRoot\apps\api\dist\main.js")) {
    & pnpm --filter @neo-hris/api build
  }
  if (-not $env:AUTH_IDENTITY_KEYS) {
    Write-Status 'AUTH_IDENTITY_KEYS belum dikonfigurasi. Tambahkan ke .env (placeholder saja):'
    Write-Status '  AUTH_IDENTITY_KEYS={"1":"<base64 32-byte random secret>"}'
    Write-Status '  AUTH_IDENTITY_KEY_ACTIVE_VERSION=1'
    Write-Status 'Generate dev-only: node -e "process.stdout.write(require(\"crypto\").randomBytes(32).toString(\"base64\"))"'
    exit 3
  }
  $env:API_PORT = '3001'
  if (-not $env:WEB_ORIGIN) { $env:WEB_ORIGIN = 'http://localhost:3000' }
  $api = Start-Process -FilePath 'node' -ArgumentList 'apps/api/dist/main.js' -WorkingDirectory $RepoRoot -RedirectStandardOutput (Join-Path $LogDir 'api.out.log') -RedirectStandardError (Join-Path $LogDir 'api.err.log') -PassThru -WindowStyle Hidden
  $started['api'] = $api.Id
  if (-not (Wait-Http 'http://localhost:3001/api/v1/health')) {
    Write-Status 'API tidak siap. Lihat .local-acceptance/logs/api.err.log.'
    Save-Pids $started
    exit 4
  }
  Write-Status 'API siap di http://localhost:3001/api/v1.'
}

# --- Web --------------------------------------------------------------------
if (Test-PortListening 3000) {
  Write-Status 'Web sudah berjalan di port 3000 (reuse).'
} else {
  if (-not (Test-Path "$RepoRoot\apps\web\.next")) {
    if (-not $env:NEXT_PUBLIC_API_URL) { $env:NEXT_PUBLIC_API_URL = 'http://localhost:3001/api/v1' }
    & pnpm --filter @neo-hris/web build
    if ($LASTEXITCODE -ne 0) { Write-Status 'Web build gagal.'; Save-Pids $started; exit 4 }
  }
  $env:PORT = '3000'
  if (-not $env:NEXT_PUBLIC_API_URL) { $env:NEXT_PUBLIC_API_URL = 'http://localhost:3001/api/v1' }
  $web = Start-Process -FilePath 'pnpm.cmd' -ArgumentList @('--filter', '@neo-hris/web', 'start') -WorkingDirectory $RepoRoot -RedirectStandardOutput (Join-Path $LogDir 'web.out.log') -RedirectStandardError (Join-Path $LogDir 'web.err.log') -PassThru -WindowStyle Hidden
  $started['web'] = $web.Id
  if (-not (Wait-Http 'http://localhost:3000/login')) {
    Write-Status 'Web tidak siap. Lihat .local-acceptance/logs/web.err.log.'
    Save-Pids $started
    exit 4
  }
  Write-Status 'Web siap di http://localhost:3000.'
}
if ($started.Count -gt 0) { Save-Pids $started }

# --- Android ----------------------------------------------------------------
$flutterBin = 'D:\flutter\bin'
$androidHome = 'D:\android-sdk'
$adb = Join-Path $androidHome 'platform-tools\adb.exe'
if (-not (Test-Path $adb)) { $adb = 'adb' }
if ($flutterBin -and (Test-Path $flutterBin)) { $env:Path = "$flutterBin;$env:Path" }
$env:ANDROID_HOME = $androidHome
$env:ANDROID_SDK_ROOT = $androidHome
$env:Path = "$($env:ANDROID_HOME)\platform-tools;$env:Path"

$devices = & $adb devices | Select-String -Pattern '^\S+\s+device$'
if (-not $devices) {
  Write-Status 'Tidak ada perangkat Android terdeteksi.'
  Write-Status 'Hubungkan perangkat via USB, aktifkan USB debugging, dan setujui prompt di perangkat.'
  exit 5
}
$serial = if ($DeviceSerial) { $DeviceSerial } else { ($devices[0].ToString() -split '\s+')[0] }
& $adb -s $serial reverse tcp:3001 tcp:3001 | Out-Null
Write-Status "Perangkat $serial terhubung; adb reverse 3001 aktif."

if ($InstallApk) {
  & flutter build apk --debug --dart-define=API_BASE_URL=http://127.0.0.1:3001/api/v1
  if ($LASTEXITCODE -ne 0) { Write-Status 'Build APK gagal.'; exit 6 }
  & $adb -s $serial install -r "$RepoRoot\apps\mobile\build\app\outputs\flutter-apk\app-debug.apk"
  if ($LASTEXITCODE -ne 0) { Write-Status 'Instalasi APK gagal.'; exit 6 }
  Write-Status 'APK debug terpasang (konfigurasi API 127.0.0.1:3001).'
}

Write-Host ''
Write-Status 'SIAP:'
Write-Host '  API  : http://localhost:3001/api/v1'
Write-Host '  Web  : http://localhost:3000'
Write-Host "  DB   : $databaseName (lokal, disposable)"
Write-Host "  Device: $serial (adb reverse 3001)"
Write-Host ''
Write-Status 'Hentikan hanya proses milik launcher: .\scripts\start-local-acceptance.ps1 -Stop'
Write-Status 'Reseed eksplisit (menghapus fixture aktif): .\scripts\start-local-acceptance.ps1 -Reseed'
