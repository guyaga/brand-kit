# brand-kit one-line installer (Windows PowerShell)
$ErrorActionPreference = "Stop"

$Dest = Join-Path $env:USERPROFILE ".claude\skills\brand-kit"

if (Test-Path $Dest) {
  Write-Host "-> brand-kit already installed at $Dest. Pulling latest..."
  git -C $Dest pull --ff-only
} else {
  Write-Host "-> Cloning brand-kit to $Dest..."
  git clone https://github.com/guyaga/brand-kit $Dest
}

Write-Host "-> Installing dependencies..."
npm install --prefix $Dest

Write-Host "-> Running setup..."
node "$Dest\setup.mjs"

Write-Host ""
Write-Host "OK brand-kit installed."
Write-Host "  Create your first brand:  node $Dest\cli.mjs init"
