import {solve} from './solver.js';
import {advance,visuallySolved} from './puzzle.js';
self.onmessage=({data:{state,blank}})=>{
  try {
    const moves=visuallySolved(state,blank)?[]:solve(state);
    let pose=state;
    const end=moves.findIndex(m=>{pose=advance(pose,m);return visuallySolved(pose,blank);});
    self.postMessage({moves:end<0?moves:moves.slice(0,end+1)});
  } catch(error) {self.postMessage({error:error.message});}
};
