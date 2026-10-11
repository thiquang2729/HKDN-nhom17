# Integration and Resilience Design

**Status:** Approved baseline with vendor adapters pending

## Integration Strategy

| Integration | Baseline | Production/vendor path |
|---|---|---|
| Payment | Real webhook integration is required; provider not yet selected | Implement `PaymentProvider` adapter after provider selection; retain mock fixture for test/demo. |
| Meter telemetry | MQTT simulator | Implement `MeterProvider` topic/payload adapter for the selected meter vendor. |
| Biometric gate | Simulator | Implement `BiometricProvider` adapter around vendor SDK/API/gateway. |
| Notifications | Mock/logged delivery initially | FCM, SMTP or Zalo ZNS adapters as scope permits. |

## Payment Webhook Contract

1. Receive HTTPS webhook at a provider-specific endpoint.
2. Verify signature, timestamp and provider secret before accepting it.
3. Persist raw event metadata plus unique provider event/transaction reference.
4. Enforce unique idempotency key; duplicate deliveries return a safe success response without duplicate reconciliation.
5. Enqueue reconciliation work; atomically update payment/invoice state and write an outbox event.
6. Return a response inside provider timeout; retries and manual review handle unmatched/partial/overpaid transactions.

## MQTT and Telemetry

- Use MQTTS, per-device credentials and tenant/facility-scoped topics.
- Validate payload schema, meter identity, sequence/timestamp and tenant ownership before persistence.
- Store high-frequency telemetry with retention/downsampling policy; retain billing snapshots independently.
- Scheduler initiates period-close snapshot jobs. If a meter is offline, record failure and route the room to the controlled manual-photo fallback defined by FR.01.3.1.

## Device Command Reliability

- Create durable command records before dispatching biometric actions.
- Worker retries transient failures with exponential backoff; terminal failures enter a visible dead-letter/manual-review state.
- A device being offline never means access revocation succeeded; display pending state and attempt priority synchronization on reconnect.

## Data and Security Controls

- Payment webhook secrets, JWT keys, database credentials and R2 keys are environment secrets only.
- Encrypt sensitive object data through provider encryption and HTTPS; authorize download via short-lived presigned URLs.
- Audit authentication, authorization failures, export of residency data, manual payment reconciliation, access-right changes and file access.
- Log correlation IDs and never log passwords, tokens, full CCCD images/numbers or banking credentials.

## Simulator Requirements

- Meter simulator publishes configurable telemetry, disconnects and overload scenarios over MQTT.
- Biometric simulator records activation/revocation commands and emits access logs.
- Payment mock replays signed webhook fixtures, including duplicate, partial, excess and invalid-signature cases.
