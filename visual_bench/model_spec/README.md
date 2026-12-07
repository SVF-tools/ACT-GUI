# Model and Specification View

The model sidebar has two tabs: `Build` (Type → Model → Parameters) and `Library` (built models, newest first, then the catalog's example networks, marked `example`). Library has a search and a type (VNN-LIB, Image classifier or Example) / verdict / run-type filter ([modelFilter.ts](modelFilter.ts)), kept across tabs and model selections, and shows each model's latest verdict per run type. Source models can be materialized as a run-time tensor batch through `POST /api/models/{model_id}/batch`.

**Current responsibility and status.** This module lists, searches and filters pinned and built models, loads supported VNN-LIB and classifier sources, serves ACT-backed model descriptions and dataset samples, and renders the network and input or output specification. MSV-01 and MSV-04 are implemented. MSV-02 and MSV-03 remain backlog. C owns the views, B integrates the service, and A reviews variable and constraint semantics.

The module owns presentation and content addressed model snapshots. It does not reinterpret ACT semantics, calculate bounds, or replace unsupported specifications with boxes. ACT-side loading and description are [engine_bridge/model_spec](../../engine_bridge/model_spec/README.md). Run creation is [verification](../verification/README.md), engine readiness is [engine](../engine/README.md), and selection is [workspace](../workspace/README.md). See the [parent flow diagram](../README.md#flow-diagram) and [project development entry point](../../docs/README.md#choose-a-development-task).

## Change Guide

| Goal | Required edits | Conditional edits / reused path |
| --- | --- | --- |
| Show a new description field | [schemas.py](schemas.py), [service.py](service.py) mapping, consuming view/tests; generate wire.ts | [bridge model_spec](../../engine_bridge/model_spec/README.md#change-guide) only if the neutral description lacks the field. Routes/hooks/API only for endpoint/query changes. |
| Support a new source | [bridge source builder](../../engine_bridge/model_spec/sources.py), [schemas.py](schemas.py), [service.py](service.py), [LoadPanel.tsx](LoadPanel.tsx), source tests | Existing POST /api/models transport can remain if its operation is unchanged. |
| Change model search or filters | [modelFilter.ts](modelFilter.ts), [modelFilter.test.ts](modelFilter.test.ts), [ModelList.tsx](ModelList.tsx) | Sidebar tabs and search/filter state are in [app.tsx](../app.tsx). Verdicts come from verification runs; no server change. |
| Change graph or input-image presentation | [ModelGraph.tsx](ModelGraph.tsx), [SpecPanel.tsx](SpecPanel.tsx), [InputDomain.tsx](InputDomain.tsx) as relevant | Shared pixels helpers only when reusable rendering changes; no ACT or model-identity change for presentation. |
| Show where an input comes from | [service.py](service.py) `provenance` / `nearest`, [TextProvenance.tsx](TextProvenance.tsx), [SpecPanel.tsx](SpecPanel.tsx), shared [BandChart.tsx](../shared/ui/BandChart.tsx) and [Neighbours.tsx](../shared/ui/Neighbours.tsx) | [provenance.py](provenance.py) reads and rebuilds workbench dataset metadata; show text only for the exact recorded instance hash. No ACT provenance API is required. |
| Change content identity or persistence | [service.py](service.py), persistence/hash tests | [verification](../verification/README.md#change-guide) only when its model ID/path contract changes. |
| Add editable specification drafts | MSV-03 backlog: define validation and new immutable model references first | No general draft API exists today. Preserve old runs' pinned snapshots. |

## Flow Diagram

Arrows are labeled as calls, results, or events. Neighboring modules are named explicitly and linked in the block tables. HTTP transport may be grouped; views use hooks or props, never direct fetch calls.

### List and describe a model

```mermaid
flowchart TB
  View["ModelList and ModelGraph"] --> Hooks["model_spec/hooks.ts"]
  Hooks -- "GET models and description" --> Routes["model_spec/routes.py"]
  Routes --> Service["ModelService"]
  Service -- "engine gate" --> Engine["engine.EngineService"]
  Service -- "path and sha256" --> Catalog["catalog.json or var/models"]
  Service -- "describe_model" --> Bridge["engine_bridge/model_spec"]
  Bridge -- "neutral description" --> Service
  Service -- "ModelSummary or ModelDescriptionOut" --> View
  View -- "selected layer" --> Workspace["workspace"]
```

| Block | Code entry | Contract or artifact | Neighbor handoff |
| --- | --- | --- | --- |
| List | `ModelService.models` | Catalog and derived model summaries with methods and sha256 | [Verification](../verification/README.md) uses method list |
| Describe | `ModelService.describe` | `ModelDescriptionOut` with stable layer IDs, shapes, input bounds, and output constraints | [Analysis](../analysis/README.md) and [workspace](../workspace/README.md) use IDs |
| Select | [ModelGraph.tsx](ModelGraph.tsx) | Layer selection is presentation state, not ACT computation | [Workspace](../workspace/README.md) owns global selection |

### Find a model in the sidebar

```mermaid
flowchart TB
  App["app.tsx<br/>sidebar tab and ModelQuery"] -->|"Build tab"| Load["LoadPanel.tsx<br/>Type → Model → Parameters"]
  App -->|"Library tab: models, runs, query"| List["ModelList.tsx<br/>built models, then examples"]
  Models["useModels"] -->|"ModelSummary list"| App
  Runs["verification useRuns"] -->|"RunOut list"| App
  List -->|"listed models, runs, query"| Filter["modelFilter.ts<br/>available / matchesFilter"]
  Filter -->|"tags in scope, matching models, latest verdicts"| List
  List -->|"search text and filter"| App
  List -->|"selected model ID"| Sel["workspace selection"]
```

| Block | Code entry | Contract or artifact | Neighbor handoff |
| --- | --- | --- | --- |
| Sidebar tabs | `SIDE_TABS` in [app.tsx](../app.tsx) | `Build` or `Library`; Guide opens `Build` | [Workspace](../workspace/README.md) tour targets `load` and `models` |
| Result per model | `latestResults` in [modelFilter.ts](modelFilter.ts) | Latest workbench run per run type, else the catalog's recorded result; shown as a chip per run type (`verify: certified`) | Verdicts are ACT's, read from [verification](../verification/README.md) runs |
| Filter | `matchesFilter`, `available` | Values of one filter are OR-ed, filters AND-ed; run type narrows the verdict; only tags in the current list are offered | Pure, no fetch |
| Search | `matchesText` in [ModelList.tsx](ModelList.tsx) | Model ID, title, description and source parameters | Presentation only |

### Load and persist a source

```mermaid
flowchart TB
  Load["LoadPanel.tsx"] -- "source request" --> Hooks["useLoadModel"]
  Hooks -- "POST /api/models" --> Routes["model_spec/routes.py"]
  Routes --> Service["ModelService.load"]
  Service -- "engine gate" --> Engine["EngineService"]
  Service -- "build source" --> Bridge["engine_bridge/model_spec"]
  Bridge -- "ACT net temp file" --> Service
  Service -- "sha256 and metadata" --> Store[("var/models")]
  Service -- "201 new or 200 existing ModelSummary" --> Load
```

| Block | Code entry | Contract or artifact | Neighbor handoff |
| --- | --- | --- | --- |
| Source request | `LoadVnnlibRequest`, `LoadTorchRequest` | Relative VNN-LIB paths (`onnx` lists one path per network of a multi-network property, comma-separated), classifier source, index or indices, eps | Bridge validates source availability |
| Build | `ModelService.load` | Content addressed `<kind>-<sha12>` model and `.meta.json` | Derived model can be used by [verification](../verification/README.md) |
| Repeat load | `model_id` from sha256 | Same content returns 200 and existing model | No duplicate build is required |

### Render an input specification

```mermaid
flowchart TB
  App["app.tsx"] -->|"Selected model ID"| Hook["useModel query"]
  Hook -->|"GET model description"| API["routes / ModelService"]
  API -->|"ModelDescriptionOut"| Hook
  Hook -->|"Model props via app.tsx"| View["SpecPanel / InputDomain"]
  View -->|"Display-only samples and bounds"| Pixels["Input images and numeric detail"]
  View -->|"Model ID"| Prov["useProvenance query"]
  Prov -->|"GET provenance"| API
  API -->|"ProvenanceOut from dataset metadata"| Prov
  API -->|"Instance path or input-space point"| Data["provenance.py<br/>dataset sidecar"]
  Data -->|"Source record or nearest examples"| API
  Prov -->|"Source sentence and point"| Text["TextProvenance / BandChart"]
```

| Block | Code entry | Contract or artifact | Neighbor handoff |
| --- | --- | --- | --- |
| Description | `InputSpecOut`, `OutputSpecOut` | ACT shape, bounds, center, dataset, constraint text, and true class; bounds and center are omitted above `DISPLAY_VALUES` (3x224x224) values per row, and the panel says so | No browser reinterpretation of constraints |
| Image view | [InputDomain.tsx](InputDomain.tsx) | Clean, bounds, heat map, and sampled display perturbations | Samples are visual only, not verification evidence |
| Provenance | [TextProvenance.tsx](TextProvenance.tsx), [textDiff.ts](textDiff.ts), shared [BandChart.tsx](../shared/ui/BandChart.tsx) | Recorded source sentence, class names, replayed variants with word differences, match status, and the box with the source point | Text only from metadata matching this exact instance hash |
| Navigation | [ModelGraph.tsx](ModelGraph.tsx) | Stable layer ID | [Workspace](../workspace/README.md) and [analysis](../analysis/README.md) consume selection |

## Validation

Run the module's real ACT tests and its browser tests (synthetic data, no ACT):

```bash
.venv/bin/python -m pytest visual_bench/model_spec
npx vitest run --root visual_bench model_spec
```

Acceptance is observable when catalog models list their pinned sha256 and methods, a valid VNN-LIB or classifier source returns 201 then 200 for the same content, the model survives service restart, descriptions preserve ACT layer IDs and shapes, samples return the requested dataset row, a model the active engine cannot load is reported as `load_failed`, rebuilds from its recorded parameters and from then on opens as that rebuild (or, when its VNN-LIB files left the library, lists them and is not offered a rebuild), and invalid paths or sources return structured errors. In the sidebar, search and filter narrow the Library list and are kept across tabs and model selections.

Run `npm run gen:types` after changing `schemas.py`, then `npm run check:types`. Do not hand edit `visual_bench/generated/wire.ts`. Do not claim tests were run unless the command and result are recorded.

The source-text sidecar is dataset metadata, stored under the benchmark directory;
its existing hashes and format are retained. Offline reconstruction and both helper
self-checks share the same module:

```bash
.venv/bin/python -m visual_bench.model_spec.provenance --help
.venv/bin/python -m visual_bench.model_spec.provenance --self-check
```

The builder loads optional encoder/dataset packages only when rebuilding. Normal
queries do not run the encoder, import ACT, or change verification results.

## Reference and Backlog

<details>
<summary>Current files, routes and contracts</summary>

## Current Files and Contracts

| Layer | Entry | Contract or artifact | Owner for handoff |
| --- | --- | --- | --- |
| Wire | [schemas.py](schemas.py) | Model summaries, source requests, samples, layers, input and output specs | `generated/wire.ts` is generated from Pydantic models |
| Dataset metadata | [provenance.py](provenance.py) | Sidecar reader, nearest examples, offline SafeNLP builder; existing `act.input_provenance/1` data format is retained | No ACT imports or engine capability |
| Service | [service.py](service.py) | `models`, `sources`, `sample`, `load`, `rebuild`, `describe`, `provenance`, `nearest`; content addressed built models with `built_with` (ACT commit and source), `engine_check` and `rebuilt_as` (for a model the active engine cannot load, the same-source model it built or loads), `missing_sources` (VNN-LIB files of a built model that the library no longer has); input provenance from local dataset metadata (`available` or `none`, independent of the ACT version) | Engine gate is `engine.EngineService`; ACT descriptions are bridge owned; dataset metadata is workbench owned |
| HTTP | [routes.py](routes.py) | `/api/models`, `/api/models/{id}`, `POST /api/models/{id}/rebuild`, `/api/sources`, `/api/sources/sample`, `GET /api/models/{id}/provenance`, `POST /api/models/{id}/provenance/nearest` | Verification consumes model IDs and methods |
| Browser data | [api.ts](api.ts), [hooks.ts](hooks.ts) | Queries for models, descriptions, sources, samples, provenance and nearest known examples (`useProvenance`, `useRowProvenance`, `useNearest`, also used by fuzzing and verification); load, rebuild and batch refetch only the model list (`refreshModelList`), never the cached descriptions | Shared query keys own cache identity |
| Model filter | [modelFilter.ts](modelFilter.ts) | `ModelQuery` (search text and filter), `latestResults`, `matchesFilter`, `available` | Reads verification runs; `app.tsx` owns the query state |
| Views | [LoadPanel.tsx](LoadPanel.tsx), [ModelList.tsx](ModelList.tsx), [ModelGraph.tsx](ModelGraph.tsx), [SpecPanel.tsx](SpecPanel.tsx), [InputDomain.tsx](InputDomain.tsx), [TextProvenance.tsx](TextProvenance.tsx), [RebuildNotice.tsx](RebuildNotice.tsx) | Load (Type → Model → Parameters, with find by source sentence), model list (Library: built models then examples, search, filter, verdict chips), graph, spec (vector boxes as a band chart), image-domain, provenance and sample presentation; rebuild offer for a model the active engine cannot load, or why it cannot be rebuilt (`missing_sources`); `app.tsx` opens its `rebuilt_as` instead | Workspace owns selection and navigation |
| Tests | [test_model_spec.py](test_model_spec.py), [test_provenance_data.py](test_provenance_data.py), [test_provenance.py](test_provenance.py), [hooks.test.ts](hooks.test.ts), [textDiff.test.ts](textDiff.test.ts), [modelFilter.test.ts](modelFilter.test.ts) (synthetic) | Real ACT loads, idempotency, persistence, descriptions, samples, engine-check, rebuild and rebuild links, a model whose VNN-LIB file left the library, structured errors; provenance available / none, neighbours and their errors; batch row labels and the model-list refresh; word differences; model filter | Bridge loader tests cover ACT source adaptation |


</details>

<details>
<summary>Task acceptance and planned capabilities</summary>

## Tasks

<a id="3-tasks"></a>

The task IDs and dependencies remain stable. MSV-04 is the implemented loading slice and appears in the parent task index.

| ID | Deliverable | Depends on | Completion evidence |
| --- | --- | --- | --- |
| MSV-01 | Deliver real description list/detail UI | VER-01, WS-02 | A real sample shows correct layer shapes, tensor edges, and specification variables with loading/error states. |
| MSV-02 | Evaluate and wrap the network renderer | MSV-01 | Show stable IDs, external selection, node callbacks, resize, worker/assets, and browser findings; document a fallback if the candidate fails. |
| MSV-03 | Validate specification drafts | MSV-01, MSB-03 | Invalid variable mappings are explained; a valid change creates a new reference and cannot mutate an existing run. |
| MSV-04 | Load models from VNN-LIB and torch sources | MSB-04, MSV-01 | `LoadPanel.tsx` in the sidebar's Build tab, as Type → Model → Parameters: VNN-LIB (benchmark, network, property) and Image classifier (classifier, test-image index with preview and label, eps slider, batch size with a per-image picker: a batch of several test images builds one net with a row per image (fuzzing and Verification; BaB needs one image), and the Specification panel shows it one row at a time). `POST /api/models` builds through the bridge and returns the content-addressed model (201 new, 200 existing); loaded models appear under Library with their parameters, and selecting one prefills the form so a new image/eps rebuilds a new snapshot. Flat VNN-LIB image vectors of known datasets are drawn as H x W x C (cora_2024 convention). |
| MSV-05 | Flag and rebuild models built on another ACT engine | MSV-04, VER-08 | `ModelService.load` records `built_with` (commit, baseline or remote/branch) in `.meta.json`. `ModelSummary.engine_check` is `same_commit` when the active engine built it, otherwise the outcome of the first describe on the active commit (`loads` / `load_failed`) or `unchecked`; model files are never scanned eagerly (built models can be GBs). `ModelList.tsx` marks `load_failed` ("needs rebuild") and untried models from another commit; `RebuildNotice.tsx` replaces the load error with a button that calls `POST /api/models/{id}/rebuild`, which rebuilds the recorded source settings through `load`; the workspace then opens the new model (MSV-11); the old model and its runs are kept. Evidence: `test_model_spec.py::test_model_from_another_engine_is_flagged_when_it_fails_to_load_and_rebuilds`. |
| MSV-07 | Load multi-network VNN-LIB properties | MSB-06, MSV-04 | `/api/sources` lists an instance whose `instances.csv` row names several networks (VNN-COMP `[(role, path), ...]`, e.g. monotonic_acasxu_2026, isomorphic_acasxu_2026) with `onnx` holding the paths comma-separated in network order, only while the active engine has `source.vnnlib.multi_network`; `LoadVnnlibRequest` validates every path and `load` requires that capability. The VNN-LIB Network list names such a network `f + g` (`hooks.ts` `netStem`). Evidence: `test_model_spec.py::test_invalid_model_loads_are_structured_errors` (path outside the benchmark in the second network). |
| MSV-08 | Show where a VNN-LIB input comes from | MSV-04, MSV-01 | `provenance.py` owns sidecar reading, hash matching, nearest-example lookup and offline SafeNLP reconstruction. `GET /api/models/{id}/provenance` returns available/none and one metadata row per input; `POST .../nearest` ranks recorded examples, and `/api/sources` carries source text. Views preserve sentence search, perturbation differences, the vector-box chart and counterexample neighbours. Tests: `test_provenance_data.py` runs with no ACT checkout; `test_provenance.py` exercises the available and missing-data HTTP paths on the baseline engine. |
| MSV-09 | Show every query of a VNN-LIB property as a row | MSB-08, MSV-06 | Models built with one INPUT row per query carry `query_rows` (and, for batches, `query_counts`); `hooks.ts` `batchRows` labels them `q1..qN` (noun `query`), or `<property> qj` per property of a batch, and `rowCount` words counts ("38 queries"). Models built before keep their single row and labels. `ModelList.tsx` adds an "N queries" chip; `SpecPanel.tsx` shows one row at a time for any spec with a leading row axis (a query selector, not hundreds of buttons) and states the total when the rows are too large to send. Evidence: `hooks.test.ts`, `npm run typecheck`. |
| MSV-06 | Load a batch of VNN-LIB properties on one network | MSB-05, MSV-04 | `LoadVnnlibRequest.vnnlibs` (distinct, starts with `vnnlib`, at most 64); the VNN-LIB type has a batch size (capped at the network's property count) and a per-slot property picker restricted to the chosen network, with the batch collapsed into chips. `hooks.ts` `batchRows`/`useBatchRows` label batch rows for every view (test image `#i` or property name): ModelList chip, Verification row verdicts, fuzzing Inputs table. Rebuild keeps the batch. `visual_bench/fuzzing/test_fuzzing.py::test_vnnlib_properties_on_one_network_are_one_net_fuzzed_row_by_row`. |
| MSV-10 | Create a run-time tensor batch from a source model | MSV-04, VER-21 | 2026-12-02: `POST /api/models/{model_id}/batch` with `BatchRequest.size` 1..64 keeps the model's rows and adds the source's next test images or the same network's next properties, clamped to what exists; it returns 201 for a new model, 200 for an existing one and 422 `not_batchable` for catalog models (`test_model_spec.py::test_batch_grows_and_shrinks_a_source_as_one_tensor_batch`). On 18080 one MNIST image grew to a batch of four. |
| MSV-11 | Open the rebuild of a model the active engine cannot load | MSV-05 | 2026-12-05, SVF-tools/ACT-GUI#5 follow-up: Rebuild built the model (201/200 in the 18080 log) but never opened it. Refreshing the list also invalidated the failed description (same key prefix); TanStack reset it to pending, the notice unmounted and its mutate callback was dropped. Load, rebuild and batch now refetch only the list (`hooks.ts` `refreshModelList`). `ModelSummary.rebuilt_as` links a model the active engine failed to load to the newest model with the same source request that the engine built or loads, whether Rebuild, the loader or a batch made it; a load that returns existing bytes marks them loadable on the active commit. `app.tsx` opens `rebuilt_as` in place of the selection without loading the old net, and `ModelList.tsx` marks such models "rebuilt". Evidence: `test_model_spec.py::test_model_from_another_engine_is_flagged_when_it_fails_to_load_and_rebuilds`, `hooks.test.ts`; on 18080 (ACT 6831c11) one Rebuild click opened `torch-3ecab121c4f6` for `torch-4923381931ac` and `vnnlib-ec9c104c8bb3` for `vnnlib-433004ebe413`, `torch-3872339f865a` opened its loader-built `torch-c96a36d65392` without a click, and selecting an old model again requested no load of its net. |
| MSV-12 | Explain a built model whose VNN-LIB files left the library | MSV-05, MSV-11 | 2026-12-07, SVF-tools/ACT-GUI#5 second follow-up: vnnlib-1351260e94b0 was built from safenlp_2024 `vnnlib/ruarobot/hyperrectangle_3558.vnnlib`, which the VNN-COMP 2026 instance selection installed on 2026-11-13 no longer has, so Rebuild failed with an error that named the ONNX file too. The bridge's `missing_files()` names only the missing files; `ModelSummary.missing_sources` lists them for every built VNN-LIB model; `ModelList.tsx` marks such a model "cannot rebuild" once the active engine fails to load it, and `RebuildNotice.tsx` explains instead of offering Rebuild. Evidence: `test_model_spec.py::test_model_whose_vnnlib_file_left_the_library_lists_it_and_is_not_rebuilt`. On 18080 (SVF-tools/ACT main 4bab424) `GET /api/models` lists the missing file of vnnlib-1351260e94b0 (and 18 for vnnlib-7f53a0b23128, 1 for vnnlib-d8e36f135a6a), its rebuild returns 404 `source_not_found` naming only the `.vnnlib`, and the list chip and notice say it cannot be rebuilt (desktop and 390 px). |
| MSV-13 | Show 3x224x224 inputs without overflowing the call stack | MSV-01 | 2026-12-07, #5 second follow-up: opening the VGG16 rebuild (vggnet16_2022, 150,528 input values) crashed the page with `RangeError: Maximum call stack size exceeded`, because `InputDomain.tsx` spread the bounds into `Math.min`/`Math.max`. `shared/wire.ts` `minOf`/`maxOf` loop instead, and every view that takes the minimum or maximum of an input-, layer- or run-sized vector uses them (InputDomain, BandChart, AnalysisView, PropagationView, BabNodeDetail, VerdictBanner, BabTimeline, FuzzTimeline). The image note also counts values the property fixes (lower = upper bound) apart from values the clip narrows: VGG16 spec0 perturbs 1 of 150,528 values. Evidence: `shared/wire.test.ts` (2,000,000 values); on 18080 selecting vnnlib-9b2578ac106e opens its rebuild vnnlib-528b324b2aa9 and draws the input view with no page error. |
| MSV-14 | Build and Library tabs with model search and filter | MSV-01, MSV-04, VER-01 | 2026-12-07: `Build` splits loading into Type → Model → Parameters (VNN-LIB: Network, then Property). `Examples` and `Library` replace the stacked Examples and Loaded groups; each shows a model count and the latest verdict per run type. The search, before Loaded only above 8 models, covers both lists and is kept across tabs and model selections. The filter ([modelFilter.ts](modelFilter.ts)) uses existing tags plus run verdicts (latest workbench run per run type, else the catalog's recorded result). Evidence: `modelFilter.test.ts` (synthetic); `npm test` 81 passed, `npm run typecheck` passed. Not yet checked in a browser. 2026-12-07: `Examples` merged into `Library` (built models newest first, then examples with an `example` chip), so the sidebar is `Build` and `Library`; the filter's Type offers VNN-LIB, Image classifier (`torch`) and Example (`catalog`). Evidence: `npm test` 81 passed, `npm run typecheck` passed; not checked in a browser. |


MSV-02's renderer evaluation and MSV-03's editable draft validation are not current capabilities. Proposed `ModelSpecView.tsx`, `view_model.ts`, and `network_renderer.ts` are design references only. Keep unsupported specifications visible with their actual representation and reason.

</details>
