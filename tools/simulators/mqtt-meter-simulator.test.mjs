import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { randomUUID } from 'node:crypto';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const mqtt = createRequire(new URL('../../apps/api/package.json', import.meta.url))('mqtt');

for (const scenario of ['normal', 'overload', 'delayed', 'offline']) {
  test(`MQTT simulator emits scoped ${scenario} scenario (local Mosquitto required)`, async () => {
    const tenantId = randomUUID(), facilityId = randomUUID(), meterId = randomUUID();
    const topic = `hkdn/tenants/${tenantId}/facilities/${facilityId}/meters/${meterId}/telemetry`;
    const client = mqtt.connect(process.env.MQTT_BROKER_URL ?? 'mqtt://localhost:1883', { reconnectPeriod: 0, connectTimeout: 2000 });
    const messages = [];
    client.on('message', (receivedTopic, payload) => { assert.equal(receivedTopic, topic); messages.push(JSON.parse(payload.toString())); });
    try {
      await new Promise((resolve, reject) => { client.once('connect', resolve); client.once('error', reject); });
      await client.subscribeAsync(topic, { qos: 1 });
      const child = spawn(process.execPath, [fileURLToPath(new URL('./mqtt-meter-simulator.ts', import.meta.url)), '--tenant-id', tenantId, '--facility-id', facilityId, '--meter-ids', meterId, '--interval-ms', '50', '--duration-ms', '1200', '--scenario', scenario], { stdio: ['ignore', 'ignore', 'pipe'] });
      let stderr = ''; child.stderr.on('data', value => { stderr += value; });
      const timeout = setTimeout(() => child.kill(), 8000);
      try { const code = await new Promise((resolve, reject) => { child.once('error', reject); child.once('exit', resolve); }); assert.equal(code, 0, stderr); }
      finally { clearTimeout(timeout); }
      assert.ok(messages.length > 0, 'No telemetry received');
      assert.ok(messages.every(value => value.meterId === meterId && value.facilityId === facilityId));
      if (scenario === 'overload') assert.ok(messages.every(value => value.powerW === 12000));
      if (scenario === 'normal') assert.ok(messages.every(value => value.powerW < 1000));
      if (scenario === 'delayed') assert.ok(messages.every(value => Date.now() - Date.parse(value.observedAt) >= 30000));
      if (scenario === 'offline') assert.ok(messages.some((value, index) => index > 0 && value.sequence - messages[index - 1].sequence > 1), 'Offline scenario must create a sequence gap');
    } finally { await client.endAsync(true); }
  });
}
