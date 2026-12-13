param(
  [int]$Port = 3077
)

$ErrorActionPreference = "Stop"
[System.Net.ServicePointManager]::SecurityProtocol = [System.Net.SecurityProtocolType]::Tls12
$rootDir = Split-Path -Parent $PSScriptRoot
$kioskFile = Join-Path $PSScriptRoot "kiosco-demo.html"
$mobileFile = Join-Path $PSScriptRoot "app-movil\index.html"
$resultsCache = @{}

# Estado sincronizado en memoria entre el Kiosco POS (PC) y el App Móvil (Teléfono Wi-Fi)
$syncState = @{
  bcvRate     = 52.45
  kioskLinked = $false
  userName    = "Carlos Mendoza"
  phone       = "+58 412-555-4821"
  balanceBs   = 14025.40
  tickets     = @(
    @{
      id       = "ARJ-882104"
      time     = "Hoy 08:25"
      category = "EL ARREJUNTAO"
      title    = "EL ARREJUNTAO (01:00 PM)"
      detail   = "05 León + 12 Caballo"
      amountBs = 100.00
      prizeBs  = 12000.00
      method   = "Billetera *7"
    }
  )
  # Estado en vivo del Semáforo y Cola por Estación (sincronizado entre App Móvil, Kiosco POS y Backoffice)
  stationOverrides = @{}
}

$mimeTypes = @{
  ".html" = "text/html; charset=utf-8"
  ".json" = "application/manifest+json; charset=utf-8"
  ".js"   = "application/javascript; charset=utf-8"
  ".css"  = "text/css; charset=utf-8"
  ".svg"  = "image/svg+xml"
  ".pdf"  = "application/pdf"
  ".png"  = "image/png"
  ".jpg"  = "image/jpeg"
  ".jpeg" = "image/jpeg"
  ".webp" = "image/webp"
  ".mp4"  = "video/mp4"
  ".mp3"  = "audio/mpeg"
}

function Send-HttpResponse {
  param(
    [System.Net.Sockets.NetworkStream]$Stream,
    [int]$StatusCode,
    [string]$StatusText,
    [string]$ContentType,
    [byte[]]$BodyBytes,
    [string]$CacheControl = "no-store"
  )
  $header = "HTTP/1.1 $StatusCode $StatusText`r`n" +
            "Content-Type: $ContentType`r`n" +
            "Content-Length: $($BodyBytes.Length)`r`n" +
            "Access-Control-Allow-Origin: *`r`n" +
            "Access-Control-Allow-Methods: GET, POST, OPTIONS`r`n" +
            "Access-Control-Allow-Headers: Content-Type`r`n" +
            "Cache-Control: $CacheControl`r`n" +
            "Connection: close`r`n`r`n"
  $headerBytes = [System.Text.Encoding]::ASCII.GetBytes($header)
  $Stream.Write($headerBytes, 0, $headerBytes.Length)
  if ($BodyBytes.Length -gt 0) {
    $Stream.Write($BodyBytes, 0, $BodyBytes.Length)
  }
  $Stream.Flush()
}

# TcpListener en IPAddress::Any (0.0.0.0) funciona en localhost Y Wi-Fi LAN sin requerir permisos de Administrador
$listener = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Any, $Port)
$listener.Start()

$lanIps = @()
try {
  $lanIps = [System.Net.Dns]::GetHostAddresses([System.Net.Dns]::GetHostName()) |
    Where-Object { $_.AddressFamily -eq [System.Net.Sockets.AddressFamily]::InterNetwork -and -not $_.IPAddressToString.StartsWith("127.") } |
    Select-Object -ExpandProperty IPAddressToString
} catch {}

Write-Host "[AsteriscoSiete *7] Kiosco POS activo en: http://localhost:$Port/"
foreach ($ip in $lanIps) {
  Write-Host "[AsteriscoSiete *7] App Movil (Wi-Fi):   http://${ip}:${Port}/movil"
}

try {
  while ($true) {
    $client = $listener.AcceptTcpClient()
    $client.ReceiveTimeout = 5000
    $client.SendTimeout = 30000
    try {
      $stream = $client.GetStream()
      $reader = New-Object System.IO.StreamReader($stream, [System.Text.Encoding]::UTF8, $false, 8192, $true)
      $requestLine = $reader.ReadLine()
      if ([string]::IsNullOrWhiteSpace($requestLine)) {
        $client.Close()
        continue
      }

      $parts = $requestLine.Split(' ')
      $method = $parts[0]
      $rawUrl = if ($parts.Length -gt 1) { $parts[1] } else { "/" }
      $pathOnly = ($rawUrl -split '\?')[0]

      $contentLength = 0
      $rangeHeader = $null
      while ($true) {
        $line = $reader.ReadLine()
        if ($null -eq $line -or $line -eq "") { break }
        if ($line -match '^Content-Length:\s*(\d+)') {
          $contentLength = [int]$Matches[1]
        } elseif ($line -match '^Range:\s*bytes=(\d*)-(\d*)') {
          $rangeHeader = @{ start = $Matches[1]; end = $Matches[2] }
        }
      }

      $bodyStr = ""
      if ($contentLength -gt 0) {
        $buf = New-Object char[] $contentLength
        $readTotal = 0
        while ($readTotal -lt $contentLength) {
          $n = $reader.Read($buf, $readTotal, $contentLength - $readTotal)
          if ($n -le 0) { break }
          $readTotal += $n
        }
        $bodyStr = -join $buf[0..($readTotal - 1)]
      }

      if ($method -eq "OPTIONS") {
        Send-HttpResponse -Stream $stream -StatusCode 204 -StatusText "No Content" -ContentType "text/plain" -BodyBytes ([byte[]]@())
        $client.Close()
        continue
      }

      # --- RESULTADOS OFICIALES EN VIVO DE EL ARREJUNTAO (elarrejuntao.com) ---
      if ($pathOnly -eq "/api/arrejuntao/results" -and $method -eq "GET") {
        $dateParam = (Get-Date).ToString("yyyy-MM-dd")
        if ($rawUrl -match 'date=(\d{4}-\d{2}-\d{2})') {
          $dateParam = $Matches[1]
        }
        $nowUtc = [DateTime]::UtcNow
        $cached = $resultsCache[$dateParam]
        if ($cached -and (($nowUtc - $cached.ts).TotalSeconds -lt 60)) {
          Send-HttpResponse -Stream $stream -StatusCode 200 -StatusText "OK" -ContentType "application/json; charset=utf-8" -BodyBytes $cached.bytes
        } else {
          try {
            $wc = New-Object System.Net.WebClient
            $wc.Encoding = [System.Text.Encoding]::UTF8
            $wc.Headers.Add("User-Agent", "AsteriscoSiete-Kiosco/1.0")
            $apiUrl = "https://backend.serviciosintegradostriple7.com/api/v1/products/el-arrejuntao/results/?date=$dateParam"
            $rawJson = $wc.DownloadString($apiUrl)
            $wc.Dispose()
            $resBytes = [System.Text.Encoding]::UTF8.GetBytes($rawJson)
            $resultsCache[$dateParam] = @{ ts = $nowUtc; bytes = $resBytes }
            Send-HttpResponse -Stream $stream -StatusCode 200 -StatusText "OK" -ContentType "application/json; charset=utf-8" -BodyBytes $resBytes
          } catch {
            $errJson = '{"error":"No se pudo consultar resultados oficiales","draws":[]}'
            Send-HttpResponse -Stream $stream -StatusCode 502 -StatusText "Bad Gateway" -ContentType "application/json; charset=utf-8" -BodyBytes ([System.Text.Encoding]::UTF8.GetBytes($errJson))
          }
        }
        $client.Close()
        continue
      }

      # --- ENDPOINTS DE SINCRONIZACIÓN KIOSCO POS <-> APP MÓVIL ---
      if ($pathOnly -eq "/api/sync" -and $method -eq "GET") {
        $json = $syncState | ConvertTo-Json -Depth 6
        Send-HttpResponse -Stream $stream -StatusCode 200 -StatusText "OK" -ContentType "application/json; charset=utf-8" -BodyBytes ([System.Text.Encoding]::UTF8.GetBytes($json))
        $client.Close()
        continue
      }

      if ($pathOnly -eq "/api/sync/link" -and $method -eq "POST") {
        if ($bodyStr) {
          $payload = $bodyStr | ConvertFrom-Json
          $syncState.kioskLinked = [bool]$payload.linked
          if ($payload.bcvRate) { $syncState.bcvRate = [double]$payload.bcvRate }
        }
        $json = $syncState | ConvertTo-Json -Depth 6
        Send-HttpResponse -Stream $stream -StatusCode 200 -StatusText "OK" -ContentType "application/json; charset=utf-8" -BodyBytes ([System.Text.Encoding]::UTF8.GetBytes($json))
        $client.Close()
        continue
      }

      if ($pathOnly -eq "/api/sync/tx" -and $method -eq "POST") {
        if ($bodyStr) {
          $payload = $bodyStr | ConvertFrom-Json
          if ($null -ne $payload.newBalanceBs) {
            $syncState.balanceBs = [double]$payload.newBalanceBs
          }
          if ($payload.ticket) {
            $newList = @($payload.ticket) + @($syncState.tickets | Select-Object -First 24)
            $syncState.tickets = $newList
          }
        }
        $json = $syncState | ConvertTo-Json -Depth 6
        Send-HttpResponse -Stream $stream -StatusCode 200 -StatusText "OK" -ContentType "application/json; charset=utf-8" -BodyBytes ([System.Text.Encoding]::UTF8.GetBytes($json))
        $client.Close()
        continue
      }

      if ($pathOnly -eq "/api/stations" -and $method -eq "GET") {
        $json = @{ overrides = $syncState.stationOverrides; serverTime = (Get-Date).ToString("HH:mm") } | ConvertTo-Json -Depth 6
        Send-HttpResponse -Stream $stream -StatusCode 200 -StatusText "OK" -ContentType "application/json; charset=utf-8" -BodyBytes ([System.Text.Encoding]::UTF8.GetBytes($json))
        $client.Close()
        continue
      }

      if ($pathOnly -eq "/api/stations/update" -and $method -eq "POST") {
        if ($bodyStr) {
          $payload = $bodyStr | ConvertFrom-Json
          if ($payload.code) {
            $codeKey = [string]$payload.code
            $syncState.stationOverrides[$codeKey] = @{
              traffic     = [string]$payload.traffic
              carsInQueue = [int]$payload.carsInQueue
              waitMin     = [int]$payload.waitMin
              g91         = [bool]$payload.g91
              super97     = [bool]$payload.super97
              gasoil      = [bool]$payload.gasoil
              updatedBy   = if ($payload.updatedBy) { [string]$payload.updatedBy } else { "Operador" }
              updatedAt   = (Get-Date).ToString("HH:mm")
            }
          }
        }
        $json = @{ ok = $true; overrides = $syncState.stationOverrides } | ConvertTo-Json -Depth 6
        Send-HttpResponse -Stream $stream -StatusCode 200 -StatusText "OK" -ContentType "application/json; charset=utf-8" -BodyBytes ([System.Text.Encoding]::UTF8.GetBytes($json))
        $client.Close()
        continue
      }

      # --- ARCHIVOS ESTÁTICOS ---
      $relPath = [Uri]::UnescapeDataString($pathOnly).TrimStart('/')
      if ([string]::IsNullOrWhiteSpace($relPath) -or $relPath -eq "index.html") {
        $targetFile = $kioskFile
      } elseif ($relPath -eq "movil" -or $relPath -eq "app-movil" -or $relPath -eq "app-movil/") {
        $targetFile = $mobileFile
      } else {
        $candidate = Join-Path $rootDir ($relPath -replace '/', '\')
        if (Test-Path -LiteralPath $candidate -PathType Leaf) {
          $targetFile = $candidate
        } else {
          $targetFile = $null
        }
      }

      if ($targetFile -and (Test-Path -LiteralPath $targetFile)) {
        $ext = [System.IO.Path]::GetExtension($targetFile).ToLowerInvariant()
        $ct = if ($mimeTypes.ContainsKey($ext)) { $mimeTypes[$ext] } else { "application/octet-stream" }
        $cc = if ($ext -in @(".png", ".jpg", ".jpeg", ".webp", ".svg", ".mp4", ".mp3")) { "public, max-age=86400" } else { "no-store" }
        $fileLen = (Get-Item -LiteralPath $targetFile).Length

        if ($rangeHeader -and $fileLen -gt 0) {
          $start = if ($rangeHeader.start -ne "") { [long]$rangeHeader.start } else { 0 }
          $end   = if ($rangeHeader.end -ne "") { [long]$rangeHeader.end } else { [math]::Min($start + 2097151, $fileLen - 1) }
          if ($end -ge $fileLen) { $end = $fileLen - 1 }
          if ($start -lt 0 -or $start -gt $end) {
            Send-HttpResponse -Stream $stream -StatusCode 416 -StatusText "Range Not Satisfiable" -ContentType "text/plain" -BodyBytes ([byte[]]@())
          } else {
            $chunkLen = $end - $start + 1
            $hdr = "HTTP/1.1 206 Partial Content`r`n" +
                   "Content-Type: $ct`r`n" +
                   "Accept-Ranges: bytes`r`n" +
                   "Content-Range: bytes $start-$end/$fileLen`r`n" +
                   "Content-Length: $chunkLen`r`n" +
                   "Access-Control-Allow-Origin: *`r`n" +
                   "Cache-Control: $cc`r`n" +
                   "Connection: close`r`n`r`n"
            $hdrBytes = [System.Text.Encoding]::ASCII.GetBytes($hdr)
            $stream.Write($hdrBytes, 0, $hdrBytes.Length)
            $fs = [System.IO.File]::OpenRead($targetFile)
            try {
              $fs.Seek($start, [System.IO.SeekOrigin]::Begin) | Out-Null
              $buf = New-Object byte[] 65536
              $rem = $chunkLen
              while ($rem -gt 0) {
                $toRead = [int][math]::Min($buf.Length, $rem)
                $got = $fs.Read($buf, 0, $toRead)
                if ($got -le 0) { break }
                $stream.Write($buf, 0, $got)
                $rem -= $got
              }
              $stream.Flush()
            } finally { $fs.Dispose() }
          }
        } else {
          $hdr = "HTTP/1.1 200 OK`r`n" +
                 "Content-Type: $ct`r`n" +
                 "Accept-Ranges: bytes`r`n" +
                 "Content-Length: $fileLen`r`n" +
                 "Access-Control-Allow-Origin: *`r`n" +
                 "Cache-Control: $cc`r`n" +
                 "Connection: close`r`n`r`n"
          $hdrBytes = [System.Text.Encoding]::ASCII.GetBytes($hdr)
          $stream.Write($hdrBytes, 0, $hdrBytes.Length)
          if ($method -ne "HEAD" -and $fileLen -gt 0) {
            $fs = [System.IO.File]::OpenRead($targetFile)
            try {
              $buf = New-Object byte[] 65536
              while (($got = $fs.Read($buf, 0, $buf.Length)) -gt 0) {
                $stream.Write($buf, 0, $got)
              }
              $stream.Flush()
            } finally { $fs.Dispose() }
          }
        }
      } else {
        $errBytes = [System.Text.Encoding]::UTF8.GetBytes("404 - Recurso no encontrado: $pathOnly")
        Send-HttpResponse -Stream $stream -StatusCode 404 -StatusText "Not Found" -ContentType "text/plain; charset=utf-8" -BodyBytes $errBytes
      }
    } catch {
      # Ignorar conexiones cerradas abruptamente por el cliente
    } finally {
      try { $client.Close() } catch {}
    }
  }
} finally {
  $listener.Stop()
}
