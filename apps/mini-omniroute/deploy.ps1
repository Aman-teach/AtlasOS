Write-Host "Deploying Mini-OmniRoute..." -ForegroundColor Cyan

# Check if logged in
Write-Host "Checking Cloudflare login..."
try {
    npx wrangler whoami 2>$null
} catch {}

if ($LASTEXITCODE -ne 0) {
    Write-Host "You are not logged into Cloudflare. Please log in when the browser opens..." -ForegroundColor Yellow
    npx wrangler login
}

Write-Host "Uploading API Keys to Secure Vault..." -ForegroundColor Cyan
Get-Content .dev.vars | ForEach-Object {
    if ([string]::IsNullOrWhiteSpace($_) -or $_.StartsWith("#")) { return }
    $parts = $_ -split '=', 2
    if ($parts.Length -eq 2) {
        $key = $parts[0].Trim()
        $value = $parts[1].Trim('"').Trim()
        Write-Host " -> Encrypting $key..."
        echo $value | npx wrangler secret put $key
    }
}

Write-Host "Publishing Worker to Edge..." -ForegroundColor Cyan
npx wrangler deploy

Write-Host "Deployment Complete!" -ForegroundColor Green
