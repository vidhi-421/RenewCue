param([ValidateSet('Dummy','Save','Check','Send')][string]$Mode='Check')
$ErrorActionPreference='Stop'
try {
  $file=Join-Path $env:LOCALAPPDATA 'RenewCue-Meta-Test.dpapi'
  $keys='META_ACCESS_TOKEN','META_PHONE_NUMBER_ID','META_WABA_ID','META_TEST_RECIPIENT (+countrycode and digits)'
  if($Mode -in 'Save','Dummy'){
    $encrypted=for($i=0;$i -lt 4;$i++){
      if($Mode -eq 'Dummy'){
        $v=ConvertTo-SecureString @('dummy-test','123456','654321','+12025550100')[$i] -AsPlainText -Force
      }else{ $v=Read-Host $keys[$i] -AsSecureString }
      if(!$v.Length){throw 'empty'}
      ConvertFrom-SecureString $v
    }
    if($Mode -eq 'Save'){[IO.File]::WriteAllLines($file,[string[]]$encrypted); $Mode='Check'}
  }else{$encrypted=[IO.File]::ReadAllLines($file)}
  $values=foreach($line in $encrypted){
    [Net.NetworkCredential]::new('',(ConvertTo-SecureString $line)).Password
  }
  if($values.Count -ne 4){throw 'invalid'}
  function Invoke-LocalMeta($action){
    ConvertTo-Json -InputObject (@($action)+$values) -Compress | & node "$PSScriptRoot/meta-test.mjs"
    if($LASTEXITCODE -ne 0){throw 'failed'}
  }
  if($Mode -eq 'Send'){
    Invoke-LocalMeta 'Check'
    $ending=$values[3].Substring($values[3].Length-4)
    if((Read-Host "Approve ONE Meta hello_world WhatsApp message to your verified test number ending $ending now? Type SEND ONCE") -cne 'SEND ONCE'){return}
    $lock=[IO.File]::Open("$file.attempt",'CreateNew','Write','None')
    $lock.Dispose()
  }
  Invoke-LocalMeta $Mode
}catch{Write-Host 'Stopped. Check local configuration or previous attempt. No retries.';exit 1}
