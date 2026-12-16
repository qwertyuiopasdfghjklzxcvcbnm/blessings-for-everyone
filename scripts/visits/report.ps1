# Read-only access to W3C logs. Keep this script and its output OUTSIDE the site.
param(
    [string]$LogDir='C:\inetpub\logs\LogFiles\W3SVC1',
    [string]$OutputFile=(Join-Path $PSScriptRoot 'visits.html'),
    [datetime]$UtcNow=[DateTime]::UtcNow
)
$ErrorActionPreference='Stop'
$now=$UtcNow.AddHours(8)
$start=$now.Date.AddDays(-29)
$days=@{}
for($d=$start;$d -le $now.Date;$d=$d.AddDays(1)){
    $days[$d.ToString('yyyy-MM-dd')]=@{ips=@{};views=0; home=0; xmas=0; love=0; popup=0; guide=0; christmas=0}
}
$first=$null
$files=Get-ChildItem -LiteralPath $LogDir -File -Filter '*.log'|Where-Object {$_.LastWriteTimeUtc -ge $start.AddHours(-8)}
if(!$files){throw 'No recent IIS logs'}
$validHeaders=0
foreach($log in $files){
    $stream=[IO.File]::Open($log.FullName,'Open','Read',[IO.FileShare]::ReadWrite)
    $reader=[IO.StreamReader]::new($stream)
    $idx=$null
    $newFile=$true
    try{
        while($null -ne ($line=$reader.ReadLine())){
            if($line.StartsWith('#Fields:')){
                $cols=$line.Substring(8).Trim() -split '\s+'
                $idx=@{}
                for($i=0;$i -lt $cols.Count;$i++){$idx[$cols[$i]]=$i}
                foreach($k in 'date','time','cs-method','cs-uri-stem','sc-status','c-ip','cs(User-Agent)'){
                    if(!$idx.ContainsKey($k)){throw "Missing IIS log field: $k"}
                }
                $validHeaders++
                continue
            }
            if(!$idx -or !$line -or $line[0] -eq '#'){continue}
            $v=$line.Split(' ')
            if($v.Count -lt $cols.Count){continue}
            if($newFile){
                $newFile=$false
                $stamp=$v[$idx.date]+' '+$v[$idx.time]
                $day=[datetime]::ParseExact($stamp,'yyyy-MM-dd HH:mm:ss',[cultureinfo]::InvariantCulture).AddHours(8).ToString('yyyy-MM-dd')
                if(!$first -or $day -lt $first){$first=$day}
            }
            if($v[$idx['cs-method']] -ne 'GET' -or $v[$idx['sc-status']] -notin '200','304'){continue}
            $path=$v[$idx['cs-uri-stem']]
            if(!($path -match '^/(?:(xmas|love|popup|guide|christmas)/)?(?:index\.html)?$')){continue}
            $section=if($Matches[1]){$Matches[1].ToLowerInvariant()}else{'home'}
            $ip=$v[$idx['c-ip']]
            $ua=$v[$idx['cs(User-Agent)']]
            if($ip -in '-','::1','127.0.0.1' -or $ua -match 'bot|crawler|spider|curl/|wget/|headless|python-|powershell|uptime|monitor'){continue}
            $stamp=$v[$idx.date]+' '+$v[$idx.time]
            $day=[datetime]::ParseExact($stamp,'yyyy-MM-dd HH:mm:ss',[cultureinfo]::InvariantCulture).AddHours(8).ToString('yyyy-MM-dd')
            $row=$days[$day]
            if(!$row){continue}
            $row.ips[$ip]=$true
            $row.views++
            $row[$section]++
        }
    }finally{$reader.Dispose()}
}
if(!$validHeaders -or !$first){throw 'No W3C records; keeping last valid report'}
$rows=foreach($key in ($days.Keys|Sort-Object -Descending)){
    if($key -lt $first){continue}
    $d=$days[$key]
    [ordered]@{day=$key;pv=$d.views;ip=$d.ips.Count;home=$d.home;xmas=$d.xmas;love=$d.love;popup=$d.popup;guide=$d.guide;christmas=$d.christmas}
}
$json=ConvertTo-Json -InputObject @($rows) -Compress
$html=[IO.File]::ReadAllText((Join-Path $PSScriptRoot 'visits-template.html')).Replace('__ROWS__',$json).Replace('__UPDATED__',$now.ToString('yyyy-MM-dd HH:mm'))
$tmp=$OutputFile+'.tmp'
[IO.File]::WriteAllText($tmp,$html,[Text.UTF8Encoding]::new($false))
if([IO.File]::Exists($OutputFile)){[IO.File]::Replace($tmp,$OutputFile,$OutputFile+'.bak')}else{[IO.File]::Move($tmp,$OutputFile)}
"Days: $(@($rows).Count); Beijing $($now.ToString('yyyy-MM-dd HH:mm'))"
