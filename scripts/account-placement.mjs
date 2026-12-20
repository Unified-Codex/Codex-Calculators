// Optional entry point for a separate, access-restricted test Worker only.
// Neither production Worker imports this module. See accounts/README.md.
import {AccountVault} from '../accounts/worker.mjs';
import {handle} from '../accounts/routes.mjs';

const provider=env=>({
  SUPABASE_URL:env.TRIAL_SUPABASE_URL,
  SUPABASE_PUBLISHABLE_KEY:env.TRIAL_SUPABASE_PUBLISHABLE_KEY
});
export class PlacementVault extends AccountVault{
  constructor(ctx,env){super(ctx,provider(env))}
}

const labOrigin=/^https:\/\/ut-trial-[a-z0-9-]+\.[a-z0-9-]+\.workers\.dev$/;
export default {fetch(req,env){
  const {TRIAL_ORIGIN:origin,TRIAL_APP:app,TRIAL_VAULT:vault,TRIAL_LOCATION:location}=env;
  const url=new URL(req.url),path=url.pathname;
  // Refuse regular account bindings, production origins and write routes.
  if(env.VAULT||env.SUPABASE_URL||env.SUPABASE_PUBLISHABLE_KEY||!vault||
    !labOrigin.test(origin)||!labOrigin.test(app)||origin===app||url.origin!==origin||
    !['default','wnam'].includes(location)||env.ENABLED!=='yes'||
    !(path==='/start'&&url.searchParams.get('site')==='root'||path==='/callback'||
      /^\/api\/(options|claim|load|renew|logout)$/.test(path)&&req.headers.get('Origin')===app))
    return new Response(null,{status:404,headers:{'Cache-Control':'no-store'}});
  return handle(req,{
    ...provider(env),ORIGIN:origin,ROOT_SITE:app+'/',PAGES:'https://unused.invalid/',
    ENABLED:env.ENABLED,PROVIDERS:env.PROVIDERS,LOGIN:env.LOGIN,TRAFFIC:env.TRAFFIC,
    VAULT:{getByName(name){
      // Creation only. The trial never relocates an existing session.
      return location==='wnam'&&path==='/api/claim'&&name.startsWith('session:')?
        vault.getByName(name,{locationHint:'wnam'}):vault.getByName(name);
    }}
  });
}};
