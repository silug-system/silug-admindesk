# Export native icons from the genuine company brand asset; never draw a substitute mark.
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$source = [Drawing.Image]::FromFile((Join-Path $PSScriptRoot '../public/brand/silug-brand-icon.png'))
$bitmap = [Drawing.Bitmap]::new(256,256,[Drawing.Imaging.PixelFormat]::Format32bppArgb)
$graphics = [Drawing.Graphics]::FromImage($bitmap)
$graphics.InterpolationMode = [Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
$graphics.DrawImage($source,[Drawing.Rectangle]::new(0,0,256,256))
$root = Join-Path $PSScriptRoot '../src-tauri/icons'
$bitmap.Save((Join-Path $root 'icon.png'),[Drawing.Imaging.ImageFormat]::Png)
$icon = [Drawing.Icon]::FromHandle($bitmap.GetHicon())
$stream = [IO.File]::Create((Join-Path $root 'icon.ico'))
try { $icon.Save($stream) } finally { $stream.Dispose();$icon.Dispose();$graphics.Dispose();$bitmap.Dispose();$source.Dispose() }
