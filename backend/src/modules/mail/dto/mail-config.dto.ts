import {
  IsArray,
  IsBoolean,
  IsEmail,
  IsIn,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { AdminDeliveryMode, MailEventCategory } from '../mail-config.types';

export class UpdateMailSendConfigDto {
  @IsOptional()
  @IsBoolean()
  enabled?: boolean;

  @IsOptional()
  @IsBoolean()
  simulationMode?: boolean;

  @IsOptional()
  @IsString()
  host?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(65535)
  port?: number;

  @IsOptional()
  @IsBoolean()
  secure?: boolean;

  @IsOptional()
  @IsString()
  user?: string;

  @IsOptional()
  @IsString()
  pass?: string;

  @IsOptional()
  @IsBoolean()
  clearPassword?: boolean;

  @IsOptional()
  @IsString()
  fromName?: string;

  @IsOptional()
  @IsString()
  fromEmail?: string;

  @IsOptional()
  @IsString()
  replyTo?: string;

  @IsOptional()
  @IsString()
  subjectPrefix?: string;

  @IsOptional()
  @IsString()
  appFrontendUrl?: string;

  @IsOptional()
  @IsString()
  testRedirectEmail?: string;
}

export class UpdateMailReceiveConfigDto {
  @IsOptional()
  @IsBoolean()
  includeAdmins?: boolean;

  @IsOptional()
  @IsIn(['cc', 'bcc', 'to'])
  adminDeliveryMode?: AdminDeliveryMode;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  globalCcEmails?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  globalBccEmails?: string[];

  @IsOptional()
  @IsObject()
  events?: Record<string, any>;
}

export class UpdateMailConfigDto {
  @IsOptional()
  @ValidateNested()
  @Type(() => UpdateMailSendConfigDto)
  send?: UpdateMailSendConfigDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => UpdateMailReceiveConfigDto)
  receive?: UpdateMailReceiveConfigDto;
}

export class VerifySmtpDto {
  @IsOptional()
  @IsString()
  host?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(65535)
  port?: number;

  @IsOptional()
  @IsBoolean()
  secure?: boolean;

  @IsOptional()
  @IsString()
  user?: string;

  @IsOptional()
  @IsString()
  pass?: string;
}

export class TestSendMailDto {
  @IsEmail({}, { message: 'Vui lòng nhập địa chỉ email nhận hợp lệ.' })
  email: string;

  @IsOptional()
  @IsString()
  name?: string;
}

export class UpdateUserMailPreferenceDto {
  @IsOptional()
  @IsBoolean()
  enabled?: boolean;

  @IsOptional()
  @IsString()
  overrideEmail?: string | null;

  @IsOptional()
  @IsArray()
  @IsIn(['REQUEST', 'WORK_ORDER', 'FABRICATION', 'SCHEDULE', 'INVENTORY'], { each: true })
  disabledCategories?: MailEventCategory[];
}

export class BulkUserMailPreferenceItemDto extends UpdateUserMailPreferenceDto {
  @IsString()
  userId: string;
}

export class BulkUpdateUserMailPreferencesDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => BulkUserMailPreferenceItemDto)
  items: BulkUserMailPreferenceItemDto[];
}
