# NightShift

An autonomous multi-agent developer crew that clears repetitive SonarQube tech-debt and code-quality issues overnight while keeping `main` safe behind isolated branches, automated test gating, and atomic crash recovery.

Built with **Omega**, **SonarQube Cloud**, and a 100% local LLM via **LM Studio** (`qwen2.5-coder-7b-instruct`)—zero cloud LLM API costs and zero repository code sent to external model providers.

## Agent Crew Architecture

| Agent | Role | Responsibility |
| :--- | :--- | :--- |
| **Scout** | Issue Triage | Polls SonarQube Cloud on a schedule and prioritizes open issues (`BLOCKER` -> `MINOR`), skipping already-processed keys. |
| **Surgeon** | Targeted Remediation | Checks out an isolated `nightshift/fix-<issueKey>` branch and applies a minimal fix via local LM Studio inference. |
| **Gatekeeper** | Automated Verification | Runs `npm test` on the fix branch. Commits passing patches and rolls back any fix that breaks tests. |
| **Briefer** | Shift Handoff | Generates `MORNING_REPORT.md` and `runs/MORNING_REPORT.md` with shift duration, counts, branches, and commit hashes. |

## Safety & Fault-Tolerance Design

* **Human-in-the-loop branch isolation:** Every fix is committed to its own `nightshift/fix-*` branch instead of overwriting `main`, allowing engineers to review and merge safely in the morning.
* **Atomic checkpointing:** Step-level progress is persisted atomically to `.nightshift-checkpoint.json` (temp file + rename) so an unexpected kill or power loss resumes cleanly from the last completed step.
* **Test-gated rollbacks:** Failed fixes never linger—Gatekeeper resets failed changes and logs the rollback reason in the Morning Report.
* **Hardened command execution:** Git and `npm test` run via resolved absolute executable paths (`src/utils/exec.js`) with zero `PATH`-based shell injection risks.

## Verified 8-Hour Unattended Shift Proof

* **Shift Window:** `2026-12-20T11:25Z` - `2026-12-20T19:25Z` (**8.00 hours**, 33 continuous Scout polls)
* **Target Repository:** [`Imran001Sk-sudo/nightshift-sandbox`](https://github.com/Imran001Sk-sudo/nightshift-sandbox)
* **Results:** **5/5 `MAJOR` issues fixed | 0 rollbacks | 0 crashes**
* **Evidence Files:** [`runs/night-shift.log`](./runs/night-shift.log) | [`runs/MORNING_REPORT.md`](./runs/MORNING_REPORT.md) | [`MORNING_REPORT.md`](./MORNING_REPORT.md)

| Issue Key | Severity | File | Isolated Branch | Commit |
| :--- | :--- | :--- | :--- | :--- |
| `AaKTMeJcuEQoGrBCOMo2` | `MAJOR` | `src/discount.js` | `nightshift/fix-AaKTMeJcuEQoGrBCOMo2` | `2b42c05` |
| `AaKTMeJkuEQoGrBCOMo4` | `MAJOR` | `src/formatter.js` | `nightshift/fix-AaKTMeJkuEQoGrBCOMo4` | `6f1f360` |
| `AaKTMeH1uEQoGrBCOMo0` | `MAJOR` | `src/inventory.js` | `nightshift/fix-AaKTMeH1uEQoGrBCOMo0` | `ffe4672` |
| `AaKTMeH1uEQoGrBCOMo1` | `MAJOR` | `src/inventory.js` | `nightshift/fix-AaKTMeH1uEQoGrBCOMo1` | `d034265` |
| `AaKTMeJguEQoGrBCOMo3` | `MAJOR` | `src/validator.js` | `nightshift/fix-AaKTMeJguEQoGrBCOMo3` | `4874a0e` |

> **Note on later polls (`5 open, 0 new`):** By design, fixes remain on separate `nightshift/fix-*` branches awaiting human review rather than auto-merging to `main`. Scout tracks handled issue keys so subsequent polls monitor for genuinely new issues without re-patching already-fixed ones.

## Quick Start

### Prerequisites
* Node.js 18+
* [LM Studio](https://lmstudio.ai/) running locally with `qwen2.5-coder-7b-instruct` loaded on port `1234`
* A [SonarQube Cloud](https://sonarcloud.io/) project and API token

### Setup & Run
1. Clone the repository and install dependencies:
   ```bash
   git clone [https://github.com/Imran001Sk-sudo/nightshift.git](https://github.com/Imran001Sk-sudo/nightshift.git)
   cd nightshift
   npm install
   ```
2. Copy `.env.example` to `.env` and set your local values (`TARGET_REPO_PATH`, `SONAR_HOST_URL`, `SONAR_TOKEN`, `SONAR_PROJECT_KEY`, `LM_STUDIO_BASE_URL`, `LM_STUDIO_MODEL`, and optional `GIT_PATH`).
3. Start an unattended shift:
   ```bash
   npm start
   ```

Logs stream to `runs/night-shift.log` and the final summary is written to `MORNING_REPORT.md` and `runs/MORNING_REPORT.md`.

## License

MIT — see [LICENSE](./LICENSE).
