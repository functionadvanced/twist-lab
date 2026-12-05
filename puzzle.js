import {basisFor,copyState,isSolved,slotFor,twistFor,validate} from './cube.js';
export {applyMove as advance,copyState as clone,emptyState as blankEntry,solvedState as home,validate as stateError} from './cube.js';
const orientations=Array.from({length:8},(_,i)=>[0,1,2].map(t=>basisFor(0,i,t))).flat();
export function visuallySolved(s,blank=[]) {
  if(!blank.length) return isSolved(s);
  if(validate(s)) return false;
  return orientations.some(rot=>s.pieces.every((p,i)=>blank.includes(p) ||
    (slotFor(p,rot)===i && twistFor(p,i,rot)===s.twists[i])));
}
// Raw assignments are kept separately so inferred corners can be revised.
export function completeEntry(raw,blank=[]) {
  const state=copyState(raw), inferred=[];
  const open=[], remaining=[];
  for(let i=0;i<8;i++){
    if(state.pieces[i]<0) open.push(i);
    if(!state.pieces.includes(i)) remaining.push(i);
  }
  const allBlank=remaining.every(p=>blank.includes(p));
  const blankPicked=state.pieces.some(p=>blank.includes(p));
  const inferLast=open.length===1 && !blankPicked;
  if((allBlank || inferLast) && open.length===remaining.length) {
    open.forEach((slot,j)=>{
      state.pieces[slot]=remaining[j];state.twists[slot]=0;inferred.push(slot);
    });
  }
  if(!state.pieces.includes(-1)) {
    // A featureless corner can supply any twist required by the mechanism.
    const adjustable=state.pieces.findIndex(p=>blank.includes(p));
    const last=adjustable>=0?adjustable:inferred.at(-1);
    if(last!==undefined) {
      state.twists[last]=0;
      const sum=state.twists.reduce((a,b)=>a+b,0);
      state.twists[last]=(3-sum%3)%3;
    }
  }
  return {state,inferred};
}
