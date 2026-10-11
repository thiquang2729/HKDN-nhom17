// Run with Node >=22.18 (native TypeScript stripping). SDK resolves from API's pinned mqtt dependency.
const { createRequire } = require('node:module') as typeof import('node:module');
const { resolve } = require('node:path') as typeof import('node:path');
const { parseArgs } = require('node:util') as typeof import('node:util');
const mqtt = createRequire(resolve(__dirname, '../../apps/api/package.json'))('mqtt') as typeof import('../../apps/api/node_modules/mqtt');
const { values } = parseArgs({ options: {
  'tenant-id': { type: 'string' }, 'facility-id': { type: 'string' }, 'meter-ids': { type: 'string' },
  'interval-ms': { type: 'string', default: '1000' }, scenario: { type: 'string', default: 'normal' },
  'duration-ms': { type: 'string', default: '0' }, 'delay-ms': { type: 'string', default: '30000' },
} });
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const tenantId = values['tenant-id']; const facilityId = values['facility-id']; const meters = values['meter-ids']?.split(',');
const interval = Number(values['interval-ms']); const duration = Number(values['duration-ms']); const delay = Number(values['delay-ms']);
if (!tenantId || !uuid.test(tenantId) || !facilityId || !uuid.test(facilityId) || !meters?.length || meters.some(id => !uuid.test(id)) || !Number.isSafeInteger(interval) || interval < 20 || !Number.isSafeInteger(duration) || duration < 0 || !Number.isSafeInteger(delay) || delay < 0 || !['normal', 'overload', 'offline', 'delayed'].includes(values.scenario!)) throw new Error('Invalid simulator arguments: tenant/facility/meter UUIDs, interval >=20ms and supported scenario required');
const broker = new URL(process.env.MQTT_BROKER_URL ?? 'mqtt://localhost:1883');
const local = ['localhost', '127.0.0.1', 'mosquitto'].includes(broker.hostname);
if (!local && (broker.protocol !== 'mqtts:' || !process.env.MQTT_USERNAME || !process.env.MQTT_PASSWORD)) throw new Error('Remote simulator requires MQTTS and device credentials');
let client: import('../../apps/api/node_modules/mqtt').MqttClient;
let sequence = 0; let stopped = false;
function connectMeter() {
  client = mqtt.connect(broker.toString(), { username: process.env.MQTT_USERNAME, password: process.env.MQTT_PASSWORD, reconnectPeriod: 1000 });
  client.on('error', () => console.error('simulator_broker_unavailable'));
}
connectMeter();
const timer = setInterval(() => {
  sequence++;
  if (values.scenario === 'offline' && sequence % 10 < 4) { if (!client.disconnected) client.end(true); return; }
  if (client.disconnected) { connectMeter(); return; }
  if (!client.connected) return;
  for (const meterId of meters!) {
    const telemetry = { meterId, facilityId, sequence, observedAt: new Date(Date.now() - (values.scenario === 'delayed' ? delay : 0)).toISOString(), powerW: values.scenario === 'overload' ? 12000 : 300 + sequence % 20, voltageV: 220, consumptionKwh: (sequence * 0.001).toFixed(3) };
    const topic = `hkdn/tenants/${tenantId}/facilities/${facilityId}/meters/${meterId}/telemetry`;
    client.publish(topic, JSON.stringify(telemetry), { qos: 1, retain: false });
  }
}, interval);
function stop() { if (stopped) return; stopped = true; clearInterval(timer); if (durationTimer) clearTimeout(durationTimer); client.end(false); }
const durationTimer = duration > 0 ? setTimeout(stop, duration) : undefined;
process.on('SIGINT', stop); process.on('SIGTERM', stop);
