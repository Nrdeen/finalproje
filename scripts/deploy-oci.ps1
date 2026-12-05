#Requires -Version 5.1
<#
.SYNOPSIS
  One-command OCI deploy: sync SouqAlGhanam repo + .env.oci, rebuild Docker Compose stack, verify auth.

.DESCRIPTION
  Run from the repository root on a machine that has SSH access to the Oracle VM
  (private key for ubuntu@34.10.41.177 or your admin IP allowlisted on port 22).

  Never commits .env.oci. The env file is copied over SCP separately from application source.

.PARAMETER SshHost
  Public IP or DNS of the OCI instance (default: 34.10.41.177).

.PARAMETER SshUser
  Linux user on the instance (default: ubuntu).

.PARAMETER IdentityFile
  Path to SSH private key. Defaults to %USERPROFILE%\.ssh\id_ed25519 then id_rsa.

.PARAMETER RemoteDir
  Application directory on the server (default: /opt/souqalghanam).

.PARAMETER EnvFile
  Local production env file (default: .env.oci in repo root).

.PARAMETER SkipBuild
  Pass-through to docker compose (up -d only, no --build).

.EXAMPLE
  .\scripts\deploy-oci.ps1 -IdentityFile $env:USERPROFILE\.ssh\oci_souq_ed25519
#>
[CmdletBinding()]
param(
  [string] $SshHost = '34.10.41.177',
  [string] $SshUser = 'ubuntu',
  [string] $IdentityFile = '',
  [string] $RemoteDir = '/opt/souqalghanam',
  [string] $EnvFile = '.env.oci',
  [switch] $SkipBuild,
  [string] $VerifyUrl = 'https://www.souqalghanam.com/api/v1/auth/google/config'
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

function Resolve-RepoRoot {
  $here = Split-Path -Parent $MyInvocation.MyCommand.Path
  return (Resolve-Path (Join-Path $here '..')).Path
}

function Resolve-IdentityFile([string] $Explicit) {
  if ($Explicit -and (Test-Path -LiteralPath $Explicit)) { return (Resolve-Path -LiteralPath $Explicit).Path }
  $candidates = @(
    (Join-Path $env:USERPROFILE '.ssh\id_ed25519'),
    (Join-Path $env:USERPROFILE '.ssh\id_rsa'),
    (Join-Path $env:USERPROFILE '.ssh\oci_souq_ed25519')
  )
  foreach ($c in $candidates) {
    if (Test-Path -LiteralPath $c) { return (Resolve-Path -LiteralPath $c).Path }
  }
  throw "No SSH private key found. Pass -IdentityFile pointing to a key authorized on ${SshUser}@${SshHost}."
}

function Test-EnvFileReady([string] $Path) {
  $bad = @()
  Get-Content -LiteralPath $Path | ForEach-Object {
    $line = $_.Trim()
    if ($line -match '^\s*#' -or -not $line) { return }
    if ($line -match '^(?<k>[A-Z0-9_]+)=(?<v>.*)$') {
      $k = $Matches.k
      $v = $Matches.v
      if ($v -match 'REPLACE_WITH_') { $bad += $k }
    }
  }
  if ($bad.Count -gt 0) {
  # R2 keys may remain placeholders if media upload is not required yet; warn only for app-critical vars.
    $critical = $bad | Where-Object { $_ -in @(
      'SESSION_SECRET', 'POSTGRES_PASSWORD', 'SOUQ_APP_DB_PASSWORD', 'GEMINI_API_KEY',
      'DATABASE_URL', 'MIGRATION_DATABASE_URL'
    ) }
    if ($critical.Count -gt 0) {
      throw "Env file still has placeholders for: $($critical -join ', '). Complete $Path before deploy."
    }
    Write-Warning "Optional placeholders remain: $($bad -join ', ')"
  }
}

function Invoke-Ssh([string[]] $SshArgs, [string] $RemoteCommand) {
  $base = @('-o', 'BatchMode=yes', '-o', 'StrictHostKeyChecking=accept-new', '-i', $script:Identity, "${SshUser}@${SshHost}")
  & ssh @base @SshArgs $RemoteCommand
  if ($LASTEXITCODE -ne 0) { throw "ssh failed (exit $LASTEXITCODE)" }
}

function Invoke-Scp([string] $Local, [string] $Remote) {
  $base = @('-o', 'BatchMode=yes', '-o', 'StrictHostKeyChecking=accept-new', '-i', $script:Identity)
  & scp @base $Local "${SshUser}@${SshHost}:$Remote"
  if ($LASTEXITCODE -ne 0) { throw "scp failed (exit $LASTEXITCODE)" }
}

$RepoRoot = Resolve-RepoRoot
Set-Location $RepoRoot

$script:Identity = Resolve-IdentityFile $IdentityFile
$envPath = if ([System.IO.Path]::IsPathRooted($EnvFile)) { $EnvFile } else { Join-Path $RepoRoot $EnvFile }
if (-not (Test-Path -LiteralPath $envPath)) {
  throw "Missing env file: $envPath (copy .env.oci.template and fill secrets locally)."
}
Test-EnvFileReady $envPath

Write-Host "Testing SSH to ${SshUser}@${SshHost} ..."
Invoke-Ssh @() 'echo ssh_ok'

$archiveName = "souqalghanam-deploy-$(Get-Date -Format 'yyyyMMddHHmmss').tar.gz"
$archivePath = Join-Path $env:TEMP $archiveName
Write-Host "Creating source archive (excluding node_modules, .git, local data) ..."
if (Test-Path -LiteralPath $archivePath) { Remove-Item -LiteralPath $archivePath -Force }

$tarArgs = @(
  '-czf', $archivePath,
  '--exclude=./node_modules',
  '--exclude=./.git',
  '--exclude=./data/postgres',
  '--exclude=./data/store.json',
  '--exclude=./data/.store.lock',
  '--exclude=./.env',
  '--exclude=./.env.oci',
  '-C', $RepoRoot,
  '.'
)
& tar @tarArgs
if ($LASTEXITCODE -ne 0) { throw "tar archive failed (exit $LASTEXITCODE)" }

Write-Host "Uploading archive and .env.oci ..."
$remoteArchive = "/tmp/$archiveName"
Invoke-Scp $archivePath $remoteArchive
Invoke-Scp $envPath '/tmp/.env.oci.deploy'

$composeUp = if ($SkipBuild) { 'up -d' } else { 'up -d --build' }
$remoteScript = @"
set -euo pipefail
sudo mkdir -p '$RemoteDir'
sudo chown -R `$(whoami):`$(whoami) '$RemoteDir' 2>/dev/null || true
cd '$RemoteDir'
tar -xzf '$remoteArchive'
mv -f /tmp/.env.oci.deploy .env.oci
chmod 600 .env.oci
if ! command -v docker >/dev/null 2>&1; then
  echo 'docker not installed on host' >&2
  exit 1
fi
docker compose --env-file .env.oci $composeUp
docker compose --env-file .env.oci ps
rm -f '$remoteArchive'
"@

Write-Host "Extracting on server and running docker compose ..."
Invoke-Ssh @() $remoteScript

Remove-Item -LiteralPath $archivePath -Force -ErrorAction SilentlyContinue

Write-Host "Verifying Google auth config at $VerifyUrl ..."
try {
  if (Get-Command curl.exe -ErrorAction SilentlyContinue) {
    $body = curl.exe -sS --max-time 30 $VerifyUrl
  } else {
    $body = (Invoke-WebRequest -Uri $VerifyUrl -UseBasicParsing -TimeoutSec 30).Content
  }
  Write-Host $body
  if ($body -notmatch '"enabled"\s*:\s*true') {
    Write-Warning 'Response did not show enabled:true — check GOOGLE_CLIENT_ID in .env.oci and container logs.'
  }
} catch {
  Write-Warning "Could not verify URL from this machine (DNS/firewall): $($_.Exception.Message)"
  Write-Host "On the server or your desktop, run: curl -sS $VerifyUrl"
}

Write-Host 'Deploy finished.'