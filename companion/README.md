# Axes Agent Desktop Companion

Installable desktop companion application for **AxesHub**.  
Relocates agent development execution (files, git, builds, terminal, tests) to your own computer while preserving the exact same AxesHub web interface.

---

## 1. Installation

### Requirements
- Node.js 18+ (or standalone pre-packaged binary)
- Git installed on your system

### Quick Run
```bash
# Clone or download the companion
cd companion

# Pair with your AxesHub account
node dist/cli.js pair <pairing_credential> <axeshub_url> <workspace_path> [device_name]

# Start background runner
node dist/cli.js start
```

---

## 2. Pairing Workflow

1. Open **AxesHub** → **Developer Settings** → **Agent Devices**.
2. Click **Connect New Device** to generate a single-use pairing code (e.g. `axh_pair_axp_...`).
3. Run:
   ```bash
   axes-companion pair axh_pair_axp_xxxxxxxxxxxxxxxx
   ```
4. The companion generates a local Ed25519 cryptographic key pair and securely stores private credentials inside your operating system's credential vault:
   - **Windows:** Windows Credential Manager & Data Protection API (DPAPI)
   - **macOS:** Keychain Services
   - **Linux:** Secret Service API / encrypted user keyring
5. Start the companion:
   ```bash
   axes-companion start
   ```
6. Return to your AxesHub workspace — your tasks, builds, and edits now execute directly on your machine.

---

## 3. Security Highlights

- **Zero Plaintext Secrets:** No credentials stored in plaintext JSON or dotfiles.
- **Strict Workspace Jail:** Operations are cryptographically restricted to your authorized repository folder. All path traversals (`..`) and symlink escapes outside the workspace are blocked.
- **Stripped Subprocess Environment:** All child processes have sensitive host tokens (`SUPABASE_*`, `*_SECRET`, `*_KEY`) stripped before invocation.
- **Instant Revocation:** Revoking a device in AxesHub terminates all active sessions immediately.
