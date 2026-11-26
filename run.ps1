$ErrorActionPreference = "Stop"
$RootDir = Split-Path -Parent $MyInvocation.MyCommand.Path

Write-Host "========================================" -ForegroundColor Red
Write-Host "  Iniciando VidaQR (Backend + Frontend)" -ForegroundColor Red
Write-Host "========================================" -ForegroundColor Red

if (-not (Test-Path (Join-Path $RootDir "backend\node_modules"))) {
  Write-Host "[1/4] Instalando dependencias del backend..."
  Push-Location (Join-Path $RootDir "backend")
  npm install
  Pop-Location
}

if (-not (Test-Path (Join-Path $RootDir "frontend\node_modules"))) {
  Write-Host "[2/4] Instalando dependencias del frontend..."
  Push-Location (Join-Path $RootDir "frontend")
  npm install
  Pop-Location
}

Write-Host "[3/4] Levantando Backend en http://localhost:4000 ..."
$backendProc = Start-Process -FilePath "npm.cmd" -ArgumentList "run","dev" -WorkingDirectory (Join-Path $RootDir "backend") -NoNewWindow -PassThru

Write-Host "[4/4] Levantando Frontend en http://localhost:5173 ..."
$frontendProc = Start-Process -FilePath "npm.cmd" -ArgumentList "run","dev" -WorkingDirectory (Join-Path $RootDir "frontend") -NoNewWindow -PassThru

Write-Host ""
Write-Host "VidaQR ejecutándose:" -ForegroundColor Green
Write-Host "  - Frontend: http://localhost:5173"
Write-Host "  - Backend:  http://localhost:4000"
Write-Host "Presiona Ctrl+C para detener ambos servicios."
Write-Host ""

try {
  while (-not $backendProc.HasExited -and -not $frontendProc.HasExited) {
    Start-Sleep -Milliseconds 500
  }
}
finally {
  Write-Host "`nDeteniendo VidaQR..."
  if ($backendProc -and -not $backendProc.HasExited) {
    Stop-Process -Id $backendProc.Id -Force -ErrorAction SilentlyContinue
  }
  if ($frontendProc -and -not $frontendProc.HasExited) {
    Stop-Process -Id $frontendProc.Id -Force -ErrorAction SilentlyContinue
  }
}
