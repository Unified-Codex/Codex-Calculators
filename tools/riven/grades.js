// v4.7 – community-style grade buckets, inferred from the supplied ammo-efficiency example.
// The existing Riven roll calculation (buildResultEntry) is the only source of
// numerical values. Grading has NO effect on actual ranges, copies, or imports.
const RIVEN_GRADE_BANDS=[
  ['F',-10,-9.5],['C-',-9.5,-7.5],['C',-7.5,-5.5],
  ['C+',-5.5,-3.5],['B-',-3.5,-1.5],['B',-1.5,1.5],
  ['B+',1.5,3.5],['A-',3.5,5.5],['A',5.5,7.5],
  ['A+',7.5,9.5],['S',9.5,10]
];
const gradeExpandedSlots=new Set();
function gradePrecision(entry){
  // Display finer precision than the normal Riven cards: the F and S bands
  // are only 0.5% of the center, sometimes smaller than a displayed decimal.
  const bandWidth=Math.abs(entry.e)*.005;
  let digits=2;
  while(digits<5&&10**(-digits)>bandWidth/3)digits++;
  return digits;
}
function fmtGrade(x,u,digits){
  if(Math.abs(x)<10**(-digits)/2)x=0; // Don't expose negative zero.
  if(u==='x')return '×'+(1+x).toFixed(digits);
  if(u==='%')return x.toFixed(digits)+'%';
  if(u==='s'||u==='m')return x.toFixed(digits)+u;
  return x.toFixed(digits);
}
// Use one ordered boundary list for all adjacent grades, with the card's displayed caps.
function gradeBoundaries(entry,factor=1){
  const {u,e}=entry, digits=gradePrecision(entry);
  const first=fmt(entry.lo*factor,u),last=fmt(entry.hi*factor,u);
  const magnitude=label=>Number(label.replace(/[^0-9.-]/g,''))*Math.sign(e);
  const min=magnitude(first),max=magnitude(last);
  return [first,...RIVEN_GRADE_BANDS.slice(0,-1).map(([, ,upper])=>{
    const text=fmtGrade(e*factor*(1+upper/100),u,digits);
    const value=magnitude(text);
    return value<=min?first:value>=max?last:text;
  }),last];
}
function gradeTable(entry){
  const doubled=!!entry.doubleRange;
  const bounds=gradeBoundaries(entry),twice=doubled&&gradeBoundaries(entry,2);
  const range=(values,i)=>values[i]===values[i+1]?values[i]:values[i]+' – '+values[i+1];
  const body=RIVEN_GRADE_BANDS.map(([grade],i)=>{
    const group=grade[0].toLowerCase();
    const raw=range(bounds,i),doubleRaw=doubled?range(twice,i):'';
    return `<tr><td><span class="grade-pill grade-${group}">${grade}</span></td><td class="grade-number" dir="ltr">${raw}</td>${doubled?`<td class="grade-number" dir="ltr">${doubleRaw}</td>`:''}</tr>`;
  }).reverse().join('');
  return `<div class="grade-table-scroll"><table class="grade-table"><thead><tr><th>${rivenUi('Grade')}</th><th>${rivenUi('Roll Range')}</th>${doubled?`<th>${rivenLabel(entry.doubledLabel)}</th>`:''}</tr></thead><tbody>${body}</tbody></table></div>
    <p class="grade-details">${rivenUi('Higher grades mean greater roll magnitude, including for negatives. This does not measure stat usefulness.')}</p>
    <p class="grade-details">${rivenUi('Community-derived cutoffs; displayed grade boundaries are rounded, and grading is not official.')}</p>`;
}
