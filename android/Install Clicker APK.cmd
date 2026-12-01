@echo off
setlocal enableextensions
pushd "%~dp0" || (
  echo Extract the ZIP to your Windows Downloads folder and try again.
  pause
  exit /b 1
)

set "clicker_exit=1"
set "clicker_apk=app\build\outputs\apk\debug\app-debug.apk"
if not exist "%clicker_apk%" (
  echo APK not found. Double-click Build Clicker APK.cmd in this folder first.
  goto done
)

set "clicker_adb="
if defined ANDROID_HOME if exist "%ANDROID_HOME%\platform-tools\adb.exe" set "clicker_adb=%ANDROID_HOME%\platform-tools\adb.exe"
if not defined clicker_adb if defined ANDROID_SDK_ROOT if exist "%ANDROID_SDK_ROOT%\platform-tools\adb.exe" set "clicker_adb=%ANDROID_SDK_ROOT%\platform-tools\adb.exe"
if not defined clicker_adb if exist "%LOCALAPPDATA%\Android\Sdk\platform-tools\adb.exe" set "clicker_adb=%LOCALAPPDATA%\Android\Sdk\platform-tools\adb.exe"
if not defined clicker_adb (
  where adb.exe >nul 2>&1
  if errorlevel 1 (
    echo ADB not found. Install Android SDK Platform-Tools through Android Studio's SDK Manager.
    goto done
  )
  set "clicker_adb=adb.exe"
)

echo Installing Clicker on the USB-connected Android phone...
"%clicker_adb%" -d install -r "%clicker_apk%"
set "clicker_exit=%errorlevel%"
if "%clicker_exit%"=="0" (
  echo Open Clicker from your phone's app drawer.
) else (
  echo Check the message above. Unlock your phone and approve USB debugging if prompted.
)

:done
popd
pause
exit /b %clicker_exit%
