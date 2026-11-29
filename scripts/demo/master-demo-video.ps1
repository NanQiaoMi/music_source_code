<#
.SYNOPSIS
  Convert one or more WebM canvas captures into a 16:9 60fps H.264 + AAC MP4 showcase video with cover PNG.
.EXAMPLE
  powershell -ExecutionPolicy Bypass -File scripts/demo/master-demo-video.ps1 -InputFiles "demo-recordings/take1.webm"
.EXAMPLE
  powershell -ExecutionPolicy Bypass -File scripts/demo/master-demo-video.ps1 -InputFiles @("demo-recordings/part1.webm","demo-recordings/part2.webm") -OutputMp4 "demo-recordings/final-showcase.mp4"
#>
param(
  [Parameter(Mandatory = $true)]
  [string[]]$InputFiles,

  [string]$OutputMp4 = "demo-recordings/mimi-mv-demo-1080p60.mp4",
  [string]$CoverPng = "demo-recordings/mimi-mv-cover.png",
  [double]$CoverSecond = 12.0,
  [int]$Width = 1920,
  [int]$Height = 1080,
  [int]$Fps = 60,
  [int]$Crf = 16,
  [double]$FadeInSec = 0.5,
  [double]$FadeOutSec = 1.0
)

$ErrorActionPreference = "Stop"

foreach ($tool in @("ffmpeg", "ffprobe")) {
  if (-not (Get-Command $tool -ErrorAction SilentlyContinue)) {
    throw "Required tool '$tool' was not found in PATH."
  }
}

if (-not $InputFiles -or $InputFiles.Count -eq 0) {
  throw "Provide at least one input recording via -InputFiles."
}

$resolvedInputs = @()
foreach ($path in $InputFiles) {
  if (-not (Test-Path -LiteralPath $path)) {
    throw "Input file not found: $path"
  }
  $resolvedInputs += (Resolve-Path -LiteralPath $path).Path
}

foreach ($outPath in @($OutputMp4, $CoverPng)) {
  $parent = Split-Path -Parent $outPath
  if ($parent -and -not (Test-Path -LiteralPath $parent)) {
    New-Item -ItemType Directory -Path $parent -Force | Out-Null
  }
}

function Get-MediaInfo {
  param([string]$FilePath)
  $durRaw = & ffprobe -v error -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 -- "$FilePath"
  $audioRaw = & ffprobe -v error -select_streams a -show_entries stream=codec_type -of default=noprint_wrappers=1:nokey=1 -- "$FilePath"
  $dur = 0.0
  [double]::TryParse(($durRaw | Select-Object -First 1), [ref]$dur) | Out-Null
  $hasAudio = [bool]($audioRaw | Where-Object { $_ -match "audio" })
  return [pscustomobject]@{
    Duration = [Math]::Max(0.1, $dur)
    HasAudio = $hasAudio
  }
}

$ci = [System.Globalization.CultureInfo]::InvariantCulture
$fadeInStr = $FadeInSec.ToString("0.###", $ci)
$fadeOutStr = $FadeOutSec.ToString("0.###", $ci)

if ($resolvedInputs.Count -eq 1) {
  $inFile = $resolvedInputs[0]
  $info = Get-MediaInfo -FilePath $inFile
  $fadeOutStart = [Math]::Max(0.0, $info.Duration - $FadeOutSec)
  $fadeOutStartStr = $fadeOutStart.ToString("0.###", $ci)

  $vf = "scale=${Width}:${Height}:force_original_aspect_ratio=increase,crop=${Width}:${Height},fps=${Fps}"
  if ($FadeInSec -gt 0 -and $info.Duration -gt ($FadeInSec + 0.5)) {
    $vf += ",fade=t=in:st=0:d=${fadeInStr}"
  }
  if ($FadeOutSec -gt 0 -and $info.Duration -gt ($FadeOutSec + 0.5)) {
    $vf += ",fade=t=out:st=${fadeOutStartStr}:d=${fadeOutStr}"
  }

  $ffArgs = @("-y", "-i", $inFile, "-vf", $vf)
  if ($info.HasAudio) {
    $af = "loudnorm=I=-14:TP=-1.5:LRA=11"
    if ($FadeInSec -gt 0 -and $info.Duration -gt ($FadeInSec + 0.5)) {
      $af += ",afade=t=in:st=0:d=${fadeInStr}"
    }
    if ($FadeOutSec -gt 0 -and $info.Duration -gt ($FadeOutSec + 0.5)) {
      $af += ",afade=t=out:st=${fadeOutStartStr}:d=${fadeOutStr}"
    }
    $ffArgs += @("-af", $af, "-c:a", "aac", "-b:a", "320k")
  } else {
    $ffArgs += @("-an")
  }

  $ffArgs += @(
    "-c:v", "libx264",
    "-preset", "slow",
    "-crf", "$Crf",
    "-pix_fmt", "yuv420p",
    "-movflags", "+faststart",
    $OutputMp4
  )

  Write-Host "[master-demo] Encoding single clip -> $OutputMp4"
  & ffmpeg @ffArgs
  if ($LASTEXITCODE -ne 0) {
    throw "ffmpeg failed with exit code $LASTEXITCODE"
  }
} else {
  $infos = @($resolvedInputs | ForEach-Object { Get-MediaInfo -FilePath $_ })
  $allHaveAudio = ($infos | Where-Object { -not $_.HasAudio }).Count -eq 0
  $totalDuration = ($infos | Measure-Object -Property Duration -Sum).Sum
  $fadeOutStart = [Math]::Max(0.0, $totalDuration - $FadeOutSec)
  $fadeOutStartStr = $fadeOutStart.ToString("0.###", $ci)

  $ffArgs = @("-y")
  $filterParts = New-Object System.Collections.Generic.List[string]
  $concatInputs = New-Object System.Text.StringBuilder

  for ($i = 0; $i -lt $resolvedInputs.Count; $i++) {
    $ffArgs += @("-i", $resolvedInputs[$i])
    $filterParts.Add(
      "[${i}:v]scale=${Width}:${Height}:force_original_aspect_ratio=increase,crop=${Width}:${Height},fps=${Fps},setsar=1[v${i}]"
    )
    if ($allHaveAudio) {
      $filterParts.Add("[${i}:a]aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=stereo[a${i}]")
      [void]$concatInputs.Append("[v${i}][a${i}]")
    } else {
      [void]$concatInputs.Append("[v${i}]")
    }
  }

  $n = $resolvedInputs.Count
  $vFade = ""
  if ($FadeInSec -gt 0 -and $totalDuration -gt ($FadeInSec + 0.5)) {
    $vFade += ",fade=t=in:st=0:d=${fadeInStr}"
  }
  if ($FadeOutSec -gt 0 -and $totalDuration -gt ($FadeOutSec + 0.5)) {
    $vFade += ",fade=t=out:st=${fadeOutStartStr}:d=${fadeOutStr}"
  }

  if ($allHaveAudio) {
    $aFade = ""
    if ($FadeInSec -gt 0 -and $totalDuration -gt ($FadeInSec + 0.5)) {
      $aFade += ",afade=t=in:st=0:d=${fadeInStr}"
    }
    if ($FadeOutSec -gt 0 -and $totalDuration -gt ($FadeOutSec + 0.5)) {
      $aFade += ",afade=t=out:st=${fadeOutStartStr}:d=${fadeOutStr}"
    }
    $filterParts.Add("$($concatInputs.ToString())concat=n=${n}:v=1:a=1[vcat][acat]")
    $filterParts.Add("[vcat]format=yuv420p${vFade}[vout]")
    $filterParts.Add("[acat]loudnorm=I=-14:TP=-1.5:LRA=11${aFade}[aout]")
    $mapArgs = @("-map", "[vout]", "-map", "[aout]", "-c:a", "aac", "-b:a", "320k")
  } else {
    $filterParts.Add("$($concatInputs.ToString())concat=n=${n}:v=1:a=0[vcat]")
    $filterParts.Add("[vcat]format=yuv420p${vFade}[vout]")
    $mapArgs = @("-map", "[vout]", "-an")
  }

  $filterComplex = ($filterParts -join ";")
  $ffArgs += @("-filter_complex", $filterComplex)
  $ffArgs += $mapArgs
  $ffArgs += @(
    "-c:v", "libx264",
    "-preset", "slow",
    "-crf", "$Crf",
    "-movflags", "+faststart",
    $OutputMp4
  )

  Write-Host "[master-demo] Concatenating $n clips -> $OutputMp4"
  & ffmpeg @ffArgs
  if ($LASTEXITCODE -ne 0) {
    throw "ffmpeg concat failed with exit code $LASTEXITCODE"
  }
}

$outInfo = Get-MediaInfo -FilePath $OutputMp4
$safeCoverSec = [Math]::Min($CoverSecond, [Math]::Max(0.0, $outInfo.Duration * 0.5))
$safeCoverStr = $safeCoverSec.ToString("0.###", $ci)
& ffmpeg -y -ss $safeCoverStr -i $OutputMp4 -frames:v 1 -q:v 2 $CoverPng
if ($LASTEXITCODE -ne 0) {
  throw "ffmpeg cover extraction failed with exit code $LASTEXITCODE"
}

$probeSummary = & ffprobe -v error -select_streams v:0 -show_entries stream=width,height,r_frame_rate -show_entries format=duration,size -of default=noprint_wrappers=1 -- "$OutputMp4"
Write-Host "[master-demo] Complete!"
Write-Host "  MP4   : $OutputMp4"
Write-Host "  Cover : $CoverPng"
$probeSummary | ForEach-Object { Write-Host "  $_" }
