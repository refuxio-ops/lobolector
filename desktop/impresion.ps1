# Ayudante de impresion: recibe ordenes por la entrada estandar (JSON en base64, una por linea) y responde igual con el prefijo "R:".
# Solo usa componentes de Windows (.NET). Sin acentos en este archivo para que Windows PowerShell lo lea bien.
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
Add-Type -AssemblyName System.Drawing, System.Printing, ReachFramework
Add-Type -TypeDefinition @'
using System;using System.Runtime.InteropServices;
public static class Lobo {
  [DllImport("kernel32.dll",SetLastError=true)] static extern IntPtr GlobalAlloc(uint f, UIntPtr n);
  [DllImport("kernel32.dll")] static extern IntPtr GlobalLock(IntPtr h);
  [DllImport("kernel32.dll")] static extern bool GlobalUnlock(IntPtr h);
  [DllImport("kernel32.dll")] public static extern IntPtr GlobalFree(IntPtr h);
  [DllImport("winspool.drv",CharSet=CharSet.Unicode,SetLastError=true)] static extern bool OpenPrinter(string n, out IntPtr h, IntPtr d);
  [DllImport("winspool.drv")] static extern bool ClosePrinter(IntPtr h);
  [DllImport("winspool.drv",CharSet=CharSet.Unicode,SetLastError=true)] static extern int DocumentProperties(IntPtr w, IntPtr h, string n, IntPtr o, IntPtr i, int f);
  public static IntPtr ToGlobal(byte[] b){IntPtr h=GlobalAlloc(0x42,(UIntPtr)b.Length);IntPtr p=GlobalLock(h);Marshal.Copy(b,0,p,b.Length);GlobalUnlock(h);return h;}
  // Abre la ventana de preferencias del fabricante. Devuelve null si se cancela.
  public static byte[] Prefs(string name, byte[] dm, long owner){IntPtr h;if(!OpenPrinter(name,out h,IntPtr.Zero))throw new System.ComponentModel.Win32Exception();
    IntPtr a=IntPtr.Zero,o=IntPtr.Zero;try{int n=DocumentProperties(IntPtr.Zero,h,name,IntPtr.Zero,IntPtr.Zero,0);if(n<=0)throw new System.ComponentModel.Win32Exception();
      n=Math.Max(n,dm.Length)+1024;a=Marshal.AllocHGlobal(n);o=Marshal.AllocHGlobal(n);Marshal.Copy(new byte[n],0,a,n);Marshal.Copy(new byte[n],0,o,n);Marshal.Copy(dm,0,a,dm.Length);
      int r=DocumentProperties(new IntPtr(owner),h,name,o,a,2|4|8);if(r<0)throw new System.ComponentModel.Win32Exception();if(r!=1)return null;
      int size=(ushort)Marshal.ReadInt16(o,68)+(ushort)Marshal.ReadInt16(o,70);byte[] b=new byte[size];Marshal.Copy(o,b,0,size);return b;
    }finally{if(a!=IntPtr.Zero)Marshal.FreeHGlobal(a);if(o!=IntPtr.Zero)Marshal.FreeHGlobal(o);ClosePrinter(h);}}
}
'@

function Get-Queue($name) {
  $srv = New-Object System.Printing.LocalPrintServer
  $q = $srv.GetPrintQueues([System.Printing.EnumeratedPrintQueueTypes[]]@('Local', 'Connections')) | Where-Object { $_.FullName -eq $name } | Select-Object -First 1
  if (!$q) { throw "NO_IMPRESORA" }
  $q
}
function To-Ticket($xml) {
  if ($xml -match '<!DOCTYPE') { throw 'XML no admitido' }
  $m = New-Object System.IO.MemoryStream(, [Text.Encoding]::UTF8.GetBytes($xml))
  New-Object System.Printing.PrintTicket($m)
}
function To-Xml($stream) { $stream.Position = 0; (New-Object System.IO.StreamReader($stream, [Text.Encoding]::UTF8)).ReadToEnd() }
function Get-Base($q, $xml) {
  if ($xml) { return To-Ticket $xml }
  $t = $null
  try { $t = $q.UserPrintTicket } catch {}
  if (!$t) { $t = $q.DefaultPrintTicket }
  $t
}
function To-Devmode($q, $ticket) {
  $c = New-Object System.Printing.Interop.PrintTicketConverter($q.FullName, [System.Printing.Interop.PrintTicketConverter]::MaxPrintSchemaVersion)
  try { , $c.ConvertPrintTicketToDevMode($ticket, [System.Printing.Interop.BaseDevModeType]::UserDefault, [System.Printing.PrintTicketScope]::JobScope) } finally { $c.Dispose() }
}
function Do-List {
  $d = (New-Object System.Drawing.Printing.PrinterSettings).PrinterName
  @{ default = $d; printers = @([System.Drawing.Printing.PrinterSettings]::InstalledPrinters | ForEach-Object { [string]$_ }) }
}
function Do-Caps($r) {
  $q = Get-Queue $r.printer
  $t = Get-Base $q $r.ticket
  # La orientacion y las copias las gestiona LoboLector
  $t.PageOrientation = 'Portrait'; $t.CopyCount = 1
  $conflict = $false
  if ($r.delta) { $m = $q.MergeAndValidatePrintTicket($t, (To-Ticket $r.delta)) } else { $m = $q.MergeAndValidatePrintTicket($t, $null) }
  $t = $m.ValidatedPrintTicket; $conflict = "$($m.ConflictStatus)" -ne 'NoConflict'
  $ps = New-Object System.Drawing.Printing.PrinterSettings; $ps.PrinterName = $r.printer
  $off = $false; try { $q.Refresh(); $off = $q.IsOffline } catch {}
  @{ ticket = To-Xml $t.GetXmlStream(); caps = To-Xml $q.GetPrintCapabilitiesAsXml($t); conflict = $conflict; offline = $off; maxCopies = $ps.MaximumCopies; driver = "$($q.QueueDriver.Name)" }
}
function Do-Prefs($r) {
  $q = Get-Queue $r.printer
  $b = [Lobo]::Prefs($q.FullName, (To-Devmode $q (Get-Base $q $r.ticket)), [long]$r.hwnd)
  if (!$b) { return @{ cancelled = $true } }
  $c = New-Object System.Printing.Interop.PrintTicketConverter($q.FullName, [System.Printing.Interop.PrintTicketConverter]::MaxPrintSchemaVersion)
  try { $t = $c.ConvertDevModeToPrintTicket($b, [System.Printing.PrintTicketScope]::JobScope) } finally { $c.Dispose() }
  @{ ticket = To-Xml $t.GetXmlStream() }
}
function Do-Print($r) {
  $q = Get-Queue $r.printer
  $dm = To-Devmode $q (Get-Base $q $r.ticket)
  $doc = New-Object System.Drawing.Printing.PrintDocument
  $doc.PrintController = New-Object System.Drawing.Printing.StandardPrintController
  $doc.DocumentName = $r.name
  $doc.PrinterSettings.PrinterName = $r.printer
  $h = [Lobo]::ToGlobal($dm)
  try { $doc.PrinterSettings.SetHdevmode($h); $doc.DefaultPageSettings.SetHdevmode($h) } finally { [void][Lobo]::GlobalFree($h) }
  $doc.DefaultPageSettings.PrinterSettings = $doc.PrinterSettings
  $pages = @($r.pages); $n = [int]$r.copies; $duplex = [bool]$r.duplex
  if ($n -gt 1 -and $n -le $doc.PrinterSettings.MaximumCopies) { $doc.PrinterSettings.Copies = [int16]$n; $doc.PrinterSettings.Collate = [bool]$r.collate }
  elseif ($n -gt 1) {
    # La impresora no hace copias por si misma: se repiten las hojas
    $doc.PrinterSettings.Copies = 1; $all = New-Object System.Collections.ArrayList
    if ($duplex -and $pages.Count % 2) { $pages += $null }
    if ($r.collate) { for ($c = 0; $c -lt $n; $c++) { foreach ($p in $pages) { [void]$all.Add($p) } } }
    else { $u = if ($duplex) { 2 } else { 1 }; for ($i = 0; $i -lt $pages.Count; $i += $u) { for ($c = 0; $c -lt $n; $c++) { for ($k = 0; $k -lt $u; $k++) { [void]$all.Add($pages[$i + $k]) } } } }
    $pages = $all.ToArray()
  }
  if ($r.file) { $doc.PrinterSettings.PrintToFile = $true; $doc.PrinterSettings.PrintFileName = $r.file }
  $script:jobPages = $pages; $script:jobI = 0; $script:jobErr = $null
  $doc.add_QueryPageSettings({ param($s, $e) $p = $script:jobPages[$script:jobI]; if ($p) { $e.PageSettings.Landscape = [bool]$p.land } })
  $doc.add_PrintPage({ param($s, $e)
    try {
      $p = $script:jobPages[$script:jobI]
      if ($p) {
        $img = [System.Drawing.Image]::FromFile($p.file)
        try {
          $e.Graphics.PageUnit = [System.Drawing.GraphicsUnit]::Display
          $b = $e.PageBounds
          $e.Graphics.DrawImage($img, [System.Drawing.RectangleF]::new(-$e.PageSettings.HardMarginX, -$e.PageSettings.HardMarginY, $b.Width, $b.Height))
        } finally { $img.Dispose() }
      }
      $script:jobI++; $e.HasMorePages = $script:jobI -lt $script:jobPages.Count
    } catch { $script:jobErr = $_.Exception.Message; $e.Cancel = $true }
  })
  $doc.Print(); $doc.Dispose()
  if ($script:jobErr) { throw $script:jobErr }
  @{ ok = $true; sides = $pages.Count }
}

[Console]::Out.WriteLine('LISTO')
while ($null -ne ($line = [Console]::In.ReadLine())) {
  if (!$line.Trim()) { continue }
  $r = $null
  try {
    $r = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($line)) | ConvertFrom-Json
    $o = switch ($r.cmd) { 'list' { Do-List } 'caps' { Do-Caps $r } 'prefs' { Do-Prefs $r } 'print' { Do-Print $r } default { throw 'Orden desconocida' } }
  } catch { $x = $_.Exception; while ($x.InnerException) { $x = $x.InnerException }; $o = @{ error = $x.Message; at = "$($_.InvocationInfo.ScriptLineNumber)" } }
  $o.id = $r.id
  [Console]::Out.WriteLine('R:' + [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes(($o | ConvertTo-Json -Depth 6 -Compress))))
}
