import {createHash} from 'node:crypto';

// Hash the bytes actually served, including minified production assets.
const digest=bytes=>createHash('sha256').update(bytes).digest('hex').slice(0,24);
export function shell(template,files,read){
  const paths=files.map(p=>p.split('?')[0].slice(2));
  const revisions=Object.fromEntries(paths.map(path=>[path,digest(read(path))]));
  const buildId=createHash('sha256').update(read('index.html')).update(JSON.stringify(revisions)).digest('hex').slice(0,24);
  return template.replace("/*BUILD*/'dev'",JSON.stringify(buildId))
    .replace("/*INDEX_HASH*/'dev'",JSON.stringify(digest(read('index.html'))))
    .replace('/*REVISIONS*/{}',JSON.stringify(revisions))
    .replace('/*ASSETS*/[]',JSON.stringify(files,null,2));
}
