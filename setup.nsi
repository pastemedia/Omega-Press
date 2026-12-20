Unicode True
Name "Folio Press Pro"
OutFile "pro/FolioPress-Pro-2.0-x64.exe"
Icon "icon.ico"
RequestExecutionLevel user
InstallDir "$LOCALAPPDATA\Programs\Folio Press Pro"
SetCompressor zlib
!include "MUI2.nsh"
!define MUI_ICON "icon.ico"
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_INSTFILES
!define MUI_FINISHPAGE_RUN "$INSTDIR\FolioPress.exe"
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"
Section
 SetOutPath "$INSTDIR"
 File /r /x electron.exe /x default_app.asar "build\win\*.*"
 WriteUninstaller "$INSTDIR\Uninstall.exe"
 CreateShortcut "$DESKTOP\Folio Press Pro.lnk" "$INSTDIR\FolioPress.exe"
 CreateShortcut "$SMPROGRAMS\Folio Press Pro.lnk" "$INSTDIR\FolioPress.exe"
 WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\FolioPressPro" "DisplayName" "Folio Press Pro"
 WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\FolioPressPro" "DisplayVersion" "2.0.0"
 WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\FolioPressPro" "DisplayIcon" "$INSTDIR\FolioPress.exe"
 WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\FolioPressPro" "UninstallString" '"$INSTDIR\Uninstall.exe"'
SectionEnd
Section "Uninstall"
 Delete "$DESKTOP\Folio Press Pro.lnk"
 Delete "$SMPROGRAMS\Folio Press Pro.lnk"
 DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\FolioPressPro"
 !include "build\remove.nsh"
 Delete "$INSTDIR\Uninstall.exe"
 RMDir "$INSTDIR"
SectionEnd
