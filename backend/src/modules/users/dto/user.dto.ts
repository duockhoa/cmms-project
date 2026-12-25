import {
  IsArray,
  IsBoolean,
  IsEmail,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

export class CreateUserDto {
  @IsString()
  @MaxLength(200)
  name: string;

  @IsOptional()
  @IsEmail()
  email?: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  role?: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  roleId?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(32)
  dataScopeOverride?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  department?: string | null;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  managedDepartments?: string[];

  @IsOptional()
  @IsString()
  @MaxLength(200)
  specialty?: string | null;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class UpdateUserDto {
  @IsOptional()
  @IsString()
  @MaxLength(200)
  name?: string;

  @IsOptional()
  @IsEmail()
  email?: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  role?: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  roleId?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(32)
  dataScopeOverride?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  department?: string | null;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  managedDepartments?: string[];

  @IsOptional()
  @IsString()
  @MaxLength(200)
  specialty?: string | null;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
