$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath (Split-Path -Parent $PSScriptRoot)
$python = '.\.venv\Scripts\python.exe'
& $python scripts/check_secrets.py
if ($LASTEXITCODE -ne 0) { throw 'Credential scan failed.' }
& $python scripts/check_public_content.py
if ($LASTEXITCODE -ne 0) { throw 'Public documentation policy failed.' }
& $python -m ruff check backend
if ($LASTEXITCODE -ne 0) { throw 'Lint failed.' }
if (-not $env:OCR_TEST_MODEL_DIR -and (Test-Path -LiteralPath '.data\ocr-models' -PathType Container)) {
    $env:OCR_TEST_MODEL_DIR = (Resolve-Path -LiteralPath '.data\ocr-models').Path
} elseif (-not $env:OCR_TEST_MODEL_DIR -and (Test-Path -LiteralPath 'data\ocr-models' -PathType Container)) {
    $env:OCR_TEST_MODEL_DIR = (Resolve-Path -LiteralPath 'data\ocr-models').Path
}
& $python -m pytest -q
if ($LASTEXITCODE -ne 0) { throw 'Tests failed.' }
Push-Location frontend
try {
    npm test
    if ($LASTEXITCODE -ne 0) { throw 'Frontend tests failed.' }
    npm run build
    if ($LASTEXITCODE -ne 0) { throw 'Build failed.' }
} finally { Pop-Location }
