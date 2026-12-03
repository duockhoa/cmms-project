/**
 * ==========================================================
 *  SCRIPT: Migration bổ sung cột RBAC Data Scope (Idempotent)
 * ==========================================================
 *  Thêm cột:
 *    - Role.dataScope VARCHAR(32) NULL
 *    - User.dataScopeOverride VARCHAR(32) NULL
 *
 *  An toàn khi chạy lặp lại nhiều lần (tự bỏ qua nếu cột đã tồn tại),
 *  không ảnh hưởng dữ liệu hoặc bảng khác trên production.
 *
 *  Lệnh chạy:
 *    cd backend
 *    npm run db:migrate:rbac-scope
 *    (hoặc: npx ts-node prisma/migrate-rbac-data-scope.ts)
 * ==========================================================
 */

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

interface TableRow {
  tableName: string;
}

interface ColumnRow {
  columnName: string;
  columnType: string;
  isNullable: string;
}

async function resolveTableName(expectedName: string): Promise<string> {
  const rows = await prisma.$queryRawUnsafe<TableRow[]>(
    `
      SELECT TABLE_NAME AS tableName
      FROM INFORMATION_SCHEMA.TABLES
      WHERE TABLE_SCHEMA = DATABASE()
        AND LOWER(TABLE_NAME) = LOWER(?)
      LIMIT 1
    `,
    expectedName,
  );

  if (!rows.length || !rows[0].tableName) {
    throw new Error(`Không tìm thấy bảng "${expectedName}" trong database hiện tại.`);
  }

  return rows[0].tableName;
}

async function ensureNullableVarcharColumn(
  expectedTable: string,
  columnName: string,
  length = 32,
): Promise<void> {
  const tableName = await resolveTableName(expectedTable);

  const existing = await prisma.$queryRawUnsafe<ColumnRow[]>(
    `
      SELECT
        COLUMN_NAME AS columnName,
        COLUMN_TYPE AS columnType,
        IS_NULLABLE AS isNullable
      FROM INFORMATION_SCHEMA.COLUMNS
      WHERE TABLE_SCHEMA = DATABASE()
        AND TABLE_NAME = ?
        AND LOWER(COLUMN_NAME) = LOWER(?)
      LIMIT 1
    `,
    tableName,
    columnName,
  );

  if (existing.length > 0) {
    console.log(
      `⏭️  Đã tồn tại cột \`${tableName}\`.\`${existing[0].columnName}\` (${existing[0].columnType}, nullable=${existing[0].isNullable}) — bỏ qua.`,
    );
    return;
  }

  await prisma.$executeRawUnsafe(
    `ALTER TABLE \`${tableName}\` ADD COLUMN \`${columnName}\` VARCHAR(${length}) NULL`,
  );
  console.log(`✅ Đã thêm cột \`${tableName}\`.\`${columnName}\` VARCHAR(${length}) NULL.`);
}

async function main() {
  console.log('🔄 Đang chạy Prisma migration script: add_rbac_data_scope...\n');

  await ensureNullableVarcharColumn('Role', 'dataScope', 32);
  await ensureNullableVarcharColumn('User', 'dataScopeOverride', 32);

  console.log('\n🎉 Hoàn tất migration RBAC Data Scope!');
}

main()
  .catch((error) => {
    console.error('❌ Lỗi khi chạy migration RBAC Data Scope:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
