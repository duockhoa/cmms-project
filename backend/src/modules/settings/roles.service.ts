import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { JwtStrategy } from '../auth/jwt.strategy';
import { DataScopeLevel, normalizeDataScope } from '../../common/utils/rbac.helper';
import { syncRbacFallbackFromDb } from './settings.service';

export interface CreateRoleDto {
  name: string;
  description?: string;
  permissions: string[]; // ['equipment:read', 'equipment:write']
  dataScope?: DataScopeLevel | '' | null;
}

export interface UpdateRoleDto {
  name?: string;
  description?: string;
  permissions?: string[];
  dataScope?: DataScopeLevel | '' | null;
  isActive?: boolean;
}

@Injectable()
export class RolesService {
  constructor(private prisma: PrismaService) {}

  private parseDataScopeInput(raw?: string | null): DataScopeLevel | null {
    if (raw === undefined || raw === null || String(raw).trim() === '') return null;
    const normalized = normalizeDataScope(raw);
    if (!normalized) {
      throw new BadRequestException('Phạm vi dữ liệu không hợp lệ (chỉ chấp nhận ALL, DEPARTMENT hoặc OWN).');
    }
    return normalized;
  }

  async findAll() {
    return this.prisma.role.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        _count: {
          select: { users: true }
        }
      }
    });
  }

  async findOne(id: string) {
    const role = await this.prisma.role.findUnique({
      where: { id },
      include: {
        users: { select: { id: true, name: true, email: true } }
      }
    });
    if (!role) throw new NotFoundException('Role not found');
    return role;
  }

  async create(dto: CreateRoleDto) {
    const dataScope = this.parseDataScopeInput(dto.dataScope);
    return this.prisma.role.create({
      data: {
        name: dto.name,
        description: dto.description,
        permissions: JSON.stringify(dto.permissions),
        dataScope,
        isActive: true,
      }
    });
  }

  async update(id: string, dto: UpdateRoleDto) {
    const data: any = {};
    if (dto.name !== undefined) data.name = dto.name;
    if (dto.description !== undefined) data.description = dto.description;
    if (dto.permissions !== undefined) data.permissions = JSON.stringify(dto.permissions);
    if (dto.dataScope !== undefined) data.dataScope = this.parseDataScopeInput(dto.dataScope);
    if (dto.isActive !== undefined) data.isActive = dto.isActive;

    const updated = await this.prisma.role.update({
      where: { id },
      data
    });
    JwtStrategy.invalidateCache();
    await syncRbacFallbackFromDb(this.prisma).catch(() => {});
    return updated;
  }

  async delete(id: string) {
    // Check if any users have this role
    const usersCount = await this.prisma.user.count({ where: { roleId: id } });
    if (usersCount > 0) {
      throw new BadRequestException(`Không thể xóa nhóm quyền này vì đang có ${usersCount} người dùng được gán.`);
    }

    const deleted = await this.prisma.role.delete({
      where: { id }
    });
    JwtStrategy.invalidateCache();
    await syncRbacFallbackFromDb(this.prisma).catch(() => {});
    return deleted;
  }
}
