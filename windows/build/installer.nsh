!macro customWelcomePage
  !insertmacro MUI_PAGE_WELCOME
!macroend
; '모든 사용자 / 나만' 고르는 단계를 건너뛰고 지금 사용자에게 설치 (관리자 암호가 필요 없음)
!macro customInstallMode
  StrCpy $isForceCurrentInstall "1"
!macroend
