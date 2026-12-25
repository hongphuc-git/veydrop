// SPDX-License-Identifier: MIT
import {job} from './folder.js';
export function track(rows, directory) {
  const status=document.querySelector('output');
  const box=document.createElement('section');
  status.after(box);
  box.style.cssText='position:sticky;top:0;background:#102332;border:1px solid #325565;border-radius:12px;padding:12px;z-index:2;box-shadow:0 4px 16px #0003';
  let busy=false,timer;
  async function render(){
    if(busy)return;
    busy=true;
    try {
      const [{videoDetails:d={},statusProgress:p={}},session]=await Promise.all([chrome.storage.local.get(['videoDetails','statusProgress']),chrome.storage.session.get(null)]);
      const waiting=[],running=[],saved=[],other=[];
      for(const row of rows){
        const {id,name,li,token}=row;
        const state=p[id]||{}, note=session['fix4:'+id];
        let label,color;
        if(!row.done && d[id]?.filenameOutput===`veydrop-${token}.mp3` && !state.isFailed && !state.isDone){
          const processing=note?.detail==='processing'||String(state.progressType).toLowerCase()==='ffmpeg';
          const active=processing||state.progress>0||state.downloadedBytes>0||note?.detail==='capture';
          if(active){
            const pct=Number(state.progress);
            label=processing?'Đang chuyển MP3':'Đang tải';
            if(pct>0&&pct<=1)label+=` ${(100*pct).toFixed(1)}%`;
            color='#64e6c5';running.push(`${label} · ${name}`);
          }else{waiting.push(name);label=`Chờ #${waiting.length}`;color='#9dccff';}
        }else{
          if(!row.done){
            try {
              const file=await (await directory.getFileHandle(name)).getFile();
              row.done=file.size>0 && !(await job(token));
            }catch(e){if(e.name!=='NotFoundError')throw e;}
          }
          if(row.done){label='Đã lưu';color='#86e3ab';saved.push(name);}
          else{label=state.isFailed?'Lỗi tải':'Chưa xác nhận lưu';color='#ffbf80';other.push(name);}
        }
        const text=`${label} · ${name}`;
        if(li.textContent!==text){li.textContent=text;li.style.color=color;li.style.fontWeight=running.at(-1)===text?'700':'400';}
      }
      const summary=[...running,waiting.length?`Tiếp theo: ${waiting[0]}`:'',`${waiting.length} đang chờ · ${saved.length} đã lưu · ${other.length} chưa xác nhận`].filter(Boolean);
      box.replaceChildren(...summary.map((text,i)=>{const line=document.createElement('div');line.textContent=text;line.style.color=i===0?'#64e6c5':'#bbccde';return line;}));
      if(saved.length===rows.length)clearInterval(timer);
    }catch(e){box.textContent='Không cập nhật được tiến độ: '+e.message;}finally{busy=false;}
  }
  timer=setInterval(render,2500);render();
  return ()=>{clearInterval(timer);box.remove();};
}
