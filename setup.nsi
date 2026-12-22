Unicode True
Name "Folio Press Pro"
Caption "Folio Press Pro 7.0 Setup"
VIProductVersion "7.0.0.0"
VIAddVersionKey /LANG=1033 "ProductName" "Folio Press Pro"
VIAddVersionKey /LANG=1033 "FileDescription" "Folio Press Pro 7.0 Windows x64 Setup"
VIAddVersionKey /LANG=1033 "FileVersion" "7.0.0.0"
VIAddVersionKey /LANG=1033 "ProductVersion" "7.0.0"
VIAddVersionKey /LANG=1033 "LegalCopyright" "Folio Press Pro contributors · GPL-3.0-only"
OutFile "pro/FolioPress-Pro-7.0-x64.exe"
Icon "icon.ico"
RequestExecutionLevel user
InstallDir "$LOCALAPPDATA\Programs\Folio Press Pro"
SetCompressor zlib
!include "MUI2.nsh"
!define MUI_ICON "icon.ico"
!define MUI_WELCOMEPAGE_TITLE "Install Folio Press Pro 7.0"
!define MUI_WELCOMEPAGE_TEXT "Close Folio Press Pro and back up your issues before continuing. This setup installs the Windows x64 editor for your account.$\r$\n$\r$\nFor offline translation and narration, open Mayek AI → Packages after setup. You can download the optional packages or import them from a drive."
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
 WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\FolioPressPro" "DisplayVersion" "7.0.0"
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
