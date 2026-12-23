; Registro de LoboLector como lector de PDF para el usuario actual (lista «Abrir con» y Aplicaciones predeterminadas)
!macro customInstall
  WriteRegStr HKCU "Software\Classes\LoboLector.pdf" "" "Documento PDF"
  WriteRegStr HKCU "Software\Classes\LoboLector.pdf\DefaultIcon" "" "$INSTDIR\LoboLector.exe,0"
  WriteRegStr HKCU "Software\Classes\LoboLector.pdf\Application" "ApplicationName" "LoboLector"
  WriteRegStr HKCU "Software\Classes\LoboLector.pdf\Application" "ApplicationIcon" "$INSTDIR\LoboLector.exe,0"
  WriteRegStr HKCU "Software\Classes\LoboLector.pdf\shell\open" "FriendlyAppName" "LoboLector"
  WriteRegStr HKCU "Software\Classes\LoboLector.pdf\shell\open\command" "" '"$INSTDIR\LoboLector.exe" "%1"'
  WriteRegStr HKCU "Software\Classes\.pdf\OpenWithProgids" "LoboLector.pdf" ""
  WriteRegStr HKCU "Software\Classes\Applications\LoboLector.exe" "FriendlyAppName" "LoboLector"
  WriteRegStr HKCU "Software\Classes\Applications\LoboLector.exe\shell\open\command" "" '"$INSTDIR\LoboLector.exe" "%1"'
  WriteRegStr HKCU "Software\Classes\Applications\LoboLector.exe\SupportedTypes" ".pdf" ""
  WriteRegStr HKCU "Software\LoboLector\Capabilities" "ApplicationName" "LoboLector"
  WriteRegStr HKCU "Software\LoboLector\Capabilities" "ApplicationDescription" "Lector y editor de PDF de Refuxio de Lobos"
  WriteRegStr HKCU "Software\LoboLector\Capabilities\FileAssociations" ".pdf" "LoboLector.pdf"
  WriteRegStr HKCU "Software\RegisteredApplications" "LoboLector" "Software\LoboLector\Capabilities"
  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, p 0, p 0)'
!macroend
!macro customUnInstall
  DeleteRegKey HKCU "Software\Classes\LoboLector.pdf"
  DeleteRegValue HKCU "Software\Classes\.pdf\OpenWithProgids" "LoboLector.pdf"
  DeleteRegKey HKCU "Software\Classes\Applications\LoboLector.exe"
  DeleteRegKey HKCU "Software\LoboLector"
  DeleteRegValue HKCU "Software\RegisteredApplications" "LoboLector"
  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, p 0, p 0)'
!macroend
