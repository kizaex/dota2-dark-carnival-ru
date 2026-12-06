# =====================================================================
#  Балаган Безумия (Dark Carnival: Midway of Madness) - русская локализация
#  Автоустановка: ищет Dota 2 на дисках и ставит перевод.
#
#  Запуск:  Установить_перевод.cmd            (двойной клик)
#           powershell -File install_ru.ps1 [-Remove] [-Yes] [-Deep] [-Root <путь>]
#
#  -Remove  - удалить перевод (откат)
#  -Yes     - не спрашивать подтверждение
#  -Deep    - глубже искать по дискам (медленнее)
#  -Root    - искать только в этой папке (для тестов)
#
#  Куда ставится:
#    game\dota\resource\localization\dark_carnival_game_mode_russian.txt
#    game\dota\resource\localization\novels\darkcarnival_russian.txt
#    game\dota\pak02_dir.vpk + pak02_000.vpk   (свой pak поверх паков Valve)
#    то же самое в game\dota_russian\ (языковой путь монтируется первым)
# =====================================================================
param(
    [switch]$Remove,
    [switch]$Yes,
    [switch]$Deep,
    [string]$Root = ""
)

$ErrorActionPreference = "Stop"
try { [Console]::OutputEncoding = [Text.Encoding]::UTF8 } catch {}

$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path

# --- исходники перевода ----------------------------------------------
$ruDirs = @((Join-Path $scriptDir "..\ru"), (Join-Path $scriptDir "ru"), $scriptDir)
$gmFile = "dark_carnival_game_mode_russian.txt"
$nvFile = "novels_darkcarnival_russian.txt"
$gmSrc = $null; $nvSrc = $null
foreach ($d in $ruDirs) {
    $a = Join-Path $d $gmFile; $b = Join-Path $d $nvFile
    if ((Test-Path $a) -and (Test-Path $b)) { $gmSrc = (Resolve-Path $a).Path; $nvSrc = (Resolve-Path $b).Path; break }
}
if (-not $gmSrc) {
    Write-Host "[ОШИБКА] Рядом со скриптом не найдены файлы перевода: $gmFile, $nvFile (ожидалась папка ..\ru)"
    exit 2
}

# --- собранный pak (папка ..\pak) ------------------------------------
$pakSrc = $null
foreach ($d in @((Join-Path $scriptDir "..\pak"), (Join-Path $scriptDir "pak"))) {
    if ((Test-Path (Join-Path $d "pak02_dir.vpk")) -and (Test-Path (Join-Path $d "pak02_000.vpk"))) { $pakSrc = $d; break }
}

# --- что и куда кладём (пути относительно ...\game\) -----------------
$plan = @(
    @{ src = $gmSrc; rel = "dota\resource\localization\$gmFile" }
    @{ src = $nvSrc; rel = "dota\resource\localization\novels\darkcarnival_russian.txt" }
    @{ src = $gmSrc; rel = "dota_russian\resource\localization\$gmFile" }
    @{ src = $nvSrc; rel = "dota_russian\resource\localization\novels\darkcarnival_russian.txt" }
)
if ($pakSrc) {
    $plan += @{ src = (Join-Path $pakSrc "pak02_dir.vpk"); rel = "dota\pak02_dir.vpk" }
    $plan += @{ src = (Join-Path $pakSrc "pak02_000.vpk"); rel = "dota\pak02_000.vpk" }
    $plan += @{ src = (Join-Path $pakSrc "pak02_dir.vpk"); rel = "dota_russian\pak02_dir.vpk" }
    $plan += @{ src = (Join-Path $pakSrc "pak02_000.vpk"); rel = "dota_russian\pak02_000.vpk" }
}
# мусор от старых версий скрипта (неверное имя новеллы)
$obsolete = @(
    "dota\resource\localization\novels_darkcarnival_russian.txt"
    "dota_russian\resource\localization\novels_darkcarnival_russian.txt"
)

$logLines = New-Object System.Collections.Generic.List[string]
function Say($msg, $color = "Gray") {
    Write-Host $msg -ForegroundColor $color
    $logLines.Add($msg)
}

# --- поиск установленных папок игры ---------------------------------
function Get-Candidates {
    $found = New-Object 'System.Collections.Generic.HashSet[string]' ([System.StringComparer]::OrdinalIgnoreCase)

    # 1) Steam: реестр + libraryfolders.vdf
    $steamRoots = @()
    foreach ($rk in "HKCU:\SOFTWARE\Valve\Steam", "HKLM:\SOFTWARE\WOW6432Node\Valve\Steam", "HKLM:\SOFTWARE\Valve\Steam") {
        try { $p = (Get-ItemProperty -Path $rk -ErrorAction Stop).SteamPath; if ($p) { $steamRoots += $p } } catch {}
    }
    $libs = New-Object System.Collections.Generic.List[string]
    foreach ($s in ($steamRoots | Select-Object -Unique)) {
        $vdf = Join-Path $s "steamapps\libraryfolders.vdf"
        if (Test-Path $vdf) {
            foreach ($line in (Get-Content $vdf -Encoding UTF8)) {
                if ($line -match '"path"\s+"([^"]+)"') { $libs.Add(($Matches[1] -replace "\\\\", "\")) }
            }
        }
        $libs.Add($s)
    }
    foreach ($lib in ($libs | Select-Object -Unique)) {
        $c = Join-Path $lib "steamapps\common\dota 2 beta"
        if (Test-Path $c) { $found.Add($c) | Out-Null }
    }

    # 2) Обход локальных дисков
    $skipNames = @("Windows", "Program Files", "Program Files (x86)", "ProgramData",
                   "`$Recycle.Bin", "System Volume Information", "AppData", "node_modules", ".git")
    $maxDepth = if ($Deep) { 7 } else { 4 }
    $drives = Get-PSDrive -PSProvider FileSystem
    foreach ($drv in $drives) {
        $top = "$($drv.Root)"
        if ($Root -and -not ($Root -like "$top*")) { continue }
        $stack = New-Object System.Collections.Generic.List[object]
        $stack.Add(@{ p = $top; d = 0 })
        while ($stack.Count -gt 0) {
            $cur = $stack[$stack.Count - 1]; $stack.RemoveAt($stack.Count - 1)
            if ($cur.d -ge $maxDepth) { continue }
            $dirs = @()
            try { $dirs = Get-ChildItem -LiteralPath $cur.p -Directory -ErrorAction SilentlyContinue } catch {}
            foreach ($sub in $dirs) {
                if ($skipNames -contains $sub.Name) { continue }
                if ($sub.Name -match "^dota 2 beta") {
                    $g = Join-Path $sub.FullName "game\dota"
                    if (Test-Path $g) { $found.Add($sub.FullName) | Out-Null }
                }
                $stack.Add(@{ p = $sub.FullName; d = $cur.d + 1 })
            }
        }
    }

    if ($Root) {
        $r = $Root.TrimEnd("\")
        return @($found | Where-Object { $_ -like "$r*" })
    }
    return @($found)
}

# --- есть ли ивент в этой версии игры (строка в pak01_dir.vpk) -------
function Test-HasEvent([string]$gameDota) {
    $pak = Join-Path $gameDota "pak01_dir.vpk"
    if (-not (Test-Path $pak)) { return $false }
    try {
        $fs = [IO.File]::OpenRead($pak)
        try {
            $buf = New-Object byte[] (4MB)
            $tail = ""
            while ($true) {
                $n = $fs.Read($buf, 0, $buf.Length)
                if ($n -le 0) { break }
                $chunk = [Text.Encoding]::ASCII.GetString($buf, 0, $n)
                if (($tail + $chunk).ToLower().Contains("dark_carnival")) { return $true }
                $tail = $chunk.Substring([Math]::Max(0, $chunk.Length - 13))
            }
        } finally { $fs.Close() }
    } catch { return $false }
    return $false
}

function Test-GameRunning {
    try { return ($null -ne (Get-Process -Name "dota2" -ErrorAction SilentlyContinue)) } catch { return $false }
}

# ============================ ОСНОВНОЙ ХОД ============================
Say ("Балаган Безумия - русская локализация. Режим: " + $(if ($Remove) {"УДАЛЕНИЕ"} else {"УСТАНОВКА"})) "Cyan"
if (-not $Remove -and -not $pakSrc) { Say "[ВНИМАНИЕ] Не найден pak02 (папка ..\pak) - поставлю только loose-файлы." "Yellow" }

$installs = @()
foreach ($c in (Get-Candidates)) {
    $g = Join-Path $c "game\dota"
    if (Test-Path $g) { $installs += $c }
}
if ($installs.Count -eq 0) {
    Say "[ОШИБКА] Dota 2 не найдена на дисках. Укажи папку вручную: install_ru.ps1 -Root <путь>" "Red"
    exit 1
}

Say ("Найдено установок: " + $installs.Count) "Cyan"
foreach ($c in $installs) {
    $has = Test-HasEvent (Join-Path $c "game\dota")
    $mark = if ($has) { "ивент Dark Carnival есть в файлах игры" } else { "ВНИМАНИЕ: ивента в файлах игры нет (старая версия?)" }
    Say ("  " + $c + "  -> " + $mark) $(if ($has) { "Gray" } else { "Yellow" })
}

if (Test-GameRunning) {
    Say "[ВНИМАНИЕ] Dota 2 сейчас запущена. Закрой игру перед установкой/удалением!" "Yellow"
}

if (-not $Yes) {
    $answer = Read-Host $(if ($Remove) { "Удалить перевод из всех найденных установок? [Y/Enter - да, N - нет]" } else { "Установить перевод во все найденные установки? [Y/Enter - да, N - нет]" })
    if ($answer -and ($answer.ToLower() -eq "n")) { Say "Отменено." "Gray"; exit 0 }
}

$stamp = Get-Date -Format "yyyyMMdd_HHmmss"
$backupDir = Join-Path $env:LOCALAPPDATA "DarkCarnivalRU\backup\$stamp"
$ok = 0

foreach ($c in $installs) {
    $gameDir = Join-Path $c "game"

    if ($Remove) {
        $removed = 0
        foreach ($p in $plan) {
            $t = Join-Path $gameDir $p.rel
            if (Test-Path $t) { Remove-Item -LiteralPath $t -Force; $removed++; Say ("  удалён: " + $t) "Gray" }
        }
        foreach ($r in $obsolete) {
            $t = Join-Path $gameDir $r
            if (Test-Path $t) { Remove-Item -LiteralPath $t -Force; $removed++ }
        }
        if ($removed -gt 0) { $ok++; Say ("[" + $c + "] перевод удалён (" + $removed + " файл(ов))") "Green" }
        else { Say ("[" + $c + "] перевод не был установлен - нечего удалять") "Yellow" }
        continue
    }

    try {
        $failed = 0
        foreach ($p in $plan) {
            $t = Join-Path $gameDir $p.rel
            $dir = Split-Path -Parent $t
            try {
                if (-not (Test-Path $dir)) { New-Item -ItemType Directory -Path $dir -Force | Out-Null }
                if (Test-Path $t) {
                    try {
                        if (-not (Test-Path $backupDir)) { New-Item -ItemType Directory -Path $backupDir -Force | Out-Null }
                        Copy-Item -LiteralPath $t -Destination $backupDir -Force
                        Say ("  бэкап прежнего файла: " + $backupDir) "DarkGray"
                    } catch {
                        Say ("  не удалось сделать бэкап (перезаписываю поверх): " + $_.Exception.Message) "Yellow"
                    }
                }
                Copy-Item -LiteralPath $p.src -Destination $t -Force
                Say ("  поставлено: game\" + $p.rel) "DarkGray"
            } catch {
                $failed++
                Say ("  ОШИБКА копирования game\" + $p.rel + ": " + $_.Exception.Message) "Red"
            }
        }
        foreach ($r in $obsolete) {
            $t = Join-Path $gameDir $r
            if (Test-Path $t) { Remove-Item -LiteralPath $t -Force }
        }
        if ($failed -eq 0) { $ok++; Say ("[" + $c + "] перевод установлен") "Green" }
        else { Say ("[" + $c + "] установлен не полностью (" + $failed + " ошибок)") "Yellow" }
    } catch {
        Say ("[" + $c + "] ОШИБКА: " + $_.Exception.Message) "Red"
    }
}

if ($Remove) {
    Say ("Готово. Установок с удалённым переводом: " + $ok) $(if ($ok -gt 0) { "Green" } else { "Yellow" })
} else {
    Say ("Готово. Установок с переводом: " + $ok) "Green"
    Say "Запусти Dota 2 (язык игры - русский) и зайди в ивент Балаган Безумия." "Cyan"
    Say "Если в игре остались английские строки - напиши, какие именно (или скриншот)." "Cyan"
}

try {
    $logDir = Join-Path $env:LOCALAPPDATA "DarkCarnivalRU"
    if (-not (Test-Path $logDir)) { New-Item -ItemType Directory -Path $logDir -Force | Out-Null }
    $logLines | Set-Content -Path (Join-Path $logDir ("install_" + $stamp + ".log")) -Encoding UTF8
} catch {
    Write-Host "(лог не сохранён: $($_.Exception.Message))" -ForegroundColor DarkGray
}
if ($ok -gt 0) { exit 0 } else { exit 1 }
