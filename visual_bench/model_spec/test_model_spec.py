"""Model catalog and model source tests through the HTTP surface (real ACT builds).

Run completion is awaited on the run's own SSE stream (bounded by the worker timeout), never with sleeps.
"""
from __future__ import annotations

import json
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from engine_bridge.model_spec import file_sha256
from visual_bench.server import create_app
from visual_bench.testing import follow_to_end, sources_or_skip


def test_torch_model_load_is_idempotent_listed_runnable_and_persisted(client: TestClient, tmp_path: Path):
    sources_or_skip(client)
    body = {"source": {"kind": "torch", "source_id": "mnist_conv_small", "index": 3, "eps": 0.05}}
    first, again = client.post("/api/models", json=body), client.post("/api/models", json=body)
    assert (first.status_code, again.status_code) == (201, 200)
    m = first.json()
    assert again.json()["model_id"] == m["model_id"] and m["model_id"].startswith("torch-")
    assert (m["source"], m["params"]["index"], m["params"]["eps"], m["native"]) == ("torch", 3, 0.05, {})
    d = client.get(f"/api/models/{m['model_id']}").json()
    assert d["input_specs"][0]["shape"] == [1, 1, 28, 28] and d["output_spec"]["true_class"] == m["params"]["label"]

    run_id = client.post("/api/runs", json={"model_id": m["model_id"], "method": "interval"}).json()["run_id"]
    follow_to_end(client, run_id)
    run = client.get(f"/api/runs/{run_id}").json()
    assert run["status"] == "completed" and run["native_reference"] is None and run["model_sha256"] == m["sha256"]

    restarted = TestClient(create_app(tmp_path / "records"))
    assert m["model_id"] in [x["model_id"] for x in restarted.get("/api/models").json()]

def test_model_from_another_engine_is_flagged_when_it_fails_to_load_and_rebuilds(client: TestClient, tmp_path: Path):
    sources_or_skip(client)
    body = {"source": {"kind": "torch", "source_id": "mnist_conv_small", "index": 3, "eps": 0.05, "indices": [3, 0]}}
    m = client.post("/api/models", json=body).json()
    commit = client.get("/api/engine").json()["commit"]
    assert (m["built_with"]["commit"], m["built_with"]["kind"], m["engine_check"]) == (commit, "baseline", "same_commit")

    # Synthetic stand-in for a net written by another ACT commit: a model file this engine's loader rejects.
    models = tmp_path / "models"
    old_id = "torch-000000000000"
    (models / f"{old_id}.json").write_text('{"layers": [{"id": 0, "kind": "NOT_AN_ACT_LAYER"}]}')
    elsewhere = {"commit": "0" * 40, "kind": "branch", "remote": "elsewhere", "branch": "old"}
    meta = {**json.loads((models / f"{m['model_id']}.meta.json").read_text()), "id": old_id,
            "act_path": f"workbench-models/{old_id}.json", "sha256": file_sha256(models / f"{old_id}.json"),
            "built_with": elsewhere}
    (models / f"{old_id}.meta.json").write_text(json.dumps(meta))
    restarted = TestClient(create_app(tmp_path / "records"))

    def link(app: TestClient) -> tuple[str, str | None]:
        s = next(x for x in app.get("/api/models").json() if x["model_id"] == old_id)
        return s["engine_check"], s["rebuilt_as"]

    assert link(restarted) == ("unchecked", None)
    failed = restarted.get(f"/api/models/{old_id}")
    assert failed.status_code >= 400 and failed.json()["error"]["code"] == "model_load_failed"
    # The loaded model from the same source settings, built by the active engine, is the old model's rebuild.
    assert link(restarted) == ("load_failed", m["model_id"])

    rebuilt = restarted.post(f"/api/models/{old_id}/rebuild")
    assert rebuilt.status_code == 200 and rebuilt.json()["model_id"] == m["model_id"]  # same source, same content
    assert rebuilt.json()["engine_check"] == "same_commit"
    assert restarted.post("/api/models/bab_deep_mlp/rebuild").json()["error"]["code"] == "not_rebuildable"

    # Recorded as built elsewhere and not tried here, the same bytes are no rebuild until the active engine writes them.
    built = models / f"{m['model_id']}.meta.json"
    built.write_text(json.dumps({**json.loads(built.read_text()), "built_with": elsewhere}))
    again = TestClient(create_app(tmp_path / "records"))
    assert again.get(f"/api/models/{old_id}").json()["error"]["code"] == "model_load_failed"
    assert link(again) == ("load_failed", None)
    rebuilt = again.post(f"/api/models/{old_id}/rebuild")
    assert (rebuilt.status_code, rebuilt.json()["model_id"], rebuilt.json()["engine_check"]) == (200, m["model_id"], "loads")
    assert link(again) == ("load_failed", m["model_id"])

def test_model_whose_vnnlib_file_left_the_library_lists_it_and_is_not_rebuilt(client: TestClient, tmp_path: Path):
    sources_or_skip(client)
    # Synthetic stand-in for a net another ACT built from a property that a later benchmark release dropped.
    models = tmp_path / "models"
    models.mkdir(parents=True, exist_ok=True)
    old_id = "vnnlib-000000000000"
    (models / f"{old_id}.json").write_text('{"layers": [{"id": 0, "kind": "NOT_AN_ACT_LAYER"}]}')
    meta = {"id": old_id, "description": "dropped property", "act_path": f"workbench-models/{old_id}.json",
            "sha256": file_sha256(models / f"{old_id}.json"), "methods": ["interval"], "native": {}, "source": "vnnlib",
            "params": {"benchmark": "cora_2024", "onnx": "onnx/mnist-point.onnx", "vnnlib": "vnnlib/dropped.vnnlib",
                       "queries": 1},
            "built_with": {"commit": "0" * 40, "kind": "branch", "remote": "elsewhere", "branch": "old"}}
    (models / f"{old_id}.meta.json").write_text(json.dumps(meta))
    app = TestClient(create_app(tmp_path / "records"))

    summary = next(x for x in app.get("/api/models").json() if x["model_id"] == old_id)
    assert summary["missing_sources"] == ["cora_2024/vnnlib/dropped.vnnlib"]  # its network is still in the library
    assert app.get(f"/api/models/{old_id}").json()["error"]["code"] == "model_load_failed"
    rebuilt = app.post(f"/api/models/{old_id}/rebuild")
    assert (rebuilt.status_code, rebuilt.json()["error"]["code"]) == (404, "source_not_found")
    assert sorted(p.name for p in models.iterdir()) == [f"{old_id}.json", f"{old_id}.meta.json"]

def test_batch_grows_and_shrinks_a_source_as_one_tensor_batch(client: TestClient):
    sources_or_skip(client)
    single = client.post("/api/models", json={"source": {"kind": "torch", "source_id": "mnist_conv_small", "index": 3,
                                                         "eps": 0.05}}).json()
    grown = client.post(f"/api/models/{single['model_id']}/batch", json={"size": 3})
    assert grown.status_code == 201
    g = grown.json()
    assert (g["params"]["indices"], g["params"]["batch"], g["params"]["eps"]) == ("3,4,5", 3, 0.05)
    assert client.post(f"/api/models/{single['model_id']}/batch", json={"size": 3}).json()["model_id"] == g["model_id"]
    back = client.post(f"/api/models/{g['model_id']}/batch", json={"size": 1})
    assert back.status_code == 200 and back.json()["model_id"] == single["model_id"]  # same source, same content
    assert client.post("/api/models/bab_deep_mlp/batch", json={"size": 2}).json()["error"]["code"] == "not_batchable"

def test_vnnlib_instance_load_and_dataset_sample(client: TestClient):
    s = sources_or_skip(client)
    cora = next(b for b in s["vnnlib"] if b["benchmark"] == "cora_2024")
    inst = next(i for i in cora["instances"] if i["onnx"] == "onnx/mnist-point.onnx")
    resp = client.post("/api/models", json={"source": {"kind": "vnnlib", "benchmark": "cora_2024", **inst}})
    assert resp.status_code == 201
    m = resp.json()
    assert m["source"] == "vnnlib" and m["params"]["vnnlib"] == inst["vnnlib"]
    d = client.get(f"/api/models/{m['model_id']}").json()
    assert d["input_specs"][0]["dataset"] == "mnist" and d["output_spec"]["kind"] == "TOP1_ROBUST"
    sample = client.get("/api/sources/sample", params={"dataset": "mnist", "index": 3}).json()
    assert (sample["index"], sample["shape"], len(sample["pixels"])) == (3, [1, 28, 28], 784)

@pytest.mark.parametrize("body,status,code", [
    ({"kind": "torch", "source_id": "nope", "index": 0, "eps": 0.1}, 404, "source_not_found"),
    ({"kind": "torch", "source_id": "mnist_conv_small", "index": 10_000, "eps": 0.1}, 422, "invalid_instance"),
    ({"kind": "torch", "source_id": "mnist_conv_small", "index": 0, "eps": 2}, 422, "invalid_request"),
    ({"kind": "torch", "source_id": "mnist_conv_small", "index": 0, "eps": 0.1, "indices": [0, 1, 0]}, 422, "invalid_request"),
    ({"kind": "torch", "source_id": "mnist_conv_small", "index": 0, "eps": 0.1, "indices": [0, 10_000]}, 422, "invalid_instance"),
    ({"kind": "vnnlib", "benchmark": "cora_2024", "onnx": "../../etc/x.onnx", "vnnlib": "v.vnnlib"}, 422, "invalid_request"),
    # Every network path of a multi-network property must stay inside the benchmark directory.
    ({"kind": "vnnlib", "benchmark": "cora_2024", "onnx": "onnx/mnist-point.onnx,../x.onnx", "vnnlib": "v.vnnlib"}, 422,
     "invalid_request"),
    ({"kind": "vnnlib", "benchmark": "cora_2024", "onnx": "onnx/missing.onnx", "vnnlib": "vnnlib/mnist-img0.vnnlib"}, 404, "source_not_found"),
])
def test_invalid_model_loads_are_structured_errors(client: TestClient, tmp_path: Path, body, status, code):
    sources_or_skip(client)
    resp = client.post("/api/models", json={"source": body})
    assert resp.status_code == status and resp.json()["error"]["code"] == code
    assert list((tmp_path / "models").glob("*.json")) == []
