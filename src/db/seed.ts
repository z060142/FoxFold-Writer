// Seed data — a tiny demo "novel" so the user can explore all flows immediately
// after first launch. Idempotent: only runs if entries table is empty.

import { getDB } from './dexie'
import {
  createEntry,
  createNode,
  createRegion,
  upsertDraft,
  updateNode,
  createRelation,
} from './repositories'

export async function seedIfEmpty(): Promise<boolean> {
  const count = await getDB().entries.count()
  if (count > 0) return false
  await runSeed()
  return true
}

export async function runSeed(): Promise<void> {
  // ----- Entries -----
  const e1 = await createEntry({
    type: 'character',
    title: '林宛若',
    body: '故事主角。三十二歲女性，書店店員。父親早逝，與母親同住。\n表面冷淡，內心會替他人擔憂。常在打烊後留在店裡看書到深夜。',
    tags: ['主角', '女性'],
    status: 'in_progress',
  })

  const e2 = await createEntry({
    type: 'character',
    title: '陳之衡',
    body: '常客。四十出頭，建築師。每週三晚上來店裡買詩集。\n話少，買書時會多看林宛若一眼。',
    tags: ['配角', '男性'],
    status: 'planned',
  })

  const e3 = await createEntry({
    type: 'event',
    title: '暴雨之夜',
    body: '某個週三深夜，颱風外圍環流帶來連續豪雨。書店淹水。陳之衡剛好折返書店取忘記帶走的書，遇到正在搶救書的林宛若。',
    tags: ['關鍵事件', '兩人首次長談'],
    status: 'planned',
  })

  const e4 = await createEntry({
    type: 'location',
    title: '聞夏書店',
    body: '老社區裡的二手書店，木地板會嘎嘎作響。窗戶面對小巷，下雨時會聽到雨打鐵皮屋頂。',
    tags: ['場景'],
    status: 'stable',
  })

  const e5 = await createEntry({
    type: 'theme',
    title: '在預期之外的瞬間，看見另一個人',
    body: '主題：日常的反覆會讓人變得透明。當意外打斷反覆時，我們才開始看見彼此。',
    tags: ['主題'],
    status: 'in_progress',
  })

  const e6 = await createEntry({
    type: 'unresolved_issue',
    title: '林宛若母親的設定要不要寫進書？',
    body: '目前只在角色背景提到，但還沒決定母親是否會出場。如果出場，第三章節奏會被打斷。',
    tags: ['待解決'],
    status: 'needs_attention',
  })

  // ----- Map regions for the work-level map (whole book) -----
  // 用一個 4 區的 work-level map 表示三幕一個尾聲
  const r1 = await createRegion({
    mapType: 'work',
    label: '第一幕：相遇',
    x: 0,
    y: 0,
    width: 0.5,
    height: 0.5,
    status: 'in_progress',
  })
  const r2 = await createRegion({
    mapType: 'work',
    label: '第二幕：靠近',
    x: 0.5,
    y: 0,
    width: 0.5,
    height: 0.5,
    status: 'planned',
  })
  const r3 = await createRegion({
    mapType: 'work',
    label: '第三幕：失去與回返',
    x: 0,
    y: 0.5,
    width: 0.5,
    height: 0.5,
    status: 'empty',
  })
  await createRegion({
    mapType: 'work',
    label: '尾聲',
    x: 0.5,
    y: 0.5,
    width: 0.5,
    height: 0.5,
    status: 'empty',
  })

  // ----- Material strength map (3x3 thematic regions) -----
  const themes = [
    { label: '人物', status: 'in_progress' as const },
    { label: '場景', status: 'stable' as const },
    { label: '主題', status: 'in_progress' as const },
    { label: '事件', status: 'in_progress' as const },
    { label: '時代背景', status: 'empty' as const },
    { label: '對話風格', status: 'empty' as const },
    { label: '情感弧線', status: 'planned' as const },
    { label: '次要角色', status: 'planned' as const },
    { label: '尚未解的疑問', status: 'needs_attention' as const },
  ]
  for (let i = 0; i < themes.length; i++) {
    const row = Math.floor(i / 3)
    const col = i % 3
    const t = themes[i]!
    await createRegion({
      mapType: 'material',
      label: t.label,
      x: col / 3,
      y: row / 3,
      width: 1 / 3,
      height: 1 / 3,
      status: t.status,
    })
  }

  // ----- Structural nodes: 2 chapters with scenes -----
  const ch1 = await createNode({
    type: 'chapter',
    title: '第一章 · 慣常',
    parentId: null,
    status: 'in_progress',
    mapRegionId: r1.id,
  })
  const ch1s1 = await createNode({
    type: 'scene',
    title: '場景 1.1 · 打烊',
    parentId: ch1.id,
    status: 'stable',
  })
  const ch1s2 = await createNode({
    type: 'scene',
    title: '場景 1.2 · 週三的客人',
    parentId: ch1.id,
    status: 'in_progress',
  })

  const ch2 = await createNode({
    type: 'chapter',
    title: '第二章 · 暴雨',
    parentId: null,
    status: 'planned',
    mapRegionId: r2.id,
  })
  const ch2s1 = await createNode({
    type: 'scene',
    title: '場景 2.1 · 颱風夜的書店',
    parentId: ch2.id,
    status: 'planned',
  })
  await createNode({
    type: 'scene',
    title: '場景 2.2 · 第一次長談',
    parentId: ch2.id,
    status: 'empty',
  })

  // Chapter-level map regions for ch1
  const ch1r1 = await createRegion({
    mapType: 'chapter',
    parentRegionId: r1.id,
    label: '打烊節拍',
    x: 0,
    y: 0,
    width: 0.5,
    height: 1,
    status: 'stable',
  })
  await updateNode(ch1s1.id, { mapRegionId: ch1r1.id })

  const ch1r2 = await createRegion({
    mapType: 'chapter',
    parentRegionId: r1.id,
    label: '陳之衡進場',
    x: 0.5,
    y: 0,
    width: 0.5,
    height: 1,
    status: 'in_progress',
  })
  await updateNode(ch1s2.id, { mapRegionId: ch1r2.id })

  // Chapter-level map for ch2
  const ch2r1 = await createRegion({
    mapType: 'chapter',
    parentRegionId: r2.id,
    label: '雨打書店',
    x: 0,
    y: 0,
    width: 1,
    height: 1,
    status: 'planned',
  })
  await updateNode(ch2s1.id, { mapRegionId: ch2r1.id })

  // ----- Drafts -----
  await upsertDraft(
    ch1s1.id,
    '已經是十點半。她把最後一疊書搬回架上，木地板嘎了一聲。' +
      '玻璃門外的小巷已經沒人，只剩雨水順著鐵皮屋頂滴下來的聲音。' +
      '她慢慢轉開總開關，店裡的燈一盞一盞熄掉。她沒有立刻走。',
  )

  await upsertDraft(ch1s2.id, '陳之衡推門進來時，雨還沒下大。')

  // ----- Relations -----
  await createRelation({
    fromType: 'entry',
    fromId: e1.id,
    toType: 'entry',
    toId: e4.id,
    kind: 'mentions',
  })
  await createRelation({
    fromType: 'entry',
    fromId: e3.id,
    toType: 'entry',
    toId: e1.id,
    kind: 'mentions',
  })
  await createRelation({
    fromType: 'entry',
    fromId: e3.id,
    toType: 'entry',
    toId: e2.id,
    kind: 'mentions',
  })
  await createRelation({
    fromType: 'entry',
    fromId: e3.id,
    toType: 'entry',
    toId: e4.id,
    kind: 'mentions',
  })
  await createRelation({
    fromType: 'node',
    fromId: ch1s2.id,
    toType: 'entry',
    toId: e2.id,
    kind: 'mentions',
  })
  await createRelation({
    fromType: 'node',
    fromId: ch1s2.id,
    toType: 'entry',
    toId: e1.id,
    kind: 'mentions',
  })
  await createRelation({
    fromType: 'node',
    fromId: ch2s1.id,
    toType: 'entry',
    toId: e3.id,
    kind: 'mentions',
  })

  // r3 used to silence unused warning if seed is partial in future
  void r3
  void e5
  void e6
}

export async function clearAll(): Promise<void> {
  const db = getDB()
  await Promise.all([
    db.entries.clear(),
    db.nodes.clear(),
    db.drafts.clear(),
    db.regions.clear(),
    db.relations.clear(),
    db.proposals.clear(),
    db.issues.clear(),
  ])
}
