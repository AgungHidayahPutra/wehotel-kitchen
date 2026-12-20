
param(
    [Parameter(Mandatory = $true)]
    [ValidateSet("RESTO-PC-01", "KITCHEN-PC-01")]
    [string]$GatewayId
)

$ErrorActionPreference = "Stop"

# --------------------------------------------------
# Validate Windows PowerShell
# --------------------------------------------------

if ($PSVersionTable.PSEdition -ne "Desktop") {
    throw "Use Windows PowerShell 5.1."
}

Import-Module ScheduledTasks -ErrorAction Stop

# --------------------------------------------------
# Resolve Required Files
# --------------------------------------------------

$gatewayScript = Join-Path `
    $PSScriptRoot `
    "PrintGateway.ps1"

$credentialScript = Join-Path `
    $PSScriptRoot `
    "GatewayCredential.ps1"

$configScript = Join-Path `
    $PSScriptRoot `
    "GatewayConfig.ps1"

$printerScript = Join-Path `
    $PSScriptRoot `
    "WindowsPrinter.ps1"

$instanceScript = Join-Path `
    $PSScriptRoot `
    "GatewayInstance.ps1"

$requiredFiles = @(
    $gatewayScript,
    $credentialScript,
    $configScript,
    $printerScript,
    $instanceScript
)

foreach ($file in $requiredFiles) {

    if (-not (Test-Path -LiteralPath $file -PathType Leaf)) {
        throw "Required file not found: $file"
    }
}

# --------------------------------------------------
# Load Gateway Managers
# --------------------------------------------------

. $credentialScript

. $configScript

# --------------------------------------------------
# Installation Information
# --------------------------------------------------

$taskName = "WEHotel-PrintGateway-$GatewayId"

$taskPath = "\"

$currentUser = [System.Security.Principal.WindowsIdentity]::GetCurrent().Name

$powerShellExe = Join-Path `
    $env:SystemRoot `
    "System32\WindowsPowerShell\v1.0\powershell.exe"

Write-Host ""
Write-Host "===============================================" `
    -ForegroundColor Cyan

Write-Host "       WE HOTEL PRINT GATEWAY INSTALLER" `
    -ForegroundColor Cyan

Write-Host "===============================================" `
    -ForegroundColor Cyan

Write-Host "Gateway : $GatewayId"
Write-Host "Task    : $taskName"
Write-Host "User    : $currentUser"
Write-Host "Script  : $gatewayScript"
Write-Host ""

# --------------------------------------------------
# Check Existing Task
# --------------------------------------------------

$existingTask = Get-ScheduledTask `
    -TaskName $taskName `
    -TaskPath $taskPath `
    -ErrorAction SilentlyContinue

if ($null -ne $existingTask) {
    throw "Gateway task already exists. Uninstall it before reinstalling."
}

# --------------------------------------------------
# Validate Stored Credential
# --------------------------------------------------

if (-not (Test-GatewayCredential -GatewayId $GatewayId)) {
    throw "Stored gateway credential is unavailable."
}

Write-Host `
    "Stored credential validation successful." `
    -ForegroundColor Green

# --------------------------------------------------
# Validate Stored Configuration
# --------------------------------------------------

$config = Get-GatewayConfig `
    -GatewayId $GatewayId

Write-Host `
    "Stored configuration validation successful." `
    -ForegroundColor Green

Write-Host "Server  : $($config.base_url)"
Write-Host "Polling : $($config.poll_seconds) seconds"
Write-Host "Printer : $($config.windows_printer_name)"

# --------------------------------------------------
# Build Scheduled Task Action
# --------------------------------------------------

$arguments = (
    '-NoProfile -NonInteractive -WindowStyle Hidden ' +
    '-File "{0}" -GatewayId {1} ' +
    '-UseStoredConfig -UseStoredCredential -Run'
) -f $gatewayScript, $GatewayId

$action = New-ScheduledTaskAction `
    -Execute $powerShellExe `
    -Argument $arguments `
    -WorkingDirectory $PSScriptRoot

# --------------------------------------------------
# Run When Current Windows User Logs On
# --------------------------------------------------

$trigger = New-ScheduledTaskTrigger `
    -AtLogOn `
    -User $currentUser

# --------------------------------------------------
# Scheduled Task Security Context
# --------------------------------------------------

$principal = New-ScheduledTaskPrincipal `
    -UserId $currentUser `
    -LogonType Interactive `
    -RunLevel Limited

# --------------------------------------------------
# Scheduled Task Settings
# --------------------------------------------------

$settings = New-ScheduledTaskSettingsSet `
    -AllowStartIfOnBatteries `
    -DontStopIfGoingOnBatteries `
    -StartWhenAvailable `
    -MultipleInstances IgnoreNew `
    -ExecutionTimeLimit ([TimeSpan]::Zero)

# --------------------------------------------------
# Register Gateway Task
# --------------------------------------------------

$description = "WE Hotel Kitchen automatic print gateway for $GatewayId."

$null = Register-ScheduledTask `
    -TaskName $taskName `
    -TaskPath $taskPath `
    -Action $action `
    -Trigger $trigger `
    -Principal $principal `
    -Settings $settings `
    -Description $description `
    -ErrorAction Stop

# --------------------------------------------------
# Verify Installation
# --------------------------------------------------

$installedTask = Get-ScheduledTask `
    -TaskName $taskName `
    -TaskPath $taskPath `
    -ErrorAction Stop

Write-Host ""
Write-Host "===============================================" `
    -ForegroundColor Green

Write-Host "Gateway installed successfully." `
    -ForegroundColor Green

Write-Host "===============================================" `
    -ForegroundColor Green

Write-Host "Gateway : $GatewayId"
Write-Host "Task    : $taskName"
Write-Host "User    : $currentUser"
Write-Host "State   : $($installedTask.State)"
Write-Host "Trigger : At Windows Logon"
Write-Host ""

Write-Host "The gateway will start automatically at Windows logon."

Write-Host "To start it manually, use:"

Write-Host "Start-ScheduledTask -TaskName `"$taskName`""
