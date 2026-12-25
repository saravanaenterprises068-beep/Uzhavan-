param([Parameter(Mandatory)][string]$Path)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Security
$source = (Resolve-Path -LiteralPath $Path).Path
$account = Get-Content -LiteralPath $source -Raw | ConvertFrom-Json
if ($account.type -ne 'service_account' -or $account.project_id -ne 'uzhavan-8b86a' -or !$account.private_key) {
    throw 'Expected a Uzhavan Firebase service account.'
}
$directory = Join-Path $PSScriptRoot '.secrets'
if (!(Test-Path -LiteralPath $directory)) {
    New-Item -ItemType Directory -Path $directory | Out-Null
}
if ((Get-Item -Force -LiteralPath $directory).Attributes -band [IO.FileAttributes]::ReparsePoint) {
    throw 'The secrets folder must be a local directory.'
}
$user = [Security.Principal.WindowsIdentity]::GetCurrent().User
$acl = [Security.AccessControl.DirectorySecurity]::new()
$acl.SetAccessRuleProtection($true,$false)
$acl.AddAccessRule([Security.AccessControl.FileSystemAccessRule]::new(
    $user,'FullControl','ContainerInherit,ObjectInherit','None','Allow'))
Set-Acl -LiteralPath $directory -AclObject $acl
$bytes = [IO.File]::ReadAllBytes($source)
$scope = [Security.Cryptography.DataProtectionScope]::CurrentUser
$encrypted = [Security.Cryptography.ProtectedData]::Protect($bytes,$null,$scope)
$target = Join-Path $directory '.env.firebase.dpapi'
[IO.File]::WriteAllBytes($target,$encrypted)
$check = [Security.Cryptography.ProtectedData]::Unprotect([IO.File]::ReadAllBytes($target),$null,$scope)
if (![Linq.Enumerable]::SequenceEqual[byte]($bytes,$check)) { throw 'Credential verification failed.' }
Write-Output 'Encrypted Firebase credential verified.'
