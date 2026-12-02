# ACT 是什么？

ACT（Abstract Constraint Transformation，抽象约束变换）是一个面向神经网络的测试与验证框架。给定一个模型，以及它可能接收的输入和必须产生的输出的规约，ACT 要么找到一个反例，即违反规约的输入，要么证明不存在这样的输入。

ACT 原生基于 PyTorch，可在 CPU 或 GPU 上运行。它读取 PyTorch 模型、ONNX 网络和 VNN-LIB 性质，把它们转换成同一种中间表示（ACT Net），再用多种抽象域和求解器验证这个表示。

---

## 快速开始

### 在线试用

**[ACT 在线工作台](https://app.act-online.au)** 在服务器上运行 ACT，你只需要一个浏览器。选择模型，再选择 **Fuzzing** 或 **Verification**，然后在 Verification 中选择 `verify_once` 或 **BaB**，即可查看 ACT 的结果、逐层上下界和反例。

### 在本地运行

```bash
git clone --recursive https://github.com/SVF-tools/ACT.git
cd ACT
conda env create -f environment.yml
conda activate act-py312

python -m act.back_end --generate --device cpu --dtype float64              # 生成示例网络
python -m act.back_end --verify --network act/back_end/examples/nets/mlp_plain_3x8_64x64_3962224133.json --device cpu   # 验证其中一个
```

Gurobi 和基准下载见[安装](./installation)。

### 验证你自己的模型

```bash
python -m act.back_end --verify --onnx model.onnx --vnnlib property.vnnlib --solver torchlp --device cpu
```

---

## ACT 报告的结果

| 结果 | 含义 |
| --- | --- |
| `CERTIFIED` | 对规约中的每个输入，性质都成立。 |
| `FALSIFIED` | ACT 找到了反例，并已在具体模型上检查过。 |
| `UNKNOWN` | 抽象过于粗糙，无法判定，也没有找到反例。 |
| `TIMEOUT` | 时间预算先用完了。 |

模糊测试只能证伪：没有找到反例的模糊测试运行结论为 unknown，绝不会是 certified。

## 使用在线工作台

- **模式。** 选择 **Fuzzing** 或 **Verification**。在 Verification 中，**Method** 可选 `verify_once`（对 interval、dual 或 HybridZ 抽象域做一次可靠传播：速度快，但可能得到 UNKNOWN）或 **BaB**（分支定界：不断拆分问题，直到每一部分都被判定或预算用完）。
- **加载模型。** **VNN-LIB**（默认）加载基准实例；**Image classifier** 用 ONNX 分类器、一张 MNIST 或 CIFAR-10 测试图片和 eps 构建模型。**Models** 列表分为 ACT 的 **Examples** 和你加载的 **Loaded**，后者按时间从新到旧排列。
- **张量批。** 在 **Run** 面板中，**Specifications (B)** 让 B 个规约作为一个张量批运行：ACT 把它们的输入盒和性质检查堆叠进同一个网络，一起处理。它适用于从源构建的模型；示例只有一个规约，BaB 每次只运行一个规约。设置好后点击 **Start fuzzing** 或 **Start verification**。
- **结果。** 结论为 CERTIFIED、FALSIFIED、UNKNOWN、TIMEOUT 或 ERROR（手动停止的运行显示 STOPPED）。`verify_once` 的 UNKNOWN 表示它的可靠上下界过于宽松，无法证明性质，且盒中心的具体检查没有发现违例，因此性质仍可能成立，也可能被违反；**Try BaB**、**Try fuzzing** 和 **Try HybridZ** 会为下一次运行设置好面板。
- **运行历史。** 所选模型的每一次运行都会保留。可按 **All**、**Fuzzing** 或 **Verification** 筛选，选中一条即可重新查看结果，并可在 **Records** 标签页导出。
- **引擎。** **ACT compatibility** 说明当前 ACT 是否提供了工作台调用的全部函数；缺少函数的功能会被关闭。**Check compatibility** 在切换前测试某个分支，而切换会改变所有用户使用的引擎。与上游不同的分支会显示 `SVF-tools/ACT main (<commit>) + changes in N files`。
- **旧模型。** 如果当前 ACT 无法读取某个模型的网络文件（由旧版 ACT 构建），会出现 **Rebuild on active ACT**：按记录的设置重建为一个新模型，旧模型及其运行保持不变。

---

## ACT 支持的内容

| 方面 | 支持 |
| --- | --- |
| 输入 | PyTorch 模块、ONNX 网络、VNN-LIB 性质、TorchVision 数据集与模型对、紧凑 BERT 文本模型 |
| 输入规约 | 盒（box）、L∞ 球、线性多面体 |
| 输出性质 | top-1 鲁棒性、间隔（margin）鲁棒性、线性约束、输出范围、不安全线性区域 |
| 层 | MLP、CNN、RNN 和 Transformer 层 |
| 抽象域 | 区间、HybridZ（带形）、对偶（线性松弛） |
| 求解器 | TorchLP、对偶、HybridZ、Gurobi MILP/LP（需要许可证） |
| 测试 | 白盒模糊测试、验证器可靠性校验、PyTorch ↔ ACT 转换检查 |

---

## 论文

- Kaijie Liu and Yulei Sui. [Detecting Unsoundness in Neural Network Verifiers via Concrete–Abstract Consistency](https://openreview.net/forum?id=6vjnMGdx5i). AIware 2026.
- Guanqin Zhang and Yulei Sui. [Tensor-Based Batch Fuzzing with Adaptive Perturbation Scaling for Deep Neural Networks](https://arxiv.org/abs/2606.25239). ASE 2026.

ACT 采用 GNU Affero 通用公共许可证 v3.0（AGPL-3.0）。

---

## 接下来

- **[安装](./installation)**：安装 ACT、Gurobi 和基准。
- **[工作原理](./how-it-works)**：前端、后端和流水线三层。
- **[验证与测试](./modes)**：验证、分支定界、模糊测试和校验。
- **[配置](./configuration)**：设备、配置文件和调试选项。
- **[开发者文档](/README)**：在线工作台的源代码文档（英文）。
