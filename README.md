# SiliconStack — Compute, Memory, NVMe & AI Systems Explorer

**Live App (Part of Guy Medalsi's Engineering Platform):**
- [https://guymdls.github.io/siliconstack/](https://guymdls.github.io/siliconstack/)
- Standalone mirror: [https://guymdls.github.io/computing-architecture-atlas/](https://guymdls.github.io/computing-architecture-atlas/)
- Full 3D WebGL NVMe eSSD Model: [https://guymdls.github.io/ssd-3d/](https://guymdls.github.io/ssd-3d/)
- Personal Engineering Profile: [https://guymdls.github.io/](https://guymdls.github.io/)

Interactive Carousel & Card-Grid reference covering 29 desktop and data center primitives across 5 layers — combining labeled 3D hardware cutaway illustrations with animated step-by-step architectural block diagrams.

## Layers & Coverage (29 Plates)

- **L1 · High-Level Architecture (3 Plates)**: OCP Open Rack v3, Dual-Socket Server Motherboard (HPM), Full Hardware-to-OS Stack.
- **L2 · Lower-Level Subsystems, Protocols & Management (6 Plates)**: PCIe 6.0 (PAM4 / 256B FLIT), CXL 3.1 Coherent Memory Pooling, Tiered Memory & Storage Hierarchy, BMC & OCP DC-SCM 2.0 (OpenBMC / Redfish / LTPI), TCG Hardware Security & Root of Trust (TPM 2.0 / Opal / SPDM), SmartNIC / DPU & NVLink / RoCEv2 Fabrics.
- **L3 · Per-Module Internals (8 Plates)**: CPU Multi-Core Chiplets, MMU & TLB Address Translation, GPU & Tensor Cores, 3D-Stacked HBM, DDR5 RDIMM & 1T1C Bank Array, 3D-Stacked HBF (High Bandwidth Flash), NVMe eSSD & ONFI Bus (linked to Full 3D WebGL eSSD Lab), OS Kernel & Driver Submodules.
- **L4 · NVMe Storage Topologies & Virtualization (6 Plates)**: Direct vs High-Radix PCIe Switch, NVMe SR-IOV + VFIO + Namespaces, Dual-Port Active-Active HA & ANA Multipathing, NVMe over Fabrics (RDMA / TCP / FC-NVMe), GPUDirect Storage (P2P DMA & CMB/PMR), ZNS / FDP / Computational Storage.
- **L5 · AI Workload Architectures & Data Paths (6 Plates)**: Frontier 3D Distributed Pre-Training (TP + PP + FSDP), LLM Serving (Prefill vs Decode, KV-Cache & 3D HBF/MoE), End-to-End RAG Pipeline, Billion-Scale Vector DB & ANN Search (HNSW / DiskANN / PQ), Post-Training (QLoRA & RLHF / GRPO), Multimodal Ingestion & Fault-Tolerant Checkpointing.
