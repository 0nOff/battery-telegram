import { api } from 'sdk';

export default async function (query) {
  if (query.data !== 'battery:done' || query.message?.chat.id !== query.from.id) return;
  await api.answerCallbackQuery({ callback_query_id: query.id, text: 'Готово' });
  await api.editMessageReplyMarkup({
    chat_id: query.from.id, message_id: query.message.message_id,
    reply_markup: { inline_keyboard: [] }
  });
}
