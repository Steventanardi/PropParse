# PropParse Lite — Model & Binary Download Script
# Downloads Qwen2.5-0.5B-Instruct GGUF model and llama-server binary
# Run this once during development setup

$ErrorActionPreference = "Stop"

$ProjectRoot = Split-Path -Parent $PSScriptRoot
$ModelsDir = Join-Path $ProjectRoot "src-tauri\resources\models"
$BinDir = Join-Path $ProjectRoot "src-tauri\binaries"

# ─── Model Download ──────────────────────────────────
$ModelUrl = "https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF/resolve/main/qwen2.5-0.5b-instruct-q4_k_m.gguf"
$ModelFile = Join-Path $ModelsDir "model.gguf"

if (Test-Path $ModelFile) {
    Write-Host "[OK] Model already exists: $ModelFile" -ForegroundColor Green
} else {
    Write-Host "[>>] Downloading Qwen2.5-0.5B-Instruct Q4_K_M (~400MB)..." -ForegroundColor Cyan
    Write-Host "     From: $ModelUrl"
    New-Item -ItemType Directory -Path $ModelsDir -Force | Out-Null

    try {
        # Use BITS transfer for reliable large file download with progress
        $ProgressPreference = 'Continue'
        Invoke-WebRequest -Uri $ModelUrl -OutFile $ModelFile -UseBasicParsing
        $size = (Get-Item $ModelFile).Length / 1MB
        Write-Host "[OK] Model downloaded: $([math]::Round($size, 1)) MB" -ForegroundColor Green
    } catch {
        Write-Host "[!!] Download failed: $_" -ForegroundColor Red
        Write-Host "     Please download manually from:" -ForegroundColor Yellow
        Write-Host "     $ModelUrl" -ForegroundColor Yellow
        Write-Host "     Save to: $ModelFile" -ForegroundColor Yellow
    }
}

# ─── llama-server Binary Download ─────────────────────
# Download the latest llama.cpp release for Windows
$LlamaRelease = "https://github.com/ggml-org/llama.cpp/releases/latest"

# We need the Windows x64 binary
$BinaryFile = Join-Path $BinDir "llama-server-x86_64-pc-windows-msvc.exe"

if (Test-Path $BinaryFile) {
    Write-Host "[OK] llama-server binary already exists: $BinaryFile" -ForegroundColor Green
} else {
    Write-Host "[>>] Downloading llama-server binary..." -ForegroundColor Cyan

    try {
        # Get the latest release tag
        $headers = @{}
        $releaseInfo = Invoke-RestMethod -Uri "https://api.github.com/repos/ggml-org/llama.cpp/releases/latest" -Headers $headers
        $tag = $releaseInfo.tag_name
        Write-Host "     Latest release: $tag"

        # Find the Windows binary asset
        $asset = $releaseInfo.assets | Where-Object { $_.name -match "llama-.*-bin-win-cpu-x64\.zip$" } | Select-Object -First 1

        if ($null -eq $asset) {
            # Try alternative naming
            $asset = $releaseInfo.assets | Where-Object { $_.name -match "llama.*win.*x64.*zip$" -or $_.name -match "llama.*windows.*zip$" } | Select-Object -First 1
        }

        if ($null -ne $asset) {
            $zipUrl = $asset.browser_download_url
            $zipFile = Join-Path $BinDir "llama-release.zip"
            Write-Host "     Downloading: $($asset.name)"

            Invoke-WebRequest -Uri $zipUrl -OutFile $zipFile -UseBasicParsing
            Write-Host "     Extracting..."

            # Extract the zip
            $extractDir = Join-Path $BinDir "llama-extract"
            Expand-Archive -Path $zipFile -DestinationPath $extractDir -Force

            # Find llama-server.exe in the extracted files
            $serverExe = Get-ChildItem -Path $extractDir -Recurse -Filter "llama-server.exe" | Select-Object -First 1

            if ($null -ne $serverExe) {
                Copy-Item $serverExe.FullName -Destination $BinaryFile -Force
                Write-Host "[OK] llama-server binary installed" -ForegroundColor Green
            } else {
                Write-Host "[!!] Could not find llama-server.exe in release archive" -ForegroundColor Red
                Write-Host "     Please download manually from: $LlamaRelease" -ForegroundColor Yellow
            }

            # Cleanup
            Remove-Item $zipFile -Force -ErrorAction SilentlyContinue
            Remove-Item $extractDir -Recurse -Force -ErrorAction SilentlyContinue
        } else {
            Write-Host "[!!] Could not find Windows binary in release" -ForegroundColor Red
            Write-Host "     Available assets:" -ForegroundColor Yellow
            $releaseInfo.assets | ForEach-Object { Write-Host "       - $($_.name)" }
            Write-Host "     Please download manually from: $LlamaRelease" -ForegroundColor Yellow
        }
    } catch {
        Write-Host "[!!] Download failed: $_" -ForegroundColor Red
        Write-Host "     Please download llama-server.exe manually from:" -ForegroundColor Yellow
        Write-Host "     $LlamaRelease" -ForegroundColor Yellow
        Write-Host "     Save to: $BinaryFile" -ForegroundColor Yellow
    }
}

Write-Host ""
Write-Host "=== Setup Summary ===" -ForegroundColor Cyan
if (Test-Path $ModelFile) {
    Write-Host "  Model: OK" -ForegroundColor Green
} else {
    Write-Host "  Model: MISSING" -ForegroundColor Red
}
if (Test-Path $BinaryFile) {
    Write-Host "  Binary: OK" -ForegroundColor Green
} else {
    Write-Host "  Binary: MISSING" -ForegroundColor Red
}
Write-Host ""
Write-Host "To run the app: npm run tauri dev" -ForegroundColor Cyan
