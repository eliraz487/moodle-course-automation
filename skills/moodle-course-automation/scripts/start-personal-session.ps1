param(
  [Parameter(Mandatory = $true)][string]$Repository,
  [ValidateSet('check', 'serve')][string]$Mode = 'check',
  [ValidateRange(1024, 65535)][int]$Port = 3001,
  [switch]$Classe
)
$ErrorActionPreference = 'Stop'
$keys = @('MOODLE_OPERATOR_USERNAME', 'MOODLE_OPERATOR_PASSWORD', 'CLASSE_OPERATOR_USERNAME', 'CLASSE_OPERATOR_PASSWORD')
$previous = @{}
foreach ($key in $keys) { $previous[$key] = [Environment]::GetEnvironmentVariable($key, 'Process') }
function Read-PersonalPassword([string]$Prompt) {
  $secure = Read-Host $Prompt -AsSecureString
  $pointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
  try { return [Runtime.InteropServices.Marshal]::PtrToStringBSTR($pointer) }
  finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($pointer); $secure.Dispose() }
}
try {
  $env:MOODLE_OPERATOR_USERNAME = Read-Host 'Your own Moodle username'
  $env:MOODLE_OPERATOR_PASSWORD = Read-PersonalPassword 'Your own Moodle password (hidden)'
  $arguments = @((Join-Path $PSScriptRoot 'account-session.mjs'), '--repo', $Repository, '--mode', $Mode, '--port', "$Port")
  if ($Classe) {
    $env:CLASSE_OPERATOR_USERNAME = Read-Host 'Your own Classe username'
    $env:CLASSE_OPERATOR_PASSWORD = Read-PersonalPassword 'Your own Classe password (hidden)'
    $arguments += '--classe'
  }
  & node @arguments
  if ($LASTEXITCODE -ne 0) { throw 'Personal session failed. No other account will be used as a fallback.' }
} finally {
  foreach ($key in $keys) { [Environment]::SetEnvironmentVariable($key, $previous[$key], 'Process') }
}
