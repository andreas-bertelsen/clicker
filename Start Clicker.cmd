@echo off
setlocal enableextensions
pushd "%~dp0" || (
  echo Clicker could not open this folder. Extract the ZIP to your Windows Downloads folder and try again.
  pause
  exit /b 1
)
"%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe" -NoProfile -ExecutionPolicy Bypass -File "%CD%\platform\start-windows.ps1" %*
set "clicker_exit=%errorlevel%"
popd
if not "%clicker_exit%"=="0" pause
exit /b %clicker_exit%
