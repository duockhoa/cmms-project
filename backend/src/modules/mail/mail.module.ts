import { Module, Global } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import { MailService } from './mail.service';
import { MailConfigService } from './mail-config.service';
import { MailController } from './mail.controller';

@Global()
@Module({
  imports: [PrismaModule],
  controllers: [MailController],
  providers: [MailConfigService, MailService],
  exports: [MailConfigService, MailService],
})
export class MailModule {}
