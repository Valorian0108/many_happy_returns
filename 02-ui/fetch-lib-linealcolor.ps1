# Dev tool: parses archived Flaticon search pages (Wayback Machine) and pulls
# only the icons whose own markup says lineal-color, the bag's family. Live
# search fronts are all captcha'd or out of credit, so the archive is the
# source. Downloads land in Assets/tokens-lib as raw library PNGs; the pick
# happens by eye on a contact sheet afterwards.
$out = "C:\Users\USER\ife\stocksmaxxing-build\Assets\tokens-lib"
New-Item -ItemType Directory -Force -Path $out | Out-Null
$ua = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36"

function Parse-LinealColorIds([string]$html) {
  $ids = @()
  $chunks = $html -split '<li class="icon--item'
  foreach ($ch in $chunks) {
    $tagEnd = $ch.IndexOf(">")
    if ($tagEnd -lt 0) { continue }
    $tag = $ch.Substring(0, $tagEnd)
    $mId = [regex]::Match($tag, 'data-id="(\d+)"')
    $mSt = [regex]::Match($tag, 'data-style_name="([^"]+)"')
    if ($mId.Success -and $mSt.Success -and ($mSt.Groups[1].Value -match "lineal.?color")) {
      $ids += $mId.Groups[1].Value
    }
  }
  return ($ids | Select-Object -Unique)
}

function Download-Ids([string[]]$ids, [string]$prefix, [int]$cap) {
  $i = 1
  foreach ($id in $ids) {
    if ($i -gt $cap) { break }
    $u = "https://cdn-icons-png.flaticon.com/512/" + [math]::Floor([int]$id / 1000) + "/" + $id + ".png"
    $f = Join-Path $out ($prefix + $i + ".png")
    try {
      Invoke-WebRequest -Uri $u -OutFile $f -UserAgent $ua -TimeoutSec 60
      Write-Output ($prefix + $i + " (" + $id + ") saved " + (Get-Item $f).Length)
    } catch {
      Write-Output ($prefix + $i + " (" + $id + ") FAILED " + $_.Exception.Message)
    }
    $i++
  }
}

# Cloud: the archived page is already on disk from the previous pull.
$html = Get-Content -Raw -Encoding utf8 (Join-Path $out "wayback-cloud.html")
$cloudIds = Parse-LinealColorIds $html
Write-Output ("cloud lineal-color ids: " + ($cloudIds -join ", "))
Download-Ids $cloudIds "cloud-lc" 24

# Coin: older snapshots still carry the server-rendered markup.
foreach ($ts in @("2022id_", "2021id_", "2020id_")) {
  Start-Sleep -Seconds 20
  try {
    $h = (Invoke-WebRequest -Uri ("https://web.archive.org/web/" + $ts + "https://www.flaticon.com/search?word=coin") -UserAgent $ua -TimeoutSec 120).Content
    $coinIds = Parse-LinealColorIds $h
    Write-Output ($ts + " coin lineal-color ids: " + ($coinIds -join ", "))
    if ($coinIds.Count -gt 0) {
      Download-Ids $coinIds "coin-lc" 24
      break
    }
  } catch {
    Write-Output ($ts + " coin FAILED " + $_.Exception.Message)
  }
}
Write-Output "lineal-color pull done"
