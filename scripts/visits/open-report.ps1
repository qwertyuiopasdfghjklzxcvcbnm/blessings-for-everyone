param([switch]$CheckOnly)
$ErrorActionPreference='Stop'
$out=Join-Path $PSScriptRoot 'visits.html'
$temp="$out.$PID.tmp"
try{
    $scp=Join-Path $env:WINDIR 'System32\OpenSSH\scp.exe'
    & $scp -q -o BatchMode=yes -o ConnectTimeout=8 -o ServerAliveInterval=6 -o ServerAliveCountMax=2 'blessings:C:/Sites/Blessings/visits/visits.html' $temp
    if($LASTEXITCODE -or !(Test-Path -LiteralPath $temp)){throw 'Report download failed'}
    if(!([IO.File]::ReadAllText($temp).Contains('const data=[{"day":'))){throw 'Invalid report'}
    [IO.File]::Copy($temp,$out,$true)
}catch{
    if($CheckOnly){throw}
    Add-Type -AssemblyName PresentationFramework
    [void][System.Windows.MessageBox]::Show('无法更新，请检查网络及 SSH 连接。如有上次的日报，将打开缓存，请留意更新时间。','一份心意 · 访问日报')
}finally{
    if(Test-Path -LiteralPath $temp){Remove-Item -LiteralPath $temp -Force}
}
if(!$CheckOnly -and (Test-Path -LiteralPath $out)){Start-Process -FilePath $out}
