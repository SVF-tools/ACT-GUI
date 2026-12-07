# What is ACT?

ACT (Abstract Constraint Transformation) is a testing and verification framework for neural networks. Given a model and a specification of the inputs it may receive and the outputs it must produce, ACT either finds a counterexample, an input that violates the specification, or proves that none exists.

ACT is PyTorch-native and runs on CPU or GPU. It reads PyTorch models, ONNX networks and VNN-LIB properties, converts them into one intermediate representation (the ACT Net), and verifies that representation with several abstract domains and solvers.

---

## Quick Start

### Try it online

The **[ACT online workbench](https://app.act-online.au)** runs ACT on a server, so you only need a browser. Pick a model, choose **Fuzzing** or **Verification**, then choose `verify_once` or **BaB** inside Verification, and watch ACT's results, layer bounds and counterexamples.

### Run it locally

```bash
git clone --recursive https://github.com/SVF-tools/ACT.git
cd ACT
conda env create -f environment.yml
conda activate act-py312

python -m act.back_end --generate --device cpu --dtype float64              # build the example networks
python -m act.back_end --verify --network act/back_end/examples/nets/mlp_plain_3x8_64x64_3962224133.json --device cpu   # verify one of them
```

See [Installation](./installation) for Gurobi and benchmark downloads.

### Verify your own model

```bash
python -m act.back_end --verify --onnx model.onnx --vnnlib property.vnnlib --solver torchlp --device cpu
```

---

## What ACT reports

| Result | Meaning |
| --- | --- |
| `CERTIFIED` | The property holds for every input in the specification. |
| `FALSIFIED` | ACT found a counterexample and checked it on the concrete model. |
| `UNKNOWN` | The abstraction was too coarse to decide, and no counterexample was found. |
| `TIMEOUT` | The time budget ran out first. |

Fuzzing can only falsify: a fuzz run without a counterexample ends as unknown, never certified.

## Use the online workbench

- **Modes.** Choose **Fuzzing** or **Verification**. In Verification, **Method** is `verify_once` (one sound pass of the interval, dual or HybridZ domain: fast, but it can end UNKNOWN) or **BaB** (branch-and-bound: it splits the problem until every part is decided or the budget runs out).
- **Build, Library.** The sidebar has two tabs. **Build** makes a model in three steps, Type, Model and Parameters: **VNN-LIB** (the default) loads a benchmark property on the chosen network; **Image classifier** builds a model from an ONNX classifier, an MNIST or CIFAR-10 test image and eps. **Library** lists your built models, newest first, then ACT's example networks; each shows its latest verdict per run type, with a search and a filter by type (VNN-LIB, Image classifier or Example), verdict and run type.
- **Tensor batch.** In the **Run** panel, **Specifications (B)** runs B specifications as one tensor batch: ACT stacks their input boxes and property checks into one network and processes them together. It applies to models built from a source; examples are single specifications, and BaB runs one specification. Then press **Start fuzzing** or **Start verification**.
- **Results.** A verdict is CERTIFIED, FALSIFIED, UNKNOWN, TIMEOUT or ERROR (STOPPED when you stop a run). UNKNOWN from `verify_once` means its sound bounds were too loose to prove the property and the concrete check at the box center found no violation, so the property may still hold or be violated; **Try BaB**, **Try fuzzing** and **Try HybridZ** set up the next run.
- **Run history.** Every run of the selected model is kept. Filter by **All**, **Fuzzing** or **Verification**, select a run to show its result again, and export it from the **Records** tab.
- **Engine.** **ACT compatibility** tells whether the active ACT provides every function the workbench calls; features whose functions are missing are turned off. **Check compatibility** tests a branch before you switch to it, and switching changes the engine for every user. A branch that differs from upstream shows `SVF-tools/ACT main (<commit>) + changes in N files`.
- **Older models.** A model built by an ACT version whose net file the active ACT cannot read offers **Rebuild on active ACT**, which rebuilds it from its recorded settings as a new model and keeps the old model and its runs.

---

## What ACT supports

| Area | Supported |
| --- | --- |
| Inputs | PyTorch modules, ONNX networks, VNN-LIB properties, TorchVision dataset and model pairs, compact BERT text models |
| Input specifications | box, L∞ ball, linear polytope |
| Output properties | top-1 robustness, margin robustness, linear constraints, output ranges, unsafe linear regions |
| Layers | MLP, CNN, RNN and Transformer layers |
| Abstract domains | interval, HybridZ (zonotopes), dual (linear relaxation) |
| Solvers | TorchLP, dual, HybridZ, Gurobi MILP/LP (license required) |
| Testing | whitebox fuzzing, verifier soundness validation, PyTorch ↔ ACT conversion checks |

---

## Publications

- Kaijie Liu and Yulei Sui. [Detecting Unsoundness in Neural Network Verifiers via Concrete–Abstract Consistency](https://openreview.net/forum?id=6vjnMGdx5i). AIware 2026.
- Guanqin Zhang and Yulei Sui. [Tensor-Based Batch Fuzzing with Adaptive Perturbation Scaling for Deep Neural Networks](https://arxiv.org/abs/2606.25239). ASE 2026.

ACT is licensed under the GNU Affero General Public License v3.0.

---

## What's next

- **[Installation](./installation)**: set up ACT, Gurobi and the benchmarks.
- **[How it works](./how-it-works)**: the front-end, back-end and pipeline tiers.
- **[Verification and testing](./modes)**: verification, branch-and-bound, fuzzing and validation.
- **[Configuration](./configuration)**: devices, configuration files and debugging options.
- **[Developer docs](/README)**: the source of the online workbench.
