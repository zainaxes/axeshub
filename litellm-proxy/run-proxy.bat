@echo off
setlocal

cd /d "%~dp0"
if exist .env (
    for /f "usebackq tokens=*" %%a in (.env) do (
        set "%%a"
    )
)

echo ========================================================
echo Starting AxesHub Open-Source LiteLLM Proxy on port 4000...
echo Master Key: %LITELLM_MASTER_KEY%
echo ========================================================

litellm --config config.yaml --port 4000 --host 127.0.0.1
