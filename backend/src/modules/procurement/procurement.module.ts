import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import { NotificationsModule } from '../notifications/notifications.module';
import {
  ProcurementController,
  ProcurementIntegrationController,
} from './procurement.controller';
import { ProcurementService } from './procurement.service';

@Module({
  imports: [PrismaModule, NotificationsModule],
  controllers: [ProcurementIntegrationController, ProcurementController],
  providers: [ProcurementService],
  exports: [ProcurementService],
})
export class ProcurementModule {}
