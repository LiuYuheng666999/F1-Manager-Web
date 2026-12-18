$ErrorActionPreference = 'Stop'
Push-Location -LiteralPath $PSScriptRoot
try {
    node scripts/project.mjs dev
    if ($LASTEXITCODE -ne 0) { throw 'dev failed' }
} finally {
    Pop-Location
}
