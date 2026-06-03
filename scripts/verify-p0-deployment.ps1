# P0 deployment verification script (PowerShell)
# Usage: .\scripts\verify-p0-deployment.ps1 -ApiBaseUrl "http://localhost:8000"
#        .\scripts\verify-p0-deployment.ps1 -ApiBaseUrl "https://staging-api.passproafrica.com.ng"

param(
    [Parameter(Mandatory = $true)]
    [string]$ApiBaseUrl
)

$ErrorActionPreference = "Stop"
$passed = 0
$failed = 0

function Test-Endpoint {
    param(
        [string]$Name,
        [string]$Method,
        [string]$Url,
        [object]$Body = $null,
        [int[]]$ExpectedStatus = @(200)
    )

    Write-Host "`n[$Name]" -ForegroundColor Cyan
    Write-Host "  $Method $Url"

    try {
        $params = @{
            Uri = $Url
            Method = $Method
            UseBasicParsing = $true
            TimeoutSec = 15
        }

        if ($Body -ne $null) {
            $params.ContentType = "application/json"
            $params.Body = ($Body | ConvertTo-Json -Depth 5 -Compress)
        }

        $response = Invoke-WebRequest @params
        $status = [int]$response.StatusCode
    }
    catch {
        if ($_.Exception.Response) {
            $status = [int]$_.Exception.Response.StatusCode.value__
            try {
                $reader = New-Object System.IO.StreamReader($_.Exception.Response.GetResponseStream())
                $responseBody = $reader.ReadToEnd()
            } catch {
                $responseBody = ""
            }
        } else {
            Write-Host "  FAIL — $($_.Exception.Message)" -ForegroundColor Red
            $script:failed++
            return
        }
    }

    if ($ExpectedStatus -contains $status) {
        Write-Host "  PASS — HTTP $status" -ForegroundColor Green
        $script:passed++
    } else {
        Write-Host "  FAIL — HTTP $status (expected: $($ExpectedStatus -join ', '))" -ForegroundColor Red
        if ($responseBody) { Write-Host "  Response: $responseBody" }
        $script:failed++
    }
}

$base = $ApiBaseUrl.TrimEnd("/")

Write-Host "PassPro P0 Deployment Verification" -ForegroundColor Yellow
Write-Host "API base: $base"

# 1. Health check
Test-Endpoint -Name "API health" -Method "GET" -Url "$base/api/health"

# 2. Public categories (read-only smoke test)
Test-Endpoint -Name "Public API (categories)" -Method "GET" -Url "$base/api/v1/categories" -ExpectedStatus @(200, 401, 403)

# 3. Paystack webhook route reachable
Test-Endpoint -Name "Paystack webhook route" -Method "POST" -Url "$base/api/v1/payments/webhook/paystack" -Body @{
    event = "charge.success"
    data  = @{ reference = "p0_verify_smoke_test" }
}

# 4. Flutterwave webhook route reachable
Test-Endpoint -Name "Flutterwave webhook route" -Method "POST" -Url "$base/api/v1/payments/webhook/flutterwave" -Body @{
    event = "charge.completed"
    data  = @{ tx_ref = "p0_verify_smoke_test"; status = "successful"; id = "0" }
}

# 5. Payment verify route exists (expect 400 without valid ref, not 404)
Test-Endpoint -Name "Payment verify route" -Method "GET" -Url "$base/api/v1/payments/verify/p0_verify_smoke_test" -ExpectedStatus @(200, 400, 422)

Write-Host "`n========================================" -ForegroundColor Yellow
Write-Host "Results: $passed passed, $failed failed" -ForegroundColor $(if ($failed -eq 0) { "Green" } else { "Red" })

if ($failed -gt 0) {
    Write-Host "`nFix failing checks before deploying. See docs/STAGING_SETUP.md and docs/WEBHOOK_TESTING.md"
    exit 1
}

Write-Host "`nP0 checks passed. Run full payment flow test per docs/WEBHOOK_TESTING.md"
exit 0
