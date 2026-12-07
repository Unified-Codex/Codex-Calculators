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
function gradeTable(entry){
  const digits=gradePrecision(entry), doubled=!!entry.doubleRange;
  const body=RIVEN_GRADE_BANDS.slice().reverse().map(([grade,lower,upper])=>{
    // Use the exact center, rather than a midpoint reconstructed from
    // the displayed/rounded 90%-110% endpoints. For negative stats this
    // deliberately runs from low to high magnitude (-72.9 => -89.1).
    const low=entry.e*(1+lower/100),high=entry.e*(1+upper/100);
    const group=grade[0].toLowerCase();
    // The outer caps must exactly match the main card's DISPLAYED min/max,
    // rather than showing extra decimals that appear outside that range.
    // Internal grade boundaries keep their finer precision for accuracy.
    const lowText=grade==='F'?fmt(entry.lo,entry.u):fmtGrade(low,entry.u,digits);
    const highText=grade==='S'?fmt(entry.hi,entry.u):fmtGrade(high,entry.u,digits);
    const raw=`${lowText} – ${highText}`;
    const doubleRaw=doubled?`${grade==='F'?fmt(entry.lo*2,entry.u):fmtGrade(low*2,entry.u,digits)} – ${grade==='S'?fmt(entry.hi*2,entry.u):fmtGrade(high*2,entry.u,digits)}`:'';
    return `<tr><td><span class="grade-pill grade-${group}">${grade}</span></td><td class="grade-number" dir="ltr">${raw}</td>${doubled?`<td class="grade-number" dir="ltr">${doubleRaw}</td>`:''}</tr>`;
  }).join('');
  return `<div class="grade-table-scroll"><table class="grade-table"><thead><tr><th>${rivenUi('Grade')}</th><th>${rivenUi('Roll Range')}</th>${doubled?`<th>${rivenLabel(entry.doubledLabel)}</th>`:''}</tr></thead><tbody>${body}</tbody></table></div>
    <p class="grade-details">${rivenUi('Higher grades mean greater roll magnitude, including for negatives. This does not measure stat usefulness.')}</p>
    <p class="grade-details">${rivenUi('Community-derived cutoffs; displayed grade boundaries are rounded, and grading is not official.')}</p>`;
}
