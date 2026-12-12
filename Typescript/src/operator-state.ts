/** Reconstruct operator declarations from current-format memory events. */
import type {MEKernelLike} from './types.ts';
import {compareLWW} from './core-index.ts';
export function restoreOperatorDeclarations(self: MEKernelLike): void {
  for(const memory of self._memories.slice().sort(compareLWW)) {
    if(memory.operator!=='+') continue;
    const definition=memory.expression;
    if(!Array.isArray(definition)||definition.length!==2||!definition.every(x=>typeof x==='string')||definition[0]==='+')continue;
    Object.defineProperty(self.operators,definition[0],{value:{kind:definition[1]},enumerable:true,writable:true,configurable:true});
  }
}
