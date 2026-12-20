
# --------------------------------------------------
# WE Hotel Gateway Single Instance Manager
# --------------------------------------------------

function Get-GatewayMutexName {

    param(
        [Parameter(Mandatory = $true)]
        [ValidateSet("RESTO-PC-01", "KITCHEN-PC-01")]
        [string]$GatewayId
    )

    $normalizedId = $GatewayId.ToUpperInvariant()

    return "Global\WEHotel.PrintGateway.$normalizedId"
}

# --------------------------------------------------
# Acquire Gateway Instance
# --------------------------------------------------

function Enter-GatewayInstance {

    param(
        [Parameter(Mandatory = $true)]
        [ValidateSet("RESTO-PC-01", "KITCHEN-PC-01")]
        [string]$GatewayId
    )

    if ($PSVersionTable.PSEdition -ne "Desktop") {
        throw "Use Windows PowerShell 5.1."
    }

    $mutexName = Get-GatewayMutexName `
        -GatewayId $GatewayId

    $mutex = $null

    $acquired = $false

    $abandoned = $false

    try {

        # Create or open the named Windows mutex.

        $mutex = [System.Threading.Mutex]::new(
            $false,
            $mutexName
        )

        try {

            # Do not wait if another process owns it.

            $acquired = $mutex.WaitOne(0)

        }
        catch {

            # PowerShell may wrap .NET exceptions.

            $exception = $_.Exception

            while (
                $null -ne $exception -and
                $exception -isnot
                [System.Threading.AbandonedMutexException]
            ) {

                $exception = $exception.InnerException
            }

            if (
                $exception -is
                [System.Threading.AbandonedMutexException]
            ) {

                # Previous process ended unexpectedly.
                # Windows has transferred ownership.

                $acquired = $true

                $abandoned = $true

            }
            else {

                throw
            }
        }

        if (-not $acquired) {

            $mutex.Dispose()

            $mutex = $null

            return [PSCustomObject]@{
                acquired   = $false
                abandoned  = $false
                mutex_name = $mutexName
                mutex      = $null
            }
        }

        return [PSCustomObject]@{
            acquired   = $true
            abandoned  = $abandoned
            mutex_name = $mutexName
            mutex      = $mutex
        }

    }
    catch {

        if ($null -ne $mutex) {

            try {

                if ($acquired) {
                    $mutex.ReleaseMutex()
                }

            }
            finally {

                $mutex.Dispose()
            }
        }

        throw
    }
}

# --------------------------------------------------
# Release Gateway Instance
# --------------------------------------------------

function Exit-GatewayInstance {

    param(
        $Instance
    )

    if ($null -eq $Instance) {
        return
    }

    if ($null -eq $Instance.mutex) {
        return
    }

    try {

        if ($Instance.acquired -eq $true) {

            $Instance.mutex.ReleaseMutex()
        }

    }
    finally {

        $Instance.mutex.Dispose()

        $Instance.acquired = $false

        $Instance.mutex = $null
    }
}
