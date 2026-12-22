# Clones the render engine, Take One (github.com/talsiach/take-one, MIT), at one fixed commit into engine\.
#   powershell -ExecutionPolicy Bypass -File scripts\install-engine.ps1
$ErrorActionPreference = 'Stop'
$url = 'https://github.com/talsiach/take-one'
$commit = '43fd27b8878241deb50a5884a154b173272b858f'
$dir = Join-Path (Split-Path $PSScriptRoot) 'engine'
if (-not (Get-Command git -ErrorAction SilentlyContinue)) { Write-Host 'install-engine: git not found. Install it: winget install --id Git.Git -e'; exit 1 }
if (-not (Test-Path $dir)) {
    # autocrlf=false: a shell script with Windows line ends does not run
    git clone --quiet --no-checkout -c core.autocrlf=false $url $dir
    if ($LASTEXITCODE) { Write-Host 'install-engine: git clone failed. Check the network and run this again.'; exit 1 }
    git -C $dir -c advice.detachedHead=false checkout --quiet $commit
}
$have = git -C $dir rev-parse HEAD
if ($have -ne $commit -or -not (Test-Path (Join-Path $dir 'scripts\serve.mjs'))) {
    Write-Host "install-engine: $dir is not the expected version. Delete that folder and run this again."
    exit 1
}
Write-Host "engine ready: Take One 43fd27b in $dir"
