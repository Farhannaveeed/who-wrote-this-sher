@echo off
title Who Wrote This Sher
cd /d "%~dp0"
python -m pip install -r requirements.txt
python run_all.py
if errorlevel 1 goto failed
start "" http://localhost:8000
python -m http.server 8000 -d web
goto end
:failed
echo A step did not finish. Check the error above.
:end
pause
