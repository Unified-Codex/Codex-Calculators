function updateWeapon(){
  const found=getMatchedWeapon($('wn').value);
  if(renderedWeapon===found&&(!found||st.w===found[1]&&st.bow===!!found[3]))return;
  if(found)st.w=found[1];
  st.bow=!!found?.[3];
  render();
}
function initWeaponPicker(){
  const input=$('wn'),picker=$('rivenWeaponPicker'),toggle=$('rivenWeaponToggle'),list=$('rivenWeaponOptions');
  const weapons=[...WP].sort((a,b)=>a[0].localeCompare(b[0],'en'));
  let matches=[],active=-1,indexLang,searchIndex,selected;
  const batch=48;
  function sizeMenu(){
    if(list.hidden)return;
    const viewport=window.visualViewport;
    const screenBottom=viewport?viewport.offsetTop+viewport.height:window.innerHeight;
    const space=screenBottom-list.getBoundingClientRect().top-8;
    list.style.setProperty('--weapon-menu-height',Math.max(80,Math.floor(space))+'px');
  }
  function close(){
    list.hidden=true;
    input.setAttribute('aria-expanded','false');
    input.removeAttribute('aria-activedescendant');
    toggle.setAttribute('aria-expanded','false');
    active=-1;
  }
  function mark(index){
    if(!matches.length)return;
    if(active>=0)list.children[active].classList.remove('act');
    active=(index+matches.length)%matches.length;
    appendThrough(active);
    const item=list.children[active];
    item.classList.add('act');
    input.setAttribute('aria-activedescendant',item.id);
    const top=item.offsetTop,bottom=top+item.offsetHeight;
    if(top<list.scrollTop)list.scrollTop=top;
    else if(bottom>list.scrollTop+list.clientHeight)list.scrollTop=bottom-list.clientHeight;
  }
  function show(query=''){
    const terms=weaponSearchKey(query).split(/\s+/).filter(Boolean);
    selected=getMatchedWeapon(input.value);
    if(indexLang!==rivenLang()||!searchIndex){
      indexLang=rivenLang();
      searchIndex=weapons.map(weapon=>({weapon,key:weaponSearchKey(weapon[0]+' '+weaponDisplayName(weapon[0]))}));
    }
    matches=searchIndex.filter(entry=>terms.every(term=>entry.key.includes(term))).map(entry=>entry.weapon);
    list.replaceChildren();
    appendThrough(batch-1);
    if(!matches.length){
      const empty=document.createElement('li');
      empty.className='weapon-empty';
      empty.textContent=rivenUi('No matching weapons');
      list.append(empty);
    }
    active=-1;
    input.removeAttribute('aria-activedescendant');
    list.hidden=false;
    list.scrollTop=0;
    input.setAttribute('aria-expanded','true');
    toggle.setAttribute('aria-expanded','true');
    sizeMenu();
    if(selected&&matches.includes(selected))mark(matches.indexOf(selected));
  }
  function appendThrough(last){
    const fragment=document.createDocumentFragment();
    for(let index=list.children.length;index<=last&&index<matches.length;index++){
      const weapon=matches[index];
      const option=document.createElement('li');
      option.id='rivenWeaponOption'+index;
      option.dataset.index=index;
      option.setAttribute('role','option');
      option.setAttribute('aria-posinset',String(index+1));
      option.setAttribute('aria-setsize',String(matches.length));
      option.setAttribute('aria-selected',String(weapon===selected));
      if(weapon===selected)option.classList.add('cur');
      const name=document.createElement('span'),category=document.createElement('span');
      name.textContent=weaponDisplayName(weapon[0]);
      category.className='weapon-category';
      category.textContent=rivenLabel(W[weapon[1]]);
      option.append(name,category);
      fragment.append(option);
    }
    list.append(fragment);
  }
  list.addEventListener('scroll',()=>{
    if(list.scrollTop+list.clientHeight>=list.scrollHeight-24)appendThrough(list.children.length+batch-1);
  });
  function pick(index){
    if(!matches[index])return;
    input.value=weaponInputName(matches[index][0]);
    close();
    updateWeapon();
  }
  function keydown(event){
    if(event.key==='ArrowDown'||event.key==='ArrowUp'){
      event.preventDefault();
      if(list.hidden)show();
      const step=event.key==='ArrowDown'?1:-1;
      mark(active<0&&step<0?matches.length-1:active+step);
    }else if(event.key==='Enter'&&!list.hidden&&(event.target===input||active>=0)){
      event.preventDefault();
      pick(active<0?0:active);
    }else if(event.key==='Escape'&&!list.hidden){
      event.preventDefault();
      close();
    }else if(event.key==='Tab')close();
  }
  input.addEventListener('focus',()=>{show();input.select()});
  input.addEventListener('click',()=>{if(list.hidden)show()});
  input.addEventListener('input',()=>{updateWeapon();show(input.value)});
  input.addEventListener('keydown',keydown);
  toggle.addEventListener('keydown',keydown);
  toggle.addEventListener('click',()=>{if(list.hidden)show();else close()});
  list.addEventListener('mousedown',event=>event.preventDefault());
  list.addEventListener('click',event=>{
    const option=event.target.closest('[data-index]');
    if(option)pick(Number(option.dataset.index));
  });
  picker.addEventListener('focusout',event=>{
    if(!picker.contains(event.relatedTarget))close();
  });
  document.addEventListener('pointerdown',event=>{
    if(!picker.contains(event.target))close();
  });
  document.addEventListener('calculator-view-change',close);
  document.addEventListener('codex-language-changed',()=>{
    const weapon=getMatchedWeapon(input.value);
    if(weapon)input.value=weaponInputName(weapon[0]);
    close();
  });
  window.addEventListener('resize',sizeMenu);
  window.visualViewport?.addEventListener('resize',sizeMenu);
}
initWeaponPicker();
