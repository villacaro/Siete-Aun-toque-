$ErrorActionPreference = "Stop"
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

$root    = $PSScriptRoot
$ffmpeg  = if (Get-Command ffmpeg -ErrorAction SilentlyContinue) { (Get-Command ffmpeg).Source } else { "C:\Users\villa\AppData\Local\Microsoft\WinGet\Links\ffmpeg.exe" }
$ffprobe = if (Get-Command ffprobe -ErrorAction SilentlyContinue) { (Get-Command ffprobe).Source } else { "C:\Users\villa\AppData\Local\Microsoft\WinGet\Links\ffprobe.exe" }

if (-not (Test-Path $ffmpeg)) {
  Write-Host "ERROR: No se encontro ffmpeg.exe en el sistema." -ForegroundColor Red
  exit 1
}

$assets  = Join-Path $root "demo\video-assets"
$sample  = Join-Path $assets "voices\tu_voz_qr.mp3"
$scratch = "C:\Users\villa\.gemini\antigravity\brain\495b845d-baa3-4f7f-b5d0-106b616669b1\scratch"
$pltDir  = Join-Path $scratch "video_plates"
$rPltDir = Join-Path $scratch "reel_plates"
$outAudW = Join-Path $scratch "unified_audio_wide"
$outAudR = Join-Path $scratch "unified_audio_reel"
$clipW   = Join-Path $scratch "unified_clips_wide"
$clipR   = Join-Path $scratch "unified_clips_reel"
New-Item -ItemType Directory -Force -Path $outAudW, $outAudR, $clipW, $clipR | Out-Null

$utf8NoBom = New-Object System.Text.UTF8Encoding($false)

Write-Host "========================================================================" -ForegroundColor Magenta
Write-Host "  *siete - Generador de Voz Unica (Gemini 3.8 TTS / ElevenLabs) + MP4" -ForegroundColor Yellow
Write-Host "========================================================================" -ForegroundColor Magenta
Write-Host ""
Write-Host "Elige como generar la voz unica para AMBOS videos (16:9 y 9:16) al 100%:"
Write-Host "  [1] ElevenLabs API (Clonacion EXACTA de tu_voz_qr.mp3 - RECOMENDADA)" -ForegroundColor Green
Write-Host "      -> Clona el timbre LITERAL de tu_voz_qr.mp3 (requiere clave sk_...)."
Write-Host "  [2] Google Gemini API (gemini-3.8-flash-tts · Voice Design)" -ForegroundColor Cyan
Write-Host "      -> Crea UNA voz comercial alegre unica para todas las escenas"
Write-Host "         (requiere GEMINI_API_KEY de aistudio.google.com)."
Write-Host "  [3] Audios locales ya descargados (SIN API Key - Fish Audio / Web)" -ForegroundColor Yellow
Write-Host "      -> Usa los .mp3/.wav que guardes en demo\video-assets\mi_voz\"
Write-Host "         (seg1..seg7; ver LEEME_GUION_ESCENAS.txt)."
Write-Host ""
$choice = (Read-Host "Escribe 1, 2 o 3 y presiona Enter [1]").Trim()
if ([string]::IsNullOrWhiteSpace($choice)) { $choice = "1" }

$wideScripts = @(
  @{ idx=1; original=$false; text="¡Hola, Venezuela! ¡Se acabaron las colas eternas y el efectivo al surtir gasolina! ¡Llegó Asterisco Siete, el punto de venta inteligente que transforma las estaciones de servicio en todo el país!" },
  @{ idx=2; original=$false; text="¡Usarlo toma segundos! Tocas tu surtidor del cero uno al cero ocho, eliges tu combustible y marcas el monto exacto en bolívares con tasa BCV en vivo." },
  @{ idx=3; original=$true;  text="¿Y lo mejor? ¡Casa tu app móvil escaneando el QR del kiosco! En dos segundos sincronizas tu billetera, tu saldo y todos tus recibos en vivo." },
  @{ idx=4; original=$false; text="¡Pero faltaba reunirlo todo en un solo lugar! En el mismo kiosco o en tu celular juegas El Arrejuntao: ¡setenta y siete animalitos, triples y premios espectaculares de hasta sesenta mil a uno!" },
  @{ idx=5; original=$false; text="¡Todo en un solo ticket! Recarga Movistar, Digitel, SimpleTV, Inter o servicios básicos. Paga con tarjeta NFC, Pago Móvil C2P, Biopago, billetera o USDT, ¡con recibo impreso y digital al instante!" },
  @{ idx=6; original=$false; text="Para la estación: ¡cero dólares de inversión, instalación en cuarenta y ocho horas e ingreso pasivo mensual! Y para tu marca: ¡exclusividad total ante más de seiscientos sesenta mil conductores al mes!" },
  @{ idx=7; original=$false; text="¡Red de Kioscos y App Móvil Asterisco Siete! Combustible, entretenimiento y pagos... ¡todo, a un toque!" }
)

$reelScripts = @(
  @{ idx=1; original=$false; text="¡Hola, Venezuela! ¡Olvídate de las colas para pagar gasolina! ¡Llegó el Kiosco Punto de Venta Asterisco Siete!" },
  @{ idx=2; original=$true;  text="¿Y lo mejor? ¡Casa tu app móvil escaneando el QR del kiosco! En dos segundos sincronizas tu billetera, tu saldo y todos tus recibos en vivo." },
  @{ idx=3; original=$false; text="En el mismo ticket juegas El Arrejuntao ¡hasta sesenta mil a uno!, recargas teléfono o TV y pagas con tarjeta, Pago Móvil o billetera." },
  @{ idx=4; original=$false; text="¡Cero inversión para la estación y exclusividad ante seiscientos sesenta mil conductores al mes! ¡Asterisco Siete: todo, a un toque!" }
)

$audExt = ".wav"
$modeLabel = ""

if ($choice -eq "2") {
  $modeLabel = "Google Gemini 3.8 Flash TTS (Voz Unica)"
  $audExt = ".wav"

  $geminiKey = $env:GEMINI_API_KEY
  if ([string]::IsNullOrWhiteSpace($geminiKey)) {
    Write-Host ""
    Write-Host "Consigue tu clave gratis en: https://aistudio.google.com/apikey" -ForegroundColor DarkGray
    $geminiKey = (Read-Host "Pega tu GEMINI_API_KEY y presiona Enter").Trim()
  } else {
    Write-Host "`nUsando GEMINI_API_KEY detectada en las variables de entorno." -ForegroundColor Green
  }
  if ([string]::IsNullOrWhiteSpace($geminiKey)) {
    Write-Host "Cancelado: se requiere una GEMINI_API_KEY." -ForegroundColor Red
    exit 1
  }

  Write-Host ""
  Write-Host "Opcional: Si ya diseñaste una voz en https://aistudio.google.com/generate-speech" -ForegroundColor DarkGray
  Write-Host "pega su voice_id (ej. voice_abc123). Si no, presiona Enter para crearla ahora:" -ForegroundColor DarkGray
  $voiceId = (Read-Host "voice_id (dejar vacio para crear voz comercial alegre automaticamente)").Trim()

  if ([string]::IsNullOrWhiteSpace($voiceId)) {
    Write-Host "`n[1/4] Creando voz unica comercial alegre en Gemini 3.8 Flash TTS..." -ForegroundColor Cyan
    $createObj = @{
      store = $true
      voice = @{
        model         = "gemini-3.8-flash-tts"
        type          = "prompted"
        display_name  = "AsteriscoSiete Locutor TV Alegre"
        gender        = "male"
        language_code = "es-US"
        prompted      = @{
          input = "A cheerful, energetic, smiling Latin American male TV commercial announcer in his early 30s with a bright, warm, crystal-clear voice and enthusiastic, upbeat diction."
        }
      }
    }
    $tmpCreate = [System.IO.Path]::GetTempFileName()
    [System.IO.File]::WriteAllText($tmpCreate, ($createObj | ConvertTo-Json -Depth 6 -Compress), $utf8NoBom)
    $createRespRaw = & curl.exe -s -X POST "https://generativelanguage.googleapis.com/v1beta/voices" `
      -H "x-goog-api-key: $geminiKey" `
      -H "Content-Type: application/json" `
      --data-binary "@$tmpCreate"
    Remove-Item $tmpCreate -Force -ErrorAction SilentlyContinue

    $createResp = $createRespRaw | ConvertFrom-Json
    if (-not $createResp.id) {
      Write-Host "ERROR creando voz en Gemini API:" -ForegroundColor Red
      Write-Host $createRespRaw -ForegroundColor Red
      exit 1
    }
    $voiceId = $createResp.id
    Write-Host "  Voz creada y guardada en tu proyecto! voice_id = $voiceId" -ForegroundColor Green

    if ($createResp.sample_audio -and $createResp.sample_audio.data) {
      $prevPath = Join-Path $assets "voices\voz_unica_gemini_preview.wav"
      [System.IO.File]::WriteAllBytes($prevPath, [Convert]::FromBase64String($createResp.sample_audio.data))
      Write-Host "  Muestra guardada en: $prevPath" -ForegroundColor DarkGray
    }
  } else {
    Write-Host "`n[1/4] Usando tu voice_id de Gemini: $voiceId" -ForegroundColor Green
  }

  function Invoke-GeminiTts([string]$text, [string]$outFile) {
    $reqObj = @{
      model = "gemini-3.8-flash-tts"
      input = @(
        @{
          type    = "user_input"
          content = @(
            @{
              type        = "text"
              text        = $text
              annotations = @(
                @{
                  type  = "speech_metadata"
                  style = "joyful, upbeat, smiling, energetic TV commercial announcer, very clear and friendly"
                }
              )
            }
          )
        }
      )
      response_format = @{ type = "audio" }
      generation_config = @{
        speech_config = @(
          @{ voice = $voiceId }
        )
      }
    }
    $tmpReq = [System.IO.Path]::GetTempFileName()
    $tmpRes = [System.IO.Path]::GetTempFileName()
    [System.IO.File]::WriteAllText($tmpReq, ($reqObj | ConvertTo-Json -Depth 10 -Compress), $utf8NoBom)
    & curl.exe -s -X POST "https://generativelanguage.googleapis.com/v1beta/interactions" `
      -H "x-goog-api-key: $geminiKey" `
      -H "Content-Type: application/json" `
      --data-binary "@$tmpReq" `
      -o $tmpRes
    Remove-Item $tmpReq -Force -ErrorAction SilentlyContinue

    $rawRes = [System.IO.File]::ReadAllText($tmpRes, [System.Text.Encoding]::UTF8)
    Remove-Item $tmpRes -Force -ErrorAction SilentlyContinue
    $resObj = $rawRes | ConvertFrom-Json

    $b64 = $null
    if ($resObj.steps) {
      foreach ($st in $resObj.steps) {
        if ($st.type -eq "model_output" -and $st.content) {
          foreach ($part in $st.content) {
            if ($part.type -eq "audio" -and $part.data) { $b64 = $part.data }
          }
        }
      }
    }
    if (-not $b64 -and $resObj.outputs) {
      foreach ($part in $resObj.outputs) {
        if ($part.type -eq "audio" -and $part.data) { $b64 = $part.data }
      }
    }
    if (-not $b64) {
      Write-Host "ERROR sintetizando audio en Gemini API:" -ForegroundColor Red
      Write-Host ($rawRes.Substring(0, [Math]::Min(600, $rawRes.Length))) -ForegroundColor Red
      exit 1
    }
    [System.IO.File]::WriteAllBytes($outFile, [Convert]::FromBase64String($b64))
  }

  Write-Host "`n[2/4] Generando las 11 escenas con UNA sola voz Gemini 3.8 Flash TTS..." -ForegroundColor Cyan
  foreach ($sc in $wideScripts) {
    $wav = Join-Path $outAudW "seg$($sc.idx)$audExt"
    Invoke-GeminiTts $sc.text $wav
    Write-Host "  16:9 Escena $($sc.idx)/7 lista"
  }
  foreach ($sc in $reelScripts) {
    $wav = Join-Path $outAudR "r$($sc.idx)$audExt"
    Invoke-GeminiTts $sc.text $wav
    Write-Host "  9:16 Escena $($sc.idx)/4 lista"
  }

} elseif ($choice -eq "1") {
  $modeLabel = "ElevenLabs (Clonacion exacta de tu_voz_qr.mp3)"
  $audExt = ".mp3"

  $apiKey = $env:ELEVENLABS_API_KEY
  if ([string]::IsNullOrWhiteSpace($apiKey)) {
    Write-Host ""
    $apiKey = (Read-Host "Pega tu API Key de ElevenLabs (sk_...) y presiona Enter").Trim()
  }
  if ([string]::IsNullOrWhiteSpace($apiKey)) {
    Write-Host "Cancelado: se requiere una API Key de ElevenLabs (https://elevenlabs.io)." -ForegroundColor Red
    exit 1
  }

  Write-Host "`n[1/4] Clonando timbre exacto desde tu_voz_qr.mp3 en ElevenLabs..." -ForegroundColor Cyan
  $cloneJson = & curl.exe -s -X POST "https://api.elevenlabs.io/v1/voices/add" `
    -H "xi-api-key: $apiKey" `
    -F "name=AsteriscoSiete_Voz_QR" `
    -F "description=Voz alegre y energetica comercial de TV para AsteriscoSiete" `
    -F "files=@$sample"

  $cloneObj = $cloneJson | ConvertFrom-Json
  if (-not $cloneObj.voice_id) {
    Write-Host "Error clonando voz en ElevenLabs: $cloneJson" -ForegroundColor Red
    exit 1
  }
  $elVoiceId = $cloneObj.voice_id
  Write-Host "  Voz clonada exitosamente! voice_id = $elVoiceId" -ForegroundColor Green

  function Invoke-ElevenTts([string]$text, [string]$outFile) {
    $bodyObj = @{
      text = $text
      model_id = "eleven_multilingual_v2"
      voice_settings = @{
        stability = 0.42
        similarity_boost = 0.88
        style = 0.45
        use_speaker_boost = $true
      }
    }
    $tmpJson = [System.IO.Path]::GetTempFileName()
    [System.IO.File]::WriteAllText($tmpJson, ($bodyObj | ConvertTo-Json -Depth 4 -Compress), $utf8NoBom)
    & curl.exe -s -X POST "https://api.elevenlabs.io/v1/text-to-speech/$elVoiceId" `
      -H "xi-api-key: $apiKey" `
      -H "Content-Type: application/json" `
      -H "Accept: audio/mpeg" `
      --data-binary "@$tmpJson" `
      -o $outFile
    Remove-Item $tmpJson -Force -ErrorAction SilentlyContinue
  }

  Write-Host "`n[2/4] Generando narracion con tu voz clonada (7 escenas 16:9 + 4 escenas 9:16)..." -ForegroundColor Cyan
  foreach ($sc in $wideScripts) {
    $mp3 = Join-Path $outAudW "seg$($sc.idx)$audExt"
    if ($sc.original) { Copy-Item $sample $mp3 -Force }
    else { Invoke-ElevenTts $sc.text $mp3 }
    Write-Host "  16:9 Escena $($sc.idx)/7 lista"
  }
  foreach ($sc in $reelScripts) {
    $mp3 = Join-Path $outAudR "r$($sc.idx)$audExt"
    if ($sc.original) { Copy-Item $sample $mp3 -Force }
    else { Invoke-ElevenTts $sc.text $mp3 }
    Write-Host "  9:16 Escena $($sc.idx)/4 lista"
  }
} elseif ($choice -eq "3") {
  $modeLabel = "Audios locales (demo\video-assets\mi_voz\)"
  $localDir  = Join-Path $assets "mi_voz"
  $audExt    = ".mp3"
  Write-Host "`n[1/4] Leyendo audios clonados desde: $localDir" -ForegroundColor Cyan

  function Find-LocalAudio([string]$baseName) {
    $num = $baseName -replace '[^0-9]', ''
    $prefixes = @($baseName)
    if ($baseName.StartsWith("seg") -and $num) { $prefixes += @($num, "escena$num", "escena_$num", "0$num") }
    foreach ($p in $prefixes) {
      foreach ($ext in @(".mp3", ".wav", ".m4a", ".ogg")) {
        $cand = Join-Path $localDir "$p$ext"
        if (Test-Path $cand) { return $cand }
      }
    }
    return $null
  }

  $missing = @()
  foreach ($sc in $wideScripts) {
    $dst = Join-Path $outAudW "seg$($sc.idx).mp3"
    $src = Find-LocalAudio "seg$($sc.idx)"
    if ($src) {
      & $ffmpeg -y -loglevel error -i $src -ar 48000 -ac 2 -b:a 192k $dst
      Write-Host "  16:9 Escena $($sc.idx) cargada desde $(Split-Path $src -Leaf)" -ForegroundColor Green
    } elseif ($sc.original) {
      Copy-Item $sample $dst -Force
      Write-Host "  16:9 Escena $($sc.idx) usando tu_voz_qr.mp3 original" -ForegroundColor Green
    } else {
      $missing += "seg$($sc.idx).mp3"
    }
  }
  if ($missing.Count -gt 0) {
    Write-Host "`nFaltan estos audios en $localDir :" -ForegroundColor Red
    Write-Host ("  " + ($missing -join ", ")) -ForegroundColor Yellow
    Write-Host "Consulta los textos exactos en: $(Join-Path $localDir 'LEEME_GUION_ESCENAS.txt')" -ForegroundColor Cyan
    exit 1
  }

  $reelFallback = @{ 1="seg1"; 2=$null; 3="seg4"; 4="seg6" }
  foreach ($sc in $reelScripts) {
    $dst = Join-Path $outAudR "r$($sc.idx).mp3"
    $src = Find-LocalAudio "r$($sc.idx)"
    if ($src) {
      & $ffmpeg -y -loglevel error -i $src -ar 48000 -ac 2 -b:a 192k $dst
      Write-Host "  9:16 Escena $($sc.idx) cargada desde $(Split-Path $src -Leaf)" -ForegroundColor Green
    } elseif ($sc.original) {
      Copy-Item $sample $dst -Force
      Write-Host "  9:16 Escena $($sc.idx) usando tu_voz_qr.mp3 original" -ForegroundColor Green
    } else {
      $fb = Join-Path $outAudW "$($reelFallback[$sc.idx]).mp3"
      Copy-Item $fb $dst -Force
      Write-Host "  9:16 Escena $($sc.idx) reutilizando $($reelFallback[$sc.idx]).mp3" -ForegroundColor DarkGray
    }
  }
} else {
  Write-Host "Opcion invalida. Ejecuta de nuevo y elige 1, 2 o 3." -ForegroundColor Red
  exit 1
}

# Helper musica alegre 128 BPM
function Get-MusicExpr([string]$durStr, [string]$fadeOutStart) {
  $beat = "0.46875"; $eighth = "0.234375"
  $expr = "0.26*exp(-22*mod(t,${beat}))*sin(2*PI*(55+90*exp(-26*mod(t,${beat})))*mod(t,${beat}))" +
          "+0.16*exp(-7*mod(t,${eighth}))*sin(2*PI*(if(lt(mod(t,7.5),1.875),174.61,if(lt(mod(t,7.5),3.75),130.81,if(lt(mod(t,7.5),5.625),146.83,116.54))))*t)" +
          "+0.10*exp(-9*mod(t+${eighth}/2,${beat}))*(sin(2*PI*349.23*t)+0.75*sin(2*PI*440.00*t)+0.65*sin(2*PI*523.25*t))"
  return "aevalsrc='${expr}':s=48000:d=${durStr},aformat=channel_layouts=stereo,lowpass=f=2600,volume=0.11,afade=t=in:st=0:d=0.45,afade=t=out:st=${fadeOutStart}:d=1.4[bgm]"
}

# 3. Renderizar Video 16:9
Write-Host "`n[3/4] Renderizando Video Completo 16:9 con 100% voz unica..." -ForegroundColor Cyan
$fps = 30; $fadeDur = 0.28
$wScenes = @(
  @{ idx=1; type="overlay"; bg="scene1.jpg"; plate="plate1.png"; motion="zoom_in";   pad=0.35 },
  @{ idx=2; type="overlay"; bg="scene2.jpg"; plate="plate2.png"; motion="pan_right"; pad=0.32 },
  @{ idx=3; type="overlay"; bg="scene3.jpg"; plate="plate3.png"; motion="zoom_in";   pad=0.35 },
  @{ idx=4; type="full";    bg="";           plate="plate4.png"; motion="gentle";    pad=0.35 },
  @{ idx=5; type="overlay"; bg="scene4.jpg"; plate="plate5.png"; motion="pan_left";  pad=0.32 },
  @{ idx=6; type="overlay"; bg="scene5.jpg"; plate="plate6.png"; motion="zoom_in";   pad=0.35 },
  @{ idx=7; type="full";    bg="";           plate="plate7.png"; motion="gentle";    pad=1.55 }
)
$wDurs = @(); $wClips = @()
foreach ($sc in $wScenes) {
  $aud = Join-Path $outAudW "seg$($sc.idx)$audExt"
  $ad  = [double]::Parse((& $ffprobe -v error -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 $aud).Trim(), [System.Globalization.CultureInfo]::InvariantCulture)
  $td  = [math]::Round(0.14 + $ad + $sc.pad, 2)
  $fr  = [int][math]::Round($td * $fps)
  $ds  = $td.ToString("0.00", [System.Globalization.CultureInfo]::InvariantCulture)
  $oc  = Join-Path $clipW "c$($sc.idx).mp4"
  $wDurs += $td; $wClips += $oc
  $pl = Join-Path $pltDir $sc.plate
  if ($sc.type -eq "overlay") {
    $bg = Join-Path $assets $sc.bg
    $zp = if ($sc.motion -eq "zoom_in") { "scale=2400:-2,zoompan=z='min(zoom+0.0005,1.14)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${fr}:s=1920x1080:fps=${fps}" }
          elseif ($sc.motion -eq "pan_right") { "scale=2400:-2,zoompan=z='1.10':x='(iw-iw/zoom)*on/${fr}':y='ih/2-(ih/zoom/2)':d=${fr}:s=1920x1080:fps=${fps}" }
          else { "scale=2400:-2,zoompan=z='1.10':x='(iw-iw/zoom)*(1-on/${fr})':y='ih/2-(ih/zoom/2)':d=${fr}:s=1920x1080:fps=${fps}" }
    $fc = "[0:v]${zp},format=rgba[bg];[1:v]format=rgba,fade=t=in:st=0.08:d=0.30:alpha=1[ov];[bg][ov]overlay=0:0:shortest=1,format=yuv420p[v];[2:a]adelay=140|140,apad=whole_dur=${ds},aformat=sample_rates=48000:channel_layouts=stereo[a]"
    & $ffmpeg -y -loglevel error -i $bg -loop 1 -t $ds -i $pl -i $aud -filter_complex $fc -map "[v]" -map "[a]" -c:v libx264 -preset fast -crf 19 -pix_fmt yuv420p -c:a aac -b:a 192k -t $ds $oc
  } else {
    $zp = "scale=2160:-2,zoompan=z='min(zoom+0.00024,1.06)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${fr}:s=1920x1080:fps=${fps},format=yuv420p"
    $fc = "[0:v]${zp}[v];[1:a]adelay=140|140,apad=whole_dur=${ds},aformat=sample_rates=48000:channel_layouts=stereo[a]"
    & $ffmpeg -y -loglevel error -i $pl -i $aud -filter_complex $fc -map "[v]" -map "[a]" -c:v libx264 -preset fast -crf 19 -pix_fmt yuv420p -c:a aac -b:a 192k -t $ds $oc
  }
}

$fDur = 0.0; foreach ($d in $wDurs) { $fDur += $d }; $fDur = [math]::Round($fDur - (6 * $fadeDur), 2)
$fStr = $fDur.ToString("0.00", [System.Globalization.CultureInfo]::InvariantCulture)
$foS  = [math]::Round($fDur - 1.5, 2).ToString("0.00", [System.Globalization.CultureInfo]::InvariantCulture)
$inW = @(); for ($i = 0; $i -lt 7; $i++) { $inW += "-i"; $inW += $wClips[$i] }
$vc = @(); $ac = @(); $off = $wDurs[0] - $fadeDur; $pv = "[0:v]"; $pa = "[0:a]"
for ($i = 1; $i -lt 7; $i++) {
  $os = ([math]::Round($off, 3)).ToString("0.000", [System.Globalization.CultureInfo]::InvariantCulture)
  $ov = if ($i -eq 6) { "[vmain]" } else { "[vx$i]" }; $oa = if ($i -eq 6) { "[amain]" } else { "[ax$i]" }
  $vc += "${pv}[${i}:v]xfade=transition=smoothleft:duration=0.28:offset=${os}${ov}"
  $ac += "${pa}[${i}:a]acrossfade=d=0.28:c1=tri:c2=tri${oa}"
  $pv = $ov; $pa = $oa; $off += ($wDurs[$i] - $fadeDur)
}
$bgmW = Get-MusicExpr $fStr $foS
$mgW  = ($vc -join ";") + ";" + ($ac -join ";") + ";" + $bgmW + ";[amain]volume=1.12[vo];[vo][bgm]amix=inputs=2:duration=first:dropout_transition=2,alimiter=limit=0.95[afinal]"
$outW = Join-Path $root "docs\Video_Explicativo_AsteriscoSiete.mp4"
$argW = @("-y","-loglevel","error") + $inW + @("-filter_complex",$mgW,"-map","[vmain]","-map","[afinal]","-c:v","libx264","-preset","medium","-crf","20","-pix_fmt","yuv420p","-c:a","aac","-b:a","192k","-movflags","+faststart",$outW)
& $ffmpeg @argW
Write-Host "  LISTO 16:9 -> $outW" -ForegroundColor Green

# 4. Renderizar Video 9:16
Write-Host "`n[4/4] Renderizando Video Vertical 9:16 WhatsApp/Reels con 100% voz unica..." -ForegroundColor Cyan
$rFade = 0.25; $rScenes = @(@{idx=1;bg="scene1.jpg";pad=0.28},@{idx=2;bg="scene3.jpg";pad=0.28},@{idx=3;bg="scene4.jpg";pad=0.28},@{idx=4;bg="scene5.jpg";pad=1.10})
$rDurs = @(); $rClips = @()
foreach ($sc in $rScenes) {
  $aud = Join-Path $outAudR "r$($sc.idx)$audExt"
  $ad  = [double]::Parse((& $ffprobe -v error -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 $aud).Trim(), [System.Globalization.CultureInfo]::InvariantCulture)
  $td  = [math]::Round(0.12 + $ad + $sc.pad, 2)
  $fr  = [int][math]::Round($td * $fps)
  $ds  = $td.ToString("0.00", [System.Globalization.CultureInfo]::InvariantCulture)
  $oc  = Join-Path $clipR "rc$($sc.idx).mp4"
  $rDurs += $td; $rClips += $oc
  $bg = Join-Path $assets $sc.bg; $pl = Join-Path $rPltDir "vplate$($sc.idx).png"
  $zp = "scale=-2:2160,crop=1215:2160:(iw-1215)/2:0,zoompan=z='min(zoom+0.00058,1.12)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${fr}:s=1080x1920:fps=${fps},format=rgba"
  $fc = "[0:v]${zp}[bg];[1:v]format=rgba,fade=t=in:st=0.08:d=0.25:alpha=1[ov];[bg][ov]overlay=0:0:shortest=1,format=yuv420p[v];[2:a]adelay=120|120,apad=whole_dur=${ds},aformat=sample_rates=48000:channel_layouts=stereo[a]"
  & $ffmpeg -y -loglevel error -i $bg -loop 1 -t $ds -i $pl -i $aud -filter_complex $fc -map "[v]" -map "[a]" -c:v libx264 -preset fast -crf 20 -pix_fmt yuv420p -c:a aac -b:a 192k -t $ds $oc
}
$rfDur = 0.0; foreach ($d in $rDurs) { $rfDur += $d }; $rfDur = [math]::Round($rfDur - (3 * $rFade), 2)
$rfStr = $rfDur.ToString("0.00", [System.Globalization.CultureInfo]::InvariantCulture)
$rfoS  = [math]::Round($rfDur - 1.2, 2).ToString("0.00", [System.Globalization.CultureInfo]::InvariantCulture)
$inR = @(); for ($i = 0; $i -lt 4; $i++) { $inR += "-i"; $inR += $rClips[$i] }
$rvc = @(); $rac = @(); $off = $rDurs[0] - $rFade; $pv = "[0:v]"; $pa = "[0:a]"
for ($i = 1; $i -lt 4; $i++) {
  $os = ([math]::Round($off, 3)).ToString("0.000", [System.Globalization.CultureInfo]::InvariantCulture)
  $ov = if ($i -eq 3) { "[vmain]" } else { "[vx$i]" }; $oa = if ($i -eq 3) { "[amain]" } else { "[ax$i]" }
  $rvc += "${pv}[${i}:v]xfade=transition=smoothleft:duration=0.25:offset=${os}${ov}"
  $rac += "${pa}[${i}:a]acrossfade=d=0.25:c1=tri:c2=tri${oa}"
  $pv = $ov; $pa = $oa; $off += ($rDurs[$i] - $rFade)
}
$bgmR = Get-MusicExpr $rfStr $rfoS
$mgR  = ($rvc -join ";") + ";" + ($rac -join ";") + ";" + $bgmR + ";[amain]volume=1.12[vo];[vo][bgm]amix=inputs=2:duration=first:dropout_transition=2,alimiter=limit=0.95[afinal]"
$outR = Join-Path $root "docs\Video_Reels_WhatsApp_AsteriscoSiete.mp4"
$argR = @("-y","-loglevel","error") + $inR + @("-filter_complex",$mgR,"-map","[vmain]","-map","[afinal]","-c:v","libx264","-preset","medium","-crf","21","-pix_fmt","yuv420p","-c:a","aac","-b:a","192k","-movflags","+faststart",$outR)
& $ffmpeg @argR
Write-Host "  LISTO 9:16 -> $outR" -ForegroundColor Green

# Actualizar etiqueta en la pagina del reproductor HTML
$htmlPage = Join-Path $root "docs\Video_Explicativo_AsteriscoSiete.html"
if (Test-Path $htmlPage) {
  $htmlTxt = [System.IO.File]::ReadAllText($htmlPage, [System.Text.Encoding]::UTF8)
  $htmlTxt = $htmlTxt.Replace("Escena 03 con TU VOZ REAL", "100% TU VOZ UNICA")
  [System.IO.File]::WriteAllText($htmlPage, $htmlTxt, $utf8NoBom)
}

Write-Host "`nCOMPLETADO con $modeLabel!" -ForegroundColor Yellow
Write-Host "Recarga http://localhost:3077/docs/Video_Explicativo_AsteriscoSiete.html con Ctrl+F5 para escuchar ambos videos nuevos." -ForegroundColor Cyan
