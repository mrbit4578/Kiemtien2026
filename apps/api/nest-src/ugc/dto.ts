import { BadRequestException } from '@nestjs/common'
import { z } from 'zod'

const line = (max: number) => z.string().trim().min(1).max(max).regex(/^[^\p{Cc}]+$/u)

const actorFields = z.strictObject({
  name: line(80),
  appearance: line(500),
  voiceStyle: line(300),
  anchorPrompt: line(500),
  seed: line(64).nullable(),
  referenceUrl: line(2000).refine((value) => {
    try {
      const url = new URL(value)
      return url.protocol === 'https:' && !!url.hostname && !url.username && !url.password
    } catch {
      return false
    }
  }, 'Ảnh tham chiếu cần URL HTTPS, không chứa thông tin đăng nhập.').nullable(),
  realPerson: z.boolean(),
  consentStatus: z.enum(['none', 'obtained', 'na']),
  status: z.enum(['active', 'archived']),
})

export const actorInput = actorFields.extend({
  seed: actorFields.shape.seed.default(null),
  referenceUrl: actorFields.shape.referenceUrl.default(null),
  status: actorFields.shape.status.default('active'),
}).refine((a) => a.realPerson === (a.consentStatus !== 'na'), {
  message: 'Người thật cần khai báo có hoặc chưa có đồng ý bằng văn bản. Nhân vật hư cấu chọn không áp dụng.',
})

export const actorPatch = actorFields.partial().refine((v) => Object.keys(v).length > 0, 'Thiếu thay đổi.')
export const seriesInput = z.strictObject({
  actorId: line(100),
  topic: line(120),
  confirmAi: z.literal(true, { error: 'Cần xác nhận gửi yêu cầu văn bản đến AI của workspace.' }),
})

// Cả request và response của AI đều là dữ liệu ngoài hệ thống.
export function input<T extends z.ZodType>(schema: T, body: unknown): z.output<T> {
  const result = schema.safeParse(body)
  if (!result.success) {
    const issue = result.error.issues[0]
    throw new BadRequestException([issue.path.join('.'), issue.message].filter(Boolean).join(' — '))
  }
  return result.data
}
