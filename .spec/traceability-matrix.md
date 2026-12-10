# Traceability — internal v2

**Cập nhật:** 2026-12-10.

| CP | CN | FR | Scope |
|---|---|---|---|
| CP.00 | CN.00.1 | [FR.00.1.1](functional-requirements/FR.00.1.1-visual-room-matrix-board.md) | Active |
| CP.00 | CN.00.2 | [FR.00.2.1](functional-requirements/FR.00.2.1-booking-deposit-management.md) | Active |
| CP.00 | CN.00.2 | [FR.00.2.2](functional-requirements/FR.00.2.2-contract-lifecycle-and-settlement.md) | Active |
| CP.01 | CN.01.1 | [FR.01.1.1](functional-requirements/FR.01.1.1-automatic-meter-freeze.md) | Deferred |
| CP.01 | CN.01.1 | [FR.01.1.2](functional-requirements/FR.01.1.2-on-demand-meter-freeze.md) | Deferred |
| CP.01 | CN.01.2 | [FR.01.2.1](functional-requirements/FR.01.2.1-power-overload-alert.md) | Deferred |
| CP.01 | CN.01.3 | [FR.01.3.1](functional-requirements/FR.01.3.1-manual-meter-entry-with-photo.md) | Active |
| CP.02 | CN.02.1 | [FR.02.1.1](functional-requirements/FR.02.1.1-batch-invoice-generation.md) | Active |
| CP.02 | CN.02.1 | [FR.02.1.2](functional-requirements/FR.02.1.2-dynamic-vietqr-generation.md) | **Active** |
| CP.02 | CN.02.2 | [FR.02.2.1](functional-requirements/FR.02.2.1-automated-webhook-reconciliation.md) | **Active** |
| CP.02 | CN.02.3 | [FR.02.3.1](functional-requirements/FR.02.3.1-debt-and-overdue-tracking.md) | Active |
| CP.02 | CN.02.4 | [FR.02.4.1](functional-requirements/FR.02.4.1-manual-payment-reconciliation.md) | Active |
| CP.03 | CN.03.1 | [FR.03.1.1](functional-requirements/FR.03.1.1-biometric-access-activation.md) | Deferred |
| CP.03 | CN.03.1 | [FR.03.1.2](functional-requirements/FR.03.1.2-biometric-access-revocation.md) | Deferred |
| CP.03 | CN.03.2 | [FR.03.2.1](functional-requirements/FR.03.2.1-realtime-access-logs-and-alerts.md) | Deferred |
| CP.04 | CN.04.1 | [FR.04.1.1](functional-requirements/FR.04.1.1-resident-realtime-power-monitor.md) | Deferred |
| CP.04 | CN.04.2 | [FR.04.2.1](functional-requirements/FR.04.2.1-projected-energy-cost-estimation.md) | Deferred |
| CP.05 | CN.05.1 | [FR.05.1.1](functional-requirements/FR.05.1.1-issue-ticket-submission.md) | Active |
| CP.05 | CN.05.2 | [FR.05.2.1](functional-requirements/FR.05.2.1-kanban-issue-dispatch-and-costing.md) | Active |
| CP.05 | CN.05.3 | [FR.05.3.1](functional-requirements/FR.05.3.1-preventive-maintenance-scheduler.md) | Removed |
| CP.06 | CN.06.1 | [FR.06.1.1](functional-requirements/FR.06.1.1-notice-broadcast-management.md) | Active |
| CP.06 | CN.06.2 | [FR.06.2.1](functional-requirements/FR.06.2.1-resident-notice-board-feed.md) | Active |
| CP.07 | CN.07.1 | [FR.07.1.1](functional-requirements/FR.07.1.1-single-property-analytics-dashboard.md) | Active |
| CP.08 | CN.08.1 | [FR.08.1.1](functional-requirements/FR.08.1.1-residence-declaration-export.md) | Active |
| CP.09 | CN.09.1 | [FR.09.1.1](functional-requirements/FR.09.1.1-account-session-role-management.md) | Active |
| CP.09 | CN.09.2 | [FR.09.1.2](functional-requirements/FR.09.1.2-resident-self-profile.md) | Active |
| CP.09 | CN.09.3 | [FR.09.2.1](functional-requirements/FR.09.2.1-single-property-room-management.md) | Active |
| CP.09 | CN.09.4 | [FR.09.2.2](functional-requirements/FR.09.2.2-resident-record-management.md) | Active |
| CP.09 | CN.09.5 | [FR.09.3.1](functional-requirements/FR.09.3.1-service-tariff-management.md) | Active |
| CP.09 | CN.09.6 | [FR.09.4.1](functional-requirements/FR.09.4.1-cash-ledger.md) | Active |
| CP.09 | CN.09.7 | [FR.09.5.1](functional-requirements/FR.09.5.1-protected-files-and-audit.md) | Active |

NFR.01/02/03/05 áp dụng cho các FR Active (gồm `NFR.02` cho webhook ApiPay); NFR.04 áp dụng cho lập hóa đơn hàng loạt. [ERD](design/06-database-erd.md), [API](api/openapi.yaml), [role](../docs/ROLES.md).
