// Explicit tool and shared setup URLs take priority over a first-run tour.
(()=>{
  const key='codex-tools-default-page-v1',tour='codex-dashboard-intro-v1';
  const known=id=>Object.hasOwn(window.codexTools,id);
  function preferred(){
    let saved,hidden;
    try{
      saved=localStorage.getItem(key);
      hidden=JSON.parse(localStorage.getItem('codex-hidden-tools-v1')||'[]');
    }catch{}
    const id=saved==='home'||known(saved)?saved:'dashboard';
    return Array.isArray(hidden)&&hidden.includes(id)?'home':id;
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
  document.documentElement.dataset.calculatorView=view;
})();
