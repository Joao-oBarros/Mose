# Gera o Mose.ico (16 a 256 px) com o logo do Mose: a ilha (pílula branca) dentro do círculo preto,
# com o relógio (tracinho) e o medidor de IA (anel). Mesmo desenho do IconFactory (Helpers.cs) e do SVG das configurações.
# Uso: powershell -ExecutionPolicy Bypass -File make-mose-icon.ps1
Add-Type -AssemblyName System.Drawing

function Draw-Mose([int]$size) {
    $bmp = New-Object System.Drawing.Bitmap $size, $size
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.SmoothingMode = 'AntiAlias'
    $g.PixelOffsetMode = 'HighQuality'
    $g.Clear([System.Drawing.Color]::Transparent)
    $k = $size / 32.0
    $g.ScaleTransform($k, $k)

    $bg = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(255, 9, 9, 9))
    $g.FillEllipse($bg, 0.5, 0.5, 31, 31)
    $edge = New-Object System.Drawing.Pen ([System.Drawing.Color]::FromArgb(70, 255, 255, 255)), 1
    $g.DrawEllipse($edge, 0.5, 0.5, 31, 31)

    # Ilha: pílula branca
    $white = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::White)
    $p = New-Object System.Drawing.Drawing2D.GraphicsPath
    $p.AddArc(5, 11, 10, 10, 90, 180); $p.AddArc(17, 11, 10, 10, 270, 180); $p.CloseFigure()
    $g.FillPath($white, $p)

    # Relógio (tracinho) e medidor (anel), em preto
    $ink = [System.Drawing.Color]::FromArgb(255, 9, 9, 9)
    $bar = New-Object System.Drawing.Pen $ink, 2.2
    $bar.StartCap = 'Round'; $bar.EndCap = 'Round'
    $g.DrawLine($bar, 9.5, 16, 14.5, 16)
    # Medidor: 3/4 de anel (começa no topo, sentido horário), como os anéis de uso da ilha
    $ring = New-Object System.Drawing.Pen $ink, 1.5
    $ring.StartCap = 'Round'; $ring.EndCap = 'Round'
    $g.DrawArc($ring, 18.8, 13.3, 5.4, 5.4, -90, 270)

    $g.Dispose()
    return $bmp
}

$sizes = 16, 24, 32, 48, 64, 128, 256
$pngs = foreach ($s in $sizes) {
    $b = Draw-Mose $s
    $ms = New-Object System.IO.MemoryStream
    $b.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png)
    $b.Dispose()
    , $ms.ToArray()
}

# ICO com as imagens em PNG (aceito do Windows Vista em diante)
$out = Join-Path $PSScriptRoot 'Mose.ico'
$fs = [System.IO.File]::Create($out)
$w = New-Object System.IO.BinaryWriter $fs
$w.Write([UInt16]0); $w.Write([UInt16]1); $w.Write([UInt16]$sizes.Count)
$offset = 6 + 16 * $sizes.Count
for ($i = 0; $i -lt $sizes.Count; $i++) {
    $s = $sizes[$i]; $len = $pngs[$i].Length
    $w.Write([byte]($(if ($s -ge 256) { 0 } else { $s })))
    $w.Write([byte]($(if ($s -ge 256) { 0 } else { $s })))
    $w.Write([byte]0); $w.Write([byte]0)
    $w.Write([UInt16]1); $w.Write([UInt16]32)
    $w.Write([UInt32]$len); $w.Write([UInt32]$offset)
    $offset += $len
}
foreach ($png in $pngs) { $w.Write($png) }
$w.Close()

# Prévia em 256 px para conferir
$prev = Draw-Mose 256
$prev.Save((Join-Path $PSScriptRoot 'Mose-preview.png'), [System.Drawing.Imaging.ImageFormat]::Png)
$prev.Dispose()
Write-Output "ok: $out"
