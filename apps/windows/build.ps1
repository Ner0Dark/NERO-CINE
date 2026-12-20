param([string]$Sdk,[string]$Destination)
$ErrorActionPreference='Stop'
$lib="$Sdk\lib\net462"
New-Item -ItemType Directory -Force $Destination | Out-Null
$gui="$lib\Microsoft.Web.WebView2.WinForms.dll"
$core="$lib\Microsoft.Web.WebView2.Core.dll"
Copy-Item $gui,$core,"$Sdk\runtimes\win-x64\native\WebView2Loader.dll","$Sdk\LICENSE.txt","$Sdk\NOTICE.txt" -Destination $Destination
& "$env:windir\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /target:winexe /platform:x64 /optimize+ /codepage:65001 "/win32icon:$PSScriptRoot\nero.ico" "/out:$Destination\NeroCine.exe" /reference:System.Windows.Forms.dll /reference:System.Drawing.dll "/reference:$core" "/reference:$gui" "$PSScriptRoot\NeroCine.cs"
if($LASTEXITCODE -ne 0){throw 'Falha ao compilar o Nero Cine.'}
