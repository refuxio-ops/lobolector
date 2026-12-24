@echo off
title Buscador de impresoras - Refuxio de Lobos
echo.
echo  Buscando impresoras en este equipo y en tu red. Tarda menos de un minuto.
echo  Solo mira: no instala ni cambia nada.
echo.
set "YO=%~f0"
powershell -NoProfile -ExecutionPolicy Bypass -Command "$s=[IO.File]::ReadAllText($env:YO); $m='#'+'==PS=='; Invoke-Expression $s.Substring($s.LastIndexOf($m))"
if not defined SIN_PAUSA pause
exit /b
#==PS==
$ErrorActionPreference = 'SilentlyContinue'; $ProgressPreference = 'SilentlyContinue'
$o = New-Object System.Collections.ArrayList
function W($t) { [void]$o.Add([string]$t); Write-Host $t }
W "INFORME DE IMPRESORAS - $env:COMPUTERNAME - $(Get-Date -Format 'dd/MM/yyyy HH:mm')"
W "Windows: $((Get-CimInstance Win32_OperatingSystem).Caption)"
W ''; W '== 1. Impresoras instaladas en este equipo =='
$pp = @(Get-Printer)
foreach ($p in $pp) { $pt = Get-PrinterPort -Name $p.PortName; W "- $($p.Name) | controlador: $($p.DriverName) | puerto: $($p.PortName) $($pt.PrinterHostAddress) | estado: $($p.PrinterStatus)" }
if (!$pp) { W '(ninguna)' }
W ''; W '== 2. Controladores de impresora instalados =='
Get-PrinterDriver | ForEach-Object { W "- $($_.Name)" }
W ''; W '== 3. Impresoras USB o detectadas por Windows =='
$pn = @(Get-PnpDevice -PresentOnly | Where-Object { $_.Class -in 'Printer', 'PrintQueue', 'WSDPrintDevice', 'Image' -or $_.InstanceId -match 'USBPRINT|WSDPRINT' })
foreach ($d in $pn) { W "- $($d.FriendlyName) | $($d.Class) | $($d.Status)" }
if (!$pn) { W '(ninguna)' }
W ''; W '== 4. Busqueda en la red =='
$snmp = [byte[]](0x30,0x29,0x02,0x01,0x00,0x04,0x06,0x70,0x75,0x62,0x6C,0x69,0x63,0xA0,0x1C,0x02,0x04,0x01,0x02,0x03,0x04,0x02,0x01,0x00,0x02,0x01,0x00,0x30,0x0E,0x30,0x0C,0x06,0x08,0x2B,0x06,0x01,0x02,0x01,0x01,0x01,0x00,0x05,0x00)
$n = 0; $vistas = @{}
foreach ($c in (Get-NetIPConfiguration | Where-Object { $_.IPv4DefaultGateway -and $_.NetAdapter.Status -eq 'Up' })) {
  $ip = [string]@($c.IPv4Address)[0].IPAddress; $base = $ip.Substring(0, $ip.LastIndexOf('.')); if ($vistas[$base]) { continue }; $vistas[$base] = 1
  W "Red $base.x (este equipo: $ip, conexion: $($c.InterfaceAlias))"
  $t = foreach ($i in 1..254) { foreach ($port in 9100, 631, 515) { $k = New-Object Net.Sockets.TcpClient; [pscustomobject]@{ ip = "$base.$i"; port = $port; k = $k; r = $k.BeginConnect("$base.$i", $port, $null, $null) } } }
  Start-Sleep -Milliseconds 3500
  $ok = @($t | Where-Object { $_.r.IsCompleted -and $_.k.Connected }); $t | ForEach-Object { $_.k.Close() }
  foreach ($g in ($ok | Group-Object ip)) {
    $n++; $a = $g.Name; $mod = ''; $web = ''
    try { $u = New-Object Net.Sockets.UdpClient; $u.Client.ReceiveTimeout = 2000; [void]$u.Send($snmp, $snmp.Length, $a, 161); $e = New-Object Net.IPEndPoint ([Net.IPAddress]::Any), 0; $x = $u.Receive([ref]$e); $q = [Text.Encoding]::ASCII.GetString($x); $j = $q.LastIndexOf([char]0x01 + [string][char]0x01 + [char]0x01 + [char]0x00); if ($j -ge 0) { $mod = ($q.Substring($j + 4) -replace '[^\x20-\x7E]', ' ').Trim() } } catch {} finally { $u.Close() }
    foreach ($pr in 'http', 'https') { if (!$web) { try { [Net.ServicePointManager]::ServerCertificateValidationCallback = { $true }; $h = (Invoke-WebRequest "${pr}://$a/" -UseBasicParsing -TimeoutSec 5).Content; if ($h -is [byte[]]) { $h = [Text.Encoding]::UTF8.GetString($h) }; if ($h -match '(?is)<title[^>]*>(.*?)</title>') { $web = $matches[1].Trim() } } catch {} } }
    $dns = ''; try { $dns = [Net.Dns]::GetHostEntry($a).HostName } catch {}
    $mac = (Get-NetNeighbor -IPAddress $a | Select-Object -First 1).LinkLayerAddress
    W "- $a | puertos: $(($g.Group.port | Sort-Object) -join ', ') | modelo: $mod | pagina: $web | nombre: $dns | MAC: $mac"
  }
}
if (!$n) { W '(no se ha encontrado ninguna impresora en la red)' }
$dir = [Environment]::GetFolderPath('Desktop'); if (!$dir) { $dir = $env:TEMP }
$f = Join-Path $dir 'informe-impresoras.txt'; [IO.File]::WriteAllLines($f, [string[]]$o, (New-Object Text.UTF8Encoding $true))
Write-Host ''; Write-Host "Listo. El informe esta en tu escritorio: informe-impresoras.txt" -ForegroundColor Yellow
if (!$env:SIN_PAUSA) { Start-Process notepad.exe "`"$f`"" }
