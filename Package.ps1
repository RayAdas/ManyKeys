# SPDX-License-Identifier: GPL-3.0-only
# Requires PowerShell 7. Only allowlisted source files enter a release.
$ErrorActionPreference = 'Stop'
Push-Location $PSScriptRoot
try {
    $version = ([xml](Get-Content ManyKeys.csproj -Raw)).Project.PropertyGroup.Version
    $out = New-Item -ItemType Directory -Force -Path artifacts
    $stage = New-Item -ItemType Directory -Path (Join-Path $out.FullName ([guid]::NewGuid().ToString('N')))
    $src = New-Item -ItemType Directory -Path (Join-Path $stage.FullName 'source')
    $app = New-Item -ItemType Directory -Path (Join-Path $stage.FullName 'windows-x64')
    $files = @(
        'Editor.cs','Editor.css','Editor.html','Editor.js','Profiles.cs','ProfileChecks.cs','Program.cs',
        'Raw.cs','ManyKeys.csproj','packages.lock.json','ManyKeys.kbdralt.json','.gitignore',
        'LICENSE','README.md','CONTRIBUTING.md','Verify.ps1','Package.ps1','.github/workflows/check.yml',
        'docs/light.png','docs/dark.png','docs/list.png'
    )
    foreach ($file in $files) {
        $dest = Join-Path $src.FullName $file
        New-Item -ItemType Directory -Path (Split-Path $dest) -Force | Out-Null
        Copy-Item -LiteralPath $file -Destination $dest
    }
    function Write-ManyKeysArchive($folder) {
        $path = Join-Path $out.FullName "ManyKeys-$version-$($folder.Name).zip"
        $temp = Join-Path $stage.FullName "$($folder.Name).zip"
        [IO.Compression.ZipFile]::CreateFromDirectory($folder.FullName,$temp)
        Copy-Item -LiteralPath $temp -Destination $path -Force
        Get-FileHash -LiteralPath $path
    }
    $sourceHash = Write-ManyKeysArchive $src
    # Build from the clean tree, never from a directory containing private test data.
    & (Join-Path $src.FullName 'Verify.ps1')
    dotnet publish (Join-Path $src.FullName 'ManyKeys.csproj') -c Release --no-restore --self-contained false -p:DebugType=None -p:DebugSymbols=false -o $app.FullName
    if ($LASTEXITCODE) { throw 'Publish failed' }
    foreach ($file in 'LICENSE','README.md','ManyKeys.kbdralt.json','docs') {
        Copy-Item -LiteralPath (Join-Path $src.FullName $file) -Destination $app.FullName -Recurse
    }
    $deps = Get-Content (Join-Path $src.FullName 'obj/project.assets.json') -Raw | ConvertFrom-Json
    $pkg = $deps.libraries.PSObject.Properties | Where-Object Name -Like 'Microsoft.Web.WebView2/*'
    $nuget = $deps.packageFolders.PSObject.Properties.Name | Where-Object { Test-Path (Join-Path $_ $pkg.Value.path) } | Select-Object -First 1
    foreach ($file in 'LICENSE.txt','NOTICE.txt') {
        Copy-Item -LiteralPath (Join-Path $nuget $pkg.Value.path $file) -Destination (Join-Path $app.FullName "WebView2-$file")
    }
    foreach ($name in 'ManyKeys.dll','ManyKeys.exe') {
        $bytes = [IO.File]::ReadAllBytes((Join-Path $app.FullName $name))
        foreach ($encoding in [Text.Encoding]::UTF8,[Text.Encoding]::Unicode) {
            if ($encoding.GetString($bytes).Contains($env:USERPROFILE,[StringComparison]::OrdinalIgnoreCase)) {
                throw "Local profile path found in $name"
            }
        }
    }
    $appHash = Write-ManyKeysArchive $app
    $sourceHash,$appHash | ForEach-Object { "$($_.Hash)  $(Split-Path $_.Path -Leaf)" } |
        Tee-Object -FilePath (Join-Path $out.FullName 'SHA256SUMS.txt')
} finally { Pop-Location }

