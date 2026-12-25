// SPDX-License-Identifier: MIT
import {track} from './progress.js';
let stopTracking;
import {job,existing,filename,keyOf} from './folder.js';
const pick=document.querySelector('#pick'), start=document.querySelector('#start');
const status=document.querySelector('output'), list=document.querySelector('ol');
const params=new URLSearchParams(location.search), tab=Number(params.get('tab')), playlist=params.get('list');
let dir, plan=[];
async function send(action,items) {
  const request=()=>chrome.tabs.sendMessage(tab,{veydrop:action,playlist,items},{frameId:0});
  let res;
  try {res=await request();} catch(error) {
    if (!error.message.includes('Receiving end does not exist')) throw error;
    if(action!=='scan') throw Error('Mất kết nối. Quét lại để tránh gửi trùng.');
    const source=await chrome.tabs.get(tab), url=new URL(source.url);
    if(url.origin!=='https://www.youtube.com'||url.searchParams.get('list')!==playlist) throw Error('Mở lại playlist đã chọn.');
    const {statusProgress={}}=await chrome.storage.local.get('statusProgress');
    if(Object.values(statusProgress).some(x=>x?.isDownloading)) throw Error('Đang tải. Đợi hoàn tất rồi quét lại.');
    status.textContent='Đang kết nối lại với tab YouTube…';
    if(source.status==='complete') await chrome.tabs.reload(tab);
    for(let attempt=0;attempt<30;attempt++){
      await new Promise(resolve=>setTimeout(resolve,750));
      try {res=await request();}catch(err){if(!err.message.includes('Receiving end does not exist'))throw err;continue;}
      if(res?.ok)break;
    }
  }
  if (!res?.ok) throw Error(res?.error || 'Hãy tải lại tab YouTube rồi thử lại.');
  return res;
}
pick.onclick=async()=>{
  stopTracking?.(); pick.disabled=start.disabled=true; list.replaceChildren(); plan=[];
  try {
    if(!dir) dir=await showDirectoryPicker({mode:'readwrite',id:'mp3'});
    status.textContent=`${dir.name} · Đang đọc playlist và kiểm tra tên tệp…`;
    const {videos,total,title,verified}=await send('scan');
    const seen=await existing(dir);
    const onDisk=new Set(seen); let skipped=0,repeated=0;
    for(const video of videos){
      const name=filename(video.title,video.id),key=keyOf(name);
      const li=document.createElement('li');
      if(seen.has(key)){ if(onDisk.has(key)){skipped++;li.textContent='Đã có · '+name;}else{repeated++;li.textContent='Trùng tên trong playlist · '+name;} }
      else { seen.add(key); plan.push({id:video.id,name,li}); li.textContent='Chưa kiểm tra âm thanh · '+name; }
      list.append(li);
    }
    status.textContent=`${title} → ${dir.name} · ${total} mục ${verified ? "" : "(chưa xác nhận đủ playlist)"} · ${skipped} đã có · ${repeated} trùng tên trong playlist · ${plan.length} cần tải · ${total-videos.length} mục lặp hoặc chưa đọc được.`;
    start.disabled=!plan.length;
  } catch(e){status.textContent=e.message;} finally {pick.disabled=false;if(dir) pick.textContent="Quét lại";}
};
start.onclick=async()=>{
  pick.disabled=start.disabled=true;
  try {
    if(await dir.requestPermission({mode:'readwrite'})!=='granted')throw Error('Cần quyền ghi thư mục.');
    const seen=await existing(dir),items=[];
    for(const {id,name} of plan){
      if(seen.has(keyOf(name))) continue;
      const token=crypto.randomUUID();
      await job(token,{id,name,dir}); items.push({id,token});
    }
    status.textContent='Đang kiểm tra âm thanh các mục còn thiếu…';
    const {queued}=items.length ? await send('queue',items) : {queued:[]};
    for(const item of items) if(!queued.includes(item.id)) await job(item.token,null);
    const submitted=new Set(queued);
    for(const {id,name,li} of plan) {
      li.textContent=(submitted.has(id)?'Đã xếp hàng':items.some(it=>it.id===id)?'Chưa có dữ liệu âm thanh':'Đã có')+' · '+name;
    }
    if(queued.length){
      const tokens=new Map(items.map(item=>[item.id,item.token]));
      stopTracking=track(plan.filter(row=>submitted.has(row.id)).map(row=>({...row,token:tokens.get(row.id)})),dir);
    }
    status.textContent=`Đã gửi ${queued.length} mục (${items.length-queued.length} chưa có âm thanh khả dụng) vào hàng đợi → ${dir.name}.`;
  } catch(e){status.textContent=e.message;pick.disabled=false;}
};

const change=document.createElement('button');
change.textContent='Đổi thư mục';
change.onclick=()=>{dir=null;pick.click();};
pick.after(change);
new MutationObserver(()=>{change.disabled=pick.disabled;}).observe(pick,{attributes:true,attributeFilter:['disabled']});
