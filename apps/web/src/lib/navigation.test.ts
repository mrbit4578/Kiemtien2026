import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { isPublicPath } from './api'
import {
  KNOWN_APP_ROUTES,
  ALL_NAV_ITEMS,
  ALL_NAV_HREFS,
  MINDMAP_BRANCHES,
  isNavItemActive,
  isPublicAppPath,
  getPageContext,
  toggleMindmapBranch,
  toggleMindmapNode,
} from './navigation'

const appDir = path.resolve(__dirname, '../app')

describe('Cấu trúc route, menu hai bên, mindmap và trang /gioi-thieu', () => {
  it('mọi KNOWN_APP_ROUTES đều có file page.tsx thật trong apps/web/src/app', () => {
    for (const route of KNOWN_APP_ROUTES) {
      const pagePath =
        route === '/'
          ? path.join(appDir, 'page.tsx')
          : path.join(appDir, route.slice(1), 'page.tsx')
      assert.equal(
        fs.existsSync(pagePath),
        true,
        `Thiếu file page.tsx cho route ${route} (${pagePath})`,
      )
    }
  })

  it('menu điều hướng trái có liên kết tới /gioi-thieu và /huong-dan, mọi href đều tồn tại', () => {
    const knownSet = new Set<string>(KNOWN_APP_ROUTES)
    for (const item of ALL_NAV_ITEMS) {
      assert.equal(knownSet.has(item.href), true, `Href menu trái không hợp lệ: ${item.href}`)
    }
    assert.equal(ALL_NAV_HREFS.includes('/gioi-thieu'), true)
    assert.equal(ALL_NAV_HREFS.includes('/huong-dan'), true)
  })

  it('isNavItemActive xử lý chính xác route gốc, route con và tránh trùng active cha-con', () => {
    assert.equal(isNavItemActive('/', '/'), true)
    assert.equal(isNavItemActive('/gioi-thieu', '/'), false)
    assert.equal(isNavItemActive('/gioi-thieu', '/gioi-thieu'), true)
    assert.equal(isNavItemActive('/gioi-thieu/', '/gioi-thieu'), true)

    // Khi có cả /video-faceless và /video-faceless/ugc trong menu, chỉ mục cụ thể hơn active
    assert.equal(isNavItemActive('/video-faceless', '/video-faceless'), true)
    assert.equal(isNavItemActive('/video-faceless', '/video-faceless/ugc'), false)
    assert.equal(isNavItemActive('/video-faceless/ugc', '/video-faceless/ugc'), true)
    assert.equal(isNavItemActive('/video-faceless/ugc', '/video-faceless'), false)

    // Không khớp nhầm tiền tố chuỗi
    assert.equal(isNavItemActive('/ai-copilot', '/ai-chat'), false)
  })

  it('sidebar phải trả về nội dung ngữ cảnh phù hợp và mọi shortcut đều trỏ tới route thật', () => {
    const knownSet = new Set<string>(KNOWN_APP_ROUTES)
    for (const route of KNOWN_APP_ROUTES) {
      const ctx = getPageContext(route)
      assert.ok(ctx.pageTitle.length > 0)
      assert.ok(ctx.quickGuide.length > 0)
      assert.ok(ctx.shortcuts.length > 0)
      for (const sc of ctx.shortcuts) {
        assert.equal(
          knownSet.has(sc.href),
          true,
          `Shortcut ${sc.href} ở trang ${route} không trỏ tới route thật`,
        )
      }
    }

    // Kiểm tra mục lục (TOC) của /gioi-thieu và /huong-dan khớp đúng id trong file page.tsx
    const introSource = fs.readFileSync(path.join(appDir, 'gioi-thieu/page.tsx'), 'utf8')
    const introToc = getPageContext('/gioi-thieu').toc ?? []
    assert.ok(introToc.length >= 4)
    for (const sec of introToc) {
      assert.equal(
        introSource.includes(`id="${sec.id}"`),
        true,
        `Trang /gioi-thieu thiếu section id="${sec.id}" cho mục lục sidebar phải`,
      )
    }

    const guideSource = fs.readFileSync(path.join(appDir, 'huong-dan/page.tsx'), 'utf8')
    const guideToc = getPageContext('/huong-dan').toc ?? []
    assert.ok(guideToc.length >= 3)
    for (const sec of guideToc) {
      assert.equal(
        guideSource.includes(`id="${sec.id}"`),
        true,
        `Trang /huong-dan thiếu section id="${sec.id}" cho mục lục sidebar phải`,
      )
    }
  })

  it('mindmap chỉ trỏ tới route thật và hỗ trợ click mở / click lại để đóng', () => {
    const knownSet = new Set<string>(KNOWN_APP_ROUTES)
    assert.ok(MINDMAP_BRANCHES.length >= 4)
    for (const branch of MINDMAP_BRANCHES) {
      assert.ok(branch.nodes.length > 0)
      for (const node of branch.nodes) {
        assert.equal(
          knownSet.has(node.href),
          true,
          `Mindmap node ${node.id} trỏ tới route không tồn tại: ${node.href}`,
        )
        assert.ok(node.steps.length >= 2)
      }
    }

    // Toggle nhánh: mở -> đóng -> mở
    const initialBranches = { 'thiet-lap': true, 'tri-thuc-ai': true }
    const afterFirstBranchClick = toggleMindmapBranch(initialBranches, 'thiet-lap')
    assert.equal(afterFirstBranchClick['thiet-lap'], false)
    const afterSecondBranchClick = toggleMindmapBranch(afterFirstBranchClick, 'thiet-lap')
    assert.equal(afterSecondBranchClick['thiet-lap'], true)

    // Toggle node lá: click mở -> click lại đóng -> click node khác chuyển sang node mới
    let openNode: string | null = null
    openNode = toggleMindmapNode(openNode, 'ket-noi')
    assert.equal(openNode, 'ket-noi')
    openNode = toggleMindmapNode(openNode, 'ket-noi')
    assert.equal(openNode, null)
    openNode = toggleMindmapNode(openNode, 'ai-pro')
    assert.equal(openNode, 'ai-pro')
    openNode = toggleMindmapNode(openNode, 'kho-tri-thuc')
    assert.equal(openNode, 'kho-tri-thuc')
  })

  it('/gioi-thieu và /huong-dan đều thuộc danh sách public route không bị redirect 401', () => {
    assert.equal(isPublicPath('/gioi-thieu'), true)
    assert.equal(isPublicPath('/gioi-thieu/'), true)
    assert.equal(isPublicPath('/huong-dan'), true)
    assert.equal(isPublicAppPath('/gioi-thieu'), true)
    assert.equal(isPublicPath('/content'), false)
    assert.equal(isPublicPath('/settings/ai'), false)
  })
})
