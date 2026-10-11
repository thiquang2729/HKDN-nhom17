# Task 7 simulators

Meter simulator uses API's pinned mqtt dependency and Node >=22.18. No service or credential is added to Compose.

```sh
node tools/simulators/mqtt-meter-simulator.ts --tenant-id <uuid> --facility-id <uuid> --meter-ids <uuid>,<uuid> --interval-ms 1000 --scenario normal
```

Options: scenario `normal|overload|offline|delayed`; duration-ms (0 runs until signal); delay-ms (default 30000). Offline disconnects for part of each ten-tick cycle; overload emits 12000W; delayed emits old observedAt. Each payload includes monotonically increasing sequence, meterId/facilityId and decimal consumption. QoS1 may duplicate messages; ingestion must deduplicate/validate ownership and timestamps before persistence.

Simulator convention (not a vendor/public API contract): `hkdn/tenants/{tenantId}/facilities/{facilityId}/meters/{meterId}/telemetry`. The approved design specifies scoped topics, not a literal topic format; keep any real vendor format inside its adapter.

Local Mosquitto uses existing anonymous mqtt://localhost:1883. Remote brokers require mqtts plus MQTT_USERNAME/MQTT_PASSWORD; never log or commit credentials. Domain ingestion and MQTTS production broker configuration belong to later tasks.

Biometric simulation: inject MockBiometricProvider, call setOffline(context, deviceId, true/false), sendCommand and receiveAccessEvent; commands/access events are recorded in mock memory. Pending/offline commands never become succeeded without an acknowledged send.

Payment simulation: inject MockPaymentProvider and use signedFixture({externalId, reference, amountVnd, status:'received'}). Replay the same fixture for duplicates; vary amount for partial/excess and corrupt signature/timestamp for rejection. Set a secret in the mock constructor for reproducible external tests, never in source. The default mock key is random per instance. Mock QR is explicitly non-payable; no mock reconciles invoices.

Object mock bytes are memory-only and URLs use mock-storage.invalid (not a real download host). Files owners must authorize first and provide a real S3-compatible adapter for deployable downloads.
