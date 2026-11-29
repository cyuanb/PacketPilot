$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
$pidPath = Join-Path $projectRoot 'data\runtime\processes.json'
if (-not (Test-Path -LiteralPath $pidPath)) { Write-Host 'No managed PacketPilot processes.'; exit 0 }
$entries = Get-Content -LiteralPath $pidPath -Raw | ConvertFrom-Json

function Get-DescendantProcessIds([int]$RootId) {
    $all = @(Get-CimInstance Win32_Process | Select-Object ProcessId, ParentProcessId)
    $found = [System.Collections.Generic.List[int]]::new()
    $frontier = @($RootId)
    while ($frontier.Count -gt 0) {
        $parents = @($frontier)
        $frontier = @($all | Where-Object { $parents -contains [int]$_.ParentProcessId } | ForEach-Object { [int]$_.ProcessId })
        foreach ($id in $frontier) {
            if (-not $found.Contains($id)) { $found.Add($id) }
        }
    }
    return $found.ToArray()
}

foreach ($entry in $entries) {
    $proc = Get-Process -Id $entry.pid -ErrorAction SilentlyContinue
    if (-not $proc) { continue }
    $recorded = [datetime]::MinValue
    $validStart = [datetime]::TryParse(
        [string]$entry.started,
        [Globalization.CultureInfo]::InvariantCulture,
        [Globalization.DateTimeStyles]::RoundtripKind,
        [ref]$recorded
    )
    if (-not $validStart -or $proc.StartTime.ToUniversalTime() -ne $recorded.ToUniversalTime()) { Write-Warning 'PID was reused or has no valid start time; skipped.'; continue }
    $info = Get-CimInstance Win32_Process -Filter "ProcessId = $($entry.pid)"
    if ([string]::IsNullOrWhiteSpace($info.CommandLine) -or -not $info.CommandLine.Contains($projectRoot)) { Write-Warning 'Process does not belong to this checkout; skipped.'; continue }
    $descendants = Get-DescendantProcessIds ([int]$entry.pid)
    if ($descendants.Count -gt 0) { Stop-Process -Id $descendants -Force -ErrorAction SilentlyContinue }
    Stop-Process -Id $entry.pid -Force
    Write-Host ("Stopped " + $entry.name)
}
Remove-Item -LiteralPath $pidPath
