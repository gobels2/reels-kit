# Renders examples/moves-demo from this folder and checks the MP4: its size, and its length against the storyboard.
#   powershell -ExecutionPolicy Bypass -File scripts\smoke.ps1 [-Workspace <folder>]
# It uses the example settings and a workspace of its own in the temp folder, never your kit\config.json.
param([string]$Workspace = (Join-Path $env:TEMP 'reels-kit-smoke'))
$ErrorActionPreference = 'Stop'
$repo = Split-Path $PSScriptRoot

$git = Get-Command git -ErrorAction SilentlyContinue
if (-not $git) { Write-Host 'smoke: git not found. Install it: winget install --id Git.Git -e'; exit 1 }
# "bash" alone can be the one of WSL: use the one that comes with Git
$bash = Join-Path (Split-Path (Split-Path $git.Source)) 'bin\bash.exe'
if (-not (Test-Path $bash)) { $bash = Join-Path $env:ProgramFiles 'Git\bin\bash.exe' }
if (-not (Test-Path $bash)) { Write-Host 'smoke: Git Bash not found. Install Git for Windows: winget install --id Git.Git -e'; exit 1 }

# what the storyboard promises: the line "- Length: 17.43 s"
$board = Get-Content (Join-Path $repo 'examples\moves-demo\STORYBOARD.md') -Raw -Encoding UTF8
if ($board -notmatch '(?m)^- Length: ([\d.]+) s') { Write-Host 'smoke: no "- Length:" line in the storyboard'; exit 1 }
$wanted = [double]::Parse($Matches[1], [Globalization.CultureInfo]::InvariantCulture)

$env:REELS_USE_WS = $Workspace
$env:REELS_USE_CONFIG = Join-Path $repo 'kit\config.example.json'
$reel = Join-Path $Workspace ((Get-Date -Format 'yyyy-MM-dd') + '-smoke')
if (Test-Path $reel) { Remove-Item $reel -Recurse -Force }      # always a new render, never the last one

Push-Location $repo
try { & $bash scripts/smoke-render.sh; $code = $LASTEXITCODE } finally { Pop-Location }
if ($code) { Write-Host "smoke: FAIL, the render stopped with exit code $code"; exit 1 }

$probe = @{}
Get-Content (Join-Path $reel 'out\probe.txt') | ForEach-Object { $k, $v = $_.Trim() -split '=', 2; $probe[$k] = $v }
$length = [double]::Parse($probe.duration, [Globalization.CultureInfo]::InvariantCulture)
$found = [string]::Format([Globalization.CultureInfo]::InvariantCulture, '{0} x {1}, {2:0.00} s (the storyboard says {3:0.00} s)', $probe.width, $probe.height, $length, $wanted)
if ($probe.width -ne '1080' -or $probe.height -ne '1920' -or [math]::Abs($length - $wanted) -gt 0.5) { Write-Host "smoke: FAIL, $found"; exit 1 }
Write-Host "smoke: pass, $found"
Write-Host (Join-Path $reel 'out\moves-demo.mp4')
