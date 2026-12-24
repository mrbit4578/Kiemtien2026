import { Controller, Get, Header } from '@nestjs/common'

/**
 * Liveness probe — KHÔNG chạm DB, không cần auth, không cần API key.
 * Dùng cho uptime monitor / Render health check / load balancer.
 *
 * Trước đây route này không tồn tại nên GET /health trả 404 "Cannot GET /health",
 * khiến monitor báo app chết dù process vẫn sống.
 */
@Controller('health')
export class HealthController {
  @Get()
  @Header('Cache-Control', 'no-store')
  check() {
    return {
      status: 'ok',
      service: 'kiemtien2026-api',
      uptimeSec: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
      // Publish worker chạy in-process: lộ trạng thái để kiểm chứng live
      // (job kẹt pending 24/12/2026 vì service live tắt worker còn service
      // giữ worker đã suspended).
      publishWorkerEnabled:
        (process.env.PUBLISH_WORKER_ENABLED ?? 'true').toLowerCase() !== 'false',
    }
  }
}
