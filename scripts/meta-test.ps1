param([ValidateSet('Dummy','Save','FixWaba','Check','Send','ReplaceToken')][string]$Mode='Check')
$ErrorActionPreference='Stop'
$stage='Import-Module'
try {
  Import-Module "$PSHOME\Modules\Microsoft.PowerShell.Security\Microsoft.PowerShell.Security.psd1" -ErrorAction Stop
  $file=Join-Path $env:LOCALAPPDATA 'RenewCue-Meta-Test.dpapi'
  if($Mode -eq 'Dummy'){ $file=Join-Path $env:TEMP ([guid]::NewGuid().ToString()) }
  $keys='META_ACCESS_TOKEN','META_PHONE_NUMBER_ID','META_WABA_ID','META_TEST_RECIPIENT (+countrycode and digits)'
  if($Mode -eq 'FixWaba'){
    $stage='Replace WABA only'
    $rows=[IO.File]::ReadAllLines($file)
    if($rows.Count -ne 4){throw 'invalid'}
    $id=Read-Host 'META_WABA_ID (digits only)' -AsSecureString
    if([Net.NetworkCredential]::new('', $id).Password -notmatch '^[0-9]{5,25}$'){throw 'invalid'}
    $rows[2]=ConvertFrom-SecureString -SecureString $id
    $temp=$file+'.'+[guid]::NewGuid()
    [IO.File]::WriteAllLines($temp,$rows)
    [IO.File]::Replace($temp,$file,$temp+'.previous')
    [IO.File]::Delete($temp+'.previous')
    return
  }
  if($Mode -in 'Save','Dummy'){
    $encrypted=for($i=0;$i -lt 4;$i++){
      $stage="Read-Host field $($i+1)"
      $v=Read-Host -Prompt ($keys[$i]) -AsSecureString
      if($null -eq $v -or $v.Length -eq 0){throw [ArgumentException]::new()}
      $stage="ConvertFrom-SecureString field $($i+1)"
      Microsoft.PowerShell.Security\ConvertFrom-SecureString -SecureString $v
    }
    $stage='File.WriteAllLines'
    [IO.File]::WriteAllLines($file,[string[]]$encrypted)
    if($Mode -eq 'Save'){$Mode='Check'}
  }
  $stage='File.ReadAllLines'
  $encrypted=[IO.File]::ReadAllLines($file)
  $stage='ConvertTo-SecureString'
  $values=foreach($line in $encrypted){
    [Net.NetworkCredential]::new('',(Microsoft.PowerShell.Security\ConvertTo-SecureString -String $line)).Password
  }
  if($values.Count -ne 4){throw 'invalid'}
  function Invoke-LocalMeta($action){
    ConvertTo-Json -InputObject (@($action)+$values) -Compress | & node "$PSScriptRoot/meta-test.mjs"
    if($LASTEXITCODE -ne 0){throw 'failed'}
  }
  $stage='node'
  if($Mode -eq 'ReplaceToken'){
    $stage='Validate replacement token'
    $replacement=Read-Host 'RenewCue - replacement Meta test token only (masked)' -AsSecureString
    if(!$replacement.Length){return}
    $values[0]=[Net.NetworkCredential]::new('', $replacement).Password
    $proof=Get-Content -LiteralPath "$env:LOCALAPPDATA\RenewCue-Meta-Test.evidence.json" -Raw | ConvertFrom-Json
    if($values[2] -notmatch '^\d{5,25}$' -or $proof.sender -ne $values[1] -or $proof.waba -ne $values[2] -or $proof.recipient -ne $values[3]){throw 'Evidence mismatch'}
    $result=Invoke-RestMethod -Uri ('https://graph.facebook.com/v24.0/'+$values[2]+'/phone_numbers?fields=id') -Headers @{Authorization='Bearer '+$values[0]} -TimeoutSec 12 -MaximumRedirection 0
    if($values[1] -notin $result.data.id){throw 'Sender mismatch'}
    $encrypted[0]=ConvertFrom-SecureString $replacement
    $temp=$file+'.'+[guid]::NewGuid()
    [IO.File]::WriteAllLines($temp,[string[]]$encrypted)
    [IO.File]::Replace($temp,$file,$temp+'.previous')
    [IO.File]::Delete($temp+'.previous')
    Write-Host 'Sender validated. Only the token was replaced. No messages sent.'
    return
  }
  if($Mode -eq 'Send'){
    Invoke-LocalMeta 'Check'
    $ending=$values[3].Substring($values[3].Length-4)
    if((Read-Host "Approve ONE Meta hello_world WhatsApp message to your verified test number ending $ending now? Type SEND ONCE") -cne 'SEND ONCE'){return}
    $stage='File.Open attempt lock'
    $lock=[IO.File]::Open("$file.attempt",'CreateNew','Write','None')
    $lock.Dispose()
  }
  $stage='node'
  Invoke-LocalMeta $Mode
}catch{
  $cmd=$_.InvocationInfo.MyCommand.Name
  if($cmd -notin 'Read-Host','ConvertFrom-SecureString','ConvertTo-SecureString','Import-Module','ConvertTo-Json','Join-Path','Invoke-LocalMeta','node.exe'){$cmd=$stage}
  Write-Host ('Stopped: {0}; command={1}; line={2}; stage={3}' -f $_.Exception.GetType().FullName,$cmd,$_.InvocationInfo.ScriptLineNumber,$stage)
  exit 1
} finally {
  if($Mode -eq 'Dummy' -and $file -and ([IO.Path]::GetFileName($file) -match '^[a-f0-9-]{36}$')){[IO.File]::Delete($file)}
}
