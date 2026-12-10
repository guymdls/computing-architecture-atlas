# ArchStack — Compute, Memory & NVMe Systems Explorer

**Live App (Part of Guy Medalsi's Engineering Suite):**
- ArchStack (Primary): [https://guymdls.github.io/archstack/](https://guymdls.github.io/archstack/)
- Standalone Mirror: [https://guymdls.github.io/computing-architecture-atlas/](https://guymdls.github.io/computing-architecture-atlas/)
- SpecLab (NVMe 2.4 & OCP HBF v0.7.0): [https://guymdls.github.io/speclab/](https://guymdls.github.io/speclab/)
- AIStack (AI Workload Architectures): [https://guymdls.github.io/aistack/](https://guymdls.github.io/aistack/)
- Full 3D WebGL NVMe eSSD Lab: [https://guymdls.github.io/ssd-3d/](https://guymdls.github.io/ssd-3d/)
- Personal Engineering Profile: [https://guymdls.github.io/](https://guymdls.github.io/)

Interactive Carousel & Card-Grid reference covering **23** desktop and data center primitives across **4 layers (L1–L4)** — combining labeled 3D hardware cutaway illustrations with animated step-by-step architectural block diagrams.

## Layers & Coverage (23 Plates · L1–L4)

- **L1 · High-Level Architecture (3 Plates)**: OCP Open Rack v3, Dual-Socket Server Motherboard (HPM), Full Hardware-to-OS Stack.
- **L2 · Lower-Level Subsystems, Protocols & Management (6 Plates)**: PCIe 6.0 (PAM4 / 256B FLIT), CXL 3.1 Coherent Memory Pooling, Tiered Memory & Storage Hierarchy, BMC & OCP DC-SCM 2.0 (OpenBMC / Redfish / LTPI), TCG Hardware Security & Root of Trust (TPM 2.0 / Opal / SPDM), SmartNIC / DPU & NVLink / RoCEv2 Fabrics.
- **L3 · Per-Module Internals (8 Plates)**: CPU Multi-Core Chiplets, MMU & TLB Address Translation, GPU & Tensor Cores, 3D-Stacked HBM, DDR5 RDIMM & 1T1C Bank Array, 3D-Stacked HBF (High Bandwidth Flash), NVMe eSSD & ONFI Bus (linked to Full 3D WebGL NVMe Lab), OS Kernel & Driver Submodules.
- **L4 · NVMe Storage Topologies & Virtualization (6 Plates)**: Direct vs High-Radix PCIe Switch, NVMe SR-IOV + VFIO + Namespaces, Dual-Port Active-Active HA & ANA Multipathing, NVMe over Fabrics (RDMA / TCP / FC-NVMe), GPUDirect Storage (P2P DMA & CMB/PMR), ZNS / FDP / Computational Storage.

> AI workload architectures (Pre-Training, LLM Inference, RAG, Vector DB, QLoRA/RLHF, and Checkpointing) now live in their own dedicated companion explorer: **[AIStack](https://guymdls.github.io/aistack/)**.
