@echo off
setlocal EnableExtensions
chcp 65001 >nul
cd /d "%~dp0"
call "%~dp0تحديث_البيانات_والرفع.bat" --setup
