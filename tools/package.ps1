# Run after tools/check.ps1. All source files, generated pages and outputs stay in this workspace.
param([ValidateSet('Windows','Android','Both')][string]$Platform='Both')
$ErrorActionPreference='Stop'
$root=(Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$env:DREAMCHAT_INDEX=Join-Path $root 'index.html'
$dest=Join-Path $root 'artifacts'
New-Item -ItemType Directory -Path $dest -Force | Out-Null
Push-Location $root
try {
    node tools/bump.js --check
    if ($LASTEXITCODE) {throw 'Version mismatch'}
    $ver=(Get-Content electron/package.json -Raw -Encoding utf8 | ConvertFrom-Json).version
    if($Platform -ne 'Android'){
        npm --prefix electron run dist:portable
        if ($LASTEXITCODE) {throw 'Electron packaging failed'}
        $exe=Get-Item -LiteralPath "electron\dist\梦语-便携版-$ver.exe"
        Copy-Item -LiteralPath $exe.FullName -Destination $dest -Force
    }
    if($Platform -ne 'Windows'){
        if(!$env:CAPACITOR_HOME){$env:CAPACITOR_HOME='D:\Capacitor'}
        $homeDir=$env:CAPACITOR_HOME
        $env:JAVA_HOME=Join-Path $homeDir 'jdk\jdk-21.0.12.1+1'
        $env:ANDROID_HOME=Join-Path $homeDir 'android-sdk'
        $env:ANDROID_SDK_ROOT=$env:ANDROID_HOME
        $env:GRADLE_USER_HOME=Join-Path $homeDir 'gradle-home'
        $env:Path="$env:JAVA_HOME\bin;$env:Path"
        npm --prefix mobile run sync
        if ($LASTEXITCODE) {throw 'Capacitor sync failed'}
        & "$homeDir\gradle\gradle-8.14\bin\gradle.bat" -p mobile/android --offline assembleDebug
        if ($LASTEXITCODE) {throw 'Android build failed'}
        $apk=Get-Item -LiteralPath "mobile\android\app\build\outputs\apk\debug\梦语-$ver.apk"
        $sdk=Join-Path $env:ANDROID_HOME 'build-tools\35.0.0'
        $cert=& "$sdk\apksigner.bat" verify --print-certs $apk.FullName
        if ($LASTEXITCODE -or !($cert -match 'SHA-256 digest: 0ff1d2d5a78acf13b880a479a4d661703fb602b1c7f5b1261bb5a4a43d0d5bf8')){
            throw 'Signer differs from published v0.5.1. Keep the original installation.'
        }
        # aapt.exe cannot open a non-ASCII filename on some Windows locales.
        New-Item -ItemType Directory -Force -Path .work | Out-Null
        Copy-Item -LiteralPath $apk.FullName -Destination .work\inspect.apk -Force
        $badging=& "$sdk\aapt.exe" dump badging .work\inspect.apk
        if ($LASTEXITCODE -or !$badging) {throw 'Android metadata check failed'}
        $manifest=$badging[0]
        Write-Output $manifest
        if($manifest -notmatch "name='com\.mingyuezai0\.dreamchat' versionCode='(\d+)' versionName='$([regex]::Escape($ver))'" -or [int]$Matches[1] -le 25){
            throw 'Unexpected Android package metadata'
        }
        Copy-Item -LiteralPath $apk.FullName -Destination $dest -Force
    }
} finally { Pop-Location }
