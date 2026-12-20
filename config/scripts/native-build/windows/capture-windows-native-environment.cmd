@echo off
chcp 65001 >nul
call "%LANY_WINDOWS_VSDEVCMD%" -no_logo -arch=%LANY_WINDOWS_NATIVE_ARCH% -host_arch=%LANY_WINDOWS_NATIVE_ARCH%
if errorlevel 1 exit /b 1
echo LANY_WINDOWS_NATIVE_ENVIRONMENT
set
