<#
.SYNOPSIS
    Builds Release binaries for TrayHide (.NET 8 Windows 11).
.DESCRIPTION
    Produces:
      1. dist\framework-dependent\TrayHide.exe (~150 KB, lowest RAM footprint <15 MB, requires .NET 8 Desktop Runtime)
      2. dist\standalone\TrayHide.exe (self-contained single-file executable, zero external runtime dependencies)
#>

$ErrorActionPreference = "Stop"

if ($PSVersionTable.PSVersion.Major -ge 7) {
    $PSNativeCommandUseErrorActionPreference = $true
}

Write-Host "Running unit tests..." -ForegroundColor Cyan
dotnet test tests\TrayHide.Tests\TrayHide.Tests.csproj -c Release
if ($LASTEXITCODE -ne 0) {
    Write-Error "Unit tests failed with exit code $LASTEXITCODE."
    exit $LASTEXITCODE
}

Write-Host "`nPublishing minimal framework-dependent single-file Release build..." -ForegroundColor Cyan
dotnet publish src\TrayHide\TrayHide.csproj `
  -c Release `
  -r win-x64 `
  --self-contained false `
  -p:PublishSingleFile=true `
  -p:DebugType=none `
  -o dist\framework-dependent
if ($LASTEXITCODE -ne 0) {
    Write-Error "Framework-dependent publish failed with exit code $LASTEXITCODE."
    exit $LASTEXITCODE
}

Write-Host "`nPublishing self-contained standalone single-file Release build (no runtime dependencies)..." -ForegroundColor Cyan
dotnet publish src\TrayHide\TrayHide.csproj `
  -c Release `
  -r win-x64 `
  --self-contained true `
  -p:PublishSingleFile=true `
  -p:PublishReadyToRun=true `
  -p:IncludeNativeLibrariesForSelfExtract=true `
  -p:EnableCompressionInSingleFile=true `
  -p:DebugType=none `
  -o dist\standalone
if ($LASTEXITCODE -ne 0) {
    Write-Error "Self-contained standalone publish failed with exit code $LASTEXITCODE."
    exit $LASTEXITCODE
}

Write-Host "`nDone! Executables written to .\dist\framework-dependent\ and .\dist\standalone\" -ForegroundColor Green
