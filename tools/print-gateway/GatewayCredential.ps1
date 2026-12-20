
# --------------------------------------------------
# WE Hotel Gateway Credential Manager
# Windows DPAPI - Current User
# --------------------------------------------------

function Assert-GatewayCredentialPlatform {

    if ($PSVersionTable.PSEdition -ne "Desktop") {
        throw "Use Windows PowerShell 5.1."
    }

    if ([string]::IsNullOrWhiteSpace($env:LOCALAPPDATA)) {
        throw "LOCALAPPDATA is unavailable."
    }
}

# --------------------------------------------------
# Credential Directory
# --------------------------------------------------

function Get-GatewayCredentialDirectory {

    Assert-GatewayCredentialPlatform

    return Join-Path `
        $env:LOCALAPPDATA `
        "WEHotel\PrintGateway\credentials"
}

# --------------------------------------------------
# Credential File Path
# --------------------------------------------------

function Get-GatewayCredentialPath {

    param(
        [Parameter(Mandatory = $true)]
        [ValidateSet("RESTO-PC-01", "KITCHEN-PC-01")]
        [string]$GatewayId
    )

    $directory = Get-GatewayCredentialDirectory

    return Join-Path `
        $directory `
        "$GatewayId.dpapi"
}

# --------------------------------------------------
# Save Encrypted Gateway Credential
# --------------------------------------------------

function Set-GatewayCredential {

    param(
        [Parameter(Mandatory = $true)]
        [ValidateSet("RESTO-PC-01", "KITCHEN-PC-01")]
        [string]$GatewayId,

        [switch]$Force
    )

    Assert-GatewayCredentialPlatform

    $directory = Get-GatewayCredentialDirectory

    $path = Get-GatewayCredentialPath `
        -GatewayId $GatewayId

    if (
        (Test-Path -LiteralPath $path) -and
        (-not $Force)
    ) {
        throw "Credential already exists. Use -Force to replace it."
    }

    $null = New-Item `
        -ItemType Directory `
        -Path $directory `
        -Force `
        -ErrorAction Stop

    $secureToken = $null

    $plainToken = $null

    $encryptedToken = $null

    $tempPath = "$path.$([guid]::NewGuid()).tmp"

    try {

        $secureToken = Read-Host `
            "Enter token for $GatewayId" `
            -AsSecureString

        $plainToken = [System.Net.NetworkCredential]::new(
            "",
            $secureToken
        ).Password

        # Validate existing gateway token format.

        if ($plainToken -cnotmatch '\A[a-f0-9]{64}\z') {
            throw "Token must contain 64 lowercase hexadecimal characters."
        }

        # Encrypt using Windows DPAPI.
        # No custom encryption key is required.

        $encryptedToken = ConvertFrom-SecureString `
            -SecureString $secureToken `
            -ErrorAction Stop

        # Store only the encrypted representation.

        [System.IO.File]::WriteAllText(
            $tempPath,
            $encryptedToken,
            [System.Text.Encoding]::ASCII
        )

        if (Test-Path -LiteralPath $path) {

            if (-not $Force) {
                throw "Credential already exists."
            }

            Move-Item `
                -LiteralPath $tempPath `
                -Destination $path `
                -Force `
                -ErrorAction Stop

        } else {

            [System.IO.File]::Move(
                $tempPath,
                $path
            )
        }

        Write-Host `
            "Credential saved successfully." `
            -ForegroundColor Green

        Write-Host "Gateway : $GatewayId"

        Write-Host "Path    : $path"

        Write-Host "Encryption: Windows DPAPI"

    } finally {

        if ($null -ne $secureToken) {
            $secureToken.Dispose()
        }

        if (Test-Path -LiteralPath $tempPath) {

            Remove-Item `
                -LiteralPath $tempPath `
                -Force `
                -ErrorAction SilentlyContinue
        }

        Remove-Variable `
            secureToken, plainToken, encryptedToken `
            -ErrorAction SilentlyContinue
    }
}

# --------------------------------------------------
# Load Encrypted Gateway Credential
# --------------------------------------------------

function Get-GatewayCredential {

    param(
        [Parameter(Mandatory = $true)]
        [ValidateSet("RESTO-PC-01", "KITCHEN-PC-01")]
        [string]$GatewayId
    )

    $path = Get-GatewayCredentialPath `
        -GatewayId $GatewayId

    if (-not (Test-Path -LiteralPath $path -PathType Leaf)) {
        throw "Stored credential not found for $GatewayId."
    }

    try {

        $encryptedToken = [System.IO.File]::ReadAllText(
            $path
        ).Trim()

        if ([string]::IsNullOrWhiteSpace($encryptedToken)) {
            throw "Credential file is empty."
        }

        return ConvertTo-SecureString `
            -String $encryptedToken `
            -ErrorAction Stop

    } catch {

        throw "Credential could not be decrypted. Use the original Windows account or configure the token again."
    }
}

# --------------------------------------------------
# Check Credential Availability
# --------------------------------------------------

function Test-GatewayCredential {

    param(
        [Parameter(Mandatory = $true)]
        [ValidateSet("RESTO-PC-01", "KITCHEN-PC-01")]
        [string]$GatewayId
    )

    $secureToken = $null

    try {

        $secureToken = Get-GatewayCredential `
            -GatewayId $GatewayId

        return ($secureToken.Length -eq 64)

    } catch {

        return $false

    } finally {

        if ($null -ne $secureToken) {
            $secureToken.Dispose()
        }
    }
}
