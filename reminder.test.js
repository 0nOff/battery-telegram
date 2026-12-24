import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';

const store = new Map(), jobs = [], messages = [];
globalThis.sdk = {
  EndpointError: Error,
  kv: {
    get: key => store.get(key),
    set: (key, value) => store.set(key, value),
    delete: key => store.delete(key),
    compareAndSwap(key, expected, value) {
      const ok = store.get(key) === expected;
      if (ok) store.set(key, value);
      return {ok};
    }
  },
  cache: {add: () => true},
  tasks: {enqueue: (name, data, options) => jobs.push({name, data, options})},
  api: {sendMessage: msg => messages.push(msg)}
};
registerHooks({resolve(name, context, next) {
  if (name !== 'sdk') return next(name, context);
  return {shortCircuit:true, url:'data:text/javascript,export const {kv,cache,tasks,api,EndpointError}=globalThis.sdk'};
}});
const {default: reminder} = await import('./tgcloud/endpoints/reminder.js');
const {default: deliver} = await import('./tgcloud/tasks/checkIn.js');
const ctx = {initData:{user:{id:42}}};
const input = {action:'set', level:0, duration:3600, id:999};

test('only the caller gets a single reminder for their latest confirmed status', async () => {
  await reminder(input, ctx);
  await reminder({...input, level:2, duration:10800}, ctx);
  assert.equal(jobs[1].name, 'checkIn');
  assert.equal(jobs[1].options.delay, 10800);
  await deliver(jobs[0].data);
  await deliver(jobs[1].data);
  await deliver(jobs[1].data);
  assert.equal(messages.length, 1);
  assert.equal(messages[0].chat_id, 42);
  assert.match(messages[0].reply_markup.inline_keyboard[0][0].web_app.url, /renew=2$/);
  assert.equal((await reminder({action:'get'},ctx)).until, 0);
});
test('cancelled reminders cannot send and invalid input cannot schedule jobs', async () => {
  const previous = messages.length;
  await reminder(input, ctx);
  await reminder({action:'cancel'}, ctx);
  await deliver(jobs.at(-1).data);
  assert.equal(messages.length, previous);
  const before = jobs.length;
  for (const change of [{level:4}, {duration:0}, {duration:999999}, {duration:'1'}]) {
    await assert.rejects(reminder({...input,...change}, ctx));
  }
  await assert.rejects(reminder(input,{initData:{}}));
  assert.equal(jobs.length, before);
});
test('a queue failure does not leave a phantom reminder', async () => {
  globalThis.sdk.tasks.enqueue = () => { throw Error('unavailable'); };
  await assert.rejects(reminder(input,ctx), /unavailable/);
  assert.equal((await reminder({action:'get'},ctx)).until, 0);
});
