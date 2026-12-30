import test from 'node:test'
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {createServer} from 'node:http'
import {readFile,stat} from 'node:fs/promises'
import {resolve,extname} from 'node:path'
const base=resolve('.'), types={'.js':'text/javascript','.html':'text/html','.css':'text/css','.woff2':'font/woff2'}
const server=createServer(async(req,res)=>{try{let p=resolve(base,'.'+new URL(req.url,'http://test').pathname);if((await stat(p)).isDirectory())p+='/index.html';res.setHeader('Content-Type',types[extname(p)]||'application/octet-stream');res.end(await readFile(p))}catch{res.statusCode=404;res.end('not found')}})
await new Promise(r=>server.listen(0,'127.0.0.1',r))
const url='http://127.0.0.1:'+server.address().port+'/'
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||undefined,headless:true,args:['--no-sandbox']})
const seed=JSON.parse(await readFile('atlas-source/lib/seed.json','utf8'));const topics=seed.topics.map(([key,title,field,description])=>({key,title,field,description,count:0,followers:0,last:null}));const atlasData={topics,edges:seed.edges,aliases:seed.aliases}
for(const size of [{width:390,height:844},{width:1440,height:900},{width:320,height:568}]){
 test('unified shell, Atlas and optional link '+size.width,async()=>{
  const page=await browser.newPage({viewport:size,reducedMotion:'reduce'})
  const errs=[];await page.routeWebSocket('**/*',ws=>ws.close());page.setDefaultTimeout(7000);page.on('pageerror',e=>{errs.push(e.message);console.log('PAGEERROR',e.message)});page.on('console',m=>{if(m.type()==='error'||m.type()==='warning')console.log('CONSOLE',m.text().slice(0,200))})
  await page.route('**/cjtcuiouulnqcxjfhncs.supabase.co/**',r=>r.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify(r.request().url().includes('/rpc/alive_atlas')?atlasData:r.request().url().includes('/rpc/alive_topic')?{topic:topics.find(t=>t.key==='astronomy'),near:[],edges:[],works:[],people:[],aliases:[]}:[])}))
  await page.goto(url);console.log('loaded',size.width);await page.locator('#splash').waitFor({state:'detached'})
  assert.equal(await page.title(),'alive');assert.equal(await page.locator('#feed').isVisible(),true)
  await page.getByRole('button',{name:'Explore',exact:true}).click();console.log('explore clicked',page.url())
  await page.getByRole('searchbox',{name:'Find a topic in the Atlas'}).waitFor({timeout:7000}).catch(async e=>{console.log(await page.locator('#atlas-host').innerText(),await page.locator('#atlas-host').evaluate(x=>x.shadowRoot?.innerHTML.slice(-2000)));throw e})
  console.log('atlas visible');const atlas=page.locator('#atlas-host');assert.equal(await atlas.locator('canvas').isVisible(),true)
  await atlas.getByRole('button',{name:'Posts',exact:true}).click()
  await page.getByRole('textbox',{name:'Search posts, tags or people'}).waitFor()
  await page.locator('#discover').waitFor({state:'visible'})
  assert.match(page.url(),/#\/posts$/)
  assert.ok(await page.getByRole('button',{name:'Explore',exact:true}).evaluate(el=>el.classList.contains('on')))
  await page.getByRole('button',{name:'Back to Atlas'}).click()
  await atlas.getByRole('searchbox').waitFor()
  await atlas.getByRole('tab',{name:'List',exact:true}).click();console.log('list clicked')
  await atlas.getByRole('searchbox').fill('astronomy')
  await atlas.getByRole('link',{name:/astronomy/i}).first().click();console.log('topic clicked',page.url())
  assert.match(page.url(),/#\/t\//)
  await page.getByRole('button',{name:'Home',exact:true}).click()
  assert.equal(await page.locator('#feed').isVisible(),true)
  await page.getByRole('button',{name:'Browse media posts'}).click()
  assert.equal(await page.locator('#discover').isVisible(),true)
  await page.setViewportSize({width:size.width,height:size.height-10})
  await page.getByRole('button',{name:'Home',exact:true}).click()
  await page.goto(url+'#/atlas/astronomy')
  await atlas.getByRole('searchbox').waitFor({timeout:15000})
  assert.equal(await page.locator('#explore').isVisible(),true)
  assert.equal(await page.locator('iframe[src*="connect-onthewall"]').count(),0)
  assert.equal(await page.locator('#tabs').isVisible(),true)
  assert.ok(await page.locator('#tabs').evaluate(d=>[...d.querySelectorAll('button')].every(b=>{const r=b.getBoundingClientRect(),p=d.getBoundingClientRect();return r.left>=p.left&&r.right<=p.right+1})))
  assert.deepEqual(errs,[])
  await page.screenshot({path:'/tmp/alive-'+size.width+'.png'})
  await page.close()
 })
}
test.after(async()=>{await browser.close();server.close()})

test('one account, standalone and linked notes, real saved topic tags and post deep links',async()=>{
 const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'})
 page.setDefaultTimeout(10000);await page.routeWebSocket('**/*',ws=>ws.close())
 const uid='00000000-0000-4000-8000-00000000000a',email='fixture@alive.test',now=new Date().toISOString(),exp=Math.floor(Date.now()/1000)+3600
 const enc=x=>Buffer.from(JSON.stringify(x)).toString('base64url')
 const user={id:uid,email,aud:'authenticated',role:'authenticated',app_metadata:{},user_metadata:{},created_at:now},session={user,access_token:enc({alg:'HS256',typ:'JWT'})+'.'+enc({sub:uid,exp,role:'authenticated'})+'.fixture',refresh_token:'fixture',expires_at:exp,expires_in:3600,token_type:'bearer'}
 const allTopics=[...topics],profile={id:uid,username:'fixture',display_name:'Fixture User',verified:false,settings:{onboarded:true},bio:'',avatar_url:''}, saved=[]
 const response=(r,obj,status=200)=>r.fulfill({status,contentType:'application/json',headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*','content-range':'0-0/0'},body:JSON.stringify(obj)})
 await page.route('**/cjtcuiouulnqcxjfhncs.supabase.co/**',async r=>{
   const req=r.request(),u=new URL(req.url()),p=u.pathname,m=req.method(),body=()=>req.postDataJSON()
   if(p.endsWith('/auth/v1/token'))return response(r,session)
   if(p.endsWith('/auth/v1/user'))return response(r,{user})
   if(p.endsWith('/auth/v1/logout'))return response(r,{})
   if(p.endsWith('/rpc/alive_atlas'))return response(r,{...atlasData,topics:allTopics})
   if(p.endsWith('/rpc/alive_me'))return response(r,{profile:{id:uid,handle:profile.username,name:profile.display_name,avatar:'',bio:'',verified:false},follows:[],saves:[],replies:[],blocks:[]})
   if(p.endsWith('/rpc/alive_start_topic')){const t={...body().p,count:0,followers:0,last:null};allTopics.push(t);return response(r,t)}
   if(p.endsWith('/rpc/alive_topic')){const key=body().p_key;return response(r,{topic:allTopics.find(t=>t.key===key),near:[],edges:[],people:[],aliases:[],works:saved.filter(p=>p.tags.includes(key)).map(p=>({id:p.id,title:p.title,caption:p.caption,ar:p.ar,handle:'fixture',name:'Fixture User',kind:p.post_items[0]?.kind,path:p.post_items[0]?.path,body:p.post_items[0]?.body}))})}
   if(p.includes('/storage/v1/object/'))return response(r,{Key:'fixture'},200)
   if(p.endsWith('/posts')&&m==='POST'){const rec={...body(),id:crypto.randomUUID(),created_at:now,profiles:profile,post_items:[],likes:[{count:0}],comments:[{count:0}]};saved.push(rec);return response(r,{id:rec.id},201)}
   if(p.endsWith('/post_items')&&m==='POST'){for(const item of body())saved.find(x=>x.id===item.post_id).post_items.push(item);return response(r,[],201)}
   if(p.endsWith('/posts')){const id=u.searchParams.get('id');return response(r,id?saved.find(p=>'eq.'+p.id===id)||null:saved)}
   if(p.endsWith('/profiles')&&m==='PATCH'){Object.assign(profile,body());return response(r,profile)}
   if(p.endsWith('/profiles'))return response(r,profile)
   return response(r,[])
 })
 await page.goto(url);await page.locator('#splash').waitFor({state:'detached'})
 await page.getByRole('button',{name:'Profile',exact:true}).click()
 await page.locator('#me').getByRole('button',{name:'Sign in',exact:true}).click()
 await page.locator('#em').fill(email);await page.locator('#pw').fill('fixture-password');await page.locator('#go').click()
 await page.getByText('@fixture',{exact:true}).waitFor()
 await page.getByRole('button',{name:'Home',exact:true}).click()
 const publish=async(title,caption,link)=>{
  await page.getByRole('button',{name:'New post'}).click()
  if(link)await page.screenshot({path:'/tmp/alive-post-creation/chooser.png'})
  await page.getByRole('button',{name:/Text post Start with words/}).click()
  await page.locator('#ti').fill(title);await page.locator('#ca').fill(caption)
  if(link){await page.locator('#tag-name').fill('#Night Signals');await page.locator('#add-tag').click();await page.locator('#tag-name').fill('night-signals');await page.locator('#add-tag').click();assert.equal(await page.getByRole('button',{name:'Remove tag night-signals'}).count(),1);await page.locator('#tag-name').fill('discard-me');await page.locator('#add-tag').click();await page.getByRole('button',{name:'Remove tag discard-me'}).click()}
  if(link){await page.locator('#atlas-pick option[value=astronomy]').waitFor({state:'attached'});await page.locator('#atlas-pick').selectOption('astronomy')}
  if(link)await page.screenshot({path:'/tmp/alive-post-creation/text-post.png'})
  await page.getByRole('button',{name:'Publish',exact:true}).click()
  await page.locator('#ti').waitFor({state:'detached'})
  await page.getByText('Published',{exact:true}).last().waitFor()
 }
 await publish('Standalone note','Just a post',false)
 await publish('Linked thought','Look at the stars',true)
 assert.equal(saved.length,2);assert.deepEqual(saved[0].tags,[]);assert.deepEqual(saved[1].tags,['night-signals','astronomy','atlas:astronomy'])
 assert.equal(saved[1].post_items[0].body,'Look at the stars')
 await page.evaluate(id=>location.hash='#/post/'+id,saved[1].id)
 await page.getByRole('button',{name:'Explore related Atlas topic'}).waitFor()
 await page.locator('.post-tags').getByRole('button',{name:'#night-signals',exact:true}).click()
 await page.locator('#discover').waitFor({state:'visible'})
 assert.match(page.url(),/#\/posts\/night-signals$/);await page.locator('.ov').waitFor({state:'detached'});await page.screenshot({path:'/tmp/alive-post-creation/post-search.png'})
 await page.getByRole('button',{name:'Open post Linked thought'}).click()
 await page.getByRole('button',{name:'Explore related Atlas topic'}).waitFor()
 await page.getByRole('button',{name:'Explore related Atlas topic'}).click()
 await page.locator('#atlas-host').getByRole('heading',{name:'Astronomy',exact:true}).waitFor()
 await page.locator('#atlas-host').getByRole('tab',{name:'Library'}).click()
 await page.locator('#atlas-host').getByRole('button',{name:/Linked thought by Fixture User/}).waitFor();await page.locator('#atlas-host').getByRole('button',{name:/Linked thought by Fixture User/}).click();await page.locator('#atlas-host').getByRole('link',{name:'Open post'}).click();await page.getByRole('button',{name:'Explore related Atlas topic'}).waitFor()
 await page.getByRole('button',{name:'Close',exact:true}).last().click()
 await page.getByRole('button',{name:'New post'}).click()
 await page.getByRole('button',{name:/Text post Start with words/}).click()
 await page.locator('#ti').fill('A newly mapped subject');await page.locator('#ca').fill('Another original thought')
 await page.locator('#new-topic').click();await page.locator('#topic-name').fill('Retro Signals');await page.locator('#create-topic').click()
 await page.waitForFunction(()=>document.querySelector('#atlas-pick').value==='retro-signals')
 await page.locator('#tag-name').fill('sound art');await page.locator('#tag-name').press('Enter')
 await page.getByRole('button',{name:'Publish',exact:true}).click();await page.locator('#ti').waitFor({state:'detached'})
 assert.deepEqual(saved[2].tags,['sound-art','retro-signals','atlas:retro-signals'])
 assert.ok(allTopics.some(t=>t.key==='retro-signals'))
 await page.getByRole('button',{name:'New post'}).click()
 await page.getByRole('button',{name:/Media post Photos/}).click()
 const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aQukAAAAASUVORK5CYII=','base64')
 await page.locator('#fl').setInputFiles([{name:'first.png',mimeType:'image/png',buffer:png},{name:'second.png',mimeType:'image/png',buffer:png}])
 await page.locator('#st .tile').nth(1).waitFor()
 await page.locator('#nx').click();await page.locator('#nx').click()
 await page.locator('#ti').fill('A carousel');await page.locator('#ca').fill('Two frames')
 await page.getByRole('button',{name:'Publish',exact:true}).click();await page.locator('#ti').waitFor({state:'detached'})
 assert.equal(saved[3].post_items.length,2)
 assert.deepEqual(saved[3].post_items.map(i=>[i.kind,i.position]),[['image',0],['image',1]])
 await page.getByRole('button',{name:'Profile',exact:true}).click()
 await page.getByRole('button',{name:'Edit profile'}).click();await page.locator('#n').fill('Updated Fixture');await page.locator('#b').fill('My new bio')
 await page.locator('#sv').click();await page.locator('#n').waitFor({state:'detached'})
 assert.equal(profile.display_name,'Updated Fixture');assert.equal(profile.bio,'My new bio');await page.locator('#me').getByText('Updated Fixture',{exact:true}).waitFor()
 await page.close()
})
