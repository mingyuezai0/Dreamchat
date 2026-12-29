# Use a temporary drive letter for GNU ld on workspaces with a non-ASCII path.
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$local = Test-Path (Join-Path $root '.work\toolchain\bin\cargo.exe')
$oldFlags = $env:CARGO_TARGET_X86_64_PC_WINDOWS_GNU_RUSTFLAGS
$oldPath = $env:Path
$oldCargoHome = $env:CARGO_HOME
$drive = $null
Push-Location $root
try {
    if ($local -and $root -match '[^\x00-\x7f]') {
        foreach ($ch in 90..69) {
            $candidate = "$([char]$ch):"
            if ([IO.DriveInfo]::GetDrives().Name -contains "$candidate\") {continue}
            subst.exe $candidate $root
            if ($LASTEXITCODE -eq 0) {
                $drive = $candidate
                $root = "$drive\"
                Set-Location $root
                break
            }
        }
        if (!$drive) {throw 'No temporary drive available for MinGW'}
    }
    if ($local) {
        $env:CARGO_TARGET_X86_64_PC_WINDOWS_GNU_RUSTFLAGS = '-C linker-flavor=ld.lld -C linker=rust-lld'
        $env:Path = "$(Join-Path $root '.work\toolchain\bin');$oldPath"
        $env:CARGO_HOME = Join-Path $root '.work\cargo'
    }
    & cargo @args
    if ($LASTEXITCODE) {throw "cargo exited with $LASTEXITCODE"}
} finally {
    Pop-Location
    $env:CARGO_TARGET_X86_64_PC_WINDOWS_GNU_RUSTFLAGS = $oldFlags
    $env:Path = $oldPath
    $env:CARGO_HOME = $oldCargoHome
    if ($drive) {subst.exe $drive /D}
}
