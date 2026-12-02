# Creates a Start Menu shortcut that runs Urus from this checkout.
# shortcut: runs the dev build with the local Electron binary; replace with a real installer when Urus is distributed.
$root = Split-Path $PSScriptRoot -Parent
$exe = Join-Path $root 'node_modules\electron\dist\electron.exe'
if (-not (Test-Path $exe)) { throw "Electron binary not found at $exe. Run npm install first." }
if (-not (Test-Path (Join-Path $root 'out\main\index.js'))) { throw 'Build output missing. Run npm run build first.' }
$lnk = Join-Path ([Environment]::GetFolderPath('Programs')) 'Urus.lnk'
$s = (New-Object -ComObject WScript.Shell).CreateShortcut($lnk)
$s.TargetPath = $exe
$s.Arguments = "`"$root`""
$s.WorkingDirectory = $root
$s.Description = 'Urus - Vim-style editor'
$s.Save()
Write-Output "Shortcut created: $lnk"
