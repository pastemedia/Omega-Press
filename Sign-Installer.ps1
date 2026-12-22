# Run from the project directory with Windows SDK signtool on PATH.
# The publisher's code signing certificate must already exist in CurrentUser/My.
param(
  [Parameter(Mandatory=$true)][ValidatePattern('^[a-fA-F0-9]{40}$')][string]$Thumbprint,
  [Parameter(Mandatory=$true)][ValidatePattern('^https://')][string]$TimestampUrl
)
$ErrorActionPreference = 'Stop'
$cert = Get-Item "Cert:\CurrentUser\My\$Thumbprint"
if (-not $cert.HasPrivateKey) { throw 'Certificate has no accessible private key' }
$inputFile = Join-Path $PSScriptRoot 'pro\FolioPress-Pro-7.0-x64.exe'
$outputFile = Join-Path $PSScriptRoot 'pro\FolioPress-Pro-7.0-x64-signed.exe'
if (Test-Path $outputFile) { throw 'Move the previous signed installer before signing again' }
Copy-Item -LiteralPath $inputFile -Destination $outputFile
& signtool.exe sign /sha1 $Thumbprint /fd SHA256 /tr $TimestampUrl /td SHA256 $outputFile
if ($LASTEXITCODE -ne 0) { throw 'Signing failed. Do not distribute the copy.' }
& signtool.exe verify /pa /v $outputFile
if ($LASTEXITCODE -ne 0) { throw 'Signature validation failed. Do not distribute the copy.' }
Get-FileHash -Algorithm SHA256 -LiteralPath $outputFile
$signature = Get-AuthenticodeSignature -FilePath $outputFile
if ($signature.Status -ne 'Valid' -or $signature.SignerCertificate.Thumbprint -ne $cert.Thumbprint -or !$signature.TimeStamperCertificate) {
  throw 'Expected a trusted timestamp and the selected publisher certificate. Do not distribute.'
}
$hash = (Get-FileHash -Algorithm SHA256 -LiteralPath $outputFile).Hash.ToLowerInvariant()
"$hash  $(Split-Path -Leaf $outputFile)" | Set-Content -Encoding ascii -Path "$outputFile.sha256"
