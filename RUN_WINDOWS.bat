@echo off
title StudyMind AI Study Planner

echo.
echo  ==========================================
echo    🧠  StudyMind AI Study Planner
echo  ==========================================
echo.

REM ── Step 1: Check Python ──────────────────
python --version >nul 2>&1
IF ERRORLEVEL 1 (
    echo  ❌ Python not found!
    echo     Download from: https://www.python.org/downloads/
    echo     Make sure to check "Add Python to PATH" during install.
    pause
    exit /b
)
echo  ✅ Python found

REM ── Step 2: Install dependencies ──────────
echo  📦 Installing dependencies...
pip install flask flask-cors requests python-dotenv -q
IF ERRORLEVEL 1 (
    echo  ❌ pip install failed. Try running as Administrator.
    pause
    exit /b
)
echo  ✅ Dependencies installed

REM ── Step 3: Check API key ─────────────────
IF "%ANTHROPIC_API_KEY%"=="" (
    echo.
    echo  ⚠️  ANTHROPIC_API_KEY is not set!
    echo.
    set /p ANTHROPIC_API_KEY="  Paste your Anthropic API key here: "
    echo.
)
echo  ✅ API Key: %ANTHROPIC_API_KEY:~0,12%...

REM ── Step 4: Open browser after 2 seconds ──
echo  🌐 Opening browser...
timeout /t 2 >nul
start http://127.0.0.1:5000

REM ── Step 5: Run Flask ─────────────────────
echo.
echo  🚀 Starting server... (Press Ctrl+C to stop)
echo  ==========================================
echo.
python app.py

pause
