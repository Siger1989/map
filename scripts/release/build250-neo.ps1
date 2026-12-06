$ErrorActionPreference = 'Stop'
Set-Location (Split-Path $PSScriptRoot -Parent)
if (!$env:VITE_SHANTU_SOCIAL_API_URL -and (Test-Path -LiteralPath '.env.local')) {
  $line = Get-Content -LiteralPath '.env.local' | Where-Object { $_ -match '^\s*VITE_SHANTU_SOCIAL_API_URL\s*=' } | Select-Object -First 1
  if ($line) {
    $val = ($line -replace '^\s*VITE_SHANTU_SOCIAL_API_URL\s*=\s*', '').Trim().Trim('"').Trim("'")
    if ($val) { $env:VITE_SHANTU_SOCIAL_API_URL = $val }
  }
}
if (!$env:VITE_SHANTU_SOCIAL_API_URL) { throw 'Missing VITE_SHANTU_SOCIAL_API_URL.' }
$env:JAVA_HOME = 'D:/GodotAndroid/jdk-17-portable/jdk-17.0.19+10'
$env:ANDROID_HOME = 'D:/GodotAndroid/sdk'
$env:ANDROID_SDK_ROOT = $env:ANDROID_HOME
$env:GRADLE_USER_HOME = 'D:/ShantuNativeTools/.gradle'
$env:Path = "$env:JAVA_HOME/bin;$env:Path"
$stage = 'D:/ShantuNativeTools/candidate-stage-214'
$prior = 'D:/天气系统/APK/Shantu-0.2.249-oldengine-neo.apk'
$legacy = 'D:/天气系统/APK/Shantu-0.2.225-oldengine-earthdata-local.apk'
$nativeBaseline = 'D:/天气系统/APK/Shantu-0.2.237-oldengine-social.apk'
$packageName = 'Shantu-0.2.250-oldengine-neo.apk'
$finalDir = '.openai/final250-neo'
if (!(Test-Path -LiteralPath $finalDir)) { New-Item -ItemType Directory -Path $finalDir -Force | Out-Null }
$target = Join-Path (Resolve-Path -LiteralPath $finalDir).Path $packageName
$candidate = "$stage/hybrid/outputs/apk/optimized/hybrid-optimized.apk"
if (Test-Path -LiteralPath $target) { throw 'Target APK already exists; refusing to overwrite.' }
if (!(Test-Path -LiteralPath $prior) -or !(Test-Path -LiteralPath $legacy) -or !(Test-Path -LiteralPath $nativeBaseline)) { throw 'Missing prior, legacy, or native baseline APK.' }
if (!(Test-Path -LiteralPath "$stage/hybrid/generated/cadJni")) { throw 'Missing native cadJni build artifacts.' }
& cmd.exe /c "npx vite build --config mobile/vite.config.ts --mode native-hybrid > .openai/250-private-web.log 2>&1"
if ($LASTEXITCODE -ne 0) { throw 'Web native-hybrid build failed (check .openai/250-private-web.log).' }
& cmd.exe /c "D:/ShantuNativeTools/gradle-9.5.0/bin/gradle.bat -p mobile-native :hybrid:assembleOptimized -PisolatedOldEngine=true -PbuildStage=$stage -x :hybrid:prepareSharedCadJni -x :app:externalNativeBuildDebug -x :hybrid:lintVitalOptimized --offline --no-daemon --console=plain > .openai/250-private-gradle.log 2>&1"
if ($LASTEXITCODE -ne 0) { throw 'Gradle assembleOptimized failed (check .openai/250-private-gradle.log).' }
$result = python .openai/verify250.py $candidate $prior $legacy $nativeBaseline
if ($LASTEXITCODE -ne 0) { throw 'APK verification failed.' }
$report = $result | ConvertFrom-Json
Copy-Item -LiteralPath $candidate -Destination $target
if ((Get-FileHash -LiteralPath $target -Algorithm SHA256).Hash.ToLowerInvariant() -ne $report.sha256 -or
    (Get-Item -LiteralPath $target).Length -ne $report.bytes) { throw 'Copied archive APK hash or size mismatch.' }
Set-Content -LiteralPath "$target.sha256" -Encoding ascii -Value "$($report.sha256)  $packageName"
Set-Content -LiteralPath .openai/250-package-verification.json -Encoding utf8 -Value $result
$result
