// alerts.controller.ts
import { Controller, Get, Post, Put, Delete, Body, Param, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { AlertsService } from './alerts.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

@ApiTags('alerts')
@ApiBearerAuth('access-token')
@UseGuards(JwtAuthGuard)
@Controller({ path: 'alerts', version: '1' })
export class AlertsController {
  constructor(private readonly svc: AlertsService) {}

  @Get()       list(@CurrentUser('id') uid: string) { return this.svc.listAlerts(uid); }
  @Post()      create(@Body() b: any, @CurrentUser('id') uid: string) { return this.svc.createAlert(uid, b); }
  @Put(':id')  update(@Param('id') id: string, @Body() b: any, @CurrentUser('id') uid: string) { return this.svc.updateAlert(id, uid, b); }
  @Delete(':id') remove(@Param('id') id: string, @CurrentUser('id') uid: string) { return this.svc.deleteAlert(id, uid); }
}
