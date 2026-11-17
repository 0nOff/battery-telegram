// Public emoji IDs, ordered red → orange → yellow → full: https://t.me/DMJ_Stickers/194
export const levels = [
  {title:'Без сил', description:'Сейчас хочется тишины и отдыха.', emoji:'5816613031458639207', text:'🪫'},
  {title:'Перегруз', description:'Всего слишком много. Можно сделать паузу.', emoji:'5816745952106516213', text:'🟠'},
  {title:'Устаю', description:'Сил становится меньше. Берегу оставшиеся.', emoji:'5816562844765785539', text:'🟡'},
  {title:'Есть силы', description:'Хватает энергии на дела и общение.', emoji:'5816815285763575677', text:'🔋'}
];
export const requests = ['', 'Можно звонить', 'Лучше текстом', 'Отвечу позже', 'Нужна тишина', 'Буду рад поддержке'];
export function durationSeconds(value, now = new Date()) {
  if (value === 'today') {
    const end = new Date(now); end.setHours(24, 0, 0, 0);
    return Math.max(1, Math.ceil((end - now) / 1000));
  }
  return value === '3600' ? 3600 : 10800;
}
export function readDraft(raw) {
  try {
    const d = JSON.parse(raw);
    if (!d || !Number.isInteger(d.level) || d.level < 0 || d.level > 3) return null;
    return {level:d.level, duration:['3600','10800','today'].includes(d.duration)?d.duration:'10800', communication:requests.includes(d.communication)?d.communication:'', updatedAt:Number.isFinite(d.updatedAt)?d.updatedAt:0};
  } catch { return null; }
}
export function messageText(level, communication, now = new Date()) {
  const chosen = levels[level];
  return `${chosen.text} Сейчас: ${chosen.title.toLowerCase()}.${communication ? '\n' + communication + '.' : ''}\nОтмечено в ${now.toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'})}.`;
}
export function statusAvailability(tg) {
  if (!tg?.initData) return 'Открой приложение через кнопку Mini App в Telegram, чтобы поставить значок. Здесь можно выбрать состояние и скопировать сообщение.';
  if (!tg.isVersionAtLeast?.('8.0') || typeof tg.setEmojiStatus !== 'function') return 'Обнови Telegram: этот клиент ещё не поддерживает установку значка.';
  if (!tg.initDataUnsafe?.user?.is_premium) return 'Для значка нужен Telegram Premium. Сообщением о состоянии можно поделиться и без него.';
  return '';
}
export function applyStatus(tg, level, duration, callback) {
  const reason = statusAvailability(tg);
  if (reason) { callback(false, reason); return; }
  if (!Number.isInteger(level) || !levels[level] || !Number.isInteger(duration) || duration < 1 || duration > 86400) { callback(false, 'Не удалось прочитать выбор. Выбери состояние ещё раз.'); return; }
  try { tg.setEmojiStatus(levels[level].emoji, {duration}, ok => callback(Boolean(ok), ok ? '' : 'Значок не установлен: подтверждение отменено или Telegram отклонил запрос. Можно попробовать ещё раз.')); }
  catch { callback(false, 'Telegram не смог открыть установку статуса. Попробуй ещё раз.'); }
}
