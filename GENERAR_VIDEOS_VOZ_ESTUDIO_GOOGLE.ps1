param(
  [string]$Voice = "Puck",
  [string]$ApiKey = ""
)

$ErrorActionPreference = "Stop"
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

$root    = $PSScriptRoot
$ffmpeg  = if (Get-Command ffmpeg -ErrorAction SilentlyContinue) { (Get-Command ffmpeg).Source } else { "C:\Users\villa\AppData\Local\Microsoft\WinGet\Links\ffmpeg.exe" }
$ffprobe = if (Get-Command ffprobe -ErrorAction SilentlyContinue) { (Get-Command ffprobe).Source } else { "C:\Users\villa\AppData\Local\Microsoft\WinGet\Links\ffprobe.exe" }

if (-not (Test-Path $ffmpeg)) {
  Write-Host "ERROR: No se encontro ffmpeg.exe." -ForegroundColor Red
  exit 1
}

$assets   = Join-Path $root "demo\video-assets"
$guionFile= Join-Path $assets "guion_estudio.json"
$scratch  = "C:\Users\villa\.gemini\antigravity\brain\495b845d-baa3-4f7f-b5d0-106b616669b1\scratch"
$pltDir   = Join-Path $scratch "video_plates"
$rPltDir  = Join-Path $scratch "reel_plates"
$outAudW  = Join-Path $scratch "google_studio_wide"
$outAudR  = Join-Path $scratch "google_studio_reel"
$clipW    = Join-Path $scratch "google_clips_wide"
$clipR    = Join-Path $scratch "google_clips_reel"
New-Item -ItemType Directory -Force -Path $outAudW, $outAudR, $clipW, $clipR | Out-Null

$utf8NoBom = New-Object System.Text.UTF8Encoding($false)
$guion = [System.IO.File]::ReadAllText($guionFile, [System.Text.Encoding]::UTF8) | ConvertFrom-Json

Write-Host "========================================================================" -ForegroundColor Magenta
Write-Host "  *siete - Generador Voz Estudio Google (Gemini 3.8 Flash TTS · $Voice)" -ForegroundColor Yellow
Write-Host "========================================================================" -ForegroundColor Magenta
Write-Host "Calidad 100% estudio cristalino (cero opaco, cero telefono, cero gritos)"
Write-Host ""

if ([string]::IsNullOrWhiteSpace($ApiKey)) { $ApiKey = $env:GEMINI_API_KEY }
if ([string]::IsNullOrWhiteSpace($ApiKey)) {
  Write-Host "Copia tu API Key en: https://aistudio.google.com/api-keys" -ForegroundColor Cyan
  $ApiKey = (Read-Host "Pega tu GEMINI_API_KEY y presiona Enter").Trim()
}
if ([string]::IsNullOrWhiteSpace($ApiKey)) {
  Write-Host "Cancelado: se requiere GEMINI_API_KEY." -ForegroundColor Red
  exit 1
}

function Invoke-GeminiStudioTts([string]$text, [string]$outWav) {
  if ((Test-Path $outWav) -and ((Get-Item $outWav).Length -gt 10000)) {
    Write-Host "  (ya existente, reutilizando sin gastar cuota)" -ForegroundColor DarkGray
    return
  }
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
                style = $guion.style
              }
            )
          }
        )
      }
    )
    response_format = @{ type = "audio" }
    generation_config = @{
      speech_config = @(
        @{ voice = $Voice }
      )
    }
  }
  $reqJson = $reqObj | ConvertTo-Json -Depth 10 -Compress

  for ($attempt = 1; $attempt -le 6; $attempt++) {
    $tmpReq = [System.IO.Path]::GetTempFileName()
    $tmpRes = [System.IO.Path]::GetTempFileName()
    [System.IO.File]::WriteAllText($tmpReq, $reqJson, $utf8NoBom)

    & curl.exe -s -X POST "https://generativelanguage.googleapis.com/v1beta/interactions" `
      -H "x-goog-api-key: $ApiKey" `
      -H "Content-Type: application/json" `
      --data-binary "@$tmpReq" `
      -o $tmpRes
    Remove-Item $tmpReq -Force -ErrorAction SilentlyContinue

    $rawRes = [System.IO.File]::ReadAllText($tmpRes, [System.Text.Encoding]::UTF8)
    Remove-Item $tmpRes -Force -ErrorAction SilentlyContinue
    $resObj = $rawRes | ConvertFrom-Json

    if ($resObj.error -and ($resObj.error.code -eq "too_many_requests" -or $rawRes -match "Rate limit")) {
      Write-Host "  Pausa automatica de 25s por limite Free Tier de Google (reintento $attempt/6)..." -ForegroundColor Yellow
      Start-Sleep -Seconds 25
      continue
    }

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
    if ($b64) {
      $rawWav = "$outWav.raw.wav"
      [System.IO.File]::WriteAllBytes($rawWav, [Convert]::FromBase64String($b64))
      & $ffmpeg -y -loglevel error -i $rawWav -af "loudnorm=I=-16:TP=-1.5:LRA=11" -ar 48000 -ac 2 $outWav
      Remove-Item $rawWav -Force -ErrorAction SilentlyContinue
      return
    }

    Write-Host "ERROR de Gemini API:" -ForegroundColor Red
    Write-Host ($rawRes.Substring(0, [Math]::Min(700, $rawRes.Length))) -ForegroundColor Red
    exit 1
  }
  Write-Host "ERROR: Se agoto el numero de reintentos por limite de cuota." -ForegroundColor Red
  exit 1
}

Write-Host "[1/4] Generando las escenas faltantes en calidad estudio WAV con Google Gemini 3.8 ($Voice)..." -ForegroundColor Cyan
foreach ($sc in $guion.wide) {
  $wav = Join-Path $outAudW "seg$($sc.idx).wav"
  Invoke-GeminiStudioTts $sc.text $wav
  Write-Host "  OK 16:9 Escena $($sc.idx)/7 lista (estudio cristalino)" -ForegroundColor Green
}
foreach ($sc in $guion.reel) {
  $wav = Join-Path $outAudR "r$($sc.idx).wav"
  if ($sc.idx -eq 2 -and (Test-Path (Join-Path $outAudW "seg3.wav"))) {
    Copy-Item (Join-Path $outAudW "seg3.wav") $wav -Force
    Write-Host "  OK 9:16 Escena 2/4 reutilizando Escena 3 QR (estudio cristalino)" -ForegroundColor Green
  } else {
    Invoke-GeminiStudioTts $sc.text $wav
    Write-Host "  OK 9:16 Escena $($sc.idx)/4 lista (estudio cristalino)" -ForegroundColor Green
  }
}

function Get-MusicExpr([string]$durStr, [string]$fadeOutStart) {
  $beat = "0.46875"; $eighth = "0.234375"
  $expr = "0.26*exp(-22*mod(t,${beat}))*sin(2*PI*(55+90*exp(-26*mod(t,${beat})))*mod(t,${beat}))" +
          "+0.16*exp(-7*mod(t,${eighth}))*sin(2*PI*(if(lt(mod(t,7.5),1.875),174.61,if(lt(mod(t,7.5),3.75),130.81,if(lt(mod(t,7.5),5.625),146.83,116.54))))*t)" +
          "+0.10*exp(-9*mod(t+${eighth}/2,${beat}))*(sin(2*PI*349.23*t)+0.75*sin(2*PI*440.00*t)+0.65*sin(2*PI*523.25*t))"
  return "aevalsrc='${expr}':s=48000:d=${durStr},aformat=channel_layouts=stereo,adelay=0|7,lowpass=f=2800,volume=0.11,afade=t=in:st=0:d=0.45,afade=t=out:st=${fadeOutStart}:d=1.4[bgm]"
}

function Fmt-MmSs([double]$sec) {
  $s = [int][math]::Floor($sec)
  return ("{0}:{1:D2}" -f [int][math]::Floor($s / 60), ($s % 60))
}

Write-Host "`n[2/4] Renderizando Video Completo 16:9 (100% Voz Estudio Google)..." -ForegroundColor Cyan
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
$wDurs = @(); $wClips = @(); $wStarts = @(0.0)
foreach ($sc in $wScenes) {
  $aud = Join-Path $outAudW "seg$($sc.idx).wav"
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
  $wStarts += [math]::Round($off, 1)
  $os = ([math]::Round($off, 3)).ToString("0.000", [System.Globalization.CultureInfo]::InvariantCulture)
  $ov = if ($i -eq 6) { "[vmain]" } else { "[vx$i]" }; $oa = if ($i -eq 6) { "[amain]" } else { "[ax$i]" }
  $vc += "${pv}[${i}:v]xfade=transition=smoothleft:duration=0.28:offset=${os}${ov}"
  $ac += "${pa}[${i}:a]acrossfade=d=0.28:c1=tri:c2=tri${oa}"
  $pv = $ov; $pa = $oa; $off += ($wDurs[$i] - $fadeDur)
}
$bgmW = Get-MusicExpr $fStr $foS
$stereoMaster = "[amain]highpass=f=75,equalizer=f=11000:t=q:w=0.9:g=1.8,asplit=3[vdry][vl][vr];[vl]pan=mono|c0=c0,highpass=f=350,lowpass=f=7500,adelay=17,aecho=0.8:0.85:23:0.12[ambL];[vr]pan=mono|c0=c1,highpass=f=350,lowpass=f=7500,adelay=24,aecho=0.8:0.85:31:0.12[ambR];[ambL][ambR]amerge=inputs=2,aformat=channel_layouts=stereo,volume=0.11[vamb];[vdry][vamb]amix=inputs=2:duration=first:dropout_transition=2,volume=2.1[vo]"
$mgW  = ($vc -join ";") + ";" + ($ac -join ";") + ";" + $bgmW + ";" + $stereoMaster + ";[vo][bgm]amix=inputs=2:duration=first:dropout_transition=2,volume=1.8,alimiter=limit=0.95[afinal]"
$outW = Join-Path $root "docs\Video_Explicativo_AsteriscoSiete.mp4"
$argW = @("-y","-loglevel","error") + $inW + @("-filter_complex",$mgW,"-map","[vmain]","-map","[afinal]","-c:v","libx264","-preset","medium","-crf","20","-pix_fmt","yuv420p","-c:a","aac","-b:a","192k","-movflags","+faststart",$outW)
& $ffmpeg @argW
Write-Host "  LISTO 16:9 ($(Fmt-MmSs $fDur)) -> $outW" -ForegroundColor Green

Write-Host "`n[3/4] Renderizando Video Vertical 9:16 WhatsApp/Reels..." -ForegroundColor Cyan
$rFade = 0.25; $rScenes = @(@{idx=1;bg="scene1.jpg";pad=0.28},@{idx=2;bg="scene3.jpg";pad=0.28},@{idx=3;bg="scene4.jpg";pad=0.28},@{idx=4;bg="scene5.jpg";pad=1.10})
$rDurs = @(); $rClips = @()
foreach ($sc in $rScenes) {
  $aud = Join-Path $outAudR "r$($sc.idx).wav"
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
$mgR  = ($rvc -join ";") + ";" + ($rac -join ";") + ";" + $bgmR + ";" + $stereoMaster + ";[vo][bgm]amix=inputs=2:duration=first:dropout_transition=2,volume=1.8,alimiter=limit=0.95[afinal]"
$outR = Join-Path $root "docs\Video_Reels_WhatsApp_AsteriscoSiete.mp4"
$argR = @("-y","-loglevel","error") + $inR + @("-filter_complex",$mgR,"-map","[vmain]","-map","[afinal]","-c:v","libx264","-preset","medium","-crf","21","-pix_fmt","yuv420p","-c:a","aac","-b:a","192k","-movflags","+faststart",$outR)
& $ffmpeg @argR
Write-Host "  LISTO 9:16 ($(Fmt-MmSs $rfDur)) -> $outR" -ForegroundColor Green

Write-Host "`n[4/4] Actualizando reproductor HTML y subiendo a GitHub..." -ForegroundColor Cyan
$htmlPage = Join-Path $root "docs\Video_Explicativo_AsteriscoSiete.html"
if (Test-Path $htmlPage) {
  $dot = [string][char]0x00B7
  $h = [System.IO.File]::ReadAllText($htmlPage, [System.Text.Encoding]::UTF8)
  $h = $h -replace '\?v=[a-zA-Z0-9_]+', '?v=google_stereo9'
  $h = $h -replace '16:9 Completo \([0-9]+:[0-9]{2}\)', ("16:9 Completo (" + (Fmt-MmSs $fDur) + ")")
  $h = $h -replace '9:16 WhatsApp \([0-9]+:[0-9]{2}\)', ("9:16 WhatsApp (" + (Fmt-MmSs $rfDur) + ")")
  $h = $h -replace '100% (VOZ OFICIAL|VOZ ESTUDIO GOOGLE|ESTEREO ESTUDIO GOOGLE) \([^)]+\)', "100% ESTEREO ESTUDIO GOOGLE ($Voice $dot Gemini 3.8 TTS)"
  $chapRegex = [regex]'data-t="[0-9.]+"([^>]*>\s*<div[^>]*>)([0-9]{2}) ' + [regex]::Escape($dot) + ' [0-9]+:[0-9]{2}'
  $idxMap = @{ "01"=0; "02"=1; "03"=2; "04"=3; "05"=4; "06"=5; "07"=6 }
  $h = $chapRegex.Replace($h, {
    param($m)
    $k = $m.Groups[2].Value
    $t = $wStarts[$idxMap[$k]]
    $tStr = $t.ToString("0.0", [System.Globalization.CultureInfo]::InvariantCulture)
    $mmss = Fmt-MmSs $t
    return "data-t=`"$tStr`"$($m.Groups[1].Value)$k $dot $mmss"
  })
  [System.IO.File]::WriteAllText($htmlPage, $h, $utf8NoBom)
}

if (Get-Command git -ErrorAction SilentlyContinue) {
  Push-Location $root
  $ErrorActionPreference = "Continue"
  & git add docs/Video_Explicativo_AsteriscoSiete.mp4 docs/Video_Reels_WhatsApp_AsteriscoSiete.mp4 docs/Video_Explicativo_AsteriscoSiete.html demo/video-assets/guion_estudio.json GENERAR_VIDEOS_VOZ_ESTUDIO_GOOGLE.ps1
  & git commit -m "audio: videos 16:9 y 9:16 con voz estudio cristalina Google Gemini 3.8 TTS ($Voice)"
  & git push
  Pop-Location
}

Write-Host "`n========================================================================" -ForegroundColor Green
Write-Host "  LISTO! AMBOS VIDEOS EN ESTEREO ESTUDIO GOOGLE ($Voice) SUBIDOS!" -ForegroundColor Yellow
Write-Host "  PASO FINAL: En tu consola DigitalOcean ejecuta el comando git pull" -ForegroundColor Cyan
Write-Host "========================================================================" -ForegroundColor Green
Start-Process $outW
