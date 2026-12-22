$ErrorActionPreference = "Stop"

Write-Host "=== 1/5 Backend Unit, Integration & Security Matrix Tests ===" -ForegroundColor Cyan
Push-Location backend
& .\.venv\Scripts\python.exe -m pytest -v

Write-Host "`n=== 2/5 Backend Ruff Lint & Security Rules ===" -ForegroundColor Cyan
& .\.venv\Scripts\ruff.exe check .

Write-Host "`n=== 3/5 Backend Bandit Static Security Scan ===" -ForegroundColor Cyan
& .\.venv\Scripts\bandit.exe -r app -ll
Pop-Location

Write-Host "`n=== 4/5 Frontend TypeScript & Production Build ===" -ForegroundColor Cyan
Push-Location frontend
npm run build
Pop-Location

Write-Host "`n=== 5/5 Frontend Bundle Secret Leak Scan ===" -ForegroundColor Cyan
$forbiddenPatterns = @(
    "service_role",
    "PIN_HMAC_SECRET",
    "SUPABASE_JWT_SECRET",
    "postgresql://",
    "postgres://"
)

$leaksFound = $false
foreach ($pattern in $forbiddenPatterns) {
    $matches = Select-String -Path "frontend\dist\assets\*" -Pattern $pattern -SimpleMatch -ErrorAction SilentlyContinue
    if ($matches) {
        Write-Host "LEAK DETECTED for pattern '$pattern':" -ForegroundColor Red
        $matches | ForEach-Object { Write-Host "  $($_.Path):$($_.LineNumber)" -ForegroundColor Red }
        $leaksFound = $true
    }
}

if ($leaksFound) {
    throw "Frontend bundle secret scan failed!"
}

Write-Host "`nALL SECURITY, LINT, BUILD, AND TEST GATES PASSED!" -ForegroundColor Green