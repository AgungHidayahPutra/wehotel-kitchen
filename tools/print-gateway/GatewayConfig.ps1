
# --------------------------------------------------
# WE Hotel Gateway Configuration Manager
# --------------------------------------------------

function Get-GatewayConfigDirectory {

    if ([string]::IsNullOrWhiteSpace($env:LOCALAPPDATA)) {
        throw "LOCALAPPDATA is unavailable."
    }

    return Join-Path `
        $env:LOCALAPPDATA `
        "WEHotel\PrintGateway\config"
}

# --------------------------------------------------
# Gateway Configuration Path
# --------------------------------------------------

function Get-GatewayConfigPath {

    param(
        [Parameter(Mandatory = $true)]
        [ValidateSet("RESTO-PC-01", "KITCHEN-PC-01")]
        [string]$GatewayId
    )

    return Join-Path `
        (Get-GatewayConfigDirectory) `
        "$GatewayId.json"
}

# --------------------------------------------------
# Validate Server URL
# --------------------------------------------------

function Resolve-GatewayBaseUrl {

    param(
        [Parameter(Mandatory = $true)]
        [string]$BaseUrl
    )

    [System.Uri]$uri = $null

    $valid = [System.Uri]::TryCreate(
        $BaseUrl.Trim(),
        [System.UriKind]::Absolute,
        [ref]$uri
    )

    if (-not $valid) {
        throw "Invalid gateway server URL."
    }

    if ($uri.Scheme -notin @("http", "https")) {
        throw "Only HTTP and HTTPS are supported."
    }

    if (
        -not [string]::IsNullOrEmpty($uri.UserInfo) -or
        -not [string]::IsNullOrEmpty($uri.Query) -or
        -not [string]::IsNullOrEmpty($uri.Fragment)
    ) {
        throw "Server URL contains unsupported components."
    }

    # HTTP is allowed only for local development.

    if (
        $uri.Scheme -eq "http" -and
        (
            $uri.Host -ne "127.0.0.1" -or
            $uri.Port -ne 8001
        )
    ) {
        throw "Remote gateway servers must use HTTPS."
    }

    $expectedPath = "/api/printing/gateway"

    if ($uri.AbsolutePath.TrimEnd('/') -cne $expectedPath) {
        throw "Invalid gateway API path."
    }

    return $uri.AbsoluteUri.TrimEnd('/')
}

# --------------------------------------------------
# Validate Gateway Configuration
# --------------------------------------------------

function Assert-GatewayConfig {

    param(
        [Parameter(Mandatory = $true)]
        $Config,

        [Parameter(Mandatory = $true)]
        [ValidateSet("RESTO-PC-01", "KITCHEN-PC-01")]
        [string]$GatewayId
    )

    if ($Config -isnot [PSCustomObject]) {
        throw "Invalid gateway configuration object."
    }

    if ($Config.schema_version -ne 1) {
        throw "Unsupported gateway configuration version."
    }

    if ($Config.gateway_id -cne $GatewayId) {
        throw "Gateway configuration identity mismatch."
    }

    if ($Config.base_url -isnot [string]) {
        throw "Invalid server URL configuration."
    }

    $null = Resolve-GatewayBaseUrl `
        -BaseUrl $Config.base_url

    if (
        $Config.poll_seconds -isnot [int] -and
        $Config.poll_seconds -isnot [long]
    ) {
        throw "Polling interval must be an integer."
    }

    if (
        $Config.poll_seconds -lt 2 -or
        $Config.poll_seconds -gt 60
    ) {
        throw "Polling interval must be between 2 and 60 seconds."
    }

    if ($Config.windows_printer_name -isnot [string]) {
        throw "Invalid Windows printer name."
    }

    if (
        $Config.windows_printer_name.Length -gt 191 -or
        $Config.windows_printer_name -match '[\x00-\x1F\x7F]'
    ) {
        throw "Invalid printer name format."
    }
}

# --------------------------------------------------
# Save Gateway Configuration
# --------------------------------------------------

function Set-GatewayConfig {

    param(
        [Parameter(Mandatory = $true)]
        [ValidateSet("RESTO-PC-01", "KITCHEN-PC-01")]
        [string]$GatewayId,

        [string]$BaseUrl = "http://127.0.0.1:8001/api/printing/gateway",

        [ValidateRange(2, 60)]
        [int]$PollSeconds = 3,

        [string]$WindowsPrinterName = "",

        [switch]$Force
    )

    $normalizedUrl = Resolve-GatewayBaseUrl `
        -BaseUrl $BaseUrl

    $directory = Get-GatewayConfigDirectory

    $path = Get-GatewayConfigPath `
        -GatewayId $GatewayId

    if (
        (Test-Path -LiteralPath $path) -and
        (-not $Force)
    ) {
        throw "Configuration already exists. Use -Force to replace it."
    }

    $config = [PSCustomObject][ordered]@{
        schema_version       = 1
        gateway_id           = $GatewayId
        base_url             = $normalizedUrl
        poll_seconds         = $PollSeconds
        windows_printer_name = $WindowsPrinterName.Trim()
    }

    Assert-GatewayConfig `
        -Config $config `
        -GatewayId $GatewayId

    $null = New-Item `
        -ItemType Directory `
        -Path $directory `
        -Force `
        -ErrorAction Stop

    $json = ConvertTo-Json `
        -InputObject $config `
        -Depth 5

    $tempPath = "$path.$([guid]::NewGuid()).tmp"

    try {

        $encoding = New-Object `
            System.Text.UTF8Encoding($false)

        [System.IO.File]::WriteAllText(
            $tempPath,
            $json,
            $encoding
        )

        if (Test-Path -LiteralPath $path) {

            if (-not $Force) {
                throw "Configuration already exists."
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
            "Gateway configuration saved successfully." `
            -ForegroundColor Green

        Write-Host "Gateway : $GatewayId"
        Write-Host "Server  : $normalizedUrl"
        Write-Host "Polling : $PollSeconds seconds"
        Write-Host "Printer : $WindowsPrinterName"
        Write-Host "Path    : $path"

    } finally {

        if (Test-Path -LiteralPath $tempPath) {

            Remove-Item `
                -LiteralPath $tempPath `
                -Force `
                -ErrorAction SilentlyContinue
        }
    }
}

# --------------------------------------------------
# Load Gateway Configuration
# --------------------------------------------------

function Get-GatewayConfig {

    param(
        [Parameter(Mandatory = $true)]
        [ValidateSet("RESTO-PC-01", "KITCHEN-PC-01")]
        [string]$GatewayId
    )

    $path = Get-GatewayConfigPath `
        -GatewayId $GatewayId

    if (-not (Test-Path -LiteralPath $path -PathType Leaf)) {
        throw "Stored configuration not found for $GatewayId."
    }

    $json = [System.IO.File]::ReadAllText($path)

    $config = ConvertFrom-Json `
        -InputObject $json `
        -ErrorAction Stop

    Assert-GatewayConfig `
        -Config $config `
        -GatewayId $GatewayId

    $config.base_url = Resolve-GatewayBaseUrl `
        -BaseUrl $config.base_url

    return $config
}

# --------------------------------------------------
# Test Gateway Configuration
# --------------------------------------------------

function Test-GatewayConfig {

    param(
        [Parameter(Mandatory = $true)]
        [ValidateSet("RESTO-PC-01", "KITCHEN-PC-01")]
        [string]$GatewayId
    )

    try {

        $null = Get-GatewayConfig `
            -GatewayId $GatewayId

        return $true

    } catch {

        return $false
    }
}
