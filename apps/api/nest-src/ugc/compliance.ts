import type { PrismaClient, VideoProject, VideoAsset, VideoAiEntry, VideoClaim, UgcActor } from '@prisma/client'
import { UNVERIFIED_MARKER } from '../video/claim-evidence'
import { visualName, voiceName } from './series'

export function ugcBlockers(
  project: VideoProject,
  actor: UgcActor | null,
  entries: VideoAiEntry[],
  assets: VideoAsset[],
  claims: VideoClaim[],
): string[] {
  const issues: string[] = []
  let original: Pick<UgcActor, 'realPerson' | 'referenceUrl'> & { actorId: string }
  let checklist: Record<string, unknown>
  try {
    original = JSON.parse(project.briefJson)?.actor
    checklist = JSON.parse(project.complianceJson)
  } catch {
    return ['Hồ sơ UGC hoặc checklist không đọc được.']
  }
  if (!original || original.actorId !== project.actorId || original.realPerson !== actor?.realPerson) {
    return ['Thiếu hoặc sai hồ sơ nhân vật UGC.']
  }
  if (!actor || (original.realPerson && actor.consentStatus !== 'obtained')) {
    issues.push('Thiếu đồng ý sử dụng hình ảnh và giọng người thật.')
  }
  if (checklist?.aiLabelRequired !== true || checklist.aiLabelApplied !== true ||
      checklist.commercialDisclosureRequired !== true || checklist.commercialDisclosureApplied !== true) {
    issues.push('UGC yêu cầu nhãn AI và khai báo thương mại trong checklist.')
  }
  if (!['original', 'licensed', 'cml'].includes(String(checklist?.musicRights))) issues.push('Chưa xác định quyền nhạc.')
  if (entries.some((e) => (e.labelRequired && !e.labelApplied) || (e.realPerson && e.consentStatus !== 'obtained')) ||
      [visualName, voiceName].some((name) => !entries.some((e) =>
        e.assetName === name && e.realPerson === original.realPerson && e.labelRequired && e.labelApplied &&
        e.category === (original.realPerson ? 'A4' : 'A3')))) {
    issues.push('Kiểm tra nhân vật, giọng, consent và nhãn trong AI Register.')
  }
  if (original.referenceUrl && !assets.some((a) =>
    a.assetType === 'image' && a.sourceUrl === original.referenceUrl && a.status === 'cleared')) {
    issues.push('Ảnh tham chiếu phải có trong sổ quyền và được xác nhận cleared.')
  }
  const missing = claims.some((c) => c.confidence === 'unverified' && c.status === 'open' && (
    !project.script?.split('\n').some((line) => line.includes(UNVERIFIED_MARKER) &&
      line.includes(c.scriptCode || c.claimText)) ||
    project.caption?.split('\n').some((line) => line.includes(c.claimText) && !line.includes(UNVERIFIED_MARKER))
  ))
  if (missing) issues.push('Cần ghi CHƯA XÁC MINH trên từng dòng chứa claim đang mở.')
  return issues
}

// Kiểm tra lại khi xếp hàng và khi worker nhận job, kể cả khi consent vừa bị rút.
export async function ugcPublishBlockers(db: PrismaClient, workspaceId: string, item: { id: string; caption: string }) {
  const project = await db.videoProject.findFirst({
    where: { workspaceId, contentItemId: item.id, seriesPlanId: { not: null } },
    include: { assets: true, claims: true, aiEntries: true, seriesPlan: { include: { actor: true } } },
  })
  if (!project) return []
  // Bài đã gửi có bản caption riêng, có thể đã được biên tập trong Content Studio.
  const issues = ugcBlockers({ ...project, caption: item.caption }, project.seriesPlan.actor, project.aiEntries, project.assets, project.claims)
  if (project.assets.some((a) => a.status !== 'cleared')) issues.push('Còn tài sản chưa xác nhận quyền.')
  if (project.claims.some((c) => c.status === 'open' && c.confidence === 'unverified' &&
    ['high', 'critical'].includes(c.riskLevel))) issues.push('Còn claim rủi ro cao chưa xác minh.')
  return issues
}
