import test from 'node:test';
import assert from 'node:assert/strict';
import {readDraft,durationSeconds,messageText,applyStatus,levels} from './dist/model.js';
test('corrupt storage and untrusted fields cannot reach the UI',()=>{
  for(const raw of ['no json','null','{}','{"level":-1}','{"level":4}','{"level":1.5}']) assert.equal(readDraft(raw),null);
  assert.deepEqual(readDraft('{"level":2,"duration":"forever","communication":"<script>"}'),{level:2,duration:'10800',communication:'',updatedAt:0});
});
test('durations stop at local midnight and never persist indefinitely',()=>{
  assert.equal(durationSeconds('3600'),3600);
  assert.equal(durationSeconds('today',new Date(2026,10,17,23,59,30)),30);
  assert.equal(durationSeconds('today',new Date(2026,10,17,0,0,0)),86400);
  assert.equal(durationSeconds('invalid'),10800);
});
const sdk = setter => ({initData:'test-only',initDataUnsafe:{user:{is_premium:true}},isVersionAtLeast:()=>true,setEmojiStatus:setter});
test('publishing passes the exact emoji and TTL; cancellation is not success',()=>{
  let result;
  applyStatus(sdk((id,params,cb)=>{assert.equal(id,levels[1].emoji);assert.deepEqual(params,{duration:3600});cb(false);}),1,3600,(...args)=>result=args);
  assert.equal(result[0],false); assert.match(result[1],/не установлен/);
  applyStatus(sdk((id,params,cb)=>cb(true)),3,10800,(...args)=>result=args);
  assert.deepEqual(result,[true,'']);
});
test('browser, non-Premium, old clients, invalid values and SDK errors fail safely',()=>{
  let calls=0; const tg=sdk(()=>calls++); let result;
  for(const client of [undefined,{...tg,initData:''},{...tg,initDataUnsafe:{user:{}}},{...tg,isVersionAtLeast:()=>false}]) {
    applyStatus(client,3,3600,(...args)=>result=args); assert.equal(result[0],false);
  }
  for(const [level,duration] of [[8,3600],[1,0],[1,Infinity],[1,86401]]) { applyStatus(tg,level,duration,(...args)=>result=args); assert.equal(result[0],false); }
  assert.equal(calls,0);
  applyStatus(sdk(()=>{throw Error('failure')}),3,3600,(...args)=>result=args);assert.equal(result[0],false);
});
test('shared message includes state, request and freshness',()=>{
  const text=messageText(0,'Лучше текстом',new Date(2026,10,17,18,30));
  assert.match(text,/без сил/);assert.match(text,/Лучше текстом/);assert.match(text,/18:30/);
});
