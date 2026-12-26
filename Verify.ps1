# SPDX-License-Identifier: GPL-3.0-only
param([switch]$SkipUI)
$ErrorActionPreference = 'Stop'
Push-Location $PSScriptRoot
try {
    dotnet restore --locked-mode
    if ($LASTEXITCODE) { throw 'Restore failed' }
    dotnet build -c Release --no-restore --nologo
    if ($LASTEXITCODE) { throw 'Build failed' }
    $app = Join-Path $PSScriptRoot 'bin\Release\net10.0-windows\ManyKeys'
    dotnet "$app.dll" --self-test
    if ($LASTEXITCODE) { throw 'Profile checks failed' }
    if (-not $SkipUI) {
        $start = [DateTime]::UtcNow
        $proc = Start-Process -FilePath "$app.exe" -ArgumentList '--ui-test' -WorkingDirectory $PSScriptRoot -WindowStyle Hidden -PassThru
        if (-not $proc.WaitForExit(45000)) {
            $proc.Kill()
            throw 'WebView2 UI check timed out'
        }
        if ((Test-Path obj\ui-error.txt) -and (Get-Item obj\ui-error.txt).LastWriteTimeUtc -ge $start) {
            throw (Get-Content obj\ui-error.txt -Raw)
        }
        if ($proc.ExitCode -ne 0 -or (Get-Item obj\ui-check.txt).LastWriteTimeUtc -lt $start) { throw 'Missing UI result' }
        $checks = Get-Content obj\ui-check.txt -Raw | ConvertFrom-Json
        if ($checks.Count -ne 18 -or $false -in $checks) { throw "UI test failed: $checks" }
        Write-Output "PASS: $($checks.Count) UI checks using simulated devices"
    }
} finally {
    Pop-Location
}
