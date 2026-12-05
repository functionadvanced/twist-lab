const preferenceKey = 'twistlab-language';
export let locale = 'zh';
try { if (localStorage.getItem(preferenceKey)==='en') locale='en'; } catch {}
export const L = (zh,en) => locale==='en'?en:zh;

export function chooseLanguage(value) {
  if (value!=='zh'&&value!=='en') return;
  locale=value;
  try { localStorage.setItem(preferenceKey,value); } catch {}
}
export function localizeFrame() {
  const zh=locale==='zh';
  document.documentElement.lang=zh?'zh-CN':'en';
  document.querySelectorAll('[data-en][data-zh]').forEach(el=>{el.textContent=el.getAttribute('data-'+locale);});
  for(const attr of ['aria-label','title','alt','content']){
    document.querySelectorAll('[data-en-'+attr+']').forEach(el=>{
      const label=el.getAttribute('data-'+locale+'-'+attr);
      if(label!==null)el.setAttribute(attr,label);
    });
  }
  document.querySelectorAll('[data-lang]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.lang===locale)));
}

const messages={
 '已打乱':'Scrambled',
 '正在载入模型…':'Loading model…',
 '三维模型载入失败，请刷新后重试。':'The 3D model could not load. Refresh to try again.',
 '当前浏览器未启用 WebGL 2，仍可按图录入并查看步骤。':'WebGL 2 is unavailable. Picture entry and written solution steps are still available.',
 '已复制这个角色在模拟器里的状态。':'Copied this character’s position from the simulator.',
 '无法启动求解器，请刷新页面后重试。':'The solver could not start. Refresh and try again.',
 '无法启动求解器，请通过网站地址打开。':'The solver could not start. Open this page from its website URL.',
 '部分实物特征说明未能载入，请重新打开页面。':'Some picture descriptions could not load. Reopen the page to try again.',
 '请录入全部八个角块。':'Enter all eight corners.',
 '请为每个位置选择角块和朝向。':'Choose a corner and orientation for each position.',
 '同一个角块只能出现一次。':'Each corner piece can appear only once.',
 '这个朝向组合无法通过正常转动得到，请核对角块朝向。':'These twists cannot be reached by legal turns. Check the corner orientations.',
 '没有找到解法，请重新核对角块。':'A solution could not be found. Check the pieces and orientations.',
 '无效转动':'Invalid turn.',
};
export const text=source=>locale==='en'?(messages[source]??source):source;
