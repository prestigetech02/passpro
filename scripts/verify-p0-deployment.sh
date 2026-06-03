#!/usr/bin/env bash
# P0 deployment verification script
# Usage: ./scripts/verify-p0-deployment.sh http://localhost:8000
#        ./scripts/verify-p0-deployment.sh https://staging-api.passproafrica.com.ng

set -euo pipefail

API_BASE="${1:?Usage: $0 <api-base-url>}"
BASE="${API_BASE%/}"
PASSED=0
FAILED=0

check() {
  local name="$1"
  local method="$2"
  local url="$3"
  local data="${4:-}"
  local expected="${5:-200}"

  echo ""
  echo "[$name]"
  echo "  $method $url"

  if [ -n "$data" ]; then
    status=$(curl -s -o /tmp/passpro_verify_body.txt -w "%{http_code}" -X "$method" "$url" \
      -H "Content-Type: application/json" \
      -d "$data" || true)
  else
    status=$(curl -s -o /tmp/passpro_verify_body.txt -w "%{http_code}" -X "$method" "$url" || true)
  fi

  if echo ",$expected," | grep -q ",$status,"; then
    echo "  PASS — HTTP $status"
    PASSED=$((PASSED + 1))
  else
    echo "  FAIL — HTTP $status (expected: $expected)"
    cat /tmp/passpro_verify_body.txt 2>/dev/null || true
    FAILED=$((FAILED + 1))
  fi
}

echo "PassPro P0 Deployment Verification"
echo "API base: $BASE"

check "API health" GET "$BASE/api/health"
check "Public API (categories)" GET "$BASE/api/v1/categories" "" "200,401,403"
check "Paystack webhook route" POST "$BASE/api/v1/payments/webhook/paystack" \
  '{"event":"charge.success","data":{"reference":"p0_verify_smoke_test"}}'
check "Flutterwave webhook route" POST "$BASE/api/v1/payments/webhook/flutterwave" \
  '{"event":"charge.completed","data":{"tx_ref":"p0_verify_smoke_test","status":"successful","id":"0"}}'
check "Payment verify route" GET "$BASE/api/v1/payments/verify/p0_verify_smoke_test" "" "200,400,422"

echo ""
echo "========================================"
echo "Results: $PASSED passed, $FAILED failed"

if [ "$FAILED" -gt 0 ]; then
  echo "Fix failing checks before deploying. See docs/STAGING_SETUP.md and docs/WEBHOOK_TESTING.md"
  exit 1
fi

echo "P0 checks passed. Run full payment flow test per docs/WEBHOOK_TESTING.md"
exit 0
