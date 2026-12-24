import {levels, durationSeconds, readDraft, messageText, statusAvailability, applyStatus} from './model.js';
const tg = window.Telegram?.WebApp;
const $ = id => document.getElementById(id);
const form = $('state-form');
const storageKey = `battery-draft-v1:${tg?.initDataUnsafe?.user?.id ?? 'browser'}`;
let selected = {level:3,duration:'10800',communication:'',updatedAt:0};
let storageAvailable = true;
try { selected = readDraft(localStorage.getItem(storageKey)) ?? selected; } catch { storageAvailable = false; }
const renew = new URLSearchParams(location.search).get('renew');
if (/^[0-3]$/.test(renew)) {
  selected = {...selected, level:Number(renew), duration:'3600', updatedAt:0};
  $('apply').textContent = 'Продлить на час';
}
form.elements.level.value = String(selected.level);
form.elements.duration.value = selected.duration;
form.elements.communication.value = selected.communication;
function feedback(text) { $('feedback').textContent = text; }
function render() {
  document.body.dataset.level = selected.level;
  $('reading-title').textContent = levels[selected.level].title;
  $('reading-description').textContent = levels[selected.level].description;
  document.querySelectorAll('.battery i').forEach((cell,index) => cell.classList.toggle('off',index > selected.level));
  $('message-preview').textContent = messageText(selected.level, selected.communication);
  $('saved-hint').textContent = !storageAvailable ? 'Сохранение недоступно. Выбор действует до закрытия.' : selected.updatedAt ? `Выбрано ${new Date(selected.updatedAt).toLocaleString('ru-RU',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})} · на этом устройстве` : 'Выбор сохраняется на этом устройстве.';
}
form.addEventListener('change', event => {
  if (event.target.id === 'remind') return;
  $('apply').textContent = 'Установить статус';
  selected = {level:Number(form.elements.level.value),duration:form.elements.duration.value,communication:form.elements.communication.value,updatedAt:Date.now()};
  try { localStorage.setItem(storageKey,JSON.stringify(selected)); } catch { storageAvailable = false; }
  feedback(''); render();
  if(tg?.isVersionAtLeast?.('6.1')) tg.HapticFeedback?.selectionChanged();
});
const reminders = !statusAvailability(tg) && location.hostname.endsWith('.tgcloud.ai') &&
  typeof tg.Serverless?.call === 'function' && typeof tg.requestWriteAccess === 'function';
let revision = 0;
let expiryTimer;
async function reminder(input) {
  const request = ++revision;
  const {until} = await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(Error('timeout')), 10000);
    tg.Serverless.call('reminder', input, (error, result) => {
      clearTimeout(timeout);
      if (error) reject(error); else resolve(result);
    });
  });
  if (request !== revision) return;
  clearTimeout(expiryTimer);
  $('cancel').hidden = !(until > Date.now());
  if (!$('cancel').hidden) {
    $('cancel').textContent = 'Отменить напоминание на ' + time(until);
    expiryTimer = setTimeout(() => { $('cancel').hidden = true; }, until - Date.now());
  }
}
function time(ms) {
  return new Date(ms).toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'});
}
if (reminders) {
  $('reminders').hidden = false;
  const refresh = () => {
    if (!$('apply').disabled && !$('cancel').disabled) {
      reminder({action:'get'}).catch(() => feedback('Не удалось проверить напоминание. Открой приложение ещё раз.'));
    }
  };
  refresh();
  tg.onEvent('activated', refresh);
  $('remind').onchange = () => {
    if (!$('remind').checked || tg.initDataUnsafe.user.allows_write_to_pm) return;
    $('apply').disabled = $('remind').disabled = true;
    const done = allowed => {
      $('apply').disabled = $('remind').disabled = false;
      $('remind').checked = !!allowed;
      feedback(allowed ? '' : 'Без разрешения на сообщения статус установится без напоминания.');
    };
    try { tg.requestWriteAccess(done); } catch { done(false); }
  };
  $('cancel').onclick = async () => {
    $('cancel').disabled = $('apply').disabled = true;
    try {
      await reminder({action:'cancel'});
      feedback('Напоминание отменено. Сам статус останется до конца срока.');
    } catch { feedback('Не удалось отменить напоминание. Попробуй ещё раз.'); }
    finally { $('cancel').disabled = $('apply').disabled = false; }
  };
}
form.addEventListener('submit', event => {
  event.preventDefault();
  const duration = durationSeconds(selected.duration);
  const {level} = selected;
  const notify = reminders && $('remind').checked;
  $('apply').disabled = $('cancel').disabled = $('remind').disabled = true;
  applyStatus(tg, level, duration, async (ok, error) => {
    const confirmed = 'Статус установлен до ' + time(Date.now()+duration*1000) + '.';
    try {
      if (!ok) return feedback(error);
      feedback(confirmed);
      if (!reminders) return;
      await reminder(notify ? {action:'set', level, duration} : {action:'cancel'});
      $('remind').checked = false;
      if (notify) feedback(confirmed + ' Бот напомнит в личном чате.');
    } catch {
      feedback(confirmed + ' Не удалось подтвердить изменение напоминания. Проверь его при следующем открытии.');
    } finally {
      $('apply').disabled = $('cancel').disabled = $('remind').disabled = false;
    }
  });
});
$('copy').addEventListener('click', async () => {
  const text = messageText(selected.level, selected.communication);
  $('message-preview').textContent = text;
  try { await navigator.clipboard.writeText(text); feedback('Сообщение скопировано. Отправь его тому, кому хочешь.'); }
  catch { feedback('Буфер обмена недоступен. Выдели и скопируй текст сообщения выше.'); }
});
if (tg?.initData) { tg.ready(); tg.expand(); }
$('platform-hint').textContent = statusAvailability(tg) || 'Значок заменит текущий статус. Telegram попросит подтверждение.';
render();
