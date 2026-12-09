param([switch]$Test)
$ErrorActionPreference = 'Stop'
# Import the Windows PowerShell module explicitly, avoiding module-path discovery.
Import-Module "$PSHOME\Modules\Microsoft.PowerShell.Security\Microsoft.PowerShell.Security.psd1" -ErrorAction Stop
$destination = [IO.Path]::Combine($env:USERPROFILE, '.supabase-renewcue-readonly')
if ($Test) { $destination = [IO.Path]::Combine([IO.Path]::GetTempPath(), 'renewcue-dummy-dpapi') }
try {
  if ($Test) {
    $secret = New-Object Security.SecureString
    foreach ($letter in 'dummy-credential-for-local-test'.ToCharArray()) { $secret.AppendChar($letter) }
  } else {
    $Host.UI.WriteLine('Enter your existing unexposed Supabase token. Input is masked.')
    $secret = $Host.UI.ReadLineAsSecureString()
  }
  if ($secret.Length -lt 20) { throw 'Input too short' }
  $cipher = Microsoft.PowerShell.Security\ConvertFrom-SecureString -SecureString $secret
  [IO.File]::WriteAllText($destination, $cipher)
  $restored = Microsoft.PowerShell.Security\ConvertTo-SecureString -String ([IO.File]::ReadAllText($destination))
  $left = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secret)
  $right = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($restored)
  try {
    if ([Runtime.InteropServices.Marshal]::PtrToStringBSTR($left) -cne [Runtime.InteropServices.Marshal]::PtrToStringBSTR($right)) { throw 'Round-trip mismatch' }
  } finally {
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($left)
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($right)
  }
  $Host.UI.WriteLine('PASS: encrypted credential saved and decrypted successfully.')
} catch {
  $Host.UI.WriteLine('FAILED at line ' + $_.InvocationInfo.ScriptLineNumber + ', command ' + $_.InvocationInfo.MyCommand.Name + ', type ' + $_.Exception.GetType().Name)
  exit 1
} finally {
  if ($secret) { $secret.Dispose() }
  if ($restored) { $restored.Dispose() }
  if ($Test -and [IO.File]::Exists($destination)) { [IO.File]::Delete($destination) }
}
if (!$Test) { $Host.UI.WriteLine('Return to Codex and say Saved.'); $null = $Host.UI.ReadLine() }
