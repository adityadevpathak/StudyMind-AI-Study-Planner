#!/bin/bash

echo ""
echo "=========================================="
echo "   🧠  StudyMind AI Study Planner"
echo "=========================================="
echo ""

# Step 1: Check Python
if ! command -v python3 &>/dev/null; then
    echo "❌ Python3 not found. Install from https://www.python.org"
    exit 1
fi
echo "✅ Python found: $(python3 --version)"

# Step 2: Install dependencies
echo "📦 Installing dependencies..."
pip3 install flask flask-cors requests python-dotenv -q
echo "✅ Dependencies installed"

# Step 3: Check API key
if [ -z "$ANTHROPIC_API_KEY" ]; then
    echo ""
    echo "⚠️  ANTHROPIC_API_KEY is not set!"
    echo -n "   Paste your Anthropic API key: "
    read -r ANTHROPIC_API_KEY
    export ANTHROPIC_API_KEY
fi
echo "✅ API Key: ${ANTHROPIC_API_KEY:0:12}..."

# Step 4: Open browser
sleep 2 && open "http://127.0.0.1:5000" 2>/dev/null || \
           xdg-open "http://127.0.0.1:5000" 2>/dev/null &

# Step 5: Run
echo ""
echo "🚀 Starting server at http://127.0.0.1:5000"
echo "   Press Ctrl+C to stop"
echo "=========================================="
python3 app.py
