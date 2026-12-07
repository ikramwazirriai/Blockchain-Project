# One-command launcher for TicketChain local EVM + Seed + React Frontend
$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path

Write-Host "Starting local Hardhat EVM node on http://127.0.0.1:8545 ..." -ForegroundColor Cyan
$nodeProc = Start-Process -FilePath "npx.cmd" -ArgumentList "hardhat", "node" -WorkingDirectory (Join-Path $Root "blockchain") -PassThru

Start-Sleep -Seconds 4
Write-Host "Deploying EventTicketVerification smart contract & seeding synthetic data..." -ForegroundColor Cyan
Push-Location (Join-Path $Root "blockchain")
$env:HARDHAT_DISABLE_TELEMETRY_PROMPT = "true"
npx hardhat run scripts/deploy-and-seed.js --network localhost
Pop-Location

Write-Host "Starting React Frontend on http://127.0.0.1:5173 ..." -ForegroundColor Green
Write-Host "Press Ctrl+C to stop frontend (close the Hardhat node window or stop process $($nodeProc.Id) when done)." -ForegroundColor Yellow
Set-Location (Join-Path $Root "frontend")
npm run dev
