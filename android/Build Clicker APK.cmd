@echo off
setlocal enableextensions
pushd "%~dp0" || (
  echo Extract the ZIP to your Windows Downloads folder and try again.
  pause
  exit /b 1
)

if exist "%ProgramFiles%\Android\Android Studio\jbr\bin\javac.exe" set "JAVA_HOME=%ProgramFiles%\Android\Android Studio\jbr"
if exist "%LOCALAPPDATA%\Android\Sdk\platforms\android-35\android.jar" (
  set "ANDROID_HOME=%LOCALAPPDATA%\Android\Sdk"
  set "ANDROID_SDK_ROOT=%LOCALAPPDATA%\Android\Sdk"
)

call gradlew.bat :app:assembleDebug
set "clicker_exit=%errorlevel%"
if "%clicker_exit%"=="0" (
  echo.
  echo APK ready at app\build\outputs\apk\debug\app-debug.apk
  start "" explorer.exe /select,"%CD%\app\build\outputs\apk\debug\app-debug.apk"
)
popd
pause
exit /b %clicker_exit%
