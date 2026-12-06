/* =====================================================================
   FIGURE AUDIT — which figures stay 3D, which become block diagrams.
   Rule: generated 3D cutaway art is reserved for PHYSICAL HARDWARE
   (things you can hold, plug in, or see under a microscope).
   Protocols, software stacks, address-translation flows and
   abstract hierarchies are drawn as BLOCK DIAGRAMS / FLOWCHARTS.

   kind:     'hardware' | 'hybrid' | 'concept'
   primary:  default view shown on the card
   views:    ordered list of available views
             '3d'      generated 3D cutaway art + labeled parts overlay
             'diagram' animated block diagram / flowchart (step walkthrough)
             'live3d'  live isometric canvas model (labeled, step walkthrough)
   artRole:  'hardware'     -> art shows real physical hardware (tab: "3D Cutaway")
             'physical-view'-> art shows the physical side of a protocol (tab: "Physical View")
             'illustrative' -> art is a conceptual illustration (tab: "Concept Art")
   ===================================================================== */
(function () {
  'use strict';
  window.ATLAS_VISUALS = {
    'ocp-rack': {
      kind: 'hardware', primary: '3d', views: ['3d', 'live3d', 'diagram'], artRole: 'hardware',
      rationale: 'A physical rack: chassis, sleds, busbar and coolant manifolds are real objects, so a 3D cutaway is the natural figure. The diagram adds the power / cooling / network flows you cannot see.'
    },
    'server-motherboard': {
      kind: 'hardware', primary: '3d', views: ['3d', 'live3d', 'diagram'], artRole: 'hardware',
      rationale: 'A physical PCB with sockets, DIMMs and slots. 3D cutaway shows placement; the block diagram shows the bus topology (UPI, DDR5, PCIe/CXL lanes).'
    },
    'fullstack-os-hw': {
      kind: 'concept', primary: 'diagram', views: ['diagram', '3d'], artRole: 'illustrative',
      rationale: 'An abstraction stack (apps → syscalls → kernel → firmware → buses → silicon) has no physical shape. A layered block diagram with a request/response walkthrough is clearer than 3D art.'
    },
    'pcie-fabric': {
      kind: 'hybrid', primary: 'diagram', views: ['diagram', '3d'], artRole: 'physical-view',
      rationale: 'PCIe is mainly a protocol (TLP → DLLP → FLIT → PAM4 PHY). The diagram explains topology and layers; the 3D art remains as the physical view (root complex, retimer, switch, slots).'
    },
    'cxl-pooling': {
      kind: 'hybrid', primary: 'diagram', views: ['diagram', '3d'], artRole: 'physical-view',
      rationale: 'CXL.io / .cache / .mem are protocol semantics and pooling is a fabric topology. The diagram is primary; the 3D art shows the physical boxes (hosts, switch, memory chassis).'
    },
    'memory-hierarchy': {
      kind: 'concept', primary: 'diagram', views: ['diagram', '3d'], artRole: 'illustrative',
      rationale: 'The hierarchy is a latency / bandwidth / capacity trade-off and is best read as a tiered chart. The 3D pyramid is kept only as a concept illustration.'
    },
    'bmc-ocp-dcscm': {
      kind: 'hardware', primary: '3d', views: ['3d', 'live3d', 'diagram'], artRole: 'hardware',
      rationale: 'DC-SCM is a physical plug-in card (BMC SoC, RoT, CPLD, SPI flash, RJ45). The diagram shows the out-of-band management flow (Redfish → OpenBMC → LTPI → host).'
    },
    'tcg-security': {
      kind: 'hybrid', primary: 'diagram', views: ['diagram', '3d'], artRole: 'physical-view',
      rationale: 'Measured / secure boot is a chain-of-trust sequence, so it is a flowchart. The TPM / RoT chip itself is hardware, kept as the 3D physical view.'
    },
    'nic-dpu-fabric': {
      kind: 'hardware', primary: '3d', views: ['3d', 'live3d', 'diagram'], artRole: 'hardware',
      rationale: 'The DPU / SmartNIC, NVLink bridges and ToR switch are physical. The diagram contrasts scale-up (NVLink) and scale-out (RoCEv2) paths and GPUDirect.'
    },
    'cpu-internals': {
      kind: 'hardware', primary: '3d', views: ['3d', 'live3d', 'diagram'], artRole: 'hardware',
      rationale: 'A physical chiplet package (IHS, CCDs, IOD, substrate). The block diagram explains the core pipeline: fetch → decode → rename → schedule → execute → retire.'
    },
    'mmu-tlb': {
      kind: 'concept', primary: 'diagram', views: ['diagram', '3d'], artRole: 'illustrative',
      rationale: 'Address translation is an algorithm (VA split → TLB lookup → page walk → PA). A flowchart with hit / miss paths is far clearer than 3D art, which is kept as a concept illustration.'
    },
    'gpu-internals': {
      kind: 'hardware', primary: '3d', views: ['3d', 'live3d', 'diagram'], artRole: 'hardware',
      rationale: 'A physical GPU package (die, CoWoS interposer, HBM stacks, cold plate). The diagram shows the GPC → SM → Tensor Core hierarchy and data movement.'
    },
    'hbm-stack': {
      kind: 'hardware', primary: '3d', views: ['3d', 'live3d', 'diagram'], artRole: 'hardware',
      rationale: 'HBM is a physical 3D-stacked die tower with TSVs, which a 3D cutaway shows best. The diagram explains channels / pseudo-channels and the wide interposer bus.'
    },
    'dram-dimm': {
      kind: 'hardware', primary: '3d', views: ['3d', 'live3d', 'diagram'], artRole: 'hardware',
      rationale: 'A physical DIMM (PCB, RCD, PMIC, DRAM packages) plus a magnified cell array. The diagram walks through an ACT → READ → PRE access cycle.'
    },
    'hbf-stack': {
      kind: 'hardware', primary: '3d', views: ['3d', 'live3d', 'diagram'], artRole: 'hardware',
      rationale: 'HBF is a physical NAND die stack on a logic base die. The diagram places it between HBM and SSD and shows the parallel read path to the accelerator.'
    },
    'nvme-essd-onfi': {
      kind: 'hardware', primary: '3d', views: ['3d', 'live3d', 'diagram'], artRole: 'hardware',
      rationale: 'A physical drive (controller, DRAM, PLP caps, NAND). The diagram traces an I/O: NVMe SQ → controller → FTL → ONFI channel → NAND → CQ.'
    },
    'os-kernel': {
      kind: 'concept', primary: 'diagram', views: ['diagram', '3d'], artRole: 'illustrative',
      rationale: 'A kernel is software: subsystems, privilege rings and queues. A block diagram with a syscall walkthrough is the right figure; the 3D art is a concept illustration.'
    }
  };

  window.ATLAS_VIEW_LABELS = {
    '3d': { hardware: '3D Cutaway', 'physical-view': 'Physical View', illustrative: 'Concept Art' },
    diagram: 'Block Diagram',
    live3d: 'Live 3D'
  };

  window.ATLAS_KIND_LABELS = {
    hardware: { label: 'Hardware', note: '3D cutaway primary' },
    hybrid: { label: 'Hardware + Protocol', note: 'Diagram primary · physical view kept' },
    concept: { label: 'Concept / Software', note: 'Block diagram primary' }
  };
})();
