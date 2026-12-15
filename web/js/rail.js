// Track ends are numbered clockwise from north. Each tile has exactly
// two ends, so following the live rail from the left has a unique result.
import { rng } from './util.js';

export const ENDS = [[1,3], [0,2], [0,1], [1,2], [2,3], [3,0]];
export const rotate = piece => piece < 2 ? 1 - piece : piece === 5 ? 2 : piece + 1;
const pieceFor = (a,b) => ENDS.findIndex(pair => pair.includes(a) && pair.includes(b));

export function makeTrack(seed, size) {
  const random = rng(seed);
  const start = Math.floor(random() * size);
  let row = start;
  const route = [], answer = Array(size * size).fill(-1);
  // Each column crosses at most once. Vertical legs connect the crossing
  // heights, giving a constructive solution even after shuffling.
  for (let x=0; x<size; x++) {
    const shift = x === 0 || random() < .72;
    const next = shift ? (row + 1 + Math.floor(random()*(size-1))) % size : row;
    const step = Math.sign(next-row);
    const vertical = step > 0 ? 2 : 0;
    let enter = 3;
    for (;;) {
      const index = row * size + x;
      route.push(index);
      answer[index] = pieceFor(enter, row === next ? 1 : vertical);
      if (row === next) break;
      enter = (vertical+2)%4;
      row += step;
    }
  }
  const pieces = answer.map((piece,i) => {
    if (piece === -1) return size > 3 && random() < .44 ? Math.floor(random()*6) : -1;
    const n = i === route[0] ? 1 : Math.floor(random() * (piece<2 ? 2 : 4));
    for (let j=0; j<n; j++) piece = rotate(piece);
    return piece;
  });
  // Always begin with a break in the first tile, including a corner
  // that would otherwise still connect to the left after one turn.
  const first = route[0];
  while (ENDS[pieces[first]].includes(3)) pieces[first] = rotate(pieces[first]);
  return {size,start,end:row,route,answer,pieces};
}

export function newBoard(seed, size) {
  return {seed, pieces:makeTrack(seed,size).pieces};
}

// On import, a bend must still be a bend and scenery must stay in place.
export function loadBoard(data, size) {
  if (!Number.isInteger(data?.seed) || data.seed<0 || data.seed>=2**32) return null;
  const board = newBoard(data.seed, size);
  if (!Array.isArray(data.pieces) || data.pieces.length!==size*size) return board;
  board.pieces = board.pieces.map((initial,i) => {
    const p=data.pieces[i];
    return initial>=0 && Number.isInteger(p) && ENDS[p] && (initial<2)===(p<2) ? p : initial;
  });
  return board;
}

export function trace(board) {
  const size = Math.sqrt(board.pieces.length);
  const {start,end} = makeTrack(board.seed,size);
  let cell=start*size, enter=3;
  const path=[];
  while (path.length < size*size) {
    const pair=ENDS[board.pieces[cell]];
    if (!pair?.includes(enter)) break;
    const exit=pair[0]===enter ? pair[1] : pair[0];
    path.push({cell,enter,exit});
    if (exit===1 && cell%size===size-1) return {path,connected:Math.floor(cell/size)===end};
    if (exit===3 && cell%size===0) break;
    cell += [-size,1,size,-1][exit];
    enter = (exit+2)%4;
  }
  return {path,connected:false};
}

export function turn(board,i) {
  if (!Number.isInteger(i) || !ENDS[board.pieces[i]]) return false;
  board.pieces[i]=rotate(board.pieces[i]);
  return true;
}

// One free hint aligns a tile on the guaranteed route. An alternative
// connection found by the player also wins.
export function align(board) {
  if (trace(board).connected) return null;
  const {route,answer}=makeTrack(board.seed, Math.sqrt(board.pieces.length));
  const i=route.find(k=>board.pieces[k]!==answer[k]);
  board.pieces[i]=answer[i];
  return i;
}
