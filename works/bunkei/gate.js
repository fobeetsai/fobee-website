(()=>{
'use strict'
const {salt,start}={"salt":"BbgBh4C0BajQST6GmzwKusszSZdRY3Lc","start":"d4b4c9ce5ffdca97ee91743885d22124"}, e=s=>document.querySelector(s), frame=e('iframe'),pass=e('#pass'),status=e('#status')
const enc=new TextEncoder(),dec=new TextDecoder()
let key,dirs,timeout,locked=false,version=0,teacher=0,view='',bookUrl
const images=new Map()
function toast(text,ms=4000){clearTimeout(timeout);e('#msg').textContent=text;if(ms)timeout=setTimeout(()=>e('#msg').textContent='',ms)}
async function get(path){
 const [name,zip]=path==='directory'?[start,true]:dirs[path]
 const result=await fetch('vault/'+name+'.bin',{credentials:'omit',referrerPolicy:'no-referrer'})
 if(!result.ok)throw Error('missing')
 const raw=new Uint8Array(await result.arrayBuffer())
 const bytes=await crypto.subtle.decrypt({name:'AES-GCM',iv:raw.subarray(0,12),additionalData:enc.encode(path)},key,raw.subarray(12))
 if(!zip)return bytes
 return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
}
const url=(data,type)=>URL.createObjectURL(new Blob([data],{type}))
async function loadImage(el,path){
 el.removeAttribute('src');el.dataset.pageFile=path
 try{
 let link=images.get(path)
 if(!link){
 const data=await get(path)
 if(locked||!el.isConnected||el.dataset.pageFile!==path)return
 link=images.get(path)||url(data,'image/jpeg')
 images.set(path,link)
 if(images.size>12){let k=images.keys().next().value;URL.revokeObjectURL(images.get(k));images.delete(k)}
 }
 el.src=link
 }catch{toast('掃描頁載入失敗，請稍後再試。')}
}
async function voice(au,path,isActive,fail){
 try{const audio=await get(path);if(isActive()&&!locked)au.src=url(audio,'audio/mpeg')}catch{fail()}
}
function lock(){
 if(locked)return
 locked=true;version++;key=null;dirs=null;pass.value=''
 frame.remove();images.forEach(x=>URL.revokeObjectURL(x));if(bookUrl)URL.revokeObjectURL(bookUrl)
 location.replace(location.pathname)
}
function route(evt){
 const a=evt.target.closest('a[href]')
 if(!a)return
 const ref=a.getAttribute('href')
 if(!ref||ref.startsWith('#'))return
 const path=ref.split(/[?#]/)[0]
 if(!Object.hasOwn(dirs,path))return
 evt.preventDefault()
 if(path==='original.pdf'){
  if(bookUrl){window.open(bookUrl+'#page='+(parseInt(ref.split('page=')[1])||1),'_blank','noopener');return}
  toast('正在讀取原書 PDF（84 MB），請稍候…',0)
  get(path).then(data=>{
   if(locked)return
   bookUrl=url(data,'application/pdf')
   clearTimeout(timeout)
   let link=document.createElement('a');link.href=bookUrl+'#page='+(parseInt(ref.split('page=')[1])||1);link.textContent='開啟原書 PDF ↗';link.target='_blank';link.rel='noopener';link.onclick=()=>toast('')
   e('#msg').replaceChildren(link)
  }).catch(()=>toast('無法開啟 PDF，請重新點選。'));return
 }
 if(path==='逐句校對.csv'){
 get(path).then(data=>{if(locked)return;const download=document.createElement('a');download.href=url(data,'text/csv;charset=utf-8');download.download=path;download.click();setTimeout(()=>URL.revokeObjectURL(download.href),60000)}).catch(()=>toast('無法下載逐句紀錄。'));return
 }
 show(path,parseInt(ref.split(/[=#]/)[1])||0)
}
async function show(path,num=0){
 const n=++version
 if(view)toast('載入中…',0)
 try{
 let html=dec.decode(await get(path))
 if(locked||n!==version)return
 if(path==='index.html')teacher=num||teacher
 html=html.replace("const keyIndex=()=>Number(location.hash.slice(1))-1","const keyIndex=()=>Number(location.hash.slice(1)||"+(path==='index.html'?teacher:0)+")-1")
 .replace("new URLSearchParams(location.search).get('i')","'"+(Number.isInteger(num)?num:0)+"'")
 .replaceAll("$('#scanImage').src='pages/'+pageNum+'.jpg'","parent.bunkeiPage($('#scanImage'),'pages/'+pageNum+'.jpg')")
 .replaceAll('src="pages/','data-book-page="pages/')
 .replaceAll('window.loadVoice(au,','parent.bunkeiVoice(au,')
 .replaceAll("if(write&&keyIndex()!==i)location.hash=String(i+1)","if(write)parent.bunkeiPosition("+JSON.stringify(path)+",i+1)")
 .replace('href="#source"','href="#source" onclick="document.getElementById(&quot;source&quot;)?.scrollIntoView();return false"')
 if(path==='exercises.html')html="<"+'!doctype html><script>new MutationObserver(()=>{document.querySelectorAll("img[data-book-page]").forEach(el=>{const p=el.dataset.bookPage;el.removeAttribute("data-book-page");parent.bunkeiPage(el,p)})}).observe(document,{subtree:true,childList:true})</script>'+html.replace(/^<!doctype html>/i,'')
 view=path;toast('')
 frame.onload=()=>{if(n!==version||locked)return;frame.contentDocument.addEventListener('click',route,true)}
 frame.srcdoc=html
 frame.hidden=e('nav').hidden=false
 e('main').hidden=true
 e('#back').hidden=path==='index.html';e('#more').hidden=path==='校對總表.html'
 e('nav strong').textContent=({'index.html':'教師完整版','校對總表.html':'校對總表','學生選讀.html':'學生選讀','exercises.html':'舊版練習（未校）'})[path]
 }catch(err){if(!view)throw err;toast('載入失敗，請確認網路後重試。')}
}
window.bunkeiPosition=(p,num)=>{if(p==='index.html')teacher=num}
window.bunkeiVoice=voice;window.bunkeiPage=loadImage
e('#more').onclick=()=>show('校對總表.html')
e('#back').onclick=()=>show('index.html',teacher)
e('#lock').onclick=lock
e('#reveal').onclick=()=>{pass.type=pass.type==='password'?'text':'password';e('#reveal').textContent=pass.type==='password'?'顯示':'隱藏'}
e('form').onsubmit=async event=>{
 event.preventDefault()
 if(!crypto.subtle||typeof DecompressionStream==='undefined'){status.textContent='請使用新版 Chrome、Edge 或 Safari，以 HTTPS 開啟。';return}
 e('#enter').disabled=true;status.textContent='正在開啟加密教材…'
 try{
 const seed=await crypto.subtle.importKey('raw',enc.encode(pass.value.trim()),'PBKDF2',false,['deriveKey'])
 key=await crypto.subtle.deriveKey({name:'PBKDF2',salt:Uint8Array.from(atob(salt),c=>c.charCodeAt(0)),iterations:600000,hash:'SHA-256'},seed,{name:'AES-GCM',length:256},false,['decrypt'])
 dirs=JSON.parse(dec.decode(await get('directory')))
 pass.value=''
 await show('index.html')
 }catch(err){status.textContent=err.name==='OperationError'?'密碼不正確，請確認大小寫和連字號。':'教材暫時無法載入，請檢查網路後重試。';key=null;dirs=null;pass.focus();pass.select()}
 finally{e('#enter').disabled=false}
}
window.addEventListener('pageshow',event=>{if(event.persisted&&view)lock()})
})()
