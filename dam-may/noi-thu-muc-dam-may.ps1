<#
  NOI THU MUC DAM MAY - Giao Su Cui Bap (tu ban 4.32.0)

  Cui Bap tai bao cao danh gia va quyet dinh phe duyet ve thu muc
      Downloads\GiaoSuCuiBap\HoSo
  tren may tinh nay. Tap lenh nay DOI thu muc do vao thu muc dong bo cua mot dich vu
  dam may (iCloud Drive, OneDrive, Dropbox, hoac thu muc do nguoi dung chi) va de lai
  o cho cu mot LOI TAT (junction). Tu do Cui Bap van tai nhu truoc, con tep thi tu len
  dam may va mo duoc tren iPad.

  An toan:
    - KHONG xoa tep nao. Tep da co trong HoSo duoc CHUYEN sang thu muc dam may; tep
      trung ten thi giu ca hai (ban tu may nay them duoi "-may-nay").
    - Chay lai nhieu lan khong sao.
    - Go: chay GO-NOI-THU-MUC-DAM-MAY.bat. Loi tat bi go, tep van nam trong thu muc dam may.

  Google Drive: khong can tap lenh nay. Mo Google Drive cho may tinh, phan cai dat,
  muc "Thu muc tren may tinh cua ban" (Folders from your computer), them thu muc HoSo.

  Cach dung (thuong chi can nhap dup NOI-THU-MUC-DAM-MAY.bat):
    powershell -NoProfile -ExecutionPolicy Bypass -File .\noi-thu-muc-dam-may.ps1
    powershell -NoProfile -ExecutionPolicy Bypass -File .\noi-thu-muc-dam-may.ps1 -DamMay "D:\iCloud Drive"
    powershell -NoProfile -ExecutionPolicy Bypass -File .\noi-thu-muc-dam-may.ps1 -HoSo "D:\Tai ve\GiaoSuCuiBap\HoSo"
    powershell -NoProfile -ExecutionPolicy Bypass -File .\noi-thu-muc-dam-may.ps1 -KiemTra
    powershell -NoProfile -ExecutionPolicy Bypass -File .\noi-thu-muc-dam-may.ps1 -Go

  Tep nay co y chi dung chu ASCII (khong dau): Windows PowerShell 5.1 doc tep
  khong co BOM theo bang ma cua may, chu co dau se bi loi.
#>
[CmdletBinding()]
param(
  [string]$DamMay = '',
  [string]$HoSo = '',
  [ValidatePattern('^[A-Za-z0-9 _.-]{3,60}$')][string]$Ten = 'GiaoSuCuiBap-HoSo',
  [int]$Chon = 0,
  [switch]$Go,
  [switch]$KiemTra,
  [switch]$KhongHoi
)
$ErrorActionPreference = 'Stop'

function Say([string]$Text) { Write-Host $Text }
function Full([string]$Path) { return [System.IO.Path]::GetFullPath($Path).TrimEnd('\') }
function Same([string]$A, [string]$B) { return (Full $A).ToLowerInvariant() -eq (Full $B).ToLowerInvariant() }
function Inside([string]$Child, [string]$Parent) { return ((Full $Child).ToLowerInvariant() + '\').StartsWith((Full $Parent).ToLowerInvariant() + '\') }

# Thu muc Tai xuong cua nguoi dung (co the da doi cho trong Windows).
function Get-Downloads {
  try {
    $key = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Explorer\User Shell Folders'
    $raw = (Get-Item -LiteralPath $key -ErrorAction Stop).GetValue('{374DE290-123F-4565-9164-39C4925E467B}', $null, 'DoNotExpandEnvironmentNames')
    if ($raw) {
      $path = [System.Environment]::ExpandEnvironmentVariables([string]$raw)
      if ($path -and (Test-Path -LiteralPath $path -PathType Container)) { return (Full $path) }
    }
  } catch { }
  return (Full (Join-Path $env:USERPROFILE 'Downloads'))
}

# Thu muc dong bo cua cac dich vu dam may tim thay tren may: danh sach @{ Name; Path }.
function Find-Clouds {
  $found = New-Object System.Collections.Generic.List[object]
  $seen = New-Object System.Collections.Generic.List[string]
  $candidates = @(
    @('iCloud Drive', (Join-Path $env:USERPROFILE 'iCloudDrive')),
    @('iCloud Drive', (Join-Path $env:USERPROFILE 'iCloud Drive')),
    @('OneDrive', $env:OneDrive),
    @('OneDrive', $env:OneDriveConsumer),
    @('OneDrive (co quan)', $env:OneDriveCommercial),
    @('OneDrive', (Join-Path $env:USERPROFILE 'OneDrive')),
    @('Dropbox', (Join-Path $env:USERPROFILE 'Dropbox'))
  )
  foreach ($c in $candidates) {
    $path = [string]$c[1]
    if (-not $path) { continue }
    if (-not (Test-Path -LiteralPath $path -PathType Container)) { continue }
    $key = (Full $path).ToLowerInvariant()
    if ($seen.Contains($key)) { continue }
    $seen.Add($key)
    $found.Add(@{ Name = [string]$c[0]; Path = (Full $path) })
  }
  return $found.ToArray()
}

# Trang thai cua thu muc HoSo: 'missing' | 'folder' | 'link' | 'file'; kem dich neu la loi tat.
function Get-State([string]$Path) {
  # Hoi thang he thong tep: loi tat tro toi thu muc da mat van la mot muc tren dia.
  $attr = -1
  try { $attr = [int](New-Object System.IO.DirectoryInfo($Path)).Attributes } catch { $attr = -1 }
  if ($attr -eq -1) { return @{ Kind = 'missing'; Target = '' } }
  if (($attr -band [int][System.IO.FileAttributes]::Directory) -eq 0) { return @{ Kind = 'file'; Target = '' } }
  if (($attr -band [int][System.IO.FileAttributes]::ReparsePoint) -ne 0) {
    $target = ''
    try { $target = [string](@((Get-Item -LiteralPath $Path -Force).Target)[0]) } catch { $target = '' }
    if ($target.StartsWith('\??\')) { $target = $target.Substring(4) }
    return @{ Kind = 'link'; Target = $target }
  }
  return @{ Kind = 'folder'; Target = '' }
}

# Chuyen mot muc sang thu muc dich; trung ten thi giu ca hai.
function Move-Kept([System.IO.FileSystemInfo]$Item, [string]$ToDir) {
  $name = $Item.Name
  $dest = Join-Path $ToDir $name
  if (Test-Path -LiteralPath $dest) {
    $stem = [System.IO.Path]::GetFileNameWithoutExtension($name)
    $ext = [System.IO.Path]::GetExtension($name)
    $n = 0
    do {
      $n++
      if ($n -eq 1) { $try = $stem + '-may-nay' + $ext } else { $try = $stem + '-may-nay-' + $n + $ext }
      $dest = Join-Path $ToDir $try
    } while (Test-Path -LiteralPath $dest)
  }
  if ($Item.PSIsContainer) { Move-Item -LiteralPath $Item.FullName -Destination $dest }
  else { [System.IO.File]::Move($Item.FullName, $dest) }
  return $dest
}

function Show-Found([object[]]$Clouds, [string]$Source) {
  $state = Get-State $Source
  Say ('Thu muc HoSo cua Cui Bap : ' + $Source)
  if ($state.Kind -eq 'missing') { Say '  -> chua co (Cui Bap chua tai tep nao ve may nay).' }
  elseif ($state.Kind -eq 'folder') { Say ('  -> thu muc thuong, ' + @(Get-ChildItem -LiteralPath $Source -Force).Count + ' muc ben trong.') }
  elseif ($state.Kind -eq 'link') { Say ('  -> DA LA LOI TAT toi: ' + $state.Target) }
  else { Say '  -> la mot TEP, khong phai thu muc.' }
  Say ''
  if ($Clouds.Count -eq 0) { Say 'Chua thay thu muc dong bo dam may nao tren may (iCloud Drive, OneDrive, Dropbox).' }
  else {
    Say 'Thu muc dong bo dam may tim thay:'
    for ($i = 0; $i -lt $Clouds.Count; $i++) { Say ('  ' + ($i + 1) + '. ' + $Clouds[$i].Name + ' : ' + $Clouds[$i].Path) }
  }
}

# ---------------------------------------------------------------- bat dau
if (-not $HoSo) { $HoSo = Join-Path (Join-Path (Get-Downloads) 'GiaoSuCuiBap') 'HoSo' }
$source = Full $HoSo
$clouds = @(Find-Clouds)

if ($KiemTra) { Show-Found $clouds $source; exit 0 }

# ---------------------------------------------------------------- go loi tat
if ($Go) {
  $state = Get-State $source
  if ($state.Kind -ne 'link') { Say ('Khong co loi tat nao de go: ' + $source); exit 0 }
  # Xoa KHONG de quy: chi go loi tat, khong dung toi tep trong thu muc dam may.
  [System.IO.Directory]::Delete($source, $false)
  [void](New-Item -ItemType Directory -Path $source -Force)
  Say 'Da go loi tat. Cui Bap lai luu tep vao thu muc thuong:'
  Say ('  ' + $source)
  if ($state.Target) { Say 'Cac tep da tai van nam trong thu muc dam may:'; Say ('  ' + $state.Target) }
  exit 0
}

# ---------------------------------------------------------------- chon thu muc dam may
$cloud = ''
if ($DamMay) {
  if (-not (Test-Path -LiteralPath $DamMay -PathType Container)) { Say ('Khong thay thu muc dam may: ' + $DamMay); exit 1 }
  $cloud = Full $DamMay
} elseif ($clouds.Count -eq 0) {
  Show-Found $clouds $source
  Say ''
  Say 'Cai iCloud cho Windows (Microsoft Store) hoac dang nhap OneDrive, roi chay lai.'
  Say 'Neu dung dich vu khac, chay:  NOI-THU-MUC-DAM-MAY.bat -DamMay "duong\dan\thu-muc-dong-bo"'
  Say 'Dung Google Drive thi khong can tap lenh nay: xem tep DOC-TRUOC.txt.'
  exit 2
} elseif ($Chon -ge 1 -and $Chon -le $clouds.Count) {
  $cloud = $clouds[$Chon - 1].Path
} elseif ($clouds.Count -eq 1 -and $KhongHoi) {
  $cloud = $clouds[0].Path
} elseif ($KhongHoi) {
  Show-Found $clouds $source
  Say ''
  Say 'Co nhieu dich vu. Chay lai voi -Chon <so> hoac -DamMay "duong\dan".'
  exit 2
} else {
  Show-Found $clouds $source
  Say ''
  $answer = Read-Host ('Go so cua dich vu muon dung (1-' + $clouds.Count + '), hoac Enter de thoi')
  $pick = 0
  if (-not [int]::TryParse($answer, [ref]$pick) -or $pick -lt 1 -or $pick -gt $clouds.Count) { Say 'Da thoi, chua doi gi.'; exit 2 }
  $cloud = $clouds[$pick - 1].Path
}

$target = Full (Join-Path $cloud $Ten)
if ((Get-State $source).Kind -ne 'link' -and (Inside $source $cloud)) {
  Say 'Thu muc HoSo da nam san trong thu muc dong bo, khong can noi:'
  Say ('  ' + $source)
  exit 0
}
if ((Inside $target $source) -or (Inside $source $target)) { Say 'Thu muc dam may va thu muc HoSo khong duoc nam trong nhau.'; exit 1 }

# ---------------------------------------------------------------- noi
$state = Get-State $source
if ($state.Kind -eq 'file') { Say ('Duong dan HoSo dang la mot tep, khong phai thu muc: ' + $source); exit 1 }
if ($state.Kind -eq 'link') {
  if ($state.Target -and (Same $state.Target $target)) {
    Say 'Da noi tu truoc, khong can lam gi them:'
    Say ('  ' + $source)
    Say ('  -> ' + $target)
    exit 0
  }
  Say ('HoSo dang la loi tat toi cho khac: ' + $state.Target)
  Say 'Chay GO-NOI-THU-MUC-DAM-MAY.bat truoc, roi chay lai tap lenh nay.'
  exit 1
}

[void](New-Item -ItemType Directory -Path $target -Force)
$moved = 0
if ($state.Kind -eq 'folder') {
  foreach ($item in @(Get-ChildItem -LiteralPath $source -Force)) {
    try { [void](Move-Kept $item $target); $moved++ }
    catch {
      Say ('Khong chuyen duoc: ' + $item.FullName)
      Say ('  ' + $_.Exception.Message)
      Say 'Dong tep neu dang mo (Excel, trinh xem PDF) roi chay lai. Chua tao loi tat; cac tep da chuyen nam trong:'
      Say ('  ' + $target)
      exit 1
    }
  }
  # Xoa KHONG de quy: con sot muc nao thi lenh nay bao loi chu khong xoa.
  [System.IO.Directory]::Delete($source, $false)
} else {
  $parent = Split-Path -Parent $source
  if ($parent) { [void](New-Item -ItemType Directory -Path $parent -Force) }
}

try { [void](New-Item -ItemType Junction -Path $source -Target $target) }
catch {
  & cmd.exe /c mklink /J "$source" "$target" | Out-Null
  if ((Get-State $source).Kind -ne 'link') {
    [void](New-Item -ItemType Directory -Path $source -Force)
    Say 'Khong tao duoc loi tat. Da tra lai thu muc HoSo thuong; cac tep da chuyen nam trong:'
    Say ('  ' + $target)
    exit 1
  }
}

# Thu: ghi mot tep qua loi tat, phai thay no trong thu muc dam may.
$probe = 'thu-loi-tat-' + [guid]::NewGuid().ToString('N') + '.tmp'
[System.IO.File]::WriteAllText((Join-Path $source $probe), 'ok')
$seen = Test-Path -LiteralPath (Join-Path $target $probe)
[System.IO.File]::Delete((Join-Path $source $probe))
if (-not $seen) { Say 'Loi tat da tao nhung tep ghi qua no khong toi thu muc dam may. Chay GO-NOI-THU-MUC-DAM-MAY.bat de go.'; exit 1 }

Say 'XONG.'
Say ('  Cui Bap van luu vao : ' + $source)
Say ('  Tep that nam trong  : ' + $target)
if ($moved -gt 0) { Say ('  Da chuyen ' + $moved + ' muc co san sang thu muc dam may.') }
Say ''
Say 'Tren iPad: mo ung dung Tep (iCloud Drive) hoac ung dung cua dich vu, vao thu muc:'
Say ('  ' + $Ten)
Say 'May tinh chi can bat luc tai va toi khi dong bo xong.'
exit 0
