import { Controller, Get, Patch, Param, Body, Query, UseGuards, Post, Delete, Req, ForbiddenException } from '@nestjs/common';
import { UsersService } from './users.service';
import { UpdateTechnicalProfileDto } from './dto/update-technical-profile.dto';
import { UpdateAvailabilityDto } from './dto/update-availability.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ApiTags, ApiBearerAuth, ApiResponse, ApiOperation, ApiQuery } from '@nestjs/swagger';
import { ApiStandardResponse } from '../../common/decorators/api-standard-response.decorator';
import { hasPermission } from '../../common/utils/rbac.helper';
import { UserMergeService } from './user-merge.service';
import { ConfirmUserMergeDto, PreviewUserMergeDto } from './dto/merge-users.dto';
import { CreateUserDto, UpdateUserDto } from './dto/user.dto';

@ApiTags('Người dùng')
@ApiBearerAuth()
@Controller('users')
@UseGuards(JwtAuthGuard)
export class UsersController {
  constructor(private readonly usersService: UsersService, private readonly merges: UserMergeService) {}

  @Post('merge-preview')
  previewMerge(@Body() dto: PreviewUserMergeDto, @Req() request: any) {
    return this.merges.preview(dto, request.user.id);
  }

  @Post('merge-confirm')
  confirmMerge(@Body() dto: ConfirmUserMergeDto, @Req() request: any) {
    return this.merges.confirm(dto, request.user.id);
  }

  @Get(':id/merge-history')
  getMergeHistory(@Param('id') id: string, @Req() request: any) {
    return this.merges.history(id, request.user.id);
  }

  @Get('merge-audits/:auditId')
  getMergeAudit(@Param('auditId') auditId: string, @Req() request: any) {
    return this.merges.audit(auditId, request.user.id);
  }

  private assertPermission(actor: any, permission: string) {
    if (!hasPermission(actor, permission)) {
      throw new ForbiddenException('Bạn không có quyền quản trị người dùng.');
    }
  }

  @Post('sync-hrm')
  @ApiStandardResponse({
    summary: 'Đồng bộ danh sách người dùng từ HRM',
    method: 'POST',
    path: '/users/sync-hrm',
  })
  async syncHrmUsers(@Req() req: any) {
    this.assertPermission(req.user, 'settings:users');
    const authHeader = req.headers.authorization;
    const token = authHeader?.split(' ')[1] || '';
    return this.usersService.syncHrmUsers(token);
  }

  @Get('identity-audit')
  async identityAudit(@Req() req: any) {
    this.assertPermission(req.user, 'settings:users');
    return this.usersService.auditHrmIdentities();
  }

  @Post('clean-duplicates')
  @ApiStandardResponse({
    summary: 'Báo cáo đối soát SSO, chỉ đọc, không tự gộp tài khoản',
    method: 'POST',
    path: '/users/clean-duplicates',
  })
  async cleanDuplicates(@Req() req: any) {
    this.assertPermission(req.user, 'settings:users');
    return this.usersService.cleanSsoDuplicates();
  }

  @ApiStandardResponse({
    summary: 'Lấy danh sách người dùng đang hoạt động',
    method: 'GET',
    path: '/users',
  })
  // We keep this extra ApiResponse to show the exact JSON schema example you wanted
  @ApiResponse({
    status: 200,
    description: 'Get or update data thành công',
    schema: {
      example: [
        {
          id: 1,
          username: 'nguyen.van.a',
          name: 'Nguyễn Văn A',
          email: 'nguyen.van.a@example.com',
          department: 'QA',
          position: 'Nhân viên',
          status: 'active',
          created_at: '2026-08-12T13:00:00.000Z',
          updated_at: '2026-08-12T13:00:00.000Z',
        },
      ],
    },
  })
  @ApiQuery({ name: 'role', required: false })
  @ApiQuery({ name: 'includeInactive', required: false, type: Boolean })
  @ApiQuery({ name: 'department', required: false })
  @ApiQuery({ name: 'search', required: false, description: 'Tìm theo tên, email, phòng ban, chuyên môn, mã HRM' })
  @Get()
  async getUsers(
    @Query('role') role?: string,
    @Query('includeInactive') includeInactive?: string,
    @Query('department') department?: string,
    @Query('search') search?: string,
    @Req() req?: any,
  ) {
    const isIncludeInactive = includeInactive === 'true';
    return this.usersService.getUsers(role, isIncludeInactive, department, req?.user, search);
  }

  @ApiStandardResponse({
    summary: 'Lấy danh sách người dùng cho dropdown chọn người xử lý (an toàn, không lộ quyền riêng)',
    method: 'GET',
    path: '/users/assignees',
  })
  @ApiQuery({ name: 'department', required: false })
  @ApiQuery({ name: 'search', required: false, description: 'Tìm theo tên, phòng ban, chuyên môn, email' })
  @Get('assignees')
  async getAssignees(
    @Query('department') department?: string,
    @Query('search') search?: string,
  ) {
    return this.usersService.getAssignees(department, search);
  }

  @ApiStandardResponse({
    summary: 'Lấy danh sách phòng ban',
    method: 'GET',
    path: '/users/departments',
  })
  @Get('departments')
  async getDepartments() {
    return this.usersService.getDepartments();
  }

  @ApiStandardResponse({
    summary: 'Lấy chi tiết user theo ID',
    method: 'GET',
    path: '/users/{id}',
  })
  @Get(':id')
  async getUserById(@Param('id') id: string, @Req() req: any) {
    return this.usersService.getUserById(id, req.user);
  }

  @ApiStandardResponse({
    summary: 'Cập nhật hồ sơ kỹ thuật',
    method: 'PATCH',
    path: '/users/{id}/technical-profile',
  })
  @Patch(':id/technical-profile')
  async updateTechnicalProfile(
    @Param('id') id: string,
    @Body() dto: UpdateTechnicalProfileDto
  ) {
    return this.usersService.updateTechnicalProfile(id, dto);
  }

  @ApiStandardResponse({
    summary: 'Cập nhật trạng thái bận rộn',
    method: 'PATCH',
    path: '/users/:id/availability',
  })
  @Patch(':id/availability')
  async updateAvailability(
    @Param('id') id: string,
    @Body() dto: UpdateAvailabilityDto
  ) {
    return this.usersService.updateAvailability(id, dto);
  }

  @ApiStandardResponse({
    summary: 'Cập nhật phân quyền (Role) cho người dùng',
    method: 'PATCH',
    path: '/users/:id/role',
  })
  @Patch(':id/role')
  async updateRole(
    @Param('id') id: string,
    @Body() body: { roleId: string | null },
    @Req() req: any,
  ) {
    this.assertPermission(req.user, 'settings:roles');
    return this.usersService.updateRole(id, body.roleId);
  }

  @ApiStandardResponse({
    summary: 'Cập nhật danh sách quyền riêng cho từng người dùng',
    method: 'PATCH',
    path: '/users/:id/custom-permissions',
  })
  @Patch(':id/custom-permissions')
  async updateCustomPermissions(
    @Param('id') id: string,
    @Body() body: { permissions: string[] },
    @Req() req: any,
  ) {
    this.assertPermission(req.user, 'settings:user_perms');
    return this.usersService.updateCustomPermissions(id, body.permissions);
  }

  @ApiOperation({ summary: 'Tạo mới người dùng thủ công' })
  @Post()
  async createUser(@Body() body: CreateUserDto, @Req() req: any) {
    this.assertPermission(req.user, 'settings:users');
    return this.usersService.createUser(body);
  }

  @ApiOperation({ summary: 'Cập nhật thông tin người dùng' })
  @Patch(':id')
  async updateUser(
    @Param('id') id: string,
    @Body() body: UpdateUserDto,
    @Req() req: any,
  ) {
    this.assertPermission(req.user, 'settings:users');
    return this.usersService.updateUser(id, body);
  }

  @ApiOperation({ summary: 'Xóa người dùng' })
  @Delete(':id')
  async deleteUser(@Param('id') id: string, @Req() req: any) {
    this.assertPermission(req.user, 'settings:users');
    return this.usersService.deleteUser(id);
  }
}
