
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
# Resolve Gateway Task
# --------------------------------------------------

$taskName = "WEHotel-PrintGateway-$GatewayId"

$taskPath = "\"

Write-Host ""
Write-Host "===============================================" `
    -ForegroundColor Cyan

Write-Host "      WE HOTEL PRINT GATEWAY UNINSTALLER" `
    -ForegroundColor Cyan

Write-Host "===============================================" `
    -ForegroundColor Cyan

Write-Host "Gateway : $GatewayId"
Write-Host "Task    : $taskName"
Write-Host ""

$task = Get-ScheduledTask `
    -TaskName $taskName `
    -TaskPath $taskPath `
    -ErrorAction SilentlyContinue

if ($null -eq $task) {

    Write-Host `
        "Gateway task is not installed." `
        -ForegroundColor Yellow

    return
}

# --------------------------------------------------
# Prevent Uninstall During Active Processing
# --------------------------------------------------

if ($task.State -in @("Running", "Queued")) {

    throw "Gateway task is active. Drain print jobs and stop the task before uninstalling."
}

# --------------------------------------------------
# Disable Automatic Startup
# --------------------------------------------------

$null = Disable-ScheduledTask `
    -TaskName $taskName `
    -TaskPath $taskPath `
    -ErrorAction Stop

# --------------------------------------------------
# Remove Scheduled Task
# --------------------------------------------------

Unregister-ScheduledTask `
    -TaskName $taskName `
    -TaskPath $taskPath `
    -Confirm:$false `
    -ErrorAction Stop

# --------------------------------------------------
# Verify Removal
# --------------------------------------------------

$remainingTask = Get-ScheduledTask `
    -TaskName $taskName `
    -TaskPath $taskPath `
    -ErrorAction SilentlyContinue

if ($null -ne $remainingTask) {
    throw "Gateway task removal could not be confirmed."
}

Write-Host ""
Write-Host "Gateway uninstalled successfully." `
    -ForegroundColor Green

Write-Host "Gateway : $GatewayId"
Write-Host "Task    : $taskName"
Write-Host ""

Write-Host "Stored credentials have been preserved."
Write-Host "Stored configuration has been preserved."
Write-Host "Activity logs have been preserved."
Write-Host "Simulation receipts have been preserved."
