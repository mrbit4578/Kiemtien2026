import { Body, Controller, Delete, Get, Param, Patch, Post, Session, UseGuards } from '@nestjs/common'
import { RequireWorkspaceRole, WorkspaceRoleGuard } from '../common/workspace-role.guard'
import { requireWorkspaceId } from '../common/session'
import { UgcService } from './ugc.service'

type SessionData = { workspaceId: string; userId: string }

@Controller('ugc')
@UseGuards(WorkspaceRoleGuard)
@RequireWorkspaceRole('owner', 'admin', 'member')
export class UgcController {
  constructor(private readonly ugc: UgcService) {}

  @Get('actors')
  actors(@Session() session: SessionData) {
    return this.ugc.listActors(requireWorkspaceId(session), session.userId)
  }

  @Get('actors/:id')
  actor(@Session() session: SessionData, @Param('id') id: string) {
    return this.ugc.getActor(requireWorkspaceId(session), id)
  }

  @Post('actors')
  @RequireWorkspaceRole('owner', 'admin')
  create(@Session() session: SessionData, @Body() body: unknown) {
    return this.ugc.createActor(requireWorkspaceId(session), body)
  }

  @Patch('actors/:id')
  @RequireWorkspaceRole('owner', 'admin')
  update(@Session() session: SessionData, @Param('id') id: string, @Body() body: unknown) {
    return this.ugc.updateActor(requireWorkspaceId(session), id, body)
  }

  @Delete('actors/:id')
  @RequireWorkspaceRole('owner', 'admin')
  remove(@Session() session: SessionData, @Param('id') id: string) {
    return this.ugc.deleteActor(requireWorkspaceId(session), id)
  }

  @Get('series')
  series(@Session() session: SessionData) {
    return this.ugc.listSeries(requireWorkspaceId(session))
  }

  @Post('series')
  createSeries(@Session() session: SessionData, @Body() body: unknown) {
    return this.ugc.createSeries(requireWorkspaceId(session), body)
  }

  @Get('projects/:id/handoff')
  handoff(@Session() session: SessionData, @Param('id') id: string) {
    return this.ugc.handoff(requireWorkspaceId(session), id)
  }
}
