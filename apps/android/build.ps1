param([string]$Sdk,$Java,$Destination)
$ErrorActionPreference='Stop'
$env:JAVA_HOME=$Java
$env:Path="$Java\bin;$env:Path"
$bt=Get-ChildItem "$Sdk\build-tools" -Directory | Where-Object Name -Like '35.*' | Sort-Object Name -Descending | Select-Object -First 1 -ExpandProperty FullName
$lib="$Sdk\platforms\android-35\android.jar"
if(!$bt -or !(Test-Path $lib)){throw 'Instale Android Build Tools 35 e a plataforma 35.'}
function Invoke-NeroBuild($exe) {

  & $exe @args
  if($LASTEXITCODE -ne 0){throw "$exe falhou"}
}
$Destination=[IO.Path]::GetFullPath($Destination)
New-Item -ItemType Directory -Force "$Destination\classes","$Destination\dex" | Out-Null
$ks="$Destination\debug.jks"
if(!(Test-Path $ks)){Invoke-NeroBuild "$Java\bin\keytool.exe" '-genkeypair' -keystore $ks -storepass android -alias androiddebugkey -keypass android -keyalg RSA -keysize 3072 -validity 3650 -dname 'CN=Android Debug,O=Android,C=BR'}
Invoke-NeroBuild "$Java\bin\javac.exe" '-encoding' UTF-8 -source 8 -target 8 -classpath $lib -d "$Destination\classes" "$PSScriptRoot\MainActivity.java" "$PSScriptRoot\Dlna.java" "$PSScriptRoot\CastController.java" "$PSScriptRoot\LocalMedia.java" "$PSScriptRoot\CastService.java"
Invoke-NeroBuild "$Java\bin\jar.exe" 'cf' "$Destination\classes.jar" -C "$Destination\classes" .
Invoke-NeroBuild "$Java\bin\java.exe" '-cp' "$bt\lib\d8.jar" com.android.tools.r8.D8 --min-api 24 --lib $lib --output "$Destination\dex" "$Destination\classes.jar"
Invoke-NeroBuild "$bt\aapt2.exe" 'compile' --dir "$PSScriptRoot\res" -o "$Destination\res.zip"
foreach($variant in 'Android','AndroidTV') {
  $app="br.cine.nero"
  if($variant -eq 'AndroidTV'){$app+='.tv'}
  $name="$Destination\Nero-Cine-$variant-teste.apk"
  Invoke-NeroBuild "$bt\aapt2.exe" 'link' -I $lib --manifest "$PSScriptRoot\AndroidManifest.xml" --rename-manifest-package $app -o "$Destination\base.apk" "$Destination\res.zip"
  Invoke-NeroBuild "$Java\bin\jar.exe" 'uf' "$Destination\base.apk" -C "$Destination\dex" classes.dex
  Invoke-NeroBuild "$bt\zipalign.exe" '-f' 4 "$Destination\base.apk" "$Destination\aligned.apk"
  Invoke-NeroBuild "$Java\bin\java.exe" '-jar' "$bt\lib\apksigner.jar" sign --ks $ks --ks-pass pass:android --out $name "$Destination\aligned.apk"
  Invoke-NeroBuild "$Java\bin\java.exe" '-jar' "$bt\lib\apksigner.jar" verify --verbose $name
  & "$bt\aapt.exe" dump badging $name | Select-String 'package:|launchable-activity|leanback-launchable|targetSdk'
}
