import { Module } from '@nestjs/common';
import { UtilitiesController } from './utilities.controller';
import { UtilitiesService } from './utilities.service';
import { UtilityScheduleReminderService } from './utility-schedule-reminder.service';
import { PrismaModule } from '../../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [UtilitiesController],
  providers: [UtilitiesService, UtilityScheduleReminderService],
  exports: [UtilitiesService, UtilityScheduleReminderService],
})
export class UtilitiesModule {}
