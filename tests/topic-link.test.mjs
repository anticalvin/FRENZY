import test from 'node:test'
import assert from 'node:assert/strict'
import {makeDb,ADA,rpc} from './db.mjs'
test('existing Atlas topic RPC lists linked media, not standalone posts',async()=>{
 const db=await makeDb()
 try{
  const linked=(await db.query("insert into public.posts(user_id,title,tags) values($1,'Linked',array['astronomy','atlas:astronomy']) returning id",[ADA])).rows[0].id
  const standalone=(await db.query("insert into public.posts(user_id,title,tags) values($1,'Standalone',array['film']) returning id",[ADA])).rows[0].id
  await db.query("insert into public.post_items(post_id,kind,body) values($1,'note','A thought'),($2,'note','A note')",[linked,standalone])
  const a=await rpc(db,null,'alive_topic',{p_key:'astronomy'})
  assert.ok(a.works.some(w=>w.id===linked&&w.body==='A thought'))
  assert.ok(!a.works.some(w=>w.id===standalone))
 }finally{await db.close()}
})

test('authenticated new Atlas topic uses the existing RPC and ordinary post tag association',async()=>{
 const db=await makeDb()
 try{
  const t=await rpc(db,ADA,'alive_start_topic',{p:{key:'retro-signals',title:'Retro Signals',description:'',field:'other'}})
  assert.equal(t.key,'retro-signals')
  const linked=(await db.query("insert into public.posts(user_id,title,tags) values($1,'New topic post',array['sound-art','retro-signals','atlas:retro-signals']) returning id",[ADA])).rows[0].id
  await db.query("insert into public.post_items(post_id,kind,body) values($1,'note','An original thought')",[linked])
  const a=await rpc(db,null,'alive_topic',{p_key:'retro-signals'})
  assert.ok(a.works.some(w=>w.id===linked&&w.body==='An original thought'))
 }finally{await db.close()}
})
