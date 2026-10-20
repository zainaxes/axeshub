@echo off
setlocal

echo ========================================================
echo   zedot Shopify Android APK Builder
echo ========================================================

:: 1. Verify JDK 21
if exist "C:\Program Files\Java\jdk-21.0.12" (
    set "JAVA_HOME=C:\Program Files\Java\jdk-21.0.12"
    echo [OK] Using JDK 21: %JAVA_HOME%
) else (
    echo [!] Warning: JDK 21 not found at default path. Ensure JAVA_HOME is configured to Java 17 or 21.
)

:: 2. Check Android SDK
if "%ANDROID_HOME%"=="" (
    if exist "%LOCALAPPDATA%\Android\Sdk" (
        set "ANDROID_HOME=%LOCALAPPDATA%\Android\Sdk"
    )
)

if "%ANDROID_HOME%"=="" (
    echo.
    echo [ERROR] Android SDK not detected on this machine.
    echo Please install Android Studio or set ANDROID_HOME.
    echo In the meantime, you can push your changes to GitHub to trigger the
    echo automated cloud APK builder in .github/workflows/build-apps.yml
    echo.
    pause
    exit /b 1
)

echo [OK] Using Android SDK: %ANDROID_HOME%
echo sdk.dir=%ANDROID_HOME:\=\\%> android\local.properties

:: 3. Sync Web Assets to Android
echo.
echo [*] Syncing Capacitor Android assets...
call npx cap sync android

:: 4. Assemble Debug APK
echo.
echo [*] Building Android Debug APK...
cd android
call gradlew.bat assembleDebug

echo.
echo ========================================================
echo   Build Finished!
echo   APK output location:
echo   android\app\build\outputs\apk\debug\app-debug.apk
echo ========================================================
pause
