# Isometric Computing Architecture Atlas

**Live Website:** [https://guymdls.github.io/computing-architecture-atlas/](https://guymdls.github.io/computing-architecture-atlas/)

Interactive flat-shaded 3D isometric cutaway & block-diagram reference covering desktop and data center primitives — from silicon microarchitecture, memory/flash packaging, and high-speed interconnect fabrics up to firmware, hardware security, OS kernel submodules, NVMe topologies, and AI workload data paths.

## Layers & Modules (29 Plates)

- **Overview — Full-Stack 5-Layer Isometric 3D Cutaway Explorer**: Interactive HTML5 `<canvas>` stack (`L1 Silicon` → `L2 Interconnects` → `L3 Firmware/BMC/TCG` → `L4 OS Kernel` → `L5 Apps & AI`) with exploded-stack & cutaway-depth sliders, speed control, and cross-stratum signal-path animations.
- **L1 · High-Level Architecture (3 Plates)**: OCP Open Rack v3, Dual-Socket Server Motherboard (HPM), Full Hardware-to-OS Stack.
- **L2 · Lower-Level Subsystems, Protocols & Management (6 Plates)**: PCIe 6.0 (PAM4 / 256B FLIT), CXL 3.1 Coherent Memory Pooling, Tiered Memory & Storage Hierarchy, BMC & OCP DC-SCM 2.0 (OpenBMC / Redfish / LTPI), TCG Hardware Security & Root of Trust (TPM 2.0 / Opal / SPDM), SmartNIC / DPU & NVLink / RoCEv2 Fabrics.
- **L3 · Per-Module Internals (8 Plates)**: CPU Multi-Core Chiplets, MMU & TLB Address Translation, GPU & Tensor Cores, 3D-Stacked HBM, DDR5 RDIMM & 1T1C Bank Array, 3D-Stacked HBF (High Bandwidth Flash), NVMe eSSD & ONFI Bus, OS Kernel & Driver Submodules.
- **L4 · NVMe Storage Topologies & Virtualization (6 Plates)**: Direct vs High-Radix PCIe Switch, NVMe SR-IOV + VFIO + Namespaces, Dual-Port Active-Active HA & ANA Multipathing, NVMe over Fabrics (RDMA / TCP / FC-NVMe), GPUDirect Storage (P2P DMA & CMB/PMR), ZNS / FDP / Computational Storage.
- **L5 · AI Workload Architectures & Data Paths (6 Plates)**: Frontier 3D Distributed Pre-Training (TP + PP + FSDP), LLM Serving (Prefill vs Decode, KV-Cache & 3D HBF/MoE), End-to-End RAG Pipeline, Billion-Scale Vector DB & ANN Search (HNSW / DiskANN / PQ), Post-Training (QLoRA & RLHF / GRPO), Multimodal Ingestion & Fault-Tolerant Checkpointing.

## Running Locally

Zero build step or external runtime dependencies — open `index.html` directly in any modern browser, or serve statically:

```bash
python3 -m http.server 8000
```
