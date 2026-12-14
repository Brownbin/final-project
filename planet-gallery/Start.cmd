@echo off
setlocal
pushd "%~dp0" || exit /b 1
if not exist "Planet-Gallery.html" goto missing
if not exist "launch.py" goto missing
py -3 -I -c "import sys; sys.exit(sys.version_info < (3,8))" >nul 2>&1
if not errorlevel 1 (
    py -3 -I "launch.py"
    goto finish
)
python -I -c "import sys; sys.exit(sys.version_info < (3,8))" >nul 2>&1
if not errorlevel 1 (
    python -I "launch.py"
    goto finish
)
echo Python 3.8+ not found. Opening offline HTML instead.
start "" "%~dp0Planet-Gallery.html"
goto done
:missing
echo Extract the entire ZIP before opening Start.cmd.
pause
goto done
:finish
if errorlevel 1 pause
:done
popd
endlocal
