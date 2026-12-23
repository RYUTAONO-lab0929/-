// 特別枠は有効な時間帯だけ呼び出し側から曲IDを渡す。
export function selectCue(ctx, cues, isAvailable = cue => !!(cue.path || cue.sourceCueId)) {
  const {hour=12, weather='clear', area, viewing, artId, exhibitCueId} = ctx
  const list = cues.cues ?? cues
  const byId = id => id && list.find(c => c.id === id && isAvailable(c))
  const hourly = w => list.find(c => c.conditions?.hour === hour &&
    c.conditions.weather === w && isAvailable(c))
  return byId(ctx.special) || byId(ctx.live) ||
    (viewing && (byId(ctx.viewCueId) ||
      (artId && list.find(c => c.conditions?.artId === artId && isAvailable(c))) ||
      byId('viewing'))) ||
    byId(exhibitCueId) || byId(ctx.record) ||
    (area === 'gallery' && byId('gallery')) ||
    (area !== 'gallery' && byId(ctx.outdoorEvent)) ||
    byId(ctx.holiday) || (weather !== 'clear' && hourly(weather)) ||
    hourly('clear') || null
}
