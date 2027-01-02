$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
Push-Location $root
$originalIndex=$env:DREAMCHAT_INDEX
try {
    $env:DREAMCHAT_INDEX = Join-Path $root 'index.html'
    & "$PSScriptRoot\rust.ps1" test --locked
    & "$PSScriptRoot\rust.ps1" build --target wasm32-unknown-unknown --locked --release
    node tools/build-web.js
    if ($LASTEXITCODE) {throw 'Web bundle failed'}
    node tools/bump.js --check
    if ($LASTEXITCODE) {throw 'Version mismatch'}
    npm --prefix tests test
    if ($LASTEXITCODE) {throw 'Regression tests failed'}
    foreach ($baseline in @('.work\old.html','.work\before-053.html')) {
        if (!(Test-Path -LiteralPath $baseline)) {continue}
        node tests/upgrade.cjs $baseline
        if ($LASTEXITCODE) {throw 'Data upgrade test failed'}
        node tests/electron-upgrade.cjs $baseline
        if ($LASTEXITCODE) {throw 'Electron upgrade test failed'}
    }
} finally {
    $env:DREAMCHAT_INDEX = $originalIndex
    Pop-Location
}
