$ErrorActionPreference = 'Stop'
Push-Location -LiteralPath $PSScriptRoot
try {
    node scripts/project.mjs test
    if ($LASTEXITCODE -ne 0) { throw 'test failed' }
} finally {
    Pop-Location
}
