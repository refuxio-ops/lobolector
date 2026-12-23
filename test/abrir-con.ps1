# Pregunta a Windows qué programas ofrece en «Abrir con» para .pdf
Add-Type -TypeDefinition @'
using System;using System.Collections.Generic;using System.Runtime.InteropServices;
[ComImport,Guid("F04061AC-1659-4a3f-A954-775AA57FC083"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
public interface IAssocHandler{[PreserveSig]int GetName([MarshalAs(UnmanagedType.LPWStr)]out string n);[PreserveSig]int GetUIName([MarshalAs(UnmanagedType.LPWStr)]out string n);}
[ComImport,Guid("973810ae-9599-4b88-9e4d-6ee98c9552da"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
public interface IEnumAssocHandlers{[PreserveSig]int Next(uint c,out IAssocHandler h,out uint f);}
public static class AC{[DllImport("shell32.dll",CharSet=CharSet.Unicode)]static extern int SHAssocEnumHandlers(string e,int f,out IEnumAssocHandlers h);
public static List<string> List(string ext,int filter){var l=new List<string>();IEnumAssocHandlers e;Marshal.ThrowExceptionForHR(SHAssocEnumHandlers(ext,filter,out e));IAssocHandler h;uint n;while(e.Next(1,out h,out n)==0&&n==1){string a;h.GetUIName(out a);l.Add(a);}return l;}}
'@
$l = [AC]::List('.pdf', 1)
Write-Host "Abrir con (recomendados): $($l -join ' | ')"
if ($l -notcontains 'LoboLector') { throw 'LoboLector no aparece en «Abrir con»' }
