$ErrorActionPreference = "Stop"
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

$root    = $PSScriptRoot
$ffmpeg  = if (Get-Command ffmpeg -ErrorAction SilentlyContinue) { (Get-Command ffmpeg).Source } else { "C:\Users\villa\AppData\Local\Microsoft\WinGet\Links\ffmpeg.exe" }
$ffprobe = if (Get-Command ffprobe -ErrorAction SilentlyContinue) { (Get-Command ffprobe).Source } else { "C:\Users\villa\AppData\Local\Microsoft\WinGet\Links\ffprobe.exe" }

if (-not (Test-Path $ffmpeg)) {
  Write-Host "ERROR: No se encontro ffmpeg.exe en el sistema." -ForegroundColor Red
  exit 1
}

$assets   = Join-Path $root "demo\video-assets"
$sample   = Join-Path $assets "voices\tu_voz_qr.mp3"
$miVozDir = Join-Path $assets "mi_voz"
$dlDir    = "C:\Users\villa\.gemini\antigravity\brain\495b845d-baa3-4f7f-b5d0-106b616669b1\browser_sandbox\downloads"
$scratch  = "C:\Users\villa\.gemini\antigravity\brain\495b845d-baa3-4f7f-b5d0-106b616669b1\scratch"
$pltDir   = Join-Path $scratch "video_plates"
$rPltDir  = Join-Path $scratch "reel_plates"
$outAudW  = Join-Path $scratch "oficial_audio_wide"
$outAudR  = Join-Path $scratch "oficial_audio_reel"
$clipW    = Join-Path $scratch "oficial_clips_wide"
$clipR    = Join-Path $scratch "oficial_clips_reel"
New-Item -ItemType Directory -Force -Path $miVozDir, $outAudW, $outAudR, $clipW, $clipR | Out-Null

$utf8NoBom = New-Object System.Text.UTF8Encoding($false)

Write-Host "========================================================================" -ForegroundColor Magenta
Write-Host "  *siete - Ensamblador Automatico 100% VOZ OFICIAL (Locutor Venezolano)" -ForegroundColor Yellow
Write-Host "========================================================================" -ForegroundColor Magenta
Write-Host ""

# 1. Mapear los 9 audios descargados desde Fish Audio + tu_voz_qr.mp3 original
$fileMap = @{
  "seg1" = "Locutor-Din_mico-Venezolano-2026-12-12-13-23-_Hola_-Venezuela_-_Se-acabaron-las-colas-eternas.mp3"
  "seg2" = "Locutor-Din_mico-Venezolano-2026-12-12-13-23-_Usarlo-toma-segundos_-Tocas-tu-surtidor-del-cer.mp3"
  "seg4" = "Locutor-Din_mico-Venezolano-2026-12-12-13-23-_Pero-faltaba-reunirlo-todo-en-un-solo-lugar_-En.mp3"
  "seg5" = "Locutor-Din_mico-Venezolano-2026-12-12-13-23-_Todo-en-un-solo-ticket_-Recarga-Movistar_-Digit.mp3"
  "seg6" = "Locutor-Din_mico-Venezolano-2026-12-12-13-24-Para-la-estaci_n-_cero-d_lares-de-inversi_n_-ins.mp3"
  "seg7" = "Locutor-Din_mico-Venezolano-2026-12-12-13-24-_Red-de-Kioscos-y-App-M_vil-Asterisco-Siete_-Com.mp3"
  "r1"   = "Locutor-Din_mico-Venezolano-2026-12-12-13-25-_Hola_-Venezuela_-_Olv_date-de-las-colas-para-pa.mp3"
  "r3"   = "Locutor-Din_mico-Venezolano-2026-12-12-13-25-En-el-mismo-ticket-juegas-El-Arrejuntao-_hasta-s.mp3"
  "r4"   = "Locutor-Din_mico-Venezolano-2026-12-12-13-25-_Cero-inversi_n-para-la-estaci_n-y-exclusividad.mp3"
}

Write-Host "[1/4] Preparando y normalizando volumen de los 11 audios con tu voz oficial..." -ForegroundColor Cyan

function Prep-Audio([string]$key, [string]$targetOut) {
  $localSave = Join-Path $miVozDir "$key.mp3"
  if ($key -eq "seg3" -or $key -eq "r2") {
    $src = $sample
  } else {
    $dlCand = Join-Path $dlDir $fileMap[$key]
    if (Test-Path $dlCand) {
      Copy-Item $dlCand $localSave -Force
      $src = $localSave
    } elseif (Test-Path $localSave) {
      $src = $localSave
    } else {
      Write-Host "ERROR: No se encontro audio para $key ($dlCand)" -ForegroundColor Red
      exit 1
    }
  }
  # Normalizar nivel de voz broadcast (-16 LUFS) para igualar volumen entre tu_voz_qr.mp3 y los 9 clips de Fish Audio
  & $ffmpeg -y -loglevel error -i $src -af "loudnorm=I=-16:TP=-1.5:LRA=11" -ar 48000 -ac 2 -b:a 192k $targetOut
  Write-Host "  OK $key listo" -ForegroundColor Green
}

foreach ($i in 1..7) { Prep-Audio "seg$i" (Join-Path $outAudW "seg$i.mp3") }
foreach ($i in 1..4) { Prep-Audio "r$i"   (Join-Path $outAudR "r$i.mp3") }

# Helper musica alegre 128 BPM
function Get-MusicExpr([string]$durStr, [string]$fadeOutStart) {
  $beat = "0.46875"; $eighth = "0.234375"
  $expr = "0.26*exp(-22*mod(t,${beat}))*sin(2*PI*(55+90*exp(-26*mod(t,${beat})))*mod(t,${beat}))" +
          "+0.16*exp(-7*mod(t,${eighth}))*sin(2*PI*(if(lt(mod(t,7.5),1.875),174.61,if(lt(mod(t,7.5),3.75),130.81,if(lt(mod(t,7.5),5.625),146.83,116.54))))*t)" +
          "+0.10*exp(-9*mod(t+${eighth}/2,${beat}))*(sin(2*PI*349.23*t)+0.75*sin(2*PI*440.00*t)+0.65*sin(2*PI*523.25*t))"
  return "aevalsrc='${expr}':s=48000:d=${durStr},aformat=channel_layouts=stereo,lowpass=f=2600,volume=0.11,afade=t=in:st=0:d=0.45,afade=t=out:st=${fadeOutStart}:d=1.4[bgm]"
}

function Fmt-MmSs([double]$sec) {
  $s = [int][math]::Floor($sec)
  $m = [int][math]::Floor($s / 60)
  $r = $s % 60
  return ("{0}:{1:D2}" -f $m, $r)
}

# 2. Renderizar Video 16:9
Write-Host "`n[2/4] Renderizando Video Completo 16:9 (100% Voz Oficial)..." -ForegroundColor Cyan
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
  $aud = Join-Path $outAudW "seg$($sc.idx).mp3"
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
  Write-Host "  Escena 16:9 #$($sc.idx) renderizada ($ds s)"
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
$mgW  = ($vc -join ";") + ";" + ($ac -join ";") + ";" + $bgmW + ";[amain]volume=1.12[vo];[vo][bgm]amix=inputs=2:duration=first:dropout_transition=2,alimiter=limit=0.95[afinal]"
$outW = Join-Path $root "docs\Video_Explicativo_AsteriscoSiete.mp4"
$argW = @("-y","-loglevel","error") + $inW + @("-filter_complex",$mgW,"-map","[vmain]","-map","[afinal]","-c:v","libx264","-preset","medium","-crf","20","-pix_fmt","yuv420p","-c:a","aac","-b:a","192k","-movflags","+faststart",$outW)
& $ffmpeg @argW
Write-Host "  LISTO 16:9 ($(Fmt-MmSs $fDur)) -> $outW" -ForegroundColor Green

# 3. Renderizar Video 9:16
Write-Host "`n[3/4] Renderizando Video Vertical 9:16 WhatsApp/Reels (100% Voz Oficial)..." -ForegroundColor Cyan
$rFade = 0.25; $rScenes = @(@{idx=1;bg="scene1.jpg";pad=0.28},@{idx=2;bg="scene3.jpg";pad=0.28},@{idx=3;bg="scene4.jpg";pad=0.28},@{idx=4;bg="scene5.jpg";pad=1.10})
$rDurs = @(); $rClips = @()
foreach ($sc in $rScenes) {
  $aud = Join-Path $outAudR "r$($sc.idx).mp3"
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
  Write-Host "  Escena 9:16 #$($sc.idx) renderizada ($ds s)"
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
Write-Host "  LISTO 9:16 ($(Fmt-MmSs $rfDur)) -> $outR" -ForegroundColor Green

# 4. Actualizar reproductor HTML con timestamps exactos y cache-buster
Write-Host "`n[4/4] Actualizando reproductor HTML con tiempos exactos y cache nuevo..." -ForegroundColor Cyan
$htmlPage = Join-Path $root "docs\Video_Explicativo_AsteriscoSiete.html"
if (Test-Path $htmlPage) {
  $dot = [string][char]0x00B7
  $aAc = [string][char]0x00E1
  $h = [System.IO.File]::ReadAllText($htmlPage, [System.Text.Encoding]::UTF8)
  $h = $h -replace '\?v=[a-zA-Z0-9_]+', '?v=vozoficial5'
  $h = $h -replace '16:9 Completo \([0-9]+:[0-9]{2}\)', ("16:9 Completo (" + (Fmt-MmSs $fDur) + ")")
  $h = $h -replace '9:16 WhatsApp \([0-9]+:[0-9]{2}\)', ("9:16 WhatsApp (" + (Fmt-MmSs $rfDur) + ")")
  $h = $h.Replace("Escena 03 con TU VOZ REAL", "100% VOZ OFICIAL (Locutor Din${aAc}mico Venezolano)")
  $h = $h.Replace('data-t="11.5"', ('data-t="' + $wStarts[1].ToString("0.0", [System.Globalization.CultureInfo]::InvariantCulture) + '"'))
  $h = $h.Replace('data-t="21.6"', ('data-t="' + $wStarts[2].ToString("0.0", [System.Globalization.CultureInfo]::InvariantCulture) + '"'))
  $h = $h.Replace('data-t="31.2"', ('data-t="' + $wStarts[3].ToString("0.0", [System.Globalization.CultureInfo]::InvariantCulture) + '"'))
  $h = $h.Replace('data-t="41.6"', ('data-t="' + $wStarts[4].ToString("0.0", [System.Globalization.CultureInfo]::InvariantCulture) + '"'))
  $h = $h.Replace('data-t="56.1"', ('data-t="' + $wStarts[5].ToString("0.0", [System.Globalization.CultureInfo]::InvariantCulture) + '"'))
  $h = $h.Replace('data-t="67.2"', ('data-t="' + $wStarts[6].ToString("0.0", [System.Globalization.CultureInfo]::InvariantCulture) + '"'))
  $h = $h.Replace("02 $dot 0:11", "02 $dot $(Fmt-MmSs $wStarts[1])")
  $h = $h.Replace("03 $dot 0:22", "03 $dot $(Fmt-MmSs $wStarts[2])")
  $h = $h.Replace("04 $dot 0:31", "04 $dot $(Fmt-MmSs $wStarts[3])")
  $h = $h.Replace("05 $dot 0:42", "05 $dot $(Fmt-MmSs $wStarts[4])")
  $h = $h.Replace("06 $dot 0:56", "06 $dot $(Fmt-MmSs $wStarts[5])")
  $h = $h.Replace("07 $dot 1:07", "07 $dot $(Fmt-MmSs $wStarts[6])")
  [System.IO.File]::WriteAllText($htmlPage, $h, $utf8NoBom)
  Write-Host "  Reproductor HTML actualizado con timestamps exactos!" -ForegroundColor Green
}

Write-Host "`n========================================================================" -ForegroundColor Magenta
Write-Host "  COMPLETADO! AMBOS VIDEOS TIENEN 100% TU VOZ OFICIAL." -ForegroundColor Yellow
Write-Host "========================================================================" -ForegroundColor Magenta

# Verificar si el servidor local (puerto 3077) esta activo; si no, arrancarlo automaticamente
$srvUp = $false
try {
  $tcp = New-Object System.Net.Sockets.TcpClient
  $iar = $tcp.BeginConnect("127.0.0.1", 3077, $null, $null)
  $srvUp = $iar.AsyncWaitHandle.WaitOne(400, $false) -and $tcp.Connected
  $tcp.Close()
} catch {}

if (-not $srvUp) {
  Write-Host "Iniciando servidor local *siete en http://localhost:3077 ..." -ForegroundColor Cyan
  $srvScript = Join-Path $root "demo\server.ps1"
  Start-Process powershell.exe -ArgumentList "-NoExit -NoProfile -ExecutionPolicy Bypass -File `"$srvScript`" -Port 3077"
  Start-Sleep -Seconds 2
}

Start-Process "http://localhost:3077/docs/Video_Explicativo_AsteriscoSiete.html?v=vozoficial5"
