#!/bin/bash
# Opened in Terminal by state_server.py (POST /live), so the camera uses Terminal's permission.
cd "$(dirname "$0")/.." && exec venv/bin/python live_system.py
