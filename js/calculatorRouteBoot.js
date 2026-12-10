// Explicit tool and shared setup URLs take priority over a first-run tour.
(()=>{
  const key='codex-tools-default-page-v1',tour='codex-dashboard-intro-v1';
  const known=id=>Object.hasOwn(window.codexTools,id);
  function isHidden(id){
    try{
      const hidden=JSON.parse(localStorage.getItem('codex-hidden-tools-v1')||'[]');
      return Array.isArray(hidden)&&hidden.includes(id);
    }catch{return false}
  }
  function preferred(){
    let saved;
    try{saved=localStorage.getItem(key)}catch{}
    const id=saved==='home'||known(saved)?saved:'dashboard';
    return isHidden(id)?'home':id;
  }
  let pending=true;
  try{pending=localStorage.getItem(tour)!=='seen'}catch{
    // A disabled store must not override an explicit route or block access.
    try{pending=sessionStorage.getItem(tour)!=='seen'}catch{}
  }
  function seen(){
    pending=false;
    try{localStorage.setItem(tour,'seen')}catch{try{sessionStorage.setItem(tour,'seen')}catch{}}
  }
  window.codexStart={preferred,tour,pending:()=>pending,seen};
  const link=new URL(location.href).searchParams.get('tool');
  const view=known(link)?link:/(?:^|[#&])setup=/.test(location.hash)?'riven':
    link!==null?'home':pending?'dashboard':preferred();
  // A forced first visit must agree with the default shown on both screens.
  // Direct links and choices made after the walkthrough keep their own defaults.
  if(link===null&&view==='dashboard'&&!isHidden('dashboard')){
    try{if(localStorage.getItem(key)!=='dashboard')localStorage.setItem(key,'dashboard')}catch{}
  }
  document.documentElement.dataset.calculatorView=view;
})();
