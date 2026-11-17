# Dev tool: pulls cloud and coin candidates from Flaticon's open CDN. The ids
# came from an archived Flaticon search page on the Wayback Machine, because
# every live search front (DDG, Bing, Mojeek, websearch) is captcha'd or out of
# credit. Candidates are raw library PNGs; the pick happens by eye afterwards.
$out = "C:\Users\USER\ife\stocksmaxxing-build\Assets\tokens-lib"
New-Item -ItemType Directory -Force -Path $out | Out-Null
$ua = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36"

$clouds = @(3222791, 2929984, 16717901, 414927, 1163624, 9421117, 2930014, 3208676, 3211252, 907136)
$i = 1
foreach ($id in $clouds) {
  $u = "https://cdn-icons-png.flaticon.com/512/" + [math]::Floor($id / 1000) + "/" + $id + ".png"
  $f = Join-Path $out ("cloud-c" + $i + ".png")
  try {
    Invoke-WebRequest -Uri $u -OutFile $f -UserAgent $ua -TimeoutSec 60
    Write-Output ("cloud-c" + $i + " (" + $id + ") saved " + (Get-Item $f).Length)
  } catch {
    Write-Output ("cloud-c" + $i + " (" + $id + ") FAILED " + $_.Exception.Message)
  }
  $i++
}

Start-Sleep -Seconds 45

$coinIds = @()
try {
  $html = (Invoke-WebRequest -Uri "https://web.archive.org/web/2024id_/https://www.flaticon.com/search?word=coin" -UserAgent $ua -TimeoutSec 120).Content
  $coinIds = [regex]::Matches($html, "free-icon/coin[-a-z0-9]*_(\d+)") | ForEach-Object { $_.Groups[1].Value } | Select-Object -Unique -First 10
  Write-Output ("coin wayback ids: " + ($coinIds -join ", "))
} catch {
  Write-Output ("coin wayback FAILED " + $_.Exception.Message)
}

$i = 1
foreach ($id in $coinIds) {
  $u = "https://cdn-icons-png.flaticon.com/512/" + [math]::Floor([int]$id / 1000) + "/" + $id + ".png"
  $f = Join-Path $out ("coin-c" + $i + ".png")
  try {
    Invoke-WebRequest -Uri $u -OutFile $f -UserAgent $ua -TimeoutSec 60
    Write-Output ("coin-c" + $i + " (" + $id + ") saved " + (Get-Item $f).Length)
  } catch {
    Write-Output ("coin-c" + $i + " (" + $id + ") FAILED " + $_.Exception.Message)
  }
  $i++
}
Write-Output "candidate pull done"
