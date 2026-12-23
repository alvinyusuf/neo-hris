[CmdletBinding()]
param(
  [string]$DatabaseUrl,
  [string]$DeviceSerial,
  [switch]$Migrate,
  [switch]$Reseed,
  [switch]$InstallApk,
  [switch]$Rebuild,
  [switch]$Stop
)

# Reusable local acceptance launcher for the founder's persistent terminal.
# No secrets are printed. Default behavior preserves the active fixture.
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

# Next.js build/start must run with NODE_ENV=production. The API keeps the
# environment loaded from .env (development). The previous value is restored.
function Invoke-WithNodeEnv([string]$Value, [scriptblock]$Action) {
  $previous = $env:NODE_ENV
  $env:NODE_ENV = $Value
  try { & $Action } finally {
    if ($null -eq $previous) { $env:NODE_ENV = $null } else { $env:NODE_ENV = $previous }
  }
}

function Get-PortOwner([int]$Port) {
  $connection = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1
  if (-not $connection) { return $null }
  return Get-CimInstance Win32_Process -Filter "ProcessId=$($connection.OwningProcess)" -ErrorAction SilentlyContinue
}

function Assert-ServiceIdentity([int]$Port, [string]$Label, [string]$Pattern) {
  $owner = Get-PortOwner $Port
  if (-not $owner) {
    Write-Status "${Label}: port $Port dipakai proses yang tidak dapat diidentifikasi."
    exit 7
  }
  $commandLine = [string]$owner.CommandLine
  if ($commandLine -notmatch $Pattern) {
    Write-Status "${Label}: port $Port dipakai proses lain (PID $($owner.ProcessId)); tidak direuse dan tidak dihentikan."
    Write-Status 'Hentikan proses itu secara manual bila memang bukan bagian environment ini, lalu jalankan ulang.'
    exit 7
  }
  Write-Status "${Label}: reuse PID $($owner.ProcessId) (identitas command line cocok)."
  return $owner
}

function Get-ProcessIdentity([int]$ProcessId) {
  $process = Get-Process -Id $ProcessId -ErrorAction SilentlyContinue
  if (-not $process) { return $null }
  $startTime = $null
  try { $startTime = $process.StartTime.ToUniversalTime().ToString('o') } catch { }
  return [pscustomobject]@{ id = $process.Id; name = $process.ProcessName; startTime = $startTime }
}

function Save-Process([string]$Role, [int]$ProcessId) {
  $entries = @{}
  if (Test-Path $PidFile) {
    (Get-Content $PidFile -Raw | ConvertFrom-Json).PSObject.Properties | ForEach-Object { $entries[$_.Name] = $_.Value }
  }
  $identity = Get-ProcessIdentity $ProcessId
  if ($identity) {
    $entries[$Role] = [pscustomobject]@{ id = $identity.id; name = $identity.name; startTime = $identity.startTime }
  }
  $entries | ConvertTo-Json -Depth 5 | Set-Content -Path $PidFile
}

function Assert-PostgresReady {
  Push-Location $RepoRoot
  try {
    docker compose exec -T postgres pg_isready -q 2>$null | Out-Null
    return ($LASTEXITCODE -eq 0)
  } finally { Pop-Location }
}

function Get-DatabaseConnectionCount([string]$DatabaseName) {
  if (-not $env:POSTGRES_USER) { throw 'POSTGRES_USER is required to inspect database connections.' }
  Push-Location $RepoRoot
  try {
    $output = docker compose exec -T postgres psql -U $env:POSTGRES_USER -d postgres -tAc "SELECT count(*) FROM pg_stat_activity WHERE datname = '$DatabaseName'" 2>$null
  } finally { Pop-Location }
  $numeric = $output | Where-Object { $_ -match '^\d+$' } | Select-Object -First 1
  if ($numeric) { return [int]$numeric }
  return 0
}

if ($Stop) {
  if (-not (Test-Path $PidFile)) {
    Write-Status 'Tidak ada proses yang tercatat dari launcher ini.'
    exit 0
  }
  $entries = Get-Content $PidFile -Raw | ConvertFrom-Json
  $remaining = @{}
  foreach ($property in $entries.PSObject.Properties) {
    $entry = $property.Value
    if (-not $entry.id -or -not $entry.startTime) {
      Write-Status "$($property.Name): identitas proses tidak dapat diverifikasi; tidak dihentikan."
      $remaining[$property.Name] = $entry
      continue
    }
    $identity = Get-ProcessIdentity ([int]$entry.id)
    if (-not $identity -or $identity.name -ne $entry.name -or $identity.startTime -ne $entry.startTime) {
      Write-Status "$($property.Name): PID $($entry.id) stale/reused; tidak dihentikan."
      continue
    }
    & taskkill /PID $entry.id /T /F | Out-Null
    if ($LASTEXITCODE -eq 0) {
      Write-Status "$($property.Name): dihentikan (PID $($entry.id))."
    } else {
      Write-Status "$($property.Name): GAGAL dihentikan (exit $LASTEXITCODE); state dipertahankan."
      $remaining[$property.Name] = $entry
    }
  }
  if ($remaining.Count -gt 0) { $remaining | ConvertTo-Json -Depth 5 | Set-Content $PidFile } else { Remove-Item $PidFile -Force }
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
try { $uri = [Uri]$targetUrl } catch {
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
Write-Status "Database target: $databaseName (lokal, disposable)."

if ($Rebuild -and ((Test-PortListening 3001) -or (Test-PortListening 3000))) {
  Write-Status '-Rebuild membutuhkan API/Web berhenti. Jalankan -Stop atau hentikan proses terkait dulu.'
  exit 8
}

# --- Docker / PostgreSQL ----------------------------------------------------
docker info --format '{{.ServerVersion}}' 2>$null | Out-Null
if ($LASTEXITCODE -ne 0) {
  Write-Status 'Docker engine tidak berjalan. Buka Docker Desktop, tunggu "Engine running", lalu jalankan ulang.'
  exit 2
}
Push-Location $RepoRoot
try { docker compose up -d postgres 2>&1 | Out-Null; $dockerExit = $LASTEXITCODE } finally { Pop-Location }
if ($dockerExit -ne 0) { Write-Status 'docker compose gagal dijalankan.'; exit 2 }
if (-not (Assert-PostgresReady)) { Write-Status 'PostgreSQL belum siap menerima koneksi.'; exit 2 }
Write-Status 'PostgreSQL siap.'

if ($Migrate) {
  & "$RepoRoot\apps\api\node_modules\.bin\prisma" migrate deploy --schema "$RepoRoot\apps\api\prisma\schema.prisma"
  if ($LASTEXITCODE -ne 0) { Write-Status 'Migrasi gagal.'; exit 3 }
  Write-Status 'Migrasi diterapkan.'
}

if ($Reseed) {
  Write-Status 'PERINGATAN: -Reseed menghapus fixture aktif pada database target.'
  $previousAllow = $env:ALLOW_DEMO_SEED
  $env:ALLOW_DEMO_SEED = 'true'
  try { & pnpm --filter @neo-hris/api seed:demo; $seedExit = $LASTEXITCODE } finally {
    if ($null -eq $previousAllow) { Remove-Item Env:ALLOW_DEMO_SEED -ErrorAction SilentlyContinue } else { $env:ALLOW_DEMO_SEED = $previousAllow }
  }
  if ($seedExit -ne 0) { Write-Status 'Reseed ditolak/gagal (F-06 guard).'; exit 3 }
  Write-Status 'Fixture di-seed ulang atas permintaan eksplisit.'
}

# --- API --------------------------------------------------------------------
if (Test-PortListening 3001) {
  Assert-ServiceIdentity 3001 'API' 'apps[\\/]api[\\/]dist[\\/]main\.js' | Out-Null
} else {
  $mainJs = Join-Path $RepoRoot 'apps\api\dist\main.js'
  $needsBuild = $Rebuild -or (-not (Test-Path $mainJs))
  if (-not $needsBuild) {
    $newest = Get-ChildItem (Join-Path $RepoRoot 'apps\api\src') -Recurse -File | Sort-Object LastWriteTime -Descending | Select-Object -First 1
    if ($newest -and $newest.LastWriteTime -gt (Get-Item $mainJs).LastWriteTime) {
      Write-Status 'Peringatan: dist lebih lama dari source terbaru; gunakan -Rebuild untuk build current-source.'
    }
  }
  if ($needsBuild) {
    & pnpm --filter @neo-hris/api build
    if ($LASTEXITCODE -ne 0 -or -not (Test-Path $mainJs)) { Write-Status 'API build gagal.'; exit 4 }
    Write-Status 'API dibangun dari source saat ini.'
  }
  if (-not $env:AUTH_IDENTITY_KEYS) {
    Write-Status 'AUTH_IDENTITY_KEYS belum dikonfigurasi. Tambahkan ke .env (placeholder):'
    Write-Status '  AUTH_IDENTITY_KEYS={"1":"<base64 32-byte random secret>"}'
    Write-Status '  AUTH_IDENTITY_KEY_ACTIVE_VERSION=1'
    exit 3
  }
  $env:API_PORT = '3001'
  if (-not $env:WEB_ORIGIN) { $env:WEB_ORIGIN = 'http://localhost:3000' }
  $api = Start-Process -FilePath 'node' -ArgumentList 'apps/api/dist/main.js' -WorkingDirectory $RepoRoot -RedirectStandardOutput (Join-Path $LogDir 'api.out.log') -RedirectStandardError (Join-Path $LogDir 'api.err.log') -PassThru -WindowStyle Hidden
  if (-not $api) { Write-Status 'API gagal dijalankan.'; exit 4 }
  Save-Process 'api' $api.Id
  if (-not (Wait-Http 'http://localhost:3001/api/v1/health')) { Write-Status 'API tidak siap. Lihat .local-acceptance/logs/api.err.log.'; exit 4 }
  Write-Status 'API siap di http://localhost:3001/api/v1.'
}

$connectionCount = Get-DatabaseConnectionCount $databaseName
if ($connectionCount -le 0) {
  Write-Status "Tidak ada koneksi aktif ke database $databaseName; identitas DB API tidak terbukti."
  exit 7
}
Write-Status "Identitas DB API: $databaseName (koneksi aktif: $connectionCount)."

# --- Web --------------------------------------------------------------------
if (Test-PortListening 3000) {
  Assert-ServiceIdentity 3000 'Web' '(?=.*next)(?=.*neo-hris)' | Out-Null
} else {
  if (-not $env:NEXT_PUBLIC_API_URL) { $env:NEXT_PUBLIC_API_URL = 'http://localhost:3001/api/v1' }
  $buildId = Join-Path $RepoRoot 'apps\web\.next\BUILD_ID'
  if ($Rebuild -or -not (Test-Path $buildId)) {
    Invoke-WithNodeEnv 'production' { & pnpm --filter @neo-hris/web build }
    if ($LASTEXITCODE -ne 0 -or -not (Test-Path $buildId)) { Write-Status 'Web build gagal.'; exit 4 }
    Write-Status "Web dibangun dari source saat ini (API: $env:NEXT_PUBLIC_API_URL)."
  }
  $env:PORT = '3000'
  $web = Invoke-WithNodeEnv 'production' {
    Start-Process -FilePath 'pnpm.cmd' -ArgumentList @('--filter', '@neo-hris/web', 'start') -WorkingDirectory $RepoRoot -RedirectStandardOutput (Join-Path $LogDir 'web.out.log') -RedirectStandardError (Join-Path $LogDir 'web.err.log') -PassThru -WindowStyle Hidden
  }
  if (-not $web) { Write-Status 'Web gagal dijalankan.'; exit 4 }
  Save-Process 'web' $web.Id
  if (-not (Wait-Http 'http://localhost:3000/login')) { Write-Status 'Web tidak siap. Lihat .local-acceptance/logs/web.err.log.'; exit 4 }
  Write-Status 'Web siap di http://localhost:3000.'
}

# --- Android ----------------------------------------------------------------
$flutterBin = 'D:\flutter\bin'
$androidHome = 'D:\android-sdk'
$adb = Join-Path $androidHome 'platform-tools\adb.exe'
if (-not (Test-Path $adb)) { $adb = 'adb' }
if (Test-Path $flutterBin) { $env:Path = "$flutterBin;$env:Path" }
$env:ANDROID_HOME = $androidHome
$env:ANDROID_SDK_ROOT = $androidHome
$env:Path = "$($env:ANDROID_HOME)\platform-tools;$env:Path"

$deviceList = @(& $adb devices | Select-String -Pattern '^\S+\s+device$' | ForEach-Object { ($_.ToString() -split '\s+')[0] })
if ($deviceList.Count -eq 0) {
  Write-Status 'Tidak ada perangkat Android terdeteksi. Hubungkan device dan aktifkan USB debugging.'
  exit 5
}
if ($DeviceSerial) {
  if ($deviceList -notcontains $DeviceSerial) { Write-Status "Device $DeviceSerial tidak terhubung. Tersedia: $($deviceList -join ', ')."; exit 5 }
  $serial = $DeviceSerial
} elseif ($deviceList.Count -eq 1) {
  $serial = $deviceList[0]
} else {
  Write-Status "Beberapa device terhubung; pilih dengan -DeviceSerial. Tersedia: $($deviceList -join ', ')."
  exit 5
}

& $adb -s $serial reverse tcp:3001 tcp:3001 | Out-Null
if ($LASTEXITCODE -ne 0) { Write-Status 'adb reverse gagal.'; exit 5 }
$reverseList = & $adb -s $serial reverse --list
if (-not ($reverseList -match 'tcp:3001\s+tcp:3001')) { Write-Status 'adb reverse tidak terverifikasi di device.'; exit 5 }
Write-Status "Device $serial siap; adb reverse tcp:3001 terverifikasi."

$apk = Join-Path $RepoRoot 'apps\mobile\build\app\outputs\flutter-apk\app-debug.apk'
if ($InstallApk) {
  Push-Location (Join-Path $RepoRoot 'apps\mobile')
  try {
    & flutter build apk --debug --dart-define=API_BASE_URL=http://127.0.0.1:3001/api/v1
    $buildExit = $LASTEXITCODE
  } finally { Pop-Location }
  if ($buildExit -ne 0) { Write-Status 'Build APK gagal.'; exit 6 }
  if (-not (Test-Path $apk) -or (Get-Item $apk).Length -le 0) { Write-Status "APK tidak ditemukan di $apk."; exit 6 }
  & $adb -s $serial install -r $apk
  if ($LASTEXITCODE -ne 0) { Write-Status 'Instalasi APK gagal.'; exit 6 }
  Write-Status 'APK debug terpasang (API http://127.0.0.1:3001/api/v1).'
}
$installed = & $adb -s $serial shell pm list packages com.neoprism.neo_hris_mobile
$appInstalled = [bool]($installed -match 'com.neoprism.neo_hris_mobile')

Write-Host ''
Write-Status 'SIAP:'
Write-Host '  API   : http://localhost:3001/api/v1'
Write-Host '  Web   : http://localhost:3000'
Write-Host "  DB    : $databaseName (lokal, disposable)"
Write-Host "  Device: $serial (adb reverse 3001)"
Write-Host "  APK   : $(if ($appInstalled) { 'terpasang' } else { 'BELUM terpasang (jalankan -InstallApk)' })"
Write-Host ''
Write-Status 'Shutdown aman: .\scripts\start-local-acceptance.ps1 -Stop'
Write-Status 'Reseed eksplisit: .\scripts\start-local-acceptance.ps1 -Reseed (menghapus fixture aktif)'
