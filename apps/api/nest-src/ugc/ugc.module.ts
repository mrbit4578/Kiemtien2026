import { Module } from '@nestjs/common'
import { AiModule } from '../ai/ai.module'
import { UgcController } from './ugc.controller'
import { UgcService } from './ugc.service'

@Module({
  imports: [AiModule],
  controllers: [UgcController],
  providers: [UgcService],
})
export class UgcModule {}
