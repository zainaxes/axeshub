# Axes Agent Desktop Companion Launcher
# Publisher: AxesHub (Zain Axes Technologies)
param()

$Host.UI.RawUI.WindowTitle = "Axes Agent Desktop Companion"
Write-Host "==========================================================" -ForegroundColor DarkGreen
Write-Host "  Axes Agent Desktop Companion" -ForegroundColor Green
Write-Host "  Local Autonomous Execution Engine for AxesHub" -ForegroundColor Green
Write-Host "==========================================================" -ForegroundColor DarkGreen
Write-Host ""

$nodeCmd = Get-Command node -ErrorAction SilentlyContinue
if (-not $nodeCmd) {
    Write-Host "[ERROR] Node.js 18+ is required to run the Axes Agent Companion." -ForegroundColor Red
    Write-Host "Please download Node.js from https://nodejs.org" -ForegroundColor Yellow
    Read-Host "Press Enter to exit..."
    exit 1
}

$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location -Path $scriptDir

Write-Host "Starting Axes Agent Companion GUI on http://127.0.0.1:47820..." -ForegroundColor Cyan
Start-Process "http://127.0.0.1:47820"
node dist/gui.js

# SIG # Begin signature block
# MIIFwQYJKoZIhvcNAQcCoIIFsjCCBa4CAQExCzAJBgUrDgMCGgUAMGkGCisGAQQB
# gjcCAQSgWzBZMDQGCisGAQQBgjcCAR4wJgIDAQAABBAfzDtgWUsITrck0sYpfvNR
# AgEAAgEAAgEAAgEAAgEAMCEwCQYFKw4DAhoFAAQUnIGiRKP6e0XW2tkpHKa4IRGw
# 4H2gggNAMIIDPDCCAiSgAwIBAgIQEL94mdlxm5NPTimOEAd+nDANBgkqhkiG9w0B
# AQsFADA2MRAwDgYDVQQKDAdBeGVzSHViMSIwIAYDVQQDDBlBeGVzSHViIERlc2t0
# b3AgQ29tcGFuaW9uMB4XDTI2MTExNDEyMDcwNFoXDTI3MTExNDEyMjcwNFowNjEQ
# MA4GA1UECgwHQXhlc0h1YjEiMCAGA1UEAwwZQXhlc0h1YiBEZXNrdG9wIENvbXBh
# bmlvbjCCASIwDQYJKoZIhvcNAQEBBQADggEPADCCAQoCggEBANjyuzKV3QQcT0hr
# kfVjvMayYua0gUEG8+P7nzeKoBKqHAkrp/hlO1u+lb9uhqJ3TB18UPObLT3aydbI
# cKQc1MF+ic9PJKGJnD1YeAPkBpYvm2E24YWHVeWngypsMeovB4M/bdoEMM2HQ+Sk
# HtF3ZdboGbbbbHkrhRbbVo1uMfcYb4gmZdKZOb66DA4I0M9CVgCR213R91PcTeX/
# rz4stZQGXXGsJyiWCKrBFOgyrm6CzGDGe7ccBg8c2ZpP5rTw5ODRhI89sXZp932S
# vDtgHv7rGYYCefqUCKS174TF4u2ON3htIjgpjQgiE2r8qBRvLW6faUTW910CdYOg
# Ykl2Z10CAwEAAaNGMEQwDgYDVR0PAQH/BAQDAgeAMBMGA1UdJQQMMAoGCCsGAQUF
# BwMDMB0GA1UdDgQWBBSE9ARvMmt1y2h3ptVTE9E5WwdOkTANBgkqhkiG9w0BAQsF
# AAOCAQEAbu8g/QfSpgW8mcnSQygHmP1y8qMA0OfOFTJeUfmbpSA8x17+/U2hHD8n
# 5RDwbc2yhZixTmTSnsf+wqSGGI8GvTEexHU2wMsDnHkjP1wVHvXfHMhv2s+uW2w7
# UbTX+la7x6FjEDfyptxte8OPXku8dqcGK7UZk05C+dBGSyd0D0TvULowL2kqqUGs
# /pAEA79Sc7eUxAlSgPSDYGtpPD69LW5l39USttPA1L65uPNs6TMtRjDXOY8QFJNw
# bYTWG4Qp3M5LI78e0eNljJhZbbMToS7tI28SJGeTwncFK8+QEJx+++Mi3mdbnyH3
# dn2Z0FPe/JYaexWaK3zNdZhEL9O0mjGCAeswggHnAgEBMEowNjEQMA4GA1UECgwH
# QXhlc0h1YjEiMCAGA1UEAwwZQXhlc0h1YiBEZXNrdG9wIENvbXBhbmlvbgIQEL94
# mdlxm5NPTimOEAd+nDAJBgUrDgMCGgUAoHgwGAYKKwYBBAGCNwIBDDEKMAigAoAA
# oQKAADAZBgkqhkiG9w0BCQMxDAYKKwYBBAGCNwIBBDAcBgorBgEEAYI3AgELMQ4w
# DAYKKwYBBAGCNwIBFTAjBgkqhkiG9w0BCQQxFgQUXE1dNobMX65twu6h3xWPM2LX
# 6o0wDQYJKoZIhvcNAQEBBQAEggEAnvsjxab15jHWaVHyE2gMZ7m2G8TZNN31OEuy
# G8YBjm9UHtDhtN3eYM17A4zGr76lkr84uecUlrBWYq+5t4cbW4QcBxoyE1j/E1Yd
# D9WEHBUWg/Ny0Cqt8lrP5RCqEc6pxgbyvxvishXLNoA2HhH9QaS34PxJpWUq/KPA
# 0vATBjfWzey2XvzZc6OUnc9X4fwrrUqxY1CtcTkN2n9X3H3IijoBtdS6tZcbHVrB
# kzzIuGaYfLLQ/6fR6OvktLjC47BgvmHypLOGWxa7yoznt80CcZojp1dbtY1wdGsI
# b3m7egBRjgLgGKsITuuXL86Tb2AeSHhf7uSnQaw+umNjcm86VQ==
# SIG # End signature block
