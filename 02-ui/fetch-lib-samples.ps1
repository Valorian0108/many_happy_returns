# Dev tool: pulls lineal-color sample candidates from Flaticon's open CDN and
# asks the search mirror for the two missing subjects (cloud, coin).
$out = "C:\Users\USER\ife\stocksmaxxing-build\Assets\tokens-lib"
New-Item -ItemType Directory -Force -Path $out | Out-Null
$ua = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36"

$known = @(
  @{ n = "robot-a"; u = "https://cdn-icons-png.flaticon.com/512/6134/6134346.png" },
  @{ n = "robot-b"; u = "https://cdn-icons-png.flaticon.com/512/1998/1998614.png" },
  @{ n = "apple-a"; u = "https://cdn-icons-png.flaticon.com/512/1791/1791412.png" },
  @{ n = "car-a";   u = "https://cdn-icons-png.flaticon.com/512/4736/4736213.png" }
)
foreach ($k in $known) {
  try {
    Invoke-WebRequest -Uri $k.u -OutFile (Join-Path $out ($k.n + ".png")) -UserAgent $ua -TimeoutSec 60
    Write-Output ($k.n + " saved " + (Get-Item (Join-Path $out ($k.n + ".png"))).Length)
  } catch {
    Write-Output ($k.n + " FAILED " + $_.Exception.Message)
  }
}

foreach ($q in @("cloud", "coin")) {
  try {
    $url = "https://html.duckduckgo.com/html/?q=site%3Aflaticon.com+free-icon+" + $q + "+%22lineal+color%22"
    $html = (Invoke-WebRequest -Uri $url -UserAgent $ua -TimeoutSec 60).Content
    $html | Out-File -Encoding utf8 (Join-Path $out ("ddg-" + $q + ".html"))
    $ids = [regex]::Matches($html, ("free-icon/" + $q + "_(\d+)")) | ForEach-Object { $_.Groups[1].Value } | Select-Object -Unique -First 6
    Write-Output ($q + " ids: " + ($ids -join ", "))
  } catch {
    Write-Output ($q + " search FAILED " + $_.Exception.Message)
  }
  Start-Sleep -Seconds 15
}
