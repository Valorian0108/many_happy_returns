# Dev tool: pulls the five style D raster drafts from the free pollinations
# classic API, one image per 45s window, with retries. The drafts are input
# to trace-art.js, never shipped. Paid image credits are empty, so this free
# route (decision 37's original pipeline) is the only one open.
$out = "C:\Users\USER\ife\stocksmaxxing-build\Assets\tokens-d"
New-Item -ItemType Directory -Force -Path $out | Out-Null

$style = "Flat vector mascot icon for a toy stock shop coin: {0}. Style: flat 2D vector sticker, bold dark cocoa brown (#33221d) outline around every shape, only solid fills from this palette: warm white #fffaf3, teal #0a6e68, amber #ffb703, cherry red #d64545, safety orange #ff6700, apricot #fcd9b8, cocoa #33221d. No gradients, no shading, no highlights, no text, no watermark. One character, centered, filling the frame, plain white background."

$jobs = @(
  @{ sym = "nvda"; subject = "a cheerful little robot with a single antenna topped by a small light, round amber yellow body, simple friendly face" },
  @{ sym = "mstr"; subject = "a friendly orange robot figure in a round helmet waving one hand and holding a plain round gold coin in the other" },
  @{ sym = "aapl"; subject = "a red apple with a happy simple face, short brown stem and one green leaf" },
  @{ sym = "tsla"; subject = "a small rounded electric car in side view, teal green body, two dark wheels, a tiny friendly face on the door" },
  @{ sym = "crwv"; subject = "a puffy white cloud with a calm simple face and three purple diagonal stripes across its body, plus one muted purple #7c6bd6 for the stripes" }
)

foreach ($job in $jobs) {
  $sym = $job.sym
  $prompt = $style -f $job.subject
  $url = "https://image.pollinations.ai/prompt/" + [uri]::EscapeDataString($prompt) + "?width=1024&height=1024&model=flux"
  $file = Join-Path $out "$sym-draft.png"
  $ok = $false
  for ($try = 1; $try -le 8; $try++) {
    try {
      Invoke-WebRequest -Uri $url -OutFile $file -TimeoutSec 180
      if ((Get-Item $file).Length -gt 5000) { $ok = $true; break }
    } catch {
      Write-Output "$sym attempt $try failed: $($_.Exception.Message)"
    }
    Start-Sleep -Seconds 20
  }
  if ($ok) { Write-Output "$sym draft saved" } else { Write-Output "$sym draft FAILED after 8 attempts" }
  Start-Sleep -Seconds 50
}
Write-Output "all drafts done"
