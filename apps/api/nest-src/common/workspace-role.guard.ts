import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  SetMetadata,
  UnauthorizedException,
} from '@nestjs/common'
import { Reflector } from '@nestjs/core'
import { PrismaService } from '../prisma/prisma.service'

export type WorkspaceRole = 'owner' | 'admin' | 'member'

export const WORKSPACE_ROLES_KEY = 'workspace_roles'

/** Gắn danh sách role được phép vào handler; guard đọc metadata này. */
export const RequireWorkspaceRole = (...roles: WorkspaceRole[]) =>
  SetMetadata(WORKSPACE_ROLES_KEY, roles)

/**
 * Kiểm tra role của user hiện tại trong workspace của session.
 * Fail-closed: thiếu session → 401; không phải thành viên/không đủ role → 403.
 */
export async function assertWorkspaceRole(
  prisma: Pick<PrismaService, 'workspaceMember' | 'workspace'>,
  session: { workspaceId?: string; userId?: string } | undefined | null,
  allowed: readonly WorkspaceRole[],
): Promise<WorkspaceRole> {
  const workspaceId = session?.workspaceId
  const userId = session?.userId
  if (!workspaceId || !userId) {
    throw new UnauthorizedException('Thiếu workspace/user trong session. Hãy đăng nhập lại.')
  }
  const member = await prisma.workspaceMember.findUnique({
    where: { workspaceId_userId: { workspaceId, userId } },
    select: { role: true },
  })
  if (!member) {
    // Workspace cũ tạo qua OAuth có thể thiếu dòng thành viên dù user là chủ
    // → revoke bị 403 im lặng. Chủ workspace được phép và được bù dòng member.
    const ws = await prisma.workspace.findUnique({
      where: { id: workspaceId },
      select: { ownerId: true },
    })
    if (ws?.ownerId !== userId) {
      throw new ForbiddenException('Bạn không thuộc workspace này.')
    }
    await prisma.workspaceMember.create({
      data: { workspaceId, userId, role: 'owner' },
    }).catch(() => undefined)
    if (!allowed.includes('owner')) {
      throw new ForbiddenException(`Cần quyền ${allowed.join('/')} của workspace (bạn là owner).`)
    }
    return 'owner'
  }
  const role = member.role as WorkspaceRole
  if (!allowed.includes(role)) {
    throw new ForbiddenException(`Cần quyền ${allowed.join('/')} của workspace (bạn là ${role}).`)
  }
  return role
}

@Injectable()
export class WorkspaceRoleGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const allowed = this.reflector.getAllAndOverride<WorkspaceRole[] | undefined>(
      WORKSPACE_ROLES_KEY,
      [context.getHandler(), context.getClass()],
    )
    if (!allowed || allowed.length === 0) return true
    const req = context.switchToHttp().getRequest()
    await assertWorkspaceRole(this.prisma, req?.session, allowed)
    return true
  }
}
