import { kv, tasks, cache, EndpointError } from 'sdk';

export default async function ({ action, duration, level }, ctx) {
  const id = ctx.initData.user?.id;
  if (!Number.isSafeInteger(id) || id <= 0) throw new EndpointError('Открой миниапп в Telegram.');
  const key = 'reminder:' + id;
  if (action === 'get') return { until: await kv.get(key, { consistent: true }) || 0 };
  if (action === 'cancel') {
    await kv.delete(key);
    return { until: 0 };
  }
  if (action !== 'set' || !Number.isInteger(duration) || duration < 1 || duration > 90000 ||
      !Number.isInteger(level) || level < 0 || level > 3) {
    throw new EndpointError('Проверь срок и уровень заряда.');
  }
  if (!await cache.add('limit:' + id, 1, { ttl: 3 })) {
    throw new EndpointError('Повтори через несколько секунд.');
  }
  const until = Date.now() + duration * 1000;
  await kv.set(key, until, { ttl: duration + 600 });
  try {
    await tasks.enqueue('checkIn', { id, until, level }, { delay: duration });
  } catch (error) {
    await kv.compareAndSwap(key, until, 0, { ttl: 1 });
    throw error;
  }
  return { until };
}
