const { execFileSync } = require('node:child_process');
const { copyFileSync, mkdirSync } = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const backend = path.resolve(root, '../backend');
const cache = path.join(root, 'node_modules', '.cache', 'cmms-prisma');
const schema = path.join(cache, 'schema.prisma');
const prismaPackage = require.resolve('prisma/package.json', { paths: [backend] });
const prismaCli = path.resolve(path.dirname(prismaPackage), require(prismaPackage).bin.prisma);

mkdirSync(cache, { recursive: true });
copyFileSync(path.join(backend, 'prisma', 'schema.prisma'), schema);
execFileSync(process.execPath, [prismaCli, 'generate', '--schema', schema], {
  cwd: root,
  stdio: 'inherit',
});
