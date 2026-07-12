---
name: server
description: Start, stop, restart, and check the status of the Society Connect backend (FastAPI/uvicorn, port 8000) and frontend (Next.js, port 3000) dev servers. Use when the user wants to run the app locally, restart it after changes, check whether it's running, view recent server logs, or shut it down.
user-invocable: true
allowed-tools:
  - Read
  - PowerShell
  - Bash
---

# /server — Start/Stop Dev Servers

Manages the backend and frontend dev servers as detached background
processes tracked by PID files, so they survive independently of any single
Claude Code session and can be stopped later (even in a different
conversation).

Arguments passed: `$ARGUMENTS`

Dispatch on the first token of `$ARGUMENTS`. Second token (optional) selects
the target: `backend`, `frontend`, or `all` (default: `all`). If the first
token is empty or unrecognized, print usage:

```
/server start [backend|frontend|all]    launch dev server(s) in the background
/server stop  [backend|frontend|all]    stop dev server(s)
/server restart [backend|frontend|all]  stop then start
/server status                          show whether each server is running
/server logs  [backend|frontend]        show recent output
```

All commands run from the project root (`C:\Users\Administrator\Desktop\society-connect`)
using the **PowerShell** tool — process management (`Start-Process -PassThru`,
`taskkill /T /F`) is far more reliable on Windows than trying to background
a job through Git Bash.

## State layout

- State dir: `.claude\.server-state\` (create with
  `New-Item -ItemType Directory -Force` if missing — it's gitignored)
- `.claude\.server-state\backend.pid` / `frontend.pid` — PID of the launched
  process
- `.claude\.server-state\backend.log` / `frontend.log` — stdout+stderr of
  that server

## `start [backend|frontend|all]`

For each requested target:

1. **Already tracked?** If the pid file exists, check
   `Get-Process -Id <pid> -ErrorAction SilentlyContinue`. If it's alive,
   report "already running (PID <pid>)" and skip — do not start a second
   copy.
2. **Port already occupied by something untracked?** Before launching, check
   the port with
   `Test-NetConnection -ComputerName localhost -Port <port> -InformationLevel Quiet -WarningAction SilentlyContinue`.
   If it's in use but there's no (or a stale) pid file, tell the user another
   process already owns port 8000/3000 and ask whether to leave it alone or
   find and stop it — don't silently kill unrelated processes.
3. **Launch:**
   - Backend (port 8000):
     ```powershell
     $p = Start-Process -FilePath "backend\.venv\Scripts\python.exe" `
       -ArgumentList "-m","uvicorn","main:app","--reload","--port","8000" `
       -WorkingDirectory "backend" `
       -RedirectStandardOutput "..\.claude\.server-state\backend.log" `
       -RedirectStandardError "..\.claude\.server-state\backend-err.log" `
       -WindowStyle Hidden -PassThru
     $p.Id | Out-File -Encoding ascii .claude\.server-state\backend.pid
     ```
   - Frontend (port 3000):
     ```powershell
     $p = Start-Process -FilePath "cmd.exe" `
       -ArgumentList "/c","npm run dev" `
       -WorkingDirectory "frontend" `
       -RedirectStandardOutput "..\.claude\.server-state\frontend.log" `
       -RedirectStandardError "..\.claude\.server-state\frontend-err.log" `
       -WindowStyle Hidden -PassThru
     $p.Id | Out-File -Encoding ascii .claude\.server-state\frontend.pid
     ```
   Use `-WorkingDirectory` exactly as shown — paths in the launched command
   are relative to it (hence `..\.claude\...` for the log path).
4. **Confirm it came up.** Wait ~2-3 seconds, then tail the log
   (`Get-Content -Tail 20 .claude\.server-state\backend.log`) and/or probe
   the port with `Test-NetConnection`. Backend is ready when the log shows
   `Uvicorn running` or `Application startup complete`; frontend when it
   shows `Ready in`. If neither appears within ~10s, show the log tail so
   the user can see what went wrong instead of just declaring success.
5. Report the URL(s): backend → http://localhost:8000 (docs at
   http://localhost:8000/docs), frontend → http://localhost:3000.

## `stop [backend|frontend|all]`

For each requested target:

1. If no pid file, report "not running (no tracked PID)" — do not guess at
   killing unrelated python/node processes.
2. Read the PID, then kill the whole process tree (uvicorn `--reload` and
   `npm run dev` both spawn child processes that a plain `Stop-Process`
   would orphan):
   ```powershell
   taskkill /PID <pid> /T /F
   ```
3. Remove the pid file (`Remove-Item .claude\.server-state\backend.pid`).
4. If `taskkill` reports the PID wasn't found, the process had already died
   — just clean up the stale pid file and note that.

## `restart [backend|frontend|all]`

Run `stop` for the target(s), then `start` for the same target(s).

## `status`

For each of backend/frontend:

- If a pid file exists and `Get-Process -Id <pid>` succeeds, report
  "running (PID <pid>)" plus the port reachability
  (`Test-NetConnection -ComputerName localhost -Port <port> -InformationLevel Quiet -WarningAction SilentlyContinue`).
- If the pid file exists but the process is gone, report "stale pid file —
  not running" and clean it up.
- If no pid file, report "not running".

## `logs [backend|frontend]`

`Get-Content -Tail 50 .claude\.server-state\<target>.log` (and the
`-err.log` if it has content). If no target given, show both.

---

## Implementation notes

- Never use `taskkill /F` (kill-all) or `Stop-Process` matched by process
  *name* — always target the specific tracked PID so unrelated python/node
  processes on the machine are left alone.
- `.claude\.server-state\` holds only PIDs and logs, never secrets — but it's
  still gitignored (add the entry if it isn't already there) since it's
  machine-local runtime state.
- If `backend\.venv\Scripts\python.exe` doesn't exist, stop and tell the
  user the virtualenv isn't set up yet rather than falling back to system
  Python (this project has had confusion from deps landing in the wrong
  Python before).
