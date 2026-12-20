param(
    [Parameter(Mandatory = $true)]
    [ValidateSet("RESTO-PC-01", "KITCHEN-PC-01")]
    [string]$GatewayId,

    [ValidateRange(2, 60)]
    [int]$PollSeconds = 3,

    [string]$WindowsPrinterName,

    [switch]$UseStoredConfig,

    [switch]$UseStoredCredential,

    [switch]$Once,

    [switch]$Run
)

$ErrorActionPreference = "Stop"

# Prevent conflicting manual and stored settings.

if (
    $UseStoredConfig -and
    (
        $PSBoundParameters.ContainsKey("PollSeconds") -or
        $PSBoundParameters.ContainsKey("WindowsPrinterName")
    )
) {
    throw "Do not combine stored configuration with manual printer or polling settings."
}

$BaseUrl = "http://127.0.0.1:8001/api/printing/gateway"

if ($Once -and $Run) {
    throw "Choose either -Once or -Run."
}

$Destination = if ($GatewayId -eq "RESTO-PC-01") {
    "resto"
}
else {
    "kitchen"
}

$OutputDirectory = Join-Path `
    $env:LOCALAPPDATA `
    "WEHotel\PrintGateway\$Destination"

# --------------------------------------------------
# Load Windows Printer Driver
# --------------------------------------------------

$WindowsDriverPath = Join-Path `
    $PSScriptRoot `
    "WindowsPrinter.ps1"

if (-not (Test-Path -LiteralPath $WindowsDriverPath)) {
    throw "WindowsPrinter.ps1 was not found."
}

. $WindowsDriverPath

# --------------------------------------------------
# Load Gateway Credential Manager
# --------------------------------------------------

$CredentialDriverPath = Join-Path `
    $PSScriptRoot `
    "GatewayCredential.ps1"

if (-not (Test-Path -LiteralPath $CredentialDriverPath)) {
    throw "GatewayCredential.ps1 was not found."
}

. $CredentialDriverPath


# --------------------------------------------------
# Load Gateway Configuration Manager
# --------------------------------------------------

$ConfigDriverPath = Join-Path `
    $PSScriptRoot `
    "GatewayConfig.ps1"

if (-not (Test-Path -LiteralPath $ConfigDriverPath)) {
    throw "GatewayConfig.ps1 was not found."
}

. $ConfigDriverPath

# --------------------------------------------------
# Load Gateway Single Instance Manager
# --------------------------------------------------

$InstanceDriverPath = Join-Path `
    $PSScriptRoot `
    "GatewayInstance.ps1"

if (-not (Test-Path -LiteralPath $InstanceDriverPath)) {
    throw "GatewayInstance.ps1 was not found."
}

. $InstanceDriverPath

# --------------------------------------------------
# Initialize Gateway Configuration
# --------------------------------------------------

if ($UseStoredConfig) {

    $StoredConfig = Get-GatewayConfig `
        -GatewayId $GatewayId

    $BaseUrl = [string]$StoredConfig.base_url

    $PollSeconds = [int]$StoredConfig.poll_seconds

    $WindowsPrinterName = [string]$StoredConfig.windows_printer_name
}

# --------------------------------------------------
# Gateway Logging Configuration
# --------------------------------------------------

$script:GatewayLogDirectory = Join-Path `
    $env:LOCALAPPDATA `
    "WEHotel\PrintGateway\logs\$GatewayId"

$script:LastIdleLogAt = $null

$script:LogWriteWarningShown = $false

# --------------------------------------------------
# Automatic Reconnection Configuration
# --------------------------------------------------

$script:GatewayReconnectRequired = $false

$script:ReconnectInitialDelay = 10

$script:ReconnectMaximumDelay = 60

# --------------------------------------------------
# Gateway Heartbeat Configuration
# --------------------------------------------------

$script:HeartbeatIntervalSeconds = 15

$script:LastHeartbeatMs = $null

$script:HeartbeatClock = `
    [System.Diagnostics.Stopwatch]::StartNew()

$null = New-Item `
    -ItemType Directory `
    -Path $script:GatewayLogDirectory `
    -Force `
    -ErrorAction Stop

# --------------------------------------------------
# Console Logging
# --------------------------------------------------


function Write-GatewayLog {

    param(
        [string]$Message,

        [ValidateSet("INFO", "SUCCESS", "WARNING", "ERROR")]
        [string]$Level = "INFO"
    )

    $now = Get-Date

    $timestamp = $now.ToString(
        "yyyy-MM-dd HH:mm:ss"
    )

    $color = switch ($Level) {
        "SUCCESS" { "Green" }
        "WARNING" { "Yellow" }
        "ERROR" { "Red" }
        default { "Cyan" }
    }

    # Keep each log entry on a single line.

    $safeMessage = $Message -replace '[\r\n]+', ' '

    $logLine = "[$timestamp] [$Level] [$GatewayId] $safeMessage"

    # Display the log in the console.

    Write-Host `
        $logLine `
        -ForegroundColor $color

    # Limit idle messages written to disk.
    # Console polling remains unchanged.

    if (
        $Level -eq "INFO" -and
        $Message -eq "Waiting for print jobs..."
    ) {

        if (
            $null -ne $script:LastIdleLogAt -and
            ($now - $script:LastIdleLogAt).TotalSeconds -lt 60
        ) {
            return
        }

        $script:LastIdleLogAt = $now
    }

    # Daily log file.

    $logDate = $now.ToString("yyyy-MM-dd")

    $logFile = Join-Path `
        $script:GatewayLogDirectory `
        "gateway-$logDate.log"

    try {

        Add-Content `
            -LiteralPath $logFile `
            -Value $logLine `
            -Encoding UTF8 `
            -ErrorAction Stop

        $script:LogWriteWarningShown = $false

    }
    catch {

        # Logging failure must not cause
        # a duplicate print dispatch.

        if (-not $script:LogWriteWarningShown) {

            Write-Host `
                "WARNING: Gateway log could not be saved." `
                -ForegroundColor Yellow

            $script:LogWriteWarningShown = $true
        }
    }
}


# --------------------------------------------------
# Gateway API
# --------------------------------------------------

function Invoke-GatewayApi {
    param(
        [string]$Path,

        [ValidateSet("GET", "POST")]
        [string]$Method = "GET",

        [hashtable]$Body = @{}
    )

    $parameters = @{
        Uri                = "$BaseUrl/$Path"
        Method             = $Method
        Headers            = $Headers
        TimeoutSec         = 15
        MaximumRedirection = 0
        UseBasicParsing    = $true
        ErrorAction        = "Stop"
    }

    if ($Method -eq "POST") {

        $parameters["ContentType"] = "application/json"

        $parameters["Body"] = ConvertTo-Json `
            -InputObject $Body `
            -Depth 10 `
            -Compress
    }

    return Invoke-RestMethod @parameters
}


# --------------------------------------------------
# Detect Temporary Connection Errors
# --------------------------------------------------

function Test-GatewayTransientError {

    param(
        [Parameter(Mandatory = $true)]
        [System.Management.Automation.ErrorRecord]$ErrorRecord
    )

    $exception = $ErrorRecord.Exception

    while ($null -ne $exception) {

        if ($exception -is [System.Net.WebException]) {

            if (
                $exception.Response -is
                [System.Net.HttpWebResponse]
            ) {

                $statusCode = [int]$exception.Response.StatusCode

                return (
                    $statusCode -in @(
                        408,
                        429,
                        500,
                        502,
                        503,
                        504
                    )
                )
            }

            $networkStatus = [string]$exception.Status

            return (
                $networkStatus -in @(
                    "ConnectFailure",
                    "NameResolutionFailure",
                    "ProxyNameResolutionFailure",
                    "Timeout",
                    "ConnectionClosed",
                    "ReceiveFailure",
                    "SendFailure",
                    "KeepAliveFailure"
                )
            )
        }

        if ($exception -is [System.TimeoutException]) {
            return $true
        }

        $exception = $exception.InnerException
    }

    return $false
}

# --------------------------------------------------
# Gateway Heartbeat
# --------------------------------------------------

function Send-GatewayHeartbeat {

    # Only continuous workers send heartbeat.

    if (-not $Run) {
        return
    }

    $elapsedMs = `
        $script:HeartbeatClock.ElapsedMilliseconds

    $intervalMs = `
        $script:HeartbeatIntervalSeconds * 1000

    if (
        $null -ne $script:LastHeartbeatMs -and
        (
            $elapsedMs -
            $script:LastHeartbeatMs
        ) -lt $intervalMs
    ) {
        return
    }

    # Send authenticated heartbeat.

    $response = Invoke-GatewayApi `
        -Path "heartbeat" `
        -Method "POST"

    if (
        $response.status -ne "accepted" -or
        $response.gateway_id -ne $GatewayId
    ) {
        throw "Gateway heartbeat response is invalid."
    }

    # Update timer only after confirmed response.

    $isFirstHeartbeat = `
        $null -eq $script:LastHeartbeatMs

    $script:LastHeartbeatMs = `
        $script:HeartbeatClock.ElapsedMilliseconds

    if ($isFirstHeartbeat) {

        Write-GatewayLog `
            "Gateway heartbeat registered successfully." `
            "SUCCESS"
    }
}

# --------------------------------------------------
# Verified Gateway Health Check
# --------------------------------------------------

function Get-VerifiedGatewayPing {

    $ping = Invoke-GatewayApi -Path "ping"

    if (
        $ping.status -ne "online" -or
        $ping.gateway_id -ne $GatewayId -or
        $ping.destination -ne $Destination
    ) {
        throw "Gateway identity verification failed."
    }

    # Report gateway activity after authentication.

    if ($Run) {

        Send-GatewayHeartbeat
    }

    return $ping
}

# --------------------------------------------------
# Wait Until Server and Print Claims Are Ready
# --------------------------------------------------

function Wait-GatewayReady {

    $delay = $script:ReconnectInitialDelay

    $waiting = $false

    while ($true) {

        try {

            $ping = Get-VerifiedGatewayPing

        }
        catch {

            if (-not (
                    Test-GatewayTransientError -ErrorRecord $_
                )) {
                throw
            }

            $waiting = $true

            Write-GatewayLog `
                "Server unavailable. Retrying in $delay seconds." `
                "WARNING"

            Start-Sleep -Seconds $delay

            $delay = [int][Math]::Min(
                ($delay * 2),
                $script:ReconnectMaximumDelay
            )

            continue
        }

        if (
            $ping.driver_mode -notin @(
                "simulation",
                "windows"
            )
        ) {
            throw "Unsupported server driver."
        }

        if ($ping.claim_enabled -eq $false) {

            $waiting = $true

            Write-GatewayLog `
                "Connected, but print claims are disabled. Standby for $delay seconds." `
                "INFO"

            Start-Sleep -Seconds $delay

            $delay = [int][Math]::Min(
                ($delay * 2),
                $script:ReconnectMaximumDelay
            )

            continue
        }

        if ($ping.claim_enabled -ne $true) {
            throw "Invalid claim configuration response."
        }

        if ($waiting) {

            Write-GatewayLog `
                "Server connection restored. Print claims enabled." `
                "SUCCESS"
        }

        return $ping
    }
}


# --------------------------------------------------
# Failure Report
# --------------------------------------------------

function Send-PrintFailure {
    param(
        $Job,

        [string]$ErrorCode,

        [string]$ErrorMessage
    )

    return Invoke-GatewayApi `
        -Path "jobs/$($Job.job_id)/fail" `
        -Method "POST" `
        -Body @{
        claim_token   = $Job.claim_token
        error_code    = $ErrorCode
        error_message = $ErrorMessage
    }
}

# --------------------------------------------------
# Simulation Driver
# --------------------------------------------------

function Save-SimulationReceipt {

    param(
        [string]$ReceiptText,

        [string]$OutputPath
    )

    $tempPath = "$OutputPath.tmp"

    $encoding = New-Object `
        System.Text.UTF8Encoding($false)

    $ReceiptText = $ReceiptText -replace `
        '\r?\n', "`r`n"

    $bytes = $encoding.GetBytes(
        $ReceiptText
    )

    $stream = [System.IO.File]::Open(
        $tempPath,
        [System.IO.FileMode]::CreateNew,
        [System.IO.FileAccess]::Write,
        [System.IO.FileShare]::None
    )

    try {

        $stream.Write(
            $bytes,
            0,
            $bytes.Length
        )

        $stream.Flush($true)

    }
    finally {

        $stream.Dispose()
    }

    [System.IO.File]::Move(
        $tempPath,
        $OutputPath
    )
}

# --------------------------------------------------
# Process One Print Job
# --------------------------------------------------

function Invoke-NextPrintJob {

    try {

        # Report gateway activity periodically.

        if ($Run) {

            Send-GatewayHeartbeat
        }

        $response = Invoke-GatewayApi `
            -Path "claim" `
            -Method "POST"

    }
    catch {

        if (
            $Run -and
            (Test-GatewayTransientError -ErrorRecord $_)
        ) {

            Write-GatewayLog `
                "Claim request could not be confirmed. Reconnecting to server." `
                "WARNING"

            $script:GatewayReconnectRequired = $true

            return $false
        }

        throw
    }

    $job = $response.job

    if ($null -eq $job) {
        return $false
    }

    Write-GatewayLog `
        "Claimed job #$($job.job_id), attempt $($job.attempt_number)."

    # --------------------------------------------------
    # Validate Server Response
    # --------------------------------------------------

    if ($job.destination -ne $Destination) {
        throw "Unexpected print destination."
    }

    if ($job.status -ne "claimed") {
        throw "Unexpected print job status."
    }

    if (
        [string]$job.job_id -notmatch '^[1-9][0-9]*$' -or
        [string]$job.attempt_number -notmatch '^[1-9][0-9]*$'
    ) {
        throw "Invalid print job identifier."
    }

    if (
        [string]::IsNullOrWhiteSpace(
            $job.claim_token
        )
    ) {
        throw "Missing claim token."
    }

    if ($job.driver_mode -notin @("simulation", "windows")) {
        throw "Unsupported print driver."
    }

    if ($job.driver_mode -ne $ActiveDriverMode) {
        throw "Driver configuration changed. Restart the gateway."
    }

    if (
        [string]::IsNullOrWhiteSpace(
            $job.receipt_text
        )
    ) {

        $null = Send-PrintFailure `
            -Job $job `
            -ErrorCode "EMPTY_RECEIPT" `
            -ErrorMessage "Receipt text is empty."

        throw "Receipt text is empty."
    }

    $outputPath = $null

    $documentName = "WE HOTEL - $Destination - JOB-$($job.job_id)-ATTEMPT-$($job.attempt_number)"

    # --------------------------------------------------
    # Driver Preparation
    # --------------------------------------------------

    if ($job.driver_mode -eq "simulation") {

        $fileName = "JOB-$($job.job_id)-ATTEMPT-$($job.attempt_number).txt"

        $outputPath = Join-Path `
            $OutputDirectory `
            $fileName

        if (
            (Test-Path -LiteralPath $outputPath) -or
            (Test-Path -LiteralPath "$outputPath.tmp")
        ) {

            $null = Send-PrintFailure `
                -Job $job `
                -ErrorCode "OUTPUT_ALREADY_EXISTS" `
                -ErrorMessage "Receipt output already exists."

            throw "Receipt output already exists."
        }

    }
    else {

        # Never print to an unexpected printer.

        if (
            [string]::IsNullOrWhiteSpace(
                $job.printer_name
            ) -or
            $job.printer_name -ne $WindowsPrinterName
        ) {

            $null = Send-PrintFailure `
                -Job $job `
                -ErrorCode "PRINTER_NAME_MISMATCH" `
                -ErrorMessage "Configured printer does not match the authorized local printer."

            throw "Printer name mismatch."
        }

        try {

            Test-WindowsReceiptPrinter `
                -PrinterName $WindowsPrinterName `
                -ReceiptText $job.receipt_text

            }
        catch {

            $null = Send-PrintFailure `
                -Job $job `
                -ErrorCode "PRINTER_UNAVAILABLE" `
                -ErrorMessage "Windows printer validation failed."

            throw "Printer validation failed."
        }

        Write-GatewayLog `
            "Printer ready: $WindowsPrinterName"
    }

    # --------------------------------------------------
    # Start Dispatch
    # --------------------------------------------------

    # Never automatically retry this request.

    
    # Never automatically retry this request.

    try {

        $dispatch = Invoke-GatewayApi `
            -Path "jobs/$($job.job_id)/start-dispatch" `
            -Method "POST" `
            -Body @{
            claim_token = $job.claim_token
        }

    }
    catch {

        if (
            $Run -and
            (Test-GatewayTransientError -ErrorRecord $_)
        ) {

            Write-GatewayLog `
                "Dispatch authorization could not be confirmed for job #$($job.job_id)." `
                "WARNING"

            Write-GatewayLog `
                "No printer output started. Server recovery will handle the job." `
                "WARNING"

            $script:GatewayReconnectRequired = $true

            return $false
        }

        throw
    }

    if (
        $dispatch.job.may_dispatch -ne $true -or
        $dispatch.job.status -ne "dispatching" -or
        $dispatch.job.job_id -ne $job.job_id -or
        $dispatch.job.attempt_id -ne $job.attempt_id
    ) {

        Write-GatewayLog `
            "Dispatch authorization was not granted." `
            "WARNING"

        throw "Dispatch stopped to prevent duplicate output."
    }

    Write-GatewayLog `
        "Dispatch authorized for job #$($job.job_id)."

    # --------------------------------------------------
    # Execute Selected Driver
    # --------------------------------------------------

    try {

        if ($job.driver_mode -eq "simulation") {

            Save-SimulationReceipt `
                -ReceiptText $job.receipt_text `
                -OutputPath $outputPath

        }
        else {

            Write-GatewayLog `
                "Sending job #$($job.job_id) to $WindowsPrinterName."

            Send-WindowsReceipt `
                -PrinterName $WindowsPrinterName `
                -DocumentName $documentName `
                -ReceiptText $job.receipt_text
        }

    }
    catch {

        Write-GatewayLog `
            "Output could not be confirmed." `
            "ERROR"

        $errorCode = if ($job.driver_mode -eq "simulation") {
            "SIMULATION_WRITE_FAILED"
        }
        else {
            "WINDOWS_DISPATCH_FAILED"
        }

        try {

            $null = Send-PrintFailure `
                -Job $job `
                -ErrorCode $errorCode `
                -ErrorMessage "Print output could not be confirmed after dispatch started."

        }
        catch {

            Write-GatewayLog `
                "Failure report could not be delivered." `
                "ERROR"
        }

        throw "Print operation stopped."
    }

    # --------------------------------------------------
    # Complete Print Job
    # --------------------------------------------------

    $expectedStatus = if ($job.driver_mode -eq "simulation") {
        "simulated"
    }
    else {
        "dispatched"
    }

    try {

        $completed = Invoke-GatewayApi `
            -Path "jobs/$($job.job_id)/complete" `
            -Method "POST" `
            -Body @{
            claim_token = $job.claim_token
        }

        if ($completed.job.status -ne $expectedStatus) {
            throw "Unexpected completion status."
        }

    }
    catch {

        Write-GatewayLog `
            "Output submitted, but completion was not confirmed." `
            "WARNING"

        Write-GatewayLog `
            "Do not manually repeat this print job." `
            "WARNING"

        if (
            $Run -and
            (Test-GatewayTransientError -ErrorRecord $_)
        ) {

            Write-GatewayLog `
                "Reconnecting without repeating output for job #$($job.job_id)." `
                "WARNING"

            $script:GatewayReconnectRequired = $true

            return $false
        }

        throw "Completion could not be confirmed."
    }

    # --------------------------------------------------
    # Success Logging
    # --------------------------------------------------

    if ($job.driver_mode -eq "simulation") {

        Write-GatewayLog `
            "Job #$($job.job_id) simulated successfully." `
            "SUCCESS"

        Write-GatewayLog `
            "Receipt saved to: $outputPath" `
            "SUCCESS"

    }
    else {

        Write-GatewayLog `
            "Job #$($job.job_id) dispatched successfully." `
            "SUCCESS"

        Write-GatewayLog `
            "Printer: $WindowsPrinterName" `
            "SUCCESS"
    }

    return $true
}

# --------------------------------------------------
# Gateway Startup
# --------------------------------------------------

Write-GatewayLog "==============================================="

Write-GatewayLog "WE HOTEL PRINT GATEWAY STARTED"

Write-GatewayLog "Process ID: $PID"

Write-GatewayLog "Destination: $Destination"

Write-GatewayLog "Server: $BaseUrl"

Write-GatewayLog "Polling interval: $PollSeconds seconds"

Write-GatewayLog "Log directory: $script:GatewayLogDirectory"


# --------------------------------------------------
# Gateway Credential Initialization
# --------------------------------------------------


$SecureToken = $null

$PlainToken = $null

$Headers = $null

$GatewayInstance = $null

try {

    # --------------------------------------------------
    # Single Instance Protection
    # --------------------------------------------------

    if ($Run -or $Once) {

        $GatewayInstance = Enter-GatewayInstance `
            -GatewayId $GatewayId

        if (-not $GatewayInstance.acquired) {

            Write-GatewayLog `
                "Another instance of $GatewayId is already running." `
                "WARNING"

            Write-GatewayLog `
                "Duplicate gateway execution blocked. No print jobs were claimed." `
                "WARNING"

            exit 2
        }

        Write-GatewayLog `
            "Single instance lock acquired. PID: $PID" `
            "SUCCESS"

        if ($GatewayInstance.abandoned) {

            Write-GatewayLog `
                "Previous gateway instance ended unexpectedly." `
                "WARNING"

            Write-GatewayLog `
                "Unconfirmed print jobs remain subject to server recovery." `
                "WARNING"
        }

    }
    else {

        Write-GatewayLog `
            "Connection test mode. Instance lock not required."
    }

    if ($UseStoredCredential) {

        Write-GatewayLog `
            "Loading stored gateway credential."

        try {

            $SecureToken = Get-GatewayCredential `
                -GatewayId $GatewayId

        }
        catch {

            Write-GatewayLog `
                "Stored credential unavailable. Run Set-GatewayCredential first." `
                "ERROR"

            throw
        }

        Write-GatewayLog `
            "Stored credential loaded successfully." `
            "SUCCESS"

    }
    else {

        $SecureToken = Read-Host `
            "Enter token for $GatewayId" `
            -AsSecureString
    }

    $PlainToken = [System.Net.NetworkCredential]::new(
        "",
        $SecureToken
    ).Password

    if ($PlainToken -cnotmatch '\A[a-f0-9]{64}\z') {
        throw "Invalid gateway token format."
    }

    $Headers = @{
        "X-Gateway-ID"  = $GatewayId
        "Authorization" = "Bearer $PlainToken"
        "Accept"        = "application/json"
    }


    # --------------------------------------------------
    # Health Check
    # --------------------------------------------------

    if ($Run) {

        Write-GatewayLog `
            "Automatic reconnection is enabled."

        $ping = Wait-GatewayReady

    }
    else {

        $ping = Get-VerifiedGatewayPing
    }

    $ActiveDriverMode = [string]$ping.driver_mode

    Write-GatewayLog `
        "Connected to WE Hotel Kitchen server." `
        "SUCCESS"

    Write-GatewayLog `
        "Authentication successful." `
        "SUCCESS"

    Write-GatewayLog `
        "Destination: $($ping.destination)"

    Write-GatewayLog `
        "Driver mode: $ActiveDriverMode"

    Write-GatewayLog `
        "Claim enabled: $($ping.claim_enabled)"

    # Default mode: connection test only.

    if (-not $Once -and -not $Run) {

        Write-GatewayLog `
            "Connection test completed." `
            "SUCCESS"

        return
    }

    if ($ActiveDriverMode -notin @("simulation", "windows")) {
        throw "Unsupported server driver."
    }

    if ($ping.claim_enabled -ne $true) {

        Write-GatewayLog `
            "Print claims are disabled on the server." `
            "WARNING"

        return
    }

    # --------------------------------------------------
    # Initialize Selected Driver
    # --------------------------------------------------

    if ($ActiveDriverMode -eq "simulation") {

        $null = New-Item `
            -ItemType Directory `
            -Path $OutputDirectory `
            -Force

        Write-GatewayLog `
            "Output directory: $OutputDirectory"

    }
    else {

        if (
            [string]::IsNullOrWhiteSpace(
                $WindowsPrinterName
            )
        ) {

            Write-GatewayLog `
                "Specify -WindowsPrinterName to allow physical printing." `
                "ERROR"

            throw "Physical printing was not authorized."
        }

        Test-WindowsReceiptPrinter `
            -PrinterName $WindowsPrinterName

        Write-GatewayLog `
            "Windows printer validation successful." `
            "SUCCESS"

        Write-GatewayLog `
            "Selected printer: $WindowsPrinterName"
    }

    # --------------------------------------------------
    # Single Job Mode
    # --------------------------------------------------

    if ($Once) {

        $processed = Invoke-NextPrintJob

        if (-not $processed) {

            Write-GatewayLog `
                "No available print jobs."
        }

        return
    }

    # --------------------------------------------------
    # Continuous Polling Mode
    # --------------------------------------------------

    
    # --------------------------------------------------
    # Continuous Polling Mode
    # --------------------------------------------------

    Write-GatewayLog `
        "Gateway is running. Press Ctrl+C to stop."

    while ($true) {

        $script:GatewayReconnectRequired = $false

        $processed = Invoke-NextPrintJob

        # ----------------------------------------------
        # Reconnect after a temporary API failure
        # ----------------------------------------------

        if ($script:GatewayReconnectRequired) {

            Write-GatewayLog `
                "Gateway entering reconnection mode." `
                "WARNING"

            Start-Sleep -Seconds $script:ReconnectInitialDelay

            $reconnectedPing = Wait-GatewayReady

            if (
                $reconnectedPing.driver_mode -ne
                $ActiveDriverMode
            ) {

                Write-GatewayLog `
                    "Server driver configuration changed. Restart the gateway." `
                    "WARNING"

                throw "Driver configuration changed."
            }

            Write-GatewayLog `
                "Gateway reconnected successfully." `
                "SUCCESS"

            Write-GatewayLog `
                "Resuming normal print polling."

            continue
        }

        # ----------------------------------------------
        # Normal Polling
        # ----------------------------------------------

        if (-not $processed) {

            Write-GatewayLog `
                "Waiting for print jobs..."
        }

        Start-Sleep -Seconds $PollSeconds
    }

}
catch {

    Write-GatewayLog `
        "Gateway stopped due to an error." `
        "ERROR"

    $errorResponse = $_.Exception.Response

    if ($null -ne $errorResponse) {

        Write-GatewayLog `
            "HTTP status: $([int]$errorResponse.StatusCode)" `
            "ERROR"

    }
    else {

        Write-GatewayLog `
            $_.Exception.GetType().Name `
            "ERROR"
    }

    exit 1


}
finally {

    try {

        # Clean up gateway credentials.

        if ($null -ne $SecureToken) {
            $SecureToken.Dispose()
        }

        Remove-Variable `
            PlainToken, Headers, SecureToken `
            -ErrorAction SilentlyContinue

    }
    finally {

        # Release instance ownership.

        if (
            $null -ne $GatewayInstance -and
            $GatewayInstance.acquired -eq $true
        ) {

            try {

                Exit-GatewayInstance `
                    -Instance $GatewayInstance

                Write-GatewayLog `
                    "Single instance lock released." `
                    "SUCCESS"

            }
            catch {

                Write-GatewayLog `
                    "Gateway instance cleanup encountered an error." `
                    "ERROR"
            }
        }

        Write-GatewayLog "Gateway session ended."

        Write-GatewayLog "==============================================="
    }
}

