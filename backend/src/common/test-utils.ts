import { INestApplication, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { HrmIdentityService } from '../modules/auth/hrm-identity.service';
import { PrismaService } from '../prisma/prisma.service';

export function integrationIdentity() {
  const secret = process.env.HRM_JWT_SECRET;
  if (!secret) throw new Error('The integration test must configure an isolated JWT secret');
  const hrmId = 'cmms-integration-user';
  const email = 'cmms-integration-user@example.test';
  const name = 'CMMS Integration User';
  const token = new JwtService({ secret }).sign({ sub: hrmId }, { expiresIn: '1h' });

  return {
    authorization: `Bearer ${token}`,
    async install(app: INestApplication, permissions: string[]) {
      await app.get(PrismaService).user.create({
        data: { hrmId, email, name, role: 'USER', customPermissions: JSON.stringify(permissions), dataScopeOverride: 'ALL' },
      });
      jest.spyOn(app.get(HrmIdentityService), 'validateSession').mockImplementation(async suppliedToken => {
        if (suppliedToken !== token) throw new UnauthorizedException();
        return { id: hrmId, email, name };
      });
    },
  };
}

export async function applyTestTriggers(prisma: PrismaService) {
  await prisma.$executeRawUnsafe(`
    CREATE TRIGGER IF NOT EXISTS prevent_update_workflow_history
    BEFORE UPDATE ON WorkflowHistory
    BEGIN
        SELECT RAISE(FAIL, 'WorkflowHistory is immutable and cannot be updated.');
    END;
  `);

  await prisma.$executeRawUnsafe(`
    CREATE TRIGGER IF NOT EXISTS prevent_delete_workflow_history
    BEFORE DELETE ON WorkflowHistory
    BEGIN
        SELECT RAISE(FAIL, 'WorkflowHistory is immutable and cannot be deleted.');
    END;
  `);
}
