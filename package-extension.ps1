<#
  TrapRadar — Store Release Packager
  Builds clean Chromium (Edge / Opera / Brave / Chrome) and Firefox MV3 ZIPs
  inside ./dist/ without dev/test files or file://*/* permissions.
#>

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$dist = Join-Path $root "dist"

if (Test-Path $dist) {
  Remove-Item $dist -Recurse -Force
}
New-Item -ItemType Directory -Path $dist | Out-Null

$includeItems = @(
  "config.js",
  "background",
  "content",
  "popup",
  "icons"
)

function Build-StorePackage {
  param(
    [string]$TargetName,
    [scriptblock]$ManifestTransform
  )

  $stage = Join-Path $dist "stage-$TargetName"
  New-Item -ItemType Directory -Path $stage | Out-Null

  foreach ($item in $includeItems) {
    $src = Join-Path $root $item
    if (Test-Path $src) {
      Copy-Item -Path $src -Destination (Join-Path $stage $item) -Recurse -Force
    }
  }

  # Never include the large master source icon inside store packages
  $masterIcon = Join-Path $stage "icons\icon-master.png"
  if (Test-Path $masterIcon) {
    Remove-Item $masterIcon -Force
  }

  $manifest = Get-Content (Join-Path $root "manifest.json") -Raw | ConvertFrom-Json

  # Remove file://*/* for clean store review
  foreach ($cs in $manifest.content_scripts) {
    $cs.matches = @($cs.matches | Where-Object { $_ -ne "file://*/*" })
  }

  & $ManifestTransform $manifest

  $manifestJson = $manifest | ConvertTo-Json -Depth 10
  [System.IO.File]::WriteAllText((Join-Path $stage "manifest.json"), $manifestJson, [System.Text.UTF8Encoding]::new($false))

  $zipPath = Join-Path $dist "trapradar-$TargetName.zip"
  if (Test-Path $zipPath) { Remove-Item $zipPath -Force }
  Add-Type -AssemblyName System.IO.Compression
  Add-Type -AssemblyName System.IO.Compression.FileSystem
  $zip = [System.IO.Compression.ZipFile]::Open($zipPath, [System.IO.Compression.ZipArchiveMode]::Create)
  try {
    $stageFull = (Resolve-Path $stage).Path
    Get-ChildItem -Path $stage -Recurse -File | ForEach-Object {
      $relPath = $_.FullName.Substring($stageFull.Length + 1).Replace('\', '/')
      [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $_.FullName, $relPath, [System.IO.Compression.CompressionLevel]::Optimal) | Out-Null
    }
  } finally {
    $zip.Dispose()
  }
  Remove-Item $stage -Recurse -Force
  Write-Host "Built: $zipPath"
}

# Chromium build (Edge, Opera, Brave, Chrome): drop Firefox-only keys for zero warnings
Build-StorePackage -TargetName "chromium" -ManifestTransform {
  param($m)
  $m.background.PSObject.Properties.Remove("scripts")
  $m.PSObject.Properties.Remove("browser_specific_settings")
}

# Firefox MV3 build (AMO): use background.scripts and keep browser_specific_settings
Build-StorePackage -TargetName "firefox" -ManifestTransform {
  param($m)
  $m.background.PSObject.Properties.Remove("service_worker")
}

Write-Host "Done! Packages are ready in: $dist"
