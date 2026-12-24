import { api, kv } from 'sdk';

export default async function ({ id, until, level }) {
  // Queued tasks cannot be removed. Only the latest one may send, once.
  const claim = await kv.compareAndSwap('reminder:' + id, until, 0, { ttl: 1 });
  if (!claim.ok) return;
  const url = 'https://app9170981243.tgcloud.ai/';
  await api.sendMessage({
    chat_id: id,
    text: 'Время статуса вышло. Как сейчас с силами?',
    reply_markup: { inline_keyboard: [
      [{ text: 'Продлить на час', web_app: { url: url + '?renew=' + level } },
       { text: 'Сменить', web_app: { url } }],
      [{ text: 'Готово', callback_data: 'battery:done' }]
    ] }
  });
}
