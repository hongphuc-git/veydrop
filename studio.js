// SPDX-License-Identifier: MIT
// Studio popup: keep session diagnostics out of the main scroll area.
const header = document.querySelector('.popup-header-top');
const dialog = document.querySelector('#activity');
const list = dialog.querySelector('section');
header.replaceChildren(document.querySelector('#studio-header').content.cloneNode(true));
header.querySelector('button').addEventListener('click', () => {
  dialog.showModal();
  dialog.scrollTop = 0;
  refresh();
});
dialog.addEventListener('close', () => {
  localFiveSamples.clear();
  header.querySelector('button').focus({ preventScroll: true });
});
const batchButton = document.createElement('button');
batchButton.className='activity-btn';
batchButton.textContent='MP3';
batchButton.title='Tải playlist MP3 vào thư mục';
batchButton.setAttribute('aria-label',batchButton.title);
header.append(batchButton);
batchButton.onclick=async()=>{
  const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
  const url=new URL(tab.url);
  const list=url.searchParams.get('list');
  if(url.origin!=='https://www.youtube.com'||!list){alert('Mở video trong playlist YouTube trước.');return;}
  await chrome.tabs.create({url:chrome.runtime.getURL('batch.html')+'?'+new URLSearchParams({tab:tab.id,list})});
};
setInterval(() => { if (dialog.open) refresh(); }, 3000);

const localFiveSamples=new Map();
function localFiveRate(id,p,now){
 const bytes=p.downloadedBytes;if(!Number.isFinite(bytes)||bytes<0)return '';
 const prev=localFiveSamples.get(id);if(!prev||prev.bytes!==bytes)localFiveSamples.set(id,{bytes,now});
 let rate=Number.isFinite(p.bytesPerSecond)&&p.bytesPerSecond>0?p.bytesPerSecond:null;
 if(prev&&bytes===prev.bytes)return now-prev.now>=9000?'Chưa thấy thêm byte':'';
 if(prev&&bytes>prev.bytes&&now>prev.now)rate=(bytes-prev.bytes)*1000/(now-prev.now);
 return rate?`${(rate/1024).toFixed(1)} KiB/s`:''
}
let localFiveBusy=false;
async function refresh(){if(localFiveBusy)return;localFiveBusy=true;try{
 const {videoDetails:details={},statusProgress:p={}}=await chrome.storage.local.get(['videoDetails','statusProgress']);
 const all=await chrome.storage.session.get(null),now=Date.now(),lines=[];
 for(const id of new Set([...Object.keys(p),...Object.keys(all).filter(k=>k.startsWith('fix4:')).map(k=>k.slice(5))])){
 const v=all['fix4:'+id],item=p[id]||{},fault=all['lastFault:'+id],age=v?Math.floor((now-v.at)/1000):0;
 const measurement=all['audio6:'+id];const fresh=measurement&&now-measurement.at<600000;if(!item.isDownloading&&!fresh&&(!v||age>120||v.state==='Đã kết thúc'))continue;
 const label=details[id]?.title || details[id]?.filenameOutput || `Tác vụ ${lines.length+1}`;let text=v?.state||'Chờ tín hiệu';
 if(v?.state==='Xếp hàng')text=`Đang chờ · vị trí ${v.detail}`;
 else if(!navigator.onLine)text='Trình duyệt báo ngoại tuyến';
 else if(v?.detail==='capture'||v?.detail==='processing'){
 const isCapture=v.detail==='capture',limit=isCapture?90:600;
 if(age>=limit)text='Quá hạn cập nhật';else if(isCapture&&age>=15)text='Chưa có tiến độ mới';
 text+=` · ${age} s trước`;if(isCapture&&age<15){const rate=localFiveRate(id,item,now);if(rate)text+=' · '+rate;else if(!Number.isFinite(item.downloadedBytes))text+=' · Chưa có số byte'}
 }else if(v?.detail)text+=' · '+v.detail;
 if(fresh)text+=' · '+measurement.text;if(fault&&now-fault.at<600000&&fault.state!==v?.state&&fault.detail!==measurement?.text)text+=' · Lỗi gần đây: '+fault.state+' '+fault.detail;
 const row = document.createElement('article');
 const title = document.createElement('strong');
 const detail = document.createElement('p');
 title.textContent = label;
 detail.textContent = text;
 row.append(title, detail);
 lines.push(row);
 }
 if (dialog.open) list.replaceChildren(...(lines.length ? lines : ['Không có hoạt động gần đây.']));
 } catch {
   list.textContent = 'Không đọc được trạng thái tải. Hãy thử mở lại bảng này.';
 } finally { localFiveBusy = false; }
}
