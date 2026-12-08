import * as assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { closeSync, mkdtempSync, openSync, rmdirSync, unlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { PrismaClient } from '@prisma/client';

const cwd = join(__dirname, '..');
const prismaPackage = require.resolve('prisma/package.json');
const prismaCli = join(dirname(prismaPackage), require(prismaPackage).bin.prisma);
const schema = 'prisma/schema.prisma';
const baseline = 'prisma/baselines/20261207_mysql.sql';

function database(name: string, connection: URL) {
  const url = new URL(connection);
  url.pathname = '/' + name;
  return url.toString();
}

async function seedLegacyOrder(db: PrismaClient) {
  const user = await db.user.create({ data: {
    name: 'Release rehearsal', email: 'release@example.test', customPermissions: '["work_orders:view"]',
  } });
  const equipment = await db.equipment.create({ data: { code: 'REHEARSAL-EQ', name: 'Fixture', category: 'Test', location: 'Test' } });
  const schedule = await db.maintenanceSchedule.create({ data: {
    scheduleCode: 'REHEARSAL-MS', title: 'Fixture schedule', equipmentId: equipment.id,
    frequencyType: 'MONTHLY', startDate: new Date('2026-01-01T00:00:00Z'), createdById: user.id,
  } });
  const order = await db.workOrder.create({ data: {
    orderCode: 'WO-MS-REHEARSAL', equipmentId: equipment.id, scheduleId: schedule.id, title: 'Fixture order',
    description: 'Synthetic migration record', assignedTechnicianId: user.id, status: 'COMPLETED', totalCost: 20, actualHours: 1.5,
  } });
  const repair = await db.workOrder.create({ data: {
    orderCode: 'WO-REHEARSAL', equipmentId: equipment.id, title: 'Fixture repair', description: 'Keep this repair',
  } });
  const inventory = await db.inventoryItem.create({ data: {
    itemCode: 'REHEARSAL-PART', name: 'Fixture part', category: 'Test', unit: 'piece', quantity: 9,
  } });
  const item = await db.workOrderItem.create({ data: { workOrderId: order.id, inventoryItemId: inventory.id, quantity: 1, unitPrice: 20 } });
  const transaction = await db.inventoryTransaction.create({ data: {
    workOrderId: order.id, workOrderItemId: item.id, inventoryItemId: inventory.id, transactionType: 'ISSUE',
    quantity: 1, unitPrice: 20, totalAmount: 20, quantityBefore: 10, quantityAfter: 9,
  } });
  const log = await db.workOrderExecutionLog.create({ data: {
    workOrderId: order.id, equipmentId: equipment.id, performedById: user.id, performerUnitType: 'TECHNICAL',
    handlingRoute: 'TECHNICAL_MAINTENANCE_SUPPORT', actionType: 'LOG', content: 'Fixture log',
  } });
  const session = await db.workOrderWorkSession.create({ data: { workOrderId: order.id, userId: user.id, startedAt: new Date() } });
  const checklist = await db.checklistExecution.create({ data: { workOrderId: order.id, executedById: user.id } });
  const history = await db.scheduleHistory.create({ data: { scheduleId: schedule.id, workOrderId: order.id, action: 'GENERATE_WORK_ORDER' } });
  const workflow = await db.workflowHistory.create({ data: { entityType: 'WorkOrder', entityId: order.id, action: 'COMPLETE' } });
  const attachment = await db.attachment.create({ data: {
    entityType: 'WorkOrderExecutionLog', entityId: log.id, workOrderId: order.id, executionLogId: log.id,
    fileName: 'rehearsal.png', originalName: 'rehearsal.png', fileType: 'image/png', fileSize: 10,
    storagePath: 'uploads/rehearsal.png', checksum: 'synthetic-metadata',
  } });
  return { user, order, repair, inventory, item, transaction, log, session, checklist, history, workflow, attachment };
}

async function smokeCompiledBackend(env: NodeJS.ProcessEnv) {
  const port = String(40000 + randomBytes(2).readUInt16BE() % 20000);
  const entry = require('../package.json').scripts['start:prod'];
  const processArgs = /^node (\S+)$/.exec(entry);
  assert.ok(processArgs, 'Expected start:prod to run the compiled Node entry point');
  const app = spawn(process.execPath, [processArgs[1]], {
    cwd, env: { ...env, PORT: port, NODE_ENV: 'development', LOCAL_REVIEW_MODE: 'true',
      HRM_JWT_SECRET: randomBytes(32).toString('hex'), SESSION_MAINTENANCE_ENABLED: 'false' },
    stdio: 'ignore', windowsHide: true,
  });
  const closed = new Promise<void>(resolve => app.once('close', () => resolve()));
  try {
    for (let attempt = 0; attempt < 80; attempt++) {
      assert.equal(app.exitCode, null, 'Compiled backend exited before responding');
      const response = await fetch(`http://127.0.0.1:${port}/api/v1/health`, { signal: AbortSignal.timeout(500) }).catch(() => null);
      if (response?.ok) {
        const health: any = await response.json();
        assert.equal(health.status, 'ok');
        assert.equal(health.services?.database, 'up');
        return;
      }
      await delay(150);
    }
    throw new Error('Compiled backend did not respond on its temporary port');
  } finally {
    app.kill();
    await closed;
  }
}

async function main() {
  assert.equal(process.argv[2], '--isolated-local-test');
  assert.ok(process.env.DATABASE_URL, 'DATABASE_URL must point to local MySQL');
  const connection = new URL(process.env.DATABASE_URL);
  assert.equal(connection.protocol, 'mysql:');
  assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(connection.hostname), 'Only loopback MySQL is accepted');
  const suffix = randomBytes(8).toString('hex');
  const sourceName = `cmms_release_${suffix}`;
  const restoredName = `cmms_restore_${suffix}`;
  const sourceUrl = database(sourceName, connection);
  const restoredUrl = database(restoredName, connection);
  const admin = new PrismaClient({ datasourceUrl: connection.toString() });
  const db = new PrismaClient({ datasourceUrl: sourceUrl });
  const restored = new PrismaClient({ datasourceUrl: restoredUrl });
  const created = new Set<string>();
  const env = { ...process.env, DATABASE_URL: sourceUrl };
  const tempDirectory = mkdtempSync(join(tmpdir(), 'cmms-db-rehearsal-'));
  const dump = join(tempDirectory, 'rehearsal.sql');
  let dumpCreated = false;

  try {
    for (const name of [sourceName, restoredName]) {
      await admin.$executeRawUnsafe(`CREATE DATABASE \`${name}\` CHARACTER SET utf8mb4`);
      created.add(name);
    }

    execFileSync(process.execPath, [prismaCli, 'db', 'execute', '--schema', schema, '--file', baseline], { cwd, env, stdio: 'inherit' });
    execFileSync(process.execPath, [prismaCli, 'migrate', 'diff', '--from-schema-datasource', schema, '--to-schema-datamodel', schema, '--exit-code'], { cwd, env, stdio: 'inherit' });
    const fixture = await seedLegacyOrder(db);

    const clientOptions = ['--no-defaults', '--protocol=TCP', '--host', connection.hostname.replace(/^\[|\]$/g, ''),
      '--port', connection.port || '3306', '--user', decodeURIComponent(connection.username)];
    const clientEnv = { ...process.env, MYSQL_PWD: decodeURIComponent(connection.password) };
    const output = openSync(dump, 'wx');
    dumpCreated = true;
    try {
      execFileSync('mysqldump', [...clientOptions, '--single-transaction', '--no-tablespaces', '--set-gtid-purged=OFF', sourceName],
        { cwd, env: clientEnv, stdio: ['ignore', output, 'inherit'] });
    } finally { closeSync(output); }

    for (let run = 0; run < 2; run++) {
      execFileSync(process.execPath, ['-r', 'ts-node/register', 'prisma/migrate-separate-maintenance-orders.ts'], { cwd, env, stdio: 'inherit' });
    }
    const { order, repair, inventory, item, transaction, log, session, checklist, history, workflow, attachment, user } = fixture;
    assert.equal(await db.workOrder.count({ where: { id: order.id } }), 0);
    assert.equal(await db.workOrder.count({ where: { id: repair.id } }), 1);
    const moved = await db.maintenanceOrder.findUniqueOrThrow({ where: { id: order.id }, include: { items: true, executionLogs: true, workSessions: true, checklistExecutions: true } });
    assert.equal(moved.orderCode, order.orderCode);
    assert.equal(moved.scheduleId, order.scheduleId);
    assert.equal(moved.totalCost, order.totalCost);
    assert.equal(moved.actualHours, order.actualHours);
    assert.deepEqual(moved.items.map(row => row.id), [item.id]);
    assert.deepEqual(moved.executionLogs.map(row => row.id), [log.id]);
    assert.deepEqual(moved.workSessions.map(row => row.id), [session.id]);
    assert.deepEqual(moved.checklistExecutions.map(row => row.id), [checklist.id]);
    assert.equal((await db.scheduleHistory.findUniqueOrThrow({ where: { id: history.id } })).maintenanceOrderId, order.id);
    assert.equal((await db.workflowHistory.findUniqueOrThrow({ where: { id: workflow.id } })).entityType, 'MaintenanceOrder');
    assert.equal((await db.inventoryItem.findUniqueOrThrow({ where: { id: inventory.id } })).quantity, inventory.quantity);
    assert.equal((await db.inventoryTransaction.findUniqueOrThrow({ where: { id: transaction.id } })).maintenanceOrderItemId, item.id);
    const movedAttachment = await db.attachment.findUniqueOrThrow({ where: { id: attachment.id } });
    assert.equal(movedAttachment.maintenanceExecutionLogId, log.id);
    assert.equal(movedAttachment.storagePath, attachment.storagePath);
    assert.ok(JSON.parse((await db.user.findUniqueOrThrow({ where: { id: user.id } })).customPermissions!).includes('maintenance_orders:view'));

    const input = openSync(dump, 'r');
    try {
      execFileSync('mysql', [...clientOptions, restoredName], { cwd, env: clientEnv, stdio: [input, 'ignore', 'inherit'] });
    } finally { closeSync(input); }
    const legacy = await restored.workOrder.findUniqueOrThrow({ where: { id: order.id }, include: { items: true, executionLogs: true, workSessions: true, checklistExecutions: true } });
    assert.deepEqual(legacy.items.map(row => row.id), [item.id]);
    assert.deepEqual(legacy.executionLogs.map(row => row.id), [log.id]);
    assert.deepEqual(legacy.workSessions.map(row => row.id), [session.id]);
    assert.deepEqual(legacy.checklistExecutions.map(row => row.id), [checklist.id]);
    assert.equal(await restored.maintenanceOrder.count(), 0);
    await smokeCompiledBackend(env);
    console.log('PASS: MySQL baseline, schema drift, repeatable data conversion, backup restore and compiled API health');
  } finally {
    await db.$disconnect();
    await restored.$disconnect();
    for (const name of created) await admin.$executeRawUnsafe(`DROP DATABASE \`${name}\``);
    await admin.$disconnect();
    if (dumpCreated) unlinkSync(dump);
    rmdirSync(tempDirectory);
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
