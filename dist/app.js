import {levels, durationSeconds, readDraft, messageText, statusAvailability, applyStatus} from './model.js';
const tg = window.Telegram?.WebApp;
const $ = id => document.getElementById(id);
const form = $('state-form');
const storageKey = `battery-draft-v1:${tg?.initDataUnsafe?.user?.id ?? 'browser'}`;
let selected = {level:3,duration:'10800',communication:'',updatedAt:0};
let storageAvailable = true;
try { selected = readDraft(localStorage.getItem(storageKey)) ?? selected; } catch { storageAvailable = false; }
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
  $('saved-hint').textContent = !storageAvailable ? 'Браузер не разрешает сохранение. Выбор действует до закрытия.' : selected.updatedAt ? `Последний выбор: ${new Date(selected.updatedAt).toLocaleString('ru-RU',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})}. Можно обновить в любой момент.` : 'Твой выбор остаётся на этом устройстве.';
}
form.addEventListener('change', () => {
  selected = {level:Number(form.elements.level.value),duration:form.elements.duration.value,communication:form.elements.communication.value,updatedAt:Date.now()};
  try { localStorage.setItem(storageKey,JSON.stringify(selected)); } catch { storageAvailable = false; }
  feedback(''); render();
  if(tg?.isVersionAtLeast?.('6.1')) tg.HapticFeedback?.selectionChanged();
});
form.addEventListener('submit', event => {
  event.preventDefault();
  const duration = durationSeconds(selected.duration);
  $('apply').disabled = true;
  applyStatus(tg, selected.level, duration, (ok, error) => {
    $('apply').disabled = false;
    const until = new Date(Date.now()+duration*1000).toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'});
    feedback(ok ? `Telegram подтвердил установку. Значок будет снят в ${until}.` : error);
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
