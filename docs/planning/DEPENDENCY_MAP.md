# Task Dependency Map (15 Milestones · 42 Tasks)

This document defines the directed acyclic graph (DAG) of dependencies across all **42 tasks** (`TASK-001` – `TASK-042`) and **15 milestones** (`M1` – `M15`), integrating the complete Branding, `@ec/ui` Design System, Storefront Redesign, and Admin Dashboard Redesign into the full-stack engineering sequence.

---

## 1. Visual Dependency Graph

```mermaid
flowchart TD
    subgraph M1["M1: Architecture & Redesign Blueprint (COMPLETED)"]
        T001["TASK-001: Project Analysis"] --> T002["TASK-002: System Architecture & ADRs"]
        T002 --> T003["TASK-003: UI/UX Audit, Brand Concepts & Redesign Specs"]
        T003 --> T004["TASK-004: Extended 42-Task Roadmap & Permanent Tracking"]
    end

    subgraph M2["M2: Git Governance & Docker Foundation"]
        T004 -->|"Approval Gate"| T005["TASK-005: Working-Tree Preservation & development Branch"]
        T005 --> T006["TASK-006: Root README, Secret Scrubbing & Monolith Archive"]
        T006 --> T007["TASK-007: Postgres 16 Env Init & Redis 7 Config"]
        T006 --> T008["TASK-008: Multi-Stage Non-Root Dockerfiles"]
        T007 & T008 --> T009["TASK-009: Docker Compose Dev/Prod Overlays + Mailpit"]
    end

    subgraph M3["M3: Shared py-common & Identity/RBAC APIs"]
        T009 --> T010["TASK-010: Activate packages/py-common Across 5 Services"]
        T010 --> T011["TASK-011: Health Probes (/live, /ready) & Prometheus /metrics"]
        T010 --> T012["TASK-012: user-service Auth & Escalation Remediation"]
        T012 --> T013["TASK-013: Password Change, Customer Directory & Staff User/Role APIs"]
    end

    subgraph M4["M4: Core Commerce & Admin Operations APIs"]
        T010 --> T014["TASK-014: Catalog Redis Cache, Category CRUD & Inventory Valuation API"]
        T010 --> T015["TASK-015: Row-Locked Stock Reservation Hardening"]
        T012 & T015 --> T016["TASK-016: Authoritative Checkout Pricing & Cart Merge API"]
        T016 --> T017["TASK-017: Order State Machine, Shipping Settings CRUD, Analytics & Couriers API"]
        T016 --> T018["TASK-018: Bakong KHQR Verification & Admin Payment Ledger/Reconcile API"]
    end

    subgraph M5["M5: Celery + Redis + Outbox Workers"]
        T009 & T010 --> T019["TASK-019: Celery 5 + Redis Queues + Beat Foundation"]
        T015 & T018 & T019 --> T020["TASK-020: 60s Reservation Expiry Sweeper & Outbox Relays"]
        T019 --> T021["TASK-021: notification-service Real SMTP & Telegram Workers"]
    end

    subgraph M6["M6: Brand Assets & @ec/ui Design System"]
        T005 & T013 & T014 --> T022["TASK-022: Approved SVG Logo Suite, Favicons & Webmanifest"]
        T013 & T014 & T017 & T018 --> T023["TASK-023: Clean @ec/types Contracts & Silent JWT Refresh"]
        T022 & T023 --> T024["TASK-024: packages/ui (@ec/ui) Light/Dark Tokens, Buttons, Inputs & Forms"]
        T024 --> T025["TASK-025: @ec/ui Data Tables, Cards, Dialogs, Drawers, Toasts, Skeletons & Money"]
    end

    subgraph M7_M8["M7-M8: Storefront Complete Redesign (apps/web)"]
        T025 --> T026["TASK-026: Storefront Shell, Mega-Menu, Predictive Search Drawer & Footer"]
        T026 --> T027["TASK-027: Editorial Homepage, Catalog, /categories/:slug & /search"]
        T027 --> T028["TASK-028: Product Details Page (Gallery Lightbox, Swatches & Buy Box)"]
        T016 & T018 & T028 --> T029["TASK-029: Server-Synced Bag, Wishlist SKU Fix, Checkout, KHQR & COD"]
        T013 & T026 --> T030["TASK-030: Storefront Auth, Customer Profile, Multi-Address Book & Orders"]
        T017 & T029 & T030 --> T031["TASK-031: Tax Invoice Redesign, Live Order Tracking & Auth Rider View"]
    end

    subgraph M9_M10["M9-M10: Admin Dashboard Complete Redesign (apps/admin)"]
        T025 --> T032["TASK-032: Admin Workspace Shell (Light/Dark), Command Search & Verified Login"]
        T017 & T018 & T032 --> T033["TASK-033: Executive Dashboard Overview & Live Sales Trajectory"]
        T014 & T032 --> T034["TASK-034: Admin Product & Variant Matrix CRUD, Category CRUD & Inventory"]
        T017 & T018 & T033 --> T035["TASK-035: Admin Order Management, Packing Slips & Payment Management"]
        T013 & T017 & T033 --> T036["TASK-036: Admin Courier Fleet Dispatch & Customer Management Drawer"]
        T013 & T014 & T017 & T035 --> T037["TASK-037: Admin Reports & CSV Export, Settings & User/Role Management"]
    end

    subgraph M11_M15["M11-M15: Full-Stack QA, Kubernetes, Monitoring & CI/CD"]
        T020 & T021 & T031 & T037 --> T038["TASK-038: Backend Unit, API, Permission & 50-Worker Concurrency QA"]
        T031 & T034 & T036 & T037 --> T039["TASK-039: Frontend Vitest, Multi-Viewport Responsive & Light/Dark WCAG QA"]
        T009 & T011 & T019 --> T040["TASK-040: Kubernetes Kustomize Base & Overlays (StatefulSets, Ingress, HPA, NetPol)"]
        T011 & T040 --> T041["TASK-041: Prometheus, Grafana Provisioning & Postgres Backup Automation"]
        T038 & T039 & T040 & T041 --> T042["TASK-042: GitHub Actions Full-Stack CI/CD, GHCR Publishing & Runbook"]
    end
```

---

## 2. Dependency Lookup Table

| Task ID | Milestone | Direct Dependencies | Unlocks |
| :--- | :--- | :--- | :--- |
| `TASK-001` | `M1` | None | `TASK-002` |
| `TASK-002` | `M1` | `TASK-001` | `TASK-003` |
| `TASK-003` | `M1` | `TASK-002` | `TASK-004` |
| `TASK-004` | `M1` | `TASK-003` | `TASK-005` *(after stakeholder approval)* |
| `TASK-005` | `M2` | `TASK-004` + Stakeholder Approval | `TASK-006`, `TASK-022` |
| `TASK-006` | `M2` | `TASK-005` | `TASK-007`, `TASK-008` |
| `TASK-007` | `M2` | `TASK-006` | `TASK-009` |
| `TASK-008` | `M2` | `TASK-006` | `TASK-009` |
| `TASK-009` | `M2` | `TASK-007`, `TASK-008` | `TASK-010`, `TASK-019`, `TASK-040` |
| `TASK-010` | `M3` | `TASK-009` | `TASK-011`, `TASK-012`, `TASK-014`, `TASK-015`, `TASK-019` |
| `TASK-011` | `M3` | `TASK-010` | `TASK-040`, `TASK-041` |
| `TASK-012` | `M3` | `TASK-010` | `TASK-013`, `TASK-016` |
| `TASK-013` | `M3` | `TASK-012` | `TASK-022`, `TASK-023`, `TASK-030`, `TASK-036`, `TASK-037` |
| `TASK-014` | `M4` | `TASK-010` | `TASK-022`, `TASK-023`, `TASK-034`, `TASK-037` |
| `TASK-015` | `M4` | `TASK-010` | `TASK-016`, `TASK-020` |
| `TASK-016` | `M4` | `TASK-012`, `TASK-015` | `TASK-017`, `TASK-018`, `TASK-029` |
| `TASK-017` | `M4` | `TASK-016` | `TASK-023`, `TASK-031`, `TASK-033`, `TASK-035`, `TASK-036`, `TASK-037` |
| `TASK-018` | `M4` | `TASK-016` | `TASK-020`, `TASK-023`, `TASK-029`, `TASK-033`, `TASK-035` |
| `TASK-019` | `M5` | `TASK-009`, `TASK-010` | `TASK-020`, `TASK-021`, `TASK-040` |
| `TASK-020` | `M5` | `TASK-015`, `TASK-018`, `TASK-019` | `TASK-038` |
| `TASK-021` | `M5` | `TASK-019` | `TASK-038` |
| `TASK-022` | `M6` | `TASK-005` + Brand Concept Approval | `TASK-024` |
| `TASK-023` | `M6` | `TASK-013`, `TASK-014`, `TASK-017`, `TASK-018` | `TASK-024` |
| `TASK-024` | `M6` | `TASK-022`, `TASK-023` | `TASK-025` |
| `TASK-025` | `M6` | `TASK-024` | `TASK-026`, `TASK-032` |
| `TASK-026` | `M7` | `TASK-025` | `TASK-027`, `TASK-030` |
| `TASK-027` | `M7` | `TASK-026` | `TASK-028` |
| `TASK-028` | `M7` | `TASK-027` | `TASK-029` |
| `TASK-029` | `M8` | `TASK-016`, `TASK-018`, `TASK-028` | `TASK-031` |
| `TASK-030` | `M8` | `TASK-013`, `TASK-026` | `TASK-031` |
| `TASK-031` | `M8` | `TASK-017`, `TASK-029`, `TASK-030` | `TASK-038`, `TASK-039` |
| `TASK-032` | `M9` | `TASK-025` | `TASK-033`, `TASK-034` |
| `TASK-033` | `M9` | `TASK-017`, `TASK-018`, `TASK-032` | `TASK-035`, `TASK-036` |
| `TASK-034` | `M9` | `TASK-014`, `TASK-032` | `TASK-039` |
| `TASK-035` | `M10` | `TASK-017`, `TASK-018`, `TASK-033` | `TASK-037` |
| `TASK-036` | `M10` | `TASK-013`, `TASK-017`, `TASK-033` | `TASK-039` |
| `TASK-037` | `M10` | `TASK-013`, `TASK-014`, `TASK-017`, `TASK-035` | `TASK-038`, `TASK-039` |
| `TASK-038` | `M11` | `TASK-020`, `TASK-021`, `TASK-031`, `TASK-037` | `TASK-042` |
| `TASK-039` | `M12` | `TASK-031`, `TASK-034`, `TASK-036`, `TASK-037` | `TASK-042` |
| `TASK-040` | `M13` | `TASK-009`, `TASK-011`, `TASK-019` | `TASK-041`, `TASK-042` |
| `TASK-041` | `M14` | `TASK-011`, `TASK-040` | `TASK-042` |
| `TASK-042` | `M15` | `TASK-038`, `TASK-039`, `TASK-040`, `TASK-041` | Production Release Ready |
