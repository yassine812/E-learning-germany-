$ErrorActionPreference = 'Stop'
$adresse = 'http://127.0.0.1:8780/'
$serveur = $null
try {
    $serveur = Invoke-WebRequest -Uri $adresse -TimeoutSec 2 -UseBasicParsing
} catch {}
if (-not $serveur) {
    $node = Get-Command node.exe -ErrorAction Stop
    $arguments = '"' + (Join-Path $PSScriptRoot 'serve.mjs') + '" 8780'
    Start-Process -FilePath $node.Source -ArgumentList $arguments -WorkingDirectory $PSScriptRoot -WindowStyle Hidden
    for ($essai = 0; $essai -lt 20 -and -not $serveur; $essai++) {
        Start-Sleep -Milliseconds 400
        try { $serveur = Invoke-WebRequest -Uri $adresse -TimeoutSec 2 -UseBasicParsing } catch {}
    }
}
if (-not $serveur -or $serveur.Content -notmatch '<title>Deutschweg local') {
    throw "Impossible de démarrer la copie locale de Deutschweg sur le port 8780."
}
try {
    Invoke-WebRequest -Uri ($adresse + 'api/speech') -TimeoutSec 3 -UseBasicParsing | Out-Null
} catch {
    # A current server answers 401 before login. The earlier server answers 404.
    if ([int] $_.Exception.Response.StatusCode -eq 404) {
        try {
            Invoke-WebRequest -Uri 'http://127.0.0.1:8781/' -TimeoutSec 2 -UseBasicParsing | Out-Null
        } catch {
            $node = Get-Command node.exe -ErrorAction Stop
            $arguments = '"' + (Join-Path $PSScriptRoot 'serve.mjs') + '" 8781'
            Start-Process -FilePath $node.Source -ArgumentList $arguments -WorkingDirectory $PSScriptRoot -WindowStyle Hidden
        }
    }
}
Start-Process $adresse
