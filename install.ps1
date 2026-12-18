$ErrorActionPreference = 'Stop'
Push-Location -LiteralPath $PSScriptRoot
try {
    node scripts/project.mjs install
    if ($LASTEXITCODE -ne 0) { throw 'install failed' }
} finally {
    Pop-Location
}
