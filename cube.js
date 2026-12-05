// Slot order matches the Blender corner pivots. Front is +Z, up is +Y.
export const CORNERS = [
  [-1,-1,1], [1,-1,1], [-1,1,1], [1,1,1],
  [-1,-1,-1], [1,-1,-1], [-1,1,-1], [1,1,-1]
];
export const solvedState = () => ({pieces:[0,1,2,3,4,5,6,7], twists:Array(8).fill(0)});
export const emptyState = () => ({pieces:Array(8).fill(-1), twists:Array(8).fill(-1)});
export const copyState = s => ({pieces:[...s.pieces], twists:[...s.twists]});
const dot = (a,b) => a.reduce((sum,n,i) => sum+n*b[i],0);
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
export const transpose = m => [m[0],m[3],m[6],m[1],m[4],m[7],m[2],m[5],m[8]];
export function transform(m,v) {
  return [0,3,6].map(i => m[i]*v[0]+m[i+1]*v[1]+m[i+2]*v[2]);
}
export function multiply(a,b) {
  const columns=transpose(b);
  return [0,3,6].flatMap(i => [0,3,6].map(j => a[i]*columns[j]+a[i+1]*columns[j+1]+a[i+2]*columns[j+2]));
}
function frame([x,y,z]) {
  const up=[0,y,0], side=[x,0,0], depth=[0,0,z];
  return x*y*z<0 ? [up,side,depth] : [up,depth,side];
}
const frames=CORNERS.map(frame);
const bases=CORNERS.map((_,piece) => CORNERS.map((__,slot) => [0,1,2].map(twist => {
  const columns=[0,1,2].map(i => frames[slot][(i+twist)%3]).flat();
  return multiply(transpose(columns),frames[piece].flat());
})));
export const basisFor = (piece,slot,twist) => bases[piece][slot][twist];
export function slotFor(piece,matrix) {
  const [x,y,z]=transform(matrix,CORNERS[piece]);
  return Number(x>0)+2*Number(y>0)+4*Number(z<0);
}
export function twistFor(piece,slot,matrix) {
  const up=transform(matrix,frames[piece][0]);
  return frames[slot].findIndex(v=>dot(v,up)===1);
}
export function validate(state) {
  if (!state || !Array.isArray(state.pieces) || !Array.isArray(state.twists) ||
      state.pieces.length!==8 || state.twists.length!==8) return '请录入全部八个角块。';
  if (state.pieces.some(p=>!Number.isInteger(p)||p<0||p>7) ||
      state.twists.some(t=>!Number.isInteger(t)||t<0||t>2)) return '请为每个位置选择角块和朝向。';
  if (new Set(state.pieces).size!==8) return '同一个角块只能出现一次。';
  if (state.twists.reduce((a,b)=>a+b,0)%3) return '这个朝向组合无法通过正常转动得到，请核对角块朝向。';
  return '';
}
const axes={R:[1,0,0],L:[-1,0,0],U:[0,1,0],D:[0,-1,0],F:[0,0,1],B:[0,0,-1]};
function turnMap(axis) {
  // Rodrigues' formula for a clockwise quarter-turn around the outward normal.
  const columns=[[1,0,0],[0,1,0],[0,0,1]].map(v=>{
    const tangent=cross(axis,v);
    return axis.map((n,i)=>n*dot(axis,v)-tangent[i]);
  });
  const rot=transpose(columns.flat());
  return CORNERS.map((v,slot)=>{
    if(dot(axis,v)<0) return [slot,0];
    const dest=slotFor(slot,rot);
    return [dest,twistFor(slot,dest,rot)];
  });
}
const transfers=Object.fromEntries(Object.entries(axes).map(([face,axis])=>[face,turnMap(axis)]));
export function applyMove(state,token) {
  const map=transfers[token[0]];
  if (!map || !/^[RLUDFB]('|2)?$/.test(token)) throw Error('无效转动');
  const count=token.endsWith("'")?3:token.endsWith('2')?2:1;
  let next=state;
  for(let n=0;n<count;n++) {
    const moved=emptyState();
    map.forEach(([dest,delta],src)=>{
      moved.pieces[dest]=next.pieces[src];
      moved.twists[dest]=next.pieces[src]<0?-1:(next.twists[src]+delta)%3;
    });
    next=moved;
  }
  return next;
}
export const inverseMove = t => t.endsWith('2')?t:t.length>1?t[0]:t+"'";
export function isSolved(s) {
  if (validate(s)) return false;
  const target=basisFor(s.pieces[0],0,s.twists[0]);
  return s.pieces.every((p,i)=>basisFor(p,i,s.twists[i]).every((v,j)=>v===target[j]));
}
export function scrambleMoves(count=12) {
  const faces=Object.keys(axes), moves=[];
  while(moves.length<count) {
    const f=faces[Math.floor(Math.random()*faces.length)];
    if(moves.length && moves.at(-1)[0]===f) continue;
    moves.push(f+(Math.random()<.5?"'":""));
  }
  return moves;
}
