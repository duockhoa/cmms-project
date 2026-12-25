import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { JwtAuthGuard } from './modules/auth/jwt-auth.guard';
import { ConfigModule } from '@nestjs/config';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { PrismaModule } from './prisma/prisma.module';
import { EquipmentModule } from './modules/equipment/equipment.module';
import { RequestsModule } from './modules/requests/requests.module';
import { WorkOrdersModule } from './modules/work-orders/work-orders.module';
import { MaintenanceOrdersModule } from './modules/maintenance-orders/maintenance-orders.module';
import { SchedulesModule } from './modules/schedules/schedules.module';
import { InventoryModule } from './modules/inventory/inventory.module';
import { AnalyticsModule } from './modules/analytics/analytics.module';
import { UsersModule } from './modules/users/users.module';
import { AttachmentsModule } from './modules/attachments/attachments.module';
import { ChecklistExecutionsModule } from './modules/checklist-executions/checklist-executions.module';
import { AuthModule } from './modules/auth/auth.module';
import { HealthModule } from './modules/health/health.module';
import { SettingsModule } from './modules/settings/settings.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { ChecklistTemplatesModule } from './modules/checklist-templates/checklist-templates.module';
import { FeedbacksModule } from './modules/feedbacks/feedbacks.module';
import { UtilitiesModule } from './modules/utilities/utilities.module';
import { FabricationModule } from './modules/fabrication/fabrication.module';
import { MailModule } from './modules/mail/mail.module';
import { McpModule } from './modules/mcp/mcp.module';
import { CalibrationModule } from './modules/calibration/calibration.module';
import { ProcurementModule } from './modules/procurement/procurement.module';

@Module({
  providers: [
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
  ],
  imports: [
    ThrottlerModule.forRoot([
      {
        ttl: 60000,
        limit: 300,
      },
    ]),
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    EventEmitterModule.forRoot({
      wildcard: false,
      delimiter: '.',
      newListener: false,
      removeListener: false,
      maxListeners: 20,
      verboseMemoryLeak: false,
      ignoreErrors: false,
    }),
    PrismaModule,
    EquipmentModule,
    RequestsModule,
    WorkOrdersModule,
    MaintenanceOrdersModule,
    SchedulesModule,
    InventoryModule,
    AnalyticsModule,
    UsersModule,
    AttachmentsModule,
    ChecklistExecutionsModule,
    AuthModule,
    HealthModule,
    SettingsModule,
    NotificationsModule,
    ChecklistTemplatesModule,
    FeedbacksModule,
    UtilitiesModule,
    FabricationModule,
    MailModule,
    McpModule,
    CalibrationModule,
    ProcurementModule,
  ],
})
export class AppModule {}
