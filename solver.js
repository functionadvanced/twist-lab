// Reduced corner coordinates leave the lower-back-left cubie fixed.
// Two admissible pruning tables drive the depth-limited search.
import {applyMove, basisFor, isSolved, multiply, slotFor, solvedState, transpose, twistFor, validate} from './cube.js';
const FREE=[0,1,2,3,5,6,7], FACES=['R','U','F'];
const FACT=[1,1,2,6,24,120,720];
function rankPerm(a) {
  let rank=0;
  for (let i=0;i<6;i++) {
    let smaller=0;
    for (let j=i+1;j<7;j++) if(a[j]<a[i]) smaller++;
    rank+=smaller*FACT[6-i];
  }
  return rank;
}
function unrankPerm(rank) {
  const available=[0,1,2,3,4,5,6];
  return FREE.map((_,i)=>{
    const divisor=FACT[6-i], index=Math.floor(rank/divisor);
    rank%=divisor;
    return available.splice(index,1)[0];
  });
}
function rankTwists(a) {return a.slice(0,6).reduce((rank,value)=>rank*3+value,0);}
function unrankTwists(rank) {
  const a=Array(7).fill(0);
  for(let i=5;i>=0;i--) {a[i]=rank%3; rank=Math.floor(rank/3);}
  a[6]=(3-a.reduce((a,b)=>a+b,0)%3)%3;
  return a;
}
let tables;
function buildCoordinate(size,decode,encode,update) {
  const moves=new Uint16Array(9*size);
  for(let rank=0;rank<size;rank++) {
    const from=decode(rank);
    for(let face=0;face<3;face++) moves[rank*9+face*3]=encode(update(from,face));
  }
  for(let base=0;base<moves.length;base+=9) for(const f of [0,3,6]) {
    const twice=moves[moves[base+f]*9+f];
    moves[base+f+1]=twice;
    moves[base+f+2]=moves[twice*9+f];
  }
  const dist=new Uint8Array(size).fill(255), queue=new Uint16Array(size);
  dist[0]=0;
  let end=1;
  for(let head=0;head<end;head++) {
    const src=queue[head];
    for(let i=0;i<9;i++) {
      const dest=moves[src*9+i];
      if(dist[dest]!==255) continue;
      dist[dest]=dist[src]+1;
      queue[end++]=dest;
    }
  }
  return {moves,dist};
}
function getTables() {
  if(tables) return tables;
  const turns=FACES.map(f=>applyMove(solvedState(),f));
  const src=turns.map(s=>FREE.map(i=>FREE.indexOf(s.pieces[i])));
  const p=buildCoordinate(5040,unrankPerm,rankPerm,(a,f)=>src[f].map(i=>a[i]));
  const o=buildCoordinate(729,unrankTwists,rankTwists,(a,f)=>src[f].map((i,j)=>(a[i]+turns[f].twists[FREE[j]])%3));
  return tables={p,o};
}
export function solve(state) {
  const error=validate(state);
  if(error) throw Error(error);
  if(isSolved(state)) return [];
  const anchor=basisFor(state.pieces[4],4,state.twists[4]), inverse=transpose(anchor);
  const order=[], twists=[];
  for(const slot of FREE) {
    const piece=state.pieces[slot], goal=slotFor(piece,anchor);
    const relative=multiply(basisFor(piece,slot,state.twists[slot]),inverse);
    order.push(FREE.indexOf(goal)); twists.push(twistFor(goal,slot,relative));
  }
  const perm=rankPerm(order), ori=rankTwists(twists);
  const {p,o}=getTables(), path=[];
  function search(pr,or,depth,last) {
    if(!depth) return pr===0 && or===0;
    for(let move=0;move<9;move++) {
      const face=Math.floor(move/3);
      if(face===last) continue;
      const np=p.moves[pr*9+move], no=o.moves[or*9+move];
      if(p.dist[np]>=depth || o.dist[no]>=depth) continue;
      path.push(move);
      if(search(np,no,depth-1,face)) return true;
      path.pop();
    }
    return false;
  }
  for(let depth=Math.max(p.dist[perm],o.dist[ori]);depth<=11;depth++)
    if(search(perm,ori,depth,-1)) return path.flatMap(move=>{
      const f=FACES[Math.floor(move/3)];
      return move%3===1?[f,f]:[f+(move%3===2?"'":"")];
    });
  throw Error('没有找到解法，请重新核对角块。');
}
