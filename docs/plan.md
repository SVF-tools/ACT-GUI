# Development Plan

**Status:** a runnable version exists; [First-version status](#first-version-status) records dated implementation evidence and remaining acceptance gaps. An implementation milestone is not full roadmap acceptance. Module READMEs own current development paths, detailed task acceptance and completion records. This document owns the task index, ACT prerequisites, future integration order and release acceptance.

## Choose the Right Entry

| Your task | Read first |
| --- | --- |
| Change an implemented feature | [Developer guide task chooser](README.md#choose-a-development-task), then the owning module's Change Guide and Validation sections |
| Understand a cross-module handoff | [Workbench map](../visual_bench/README.md#flow-diagram) or [bridge map](../engine_bridge/README.md#flow-diagram) |
| Plan an unsupported capability | The module backlog, then [Cross-repository Work](#cross-repository-work) and the integration slices below |
| Review past acceptance evidence | [First-version status](#first-version-status) and the owning module's task record; rerun relevant checks for a new change |

Roadmap dependencies below are not a file-edit sequence. A feature may reuse a completed lifecycle/storage path without modifying it. Current flows belong in module guides; proposed APIs and future file names stay in their backlogs.

Task dependencies are prerequisites for acceptance, not code-import directions. Developers may build against explicitly labeled fixtures before engine work lands; a fixture alone cannot complete a real ACT integration task. No duration or staffing-throughput estimate is assumed.

## Review fixes, 2026-12-02

The 2026-12-02 GUI review and SVF-tools/ACT-GUI#5 added WS-06, MSV-10, VER-21, VER-22, VER-23, BAB-05 and ES-08: one Verification mode with `verify_once` and BaB, run-time tensor batches, run history across all methods, UNKNOWN guidance, and ACT compatibility wording with an upstream comparison. The catalog baseline moved to SVF-tools/ACT main `6831c11` with regenerated image nets (issue #5); ACT-12 holds the two ACT fixes these runs need. The #5 follow-up (2026-12-05) added MSV-11: Rebuild opens its result, and a built model the active engine cannot load opens as its same-source rebuild. The second follow-up (2026-12-07) added MSV-12 and MSV-13: a built model whose VNN-LIB files left the library says why it cannot be rebuilt, and 3x224x224 inputs no longer overflow the browser's call stack.

## Bootstrap

| ID | Owner | Task | Depends on | Completion evidence |
| --- | --- | --- | --- | --- |
| BASE-01 | A | Pin ACT baseline and inspect real capabilities | None | Record commit, environment/solver, a distributable small model/spec, and the gap list for observation/inspection/control, mapped to ACT-01..05. |
| BASE-02 | B | Bootstrap reproducible tooling, local web entry, and contract generation | None | Validate Python/TypeScript packaging, thin app.tsx/server.py entry points, pinned dependencies, and minimal test/CI commands. Documented development commands start the FastAPI service and the browser dev server on loopback; opening the printed localhost URL loads the workbench shell, which reaches a service health route. The Pydantic→TypeScript/event-schema pipeline runs on a synthetic schema with a drift check. |
| BASE-03 | A | Commit the first real fixture | BASE-01, BASE-02 | The BASE-01 model/spec and one native ACT verification result are stored with provenance (ACT commit, environment, command, hashes) and load through the BASE-02 test tooling. |

BASE-02 does not wait for ACT; only BASE-03 needs the pinned engine. Development access is a browser on the same machine at the documented localhost URL; remote access is a distribution concern (DIST-01).

## Module Task Map

| Module | Owner | Task IDs | Detailed plan |
| --- | --- | --- | --- |
| visual_bench/workspace | C | WS-01, WS-02, WS-03, WS-04, WS-05, WS-06 | [README](../visual_bench/workspace/README.md) |
| visual_bench/model_spec | C | MSV-01, MSV-02, MSV-03, MSV-04, MSV-05, MSV-06, MSV-07, MSV-08 (input provenance views), MSV-09 (VNN-LIB query rows), MSV-10 (run-time tensor batch), MSV-11 (open the rebuild of an unloadable model), MSV-12 (models whose VNN-LIB files left the library), MSV-13 (large inputs without call-stack overflow), MSV-14 (sidebar tabs, search and filter) | [README](../visual_bench/model_spec/README.md) |
| visual_bench/verification | B | VER-01, VER-02, VER-03, VER-04, VER-07 (stop, verdict banner), VER-11 (counterexample save/export), VER-12 (run diagnostics, reproduction snapshot), VER-16 (fuzz worker control channel), VER-17 (BaB tree recording), VER-19 (counterexample against input provenance), VER-21 (run-time tensor batch), VER-22 (one Verification mode, history and UNKNOWN guidance) | [README](../visual_bench/verification/README.md) |
| visual_bench/fuzzing | B (service), C (views) | VER-06, VER-07 (saved counterexamples), VER-15 (option schema and live controls), VER-21 (tensor batch) | [README](../visual_bench/fuzzing/README.md) |
| visual_bench/engine | B | VER-05, VER-08 (ACT branch switching), VER-09 (capability gating), VER-10 (user-entered repositories), VER-23 (compatibility wording and upstream comparison) | [README](../visual_bench/engine/README.md) |
| visual_bench/bab | C | BAB-01, BAB-02, BAB-03, BAB-04, BAB-05 (merged Verification mode) | [README](../visual_bench/bab/README.md) |
| visual_bench/analysis | D | ANA-01, ANA-02, ANA-03 | [README](../visual_bench/analysis/README.md) |
| visual_bench/assistant | B | AI-01, AI-02, AI-03, AI-04 | [README](../visual_bench/assistant/README.md) |
| visual_bench/records | B | REC-01, REC-02, REC-03, REC-04, REC-05 (fuzz command receipts), REC-06 (BaB tree log) | [README](../visual_bench/records/README.md) |
| engine_bridge/engine_session | B | ES-01, ES-02, ES-03, ES-04, ES-05, ES-06, ES-07, ES-08 (upstream comparison) | [README](../engine_bridge/engine_session/README.md) |
| engine_bridge/model_spec | B | MSB-01, MSB-02, MSB-03, MSB-04, MSB-05, MSB-06, MSB-07 (moved to workbench) | [README](../engine_bridge/model_spec/README.md) |
| engine_bridge/execution | B | EXE-01, EXE-02, EXE-03, EXE-04, EXE-05, EXE-06, EXE-07 | [README](../engine_bridge/execution/README.md) |
| engine_bridge/inspection | A | INSP-01, INSP-02, INSP-03 | [README](../engine_bridge/inspection/README.md) |
| engine_bridge/events | A | EVT-01, EVT-02, EVT-03 | [README](../engine_bridge/events/README.md) |

## Integration Slices

These are roadmap acceptance chains, including unimplemented ACT capabilities. They do not describe the order of calls in the current workbench. Fuzzing reuses I2's run lifecycle and records; its current start/live/export paths are in the [fuzzing guide](../visual_bench/fuzzing/README.md#flow-diagram).

| Slice | Required outcome | Main dependency chain |
| --- | --- | --- |
| I1: real model/spec inspection | Open the workbench at the documented localhost URL; display one real graph and specification with correct identity and errors, including missing-ACT and version-mismatch diagnostics | BASE-02 → WS-01/02; BASE-01 → BASE-03 + ES-01/02 → MSB-01/02/03 → VER-01 → MSV-01, then MSV-02/03 |
| I2: real run and minimal persistence | Worker execution, run identity, final ACT result, explicit failure, saved provenance | EXE-01 + REC-01 + VER-01 → VER-02 |
| I3: propagation slice | Manually browse real input-to-output layer states of a completed run, then add available geometry | EXE-01 + ACT-01 → INSP-01 → ANA-01; ACT-04 → INSP-02 → ANA-02. Live run handles and BaB are not required |
| I4: committed BaB and replay | Stable node identity, committed waves, live search tree, wave replay, SSE reconnect | EVT-01 → ACT-03 → EVT-02 → REC-06 + VER-17 → BAB-01 → BAB-02 + BAB-04; PERF-01 sets the tree's node budget. Live inspection handles (ACT-02 → EXE-02) are not required for observation |
| I5: evidence-based AI | Ask about a selected real layer/stage, obtain supported evidence, and navigate to the source; then the same for a committed BaB node | AI-01 + ANA-01 → AI-02; AI-02 + BAB-01 → AI-03. Provider integration is selected and configured in AI-02 |
| I6: controls, advanced analysis, export, and distribution | Shared manual/AI execution, recorded propagation, traceable exports, one-origin build | ACT-05 + EXE-03 → VER-04 → BAB-03/AI-04; INSP-03 + REC-03 → ANA-03; ANA-02 + REC-03 → REC-04; VER-03 → DIST-01 |

The initial delivery sequence was I1, then I2 and I3; first-version implementations now exist with the gaps listed below. I3 needs only a completed run plus ACT-01, so real-provider explanation work (AI-02) can follow I3 without waiting for committed BaB events. I4 depends on the riskiest ACT changes (ACT-02/03) and may proceed in parallel with I3/AI-02 once I2's prerequisites are satisfied.

## Cross-repository Work

A owns ACT public-interface and scientific-semantics work. BASE-01 produces the gap list; each gap is one ACT task below, and the GUI integration task that needs it depends on it explicitly. Module plans define the intended capability rather than asserting it exists.

| ID | Owner | ACT capability | Needed by | Depends on | Completion evidence |
| --- | --- | --- | --- | --- | --- |
| ACT-01 | A | Read layer states (before/after per stage, tensor mapping) for a completed run | INSP-01 | BASE-03 | A native ACT test reads input-to-output stages of the BASE-03 run; absent stages are reported, not zero-filled. |
| ACT-02 | A | Observable run handles: live inspection access, completion, interruption | EXE-02 | BASE-01 | Handle lifecycle and safe read boundary are documented and exercised by a native ACT test. |
| ACT-03 | A | Committed node/wave observation hooks with commit and rollback points. Delivered upstream by SVF-tools/ACT #132 (22693fb, `act/pipeline/gui/bab_gui.py`): `verify_bab_batched` emits one `BaBWave` per committed wave (solved nodes with outcome and bound, new children with their split, frontier, evictions; a wave rolled back after an OOM is discarded before emission) and one `BaBTerminal` through `act_gui.observe`. Importing `bab_gui` before `act.back_end.bab` is circular on 22693fb; the fix is on branch `fix/bab-gui-import-cycle`. BaB on a fixed-shape ONNX input (nn4sys `pensieve_*_parallel`, input [12, 8]) fails on 22693fb once a wave validates two or more SAT lanes (`ce_validate_batched` reshape error); the fix is on branch `fix/fixed-shape-lanes` | EVT-02 | EVT-01 | ACT self-check `python -m act.pipeline.gui.bab_gui` (tree links, evictions, root presolve, counterexample exit) passes on 22693fb; GUI native tests compare the observed run with an unobserved one (EVT-02). No revision field exists; the wave sequence is the commit order. |
| ACT-04 | A | Geometry/projection export with coordinates, representation, and guarantee | INSP-02 | ACT-01 | A native ACT test exports a declared projection with its guarantee; interval-only methods report interval-only. |
| ACT-05 | A | Pause/step/split/cancel at safe boundaries with explicit rejection results | EXE-03 | ACT-02, ACT-03 | Each supported control has a native ACT test, including stale-target and failed-precondition rejection; unsupported controls are declared unsupported. |
| ACT-06 | A | Per-layer, per-neuron propagation records for `verify_once` (branch `act-gui-match` of guanqin-123/ACT, API `act/pipeline/gui/verifier_gui.py`; the branch's `verify_once` dual path also falsifies with the concrete dual witness) | INSP-04, INSP-05 | ACT-01 | Native ACT tests: records keyed by scope/domain/pass/layer/stage/version arrive in propagation order; last versions equal `collect_facts` facts bitwise; dual alpha equals `DualResult.alpha_state`; verdicts bitwise equal with the observer off/on; measured observer-off overhead vs SVF main is reported (< 1% target). |
| ACT-07 | A | `verify_once` dual options: alpha iterations with fixed or recomputed forward bounds and a `DualConfig` optimizer policy (`dual_iters`, `dual_config`, `dual_refresh_forward`; branch `act-gui-match`) | EXE-06, VER-14 | ACT-06 | Defaults keep `verify_once` bitwise unchanged; optimized alpha tightens the dual bound on `bab_deep_mlp` (GUI test `test_dual_alpha_optimization_reaches_act`). |
| ACT-09 | A | BaB settings schema: `act.pipeline.gui.bab_gui.bab_options()` lists every `BaBConfig`/`DualConfig` field except the LLM probe and the BERT preset, plus `max_batch_size`, with kind, limits, choices, pipeline.yaml default and group; `bab_run_config(changes)` returns the ACT-validated `BaBConfig`, `DualConfig` and batch size (branch `feat/bab-gui-options`) | EXE-08, VER-18 | ACT-03 | ACT self-check `python -m act.pipeline.gui.bab_gui` checks field coverage, defaults and rejected settings; GUI native `test_bab_settings_reach_act` runs `bab_deep_mlp` with `lp` and one node. Capability optional on the pinned baseline. |
| ACT-08 | A | Public fuzz option metadata, start/step/change/end records and `FuzzControl` pause/resume/stop/update at batch boundaries (branch `act-gui-match`) | ES-07, EXE-07, VER-15/16 | ACT-06 | GUI native `execution/test_fuzz_control.py` compares observation with the legacy path, verifies updates while paused and stop reasons; `test_fuzz_worker.py` checks both pipe and SIGTERM stop. Capability remains optional on the pinned baseline. |
| ACT-11 | A | A VNN-LIB property's verdict over every query: `synthesize_models_and_seeds_from_specs(cd_group="shape")` stacks queries whose `UNSAFE_LINEAR` row counts differ (each lane repeats its own first row); `create_specs_from_paths` enumerates inputs read only through `Cast` to an integer type (cctsdb_yolo_2023's patch position) as cases of the static remainder network; interval `ARG_EXTREMUM` bounds the candidate index range; act2torch keeps lanes aligned through unit-batch `GATHER`/`TRANSPOSE`; HybridZ concatenates lane by lane (branch `feat/vnncomp2026-instance-queries`, ACT PR #143 on PR #142; merged into `act-gui-integration`) | MSB-08, EXE-09, VER-20 | BASE-03 | ACT CI checks pass on the branch (2026-11-16: act2torch, NetFactory interval, GUI self-checks, the pipeline verify/fuzz VNN-LIB categories with soundness validation); cctsdb patch-1 `idx_00559_0` unsat and patch-3 `idx_05840_0` sat through ACT's runner and the bridge, as in the VNN-COMP 2026 results; ACC instance_1 certifies all 38 queries. Not merged upstream yet. |
| ACT-10 | A | Correct SafeNLP catalogue metadata: 30-128-2 ReLU MLPs on 30-d sentence embeddings, not Transformer token models (ACT PR #140). Dataset text and reconstruction belong to MSV-08 in ACT-GUI; no ACT provenance interface is needed. | MSV-08 | BASE-03 | Metadata correction only; workbench data-reader and reconstruction checks live in `visual_bench/model_spec/provenance.py`. |
| ACT-12 | A | GUI run failures: `ACTFuzzer` crashed writing its report with `coverage_strategy="BestInputCov"`, and `bab_run_config` accepted BaB settings that CLIMB rejects once the run starts. Branch `fix/gui-run-failures` takes the uncovered-neuron summary from GlobalCov and applies `validate_climb_config`. | VER-15, VER-18 | ACT-08, ACT-09 | 2026-12-02: `c13fb0f` and `5d0abc2` on upstream `6831c11`, merged into `act-gui-integration` (`c6835ab`); no upstream PR yet. On that engine `test_fuzz_hyperparameters_reach_act_and_invalid_ones_are_rejected` passes (it fails on the pinned `6831c11` until the fix is upstream), and `bab_climb_enabled` with the `lp` tier returns 422 `invalid_bab_options` before a run is created. |

Each ACT task completes either with a linked ACT issue/PR whose tested commit becomes the new pinned GUI baseline, or with BASE-01 evidence that the current baseline already provides the capability (closed with no ACT change). Keep the GUI baseline pinned; do not silently track ACT main. Switching to another branch in the Engine tab (VER-08) is an explicit, recorded user choice and does not move the pinned baseline.

## Team and Review

- A: ACT interfaces (ACT-01..05), numerical semantics, stable identities, commit/control boundaries, real samples (BASE-01/03), and the engine-facing inspection and events adapters.
- B: tooling, integration, application services, contracts, records, AI orchestration, distribution, and cross-repository coordination.
- C: workbench interaction, browser views, selection state, and AI presentation.
- D, if available: analysis/visualization, performance baselines, and evaluation integration. With three contributors, C implements D-owned views and PERF-01, and B coordinates their integration.

Each task owner supplies its tests. A reviews mathematical semantics; C reviews user-visible behavior. A cross-layer feature has one integrated acceptance result, not separate claims that each side is complete.

## Cross-cutting Tasks

| ID | Owner | Task | Depends on | Completion evidence |
| --- | --- | --- | --- | --- |
| PERF-01 | D | Record performance baselines and draft thresholds | BASE-03 | Record reference hardware, OS, browser versions, fixture sizes, and measurement method for renderer size, event throughput, inspection latency, memory, and observer overhead; A, B, and C agree draft thresholds used by BAB-02 and EVT-03. |
| DIST-01 | B | Package the one-origin distribution | BASE-02, VER-03 | One build serves assets, workers, API, and SSE from a single origin, bound to loopback by default; remote single-user mode refuses to start without HTTPS and configured access authentication; build and start commands are documented. |
| DIST-02 | B | Ship the workbench as a Docker Compose service with GPU support and user-supplied Gurobi licenses | BASE-02, BASE-03, ES-04, VER-05 | `scripts/docker_build.sh` builds one image from the pinned ACT commit; `docker compose up` serves the workbench on loopback; the bridge and service test suites pass inside the container on CPU and, with `deploy/compose.gpu.yaml`, on an NVIDIA GPU with the run result recording a CUDA device; no license file is present in the image. |

## First-version status

The following is historical evidence, not a fresh test report or a replacement for current module guides. Later source-loading, fuzzing and structural additions are recorded in their own rows.

Recorded 2026-11-03 against ACT `deff2fb0c031` (branch CLIMB, tracked tree clean), CPU, conda `act-py312` (Python 3.12, torch 2.11). Evidence: `.venv/bin/python -m pytest` (29 passed, real ACT), `npm test` (5 passed), `npm run typecheck`, `npm run check:types`, plus a headless-Chrome walk-through of the localhost UI (model → BaB run → layer → assistant → export). Fuzzing addition (same day): 39 passed, plus a headless-Chrome walk-through of live and completed fuzz runs on `bab_deep_mlp` and `unsafe_linear` (desktop dark/light, 390 px width).

| Task | State | What exists / what is missing |
| --- | --- | --- |
| BASE-01 | First version | Baseline pinned in `fixtures/catalog.json`. Gap list: no BaB observer (ACT-03), no observable run handles or controls (ACT-02/05), no projection export (ACT-04). Layer reads (ACT-01) already work through public `analyze`. |
| BASE-02 | First version | uv venv on the ACT env, npm/Vite/React/TS, `scripts/dev.sh` on loopback, Pydantic→TS generation with drift check. No CI yet. |
| BASE-03 | First version | `scripts/record_fixtures.py` records 8 ACT nets by path + sha256 + native verdicts (ACT files are not copied; ACT is AGPL-3.0): 4 ACT example nets, plus MNIST (6x100 MLP at eps 0.03 and a falsifiable eps 0.15 variant, conv-small) and CIFAR-10 (conv-med) nets that `scripts/gen_image_nets.py` converts from BaVerLy ONNX models in the ACT checkout through ACT's front end (L-inf box around test image 0, TOP1_ROBUST). Still a fixed catalog: no upload or arbitrary-path loading (MSB `loadModel`). |
| ES-01 | First version | Probe with capabilities, missing-ACT and version-mismatch diagnostics. ES-02 (explicit handles) not started; each call loads the model. |
| MSB-01..03 | First version | JSON ACT nets with box INPUT_SPEC and ASSERT; parity tests vs native DAG/spec. Other spec kinds raise `unsupported_spec`. No A review yet. |
| MSB-04, MSV-04 | First version | Model sources: VNN-LIB instances (ACT `create_specs_from_paths`) and ONNX image classifiers with a chosen MNIST/CIFAR-10 test image and eps; built nets stored content-addressed with their parameters; Load model panel. ACT torchvision-zoo models are not offered (untrained, 3x224x224 inputs exceed the bridge's spec limits). The BaVerLy CIFAR-10 model reaches 36% clean accuracy on raw pixels (no tried normalization exceeds 44%); ACT's interval BIAS transfer function does not accept 4-D constants, so no normalization layer is prepended. |
| MSV-05 | First version | 2026-11-05: built models record the ACT commit and source they were built on; after a branch switch a model whose net the active engine cannot load is marked "needs rebuild" and rebuilds from its recorded settings (`POST /api/models/{id}/rebuild`). See [model_spec](../visual_bench/model_spec/README.md#3-tasks). |
| VER-11 | First version | 2026-11-05: falsified verify_once/BaB runs save ACT's counterexample on the run record and export it as a VNN-COMP witness (Y from ACT's ACTToTorch model) or PNG, like fuzz counterexamples. See [verification](../visual_bench/verification/README.md#3-tasks). |
| VER-12 | First version | 2026-11-05: every run that reaches a worker records diagnostics (warnings, WARNING+ logs, ACT's printed [WARN]/[ERROR] lines, exception chain located at the innermost ACT frame, worker logs, engine snapshot); Run History shows them and downloads a reproduction snapshot with request, ACT net, engine info and `reproduce.py`. See [verification](../visual_bench/verification/README.md#3-tasks). |
| EXE-01 | First version | `verify_once` (interval / dual / hybridz domain, selectable per run) and `verify_bab_batched` (same entry as ACT's pipeline CLI); verdicts match recorded native results. EXE-02/03 blocked on ACT-02/05. |
| INSP-01 | First version | Interval after-states per layer, recorded by the run worker; "before" = predecessor's after. No paging (>65536 values rejected). INSP-02/03 not started. |
| EVT-01 | First version | Coverage audit, reported per run since 2026-11-12: committed waves on ACT with `act.pipeline.gui.bab_gui`, summary-only BaB metadata otherwise. |
| EVT-02, REC-06, VER-17 | First version | 2026-11-12, against SVF-tools/ACT main 22693fb (ACT-03): the worker runs BaB under `engine_bridge/events/bab.py` `BabTreeSink` when `events.bab_nodes` passes, appends each committed wave to the sealed `bab.jsonl` (`records/bab.py`) and sends `verify.bab` SSE events (at most 2/s). Evidence: `engine_bridge/events/test_bab.py` (observed and unobserved BaB agree on verdict and node count; child links), `visual_bench/bab/test_bab.py`. EVT-03 is partial: one CPU overhead measurement in the [events guide](../engine_bridge/events/README.md#task-evidence), no backpressure. |
| VER-01/02 | First version | Wire schemas + generated types; non-blocking start, worker process, failure states, native parity flag. |
| VER-03 | Partial | Ordered lifecycle events over SSE with replay (`after`/Last-Event-ID). No scientific snapshots (needs EVT-02). |
| VER-04 | Partial | Idempotent start (`client_request_id`, 409 on changed parameters). No engine commands exist. |
| REC-01 | First version | Manifest, hashed artifacts, sealed records, hash-checked reads, zip export without absolute paths. |
| REC-02/03 | Partial | Atomic writes, torn-tail recovery, interrupted-run marking, event replay. No commit batches (needs EVT-02). REC-04 export only, no import. |
| WS-01/02 | First version | Selection reducer + latest-request guard (vitest). WS-03 not started. |
| WS-04 | Implemented | Online-visitor bar: `POST /api/presence` heartbeat, in-memory 90 s window (pytest `visual_bench/workspace`). |
| WS-05 | Implemented | Visit history on the same map: per-country visit totals persisted in `presence.json` next to the records root, `GET /api/presence/history` (pytest `visual_bench/workspace`). |
| MSV-01 | First version | Model list, SVG DAG, spec and layer detail on real data; image-shaped specs render as images with sampled perturbations. MSV-02 renderer evaluation and MSV-03 drafts not started. |
| MSV-14 | First version | 2026-12-07: sidebar tabs Build and Library (examples listed in Library); model search kept across tabs; filter by type (VNN-LIB, Image classifier or Example), verdict and run type (vitest `model_spec/modelFilter.test.ts`). See [model_spec](../visual_bench/model_spec/README.md#tasks). |
| ANA-01 | First version | Stepper over recorded layer states, before/after bars, value selection. ANA-02: interval-box 2-D projection only. ANA-03 not started. |
| BAB-01, BAB-02, BAB-04 | First version | 2026-11-12: `GET /api/runs/{id}/bab` and `/bab/nodes/{node_id}` project the recorded waves (`visual_bench/bab/tree.py`); the Verification mode shows the BaB method's tree growing per committed wave, wave replay, subtree focus, wave timeline and node detail (splits, ACT bound, ReLU stability per layer). Older ACT keeps coverage and the final summary. BAB-03 (node actions) not started: ACT exposes no BaB controls. |
| AI-01 | First version | Frozen context, typed evidence, deterministic fake provider, cited ids must resolve. AI-02 needs a real provider (not configured). |
| EXE-04, VER-06 | First version | ACTFuzzer as run method `fuzz` on every catalog model (`engine_bridge/execution/fuzz.py`, worker progress pipe, `fuzz.progress` SSE events, sealed `fuzzing.json`, `GET /api/runs/{id}/fuzzing`, Fuzzing tab with live timeline, strategies, and counterexamples). Progress relies on ACTFuzzer's private `_print_progress`; no public ACT observer exists. Fuzzing reports `falsified` or `unknown`, never `certified`. |
| ES-04, VER-05 | First version | Gurobi probe in a subprocess (`engine_bridge/engine_session/session.py`), license upload/remove/status API and the Engine tab; uploaded license stored 0600 and passed to run workers. Current methods do not use Gurobi. |
| ES-05, ES-06, VER-08..10 | First version | 2026-11-05: the Engine tab switches the imported ACT code between the pinned baseline and a branch head of any ACT fork: operator-configured remotes (`ACT_GUI_ACT_REMOTES`, default SVF-tools and guanqin-123) or an https URL a user enters (remembered once it imports as ACT; `ACT_GUI_ALLOW_CUSTOM_REMOTES=0` disables entry). Entering a URL runs that repository's code on the server, so a public deployment needs access control (DIST-01). A switch restarts the service process, because ACT cannot be re-imported in a running process. Catalog nets, `data/` and `literature/` stay on the baseline `ACT_ROOT`. Every capability is gated on API checks of the ACT symbols its adapter calls (`engine_session/parity.py`), and failing features are disabled in the browser. These are interface checks: a non-baseline commit keeps the `version_mismatch` warning, and its numerical results are not baseline-certified. |
| DIST-02 | First version | `deploy/Dockerfile`, `deploy/compose.yaml` (+ `deploy/compose.gpu.yaml`, `deploy/compose.gurobi.yaml`), `scripts/docker_build.sh`. No registry publishing or CI yet; the pinned ACT commit is not yet pushed upstream. |
| STRUCT-01 | First version | 2026-11-04 module-slice restructure (docs/design.md section 3): per-module `schemas.py`/`service.py`/`routes.py` composed in `workbench.py`; new `fuzzing` and `engine` modules split out of verification; browser `shared/` layer, per-module `api.ts`/`hooks.ts` on TanStack Query, mode registry; tests moved next to their modules; ACT method/option/provenance knowledge moved to `engine_bridge/execution`. HTTP paths and payloads unchanged (`npm run check:types` drift check; the only generated change is a docstring path). |
| DIST-01, PERF-01, REL-01 | Not started | The container serves one origin on loopback, but remote HTTPS/authentication mode is not implemented. |

## Release Acceptance

| ID | Owner | Depends on | Required evidence |
| --- | --- | --- | --- |
| REL-01 | B | MSV-02, MSV-03, WS-03, BAB-03, ANA-03, AI-04, REC-04, EVT-03, ES-03, DIST-01 | Run the real model→verification→BaB→propagation→AI evidence/authorized plan→record/replay/export flow on declared Windows/macOS/Linux browser configurations; record supported engine combinations, performance measurements, and limitations. |

Live fuzz backend milestone (2026-11-06): ACT-08 → ES-07 → EXE-07 → VER-16/REC-05 → VER-15
adds optional public observation, option discovery, worker controls, committed change/pause events,
and persisted command deduplication. Default suite: 156 passed, 24 skipped, 3 known failures.
Native bridge suite: 61 passed, 20 existing baseline/catalog failures; all 17 new native fuzz tests
passed. Wire generation/drift check passed. Exact commands, failure categories, and scope are in
[execution validation](../engine_bridge/execution/README.md#validation). Browser acceptance remains
separate from this backend evidence.

A release may explicitly omit an unsupported control only through a documented scope change: keep the capability disabled, update affected task acceptance, and report the limitation. Do not mark an unimplemented task complete merely because its button is hidden.

## Validation and Completion Rules

Use pure/behavior tests for selection and state, native-versus-adapter parity for scientific data, schema-generation checks for wire contracts, and a few real browser flows for end-to-end behavior. Pair deterministic fake-provider tests with separately reported real-provider evaluation. GPU/solver-specific behavior needs its actual environment before claiming support.

Measure renderer size, event throughput, inspection latency, memory, and observer overhead on recorded hardware/fixture/browser versions; PERF-01 sets draft thresholds before the tasks that need them, and REL-01 confirms them; do not invent performance claims. Three browser engines on one OS do not certify Windows/macOS/Linux.

Each task completion record includes code PR, input/fixture provenance, actual commands/results, ACT/provider versions where relevant, and known limitations. Add tests and lightweight CI with the first behavior; planned source files and commands are not required to exist before their task starts.
