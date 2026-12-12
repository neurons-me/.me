/** Public semantic view. History and private diagnostics are not data values. */
import type {MEKernelLike, SemanticPath} from './types.ts';
import {normalizeSelectorPath, cloneValue} from './utils.ts';
import {unavailablePublicDeclaration} from './declaration-visibility.ts';
const owns=(o:object,k:string)=>Object.prototype.hasOwnProperty.call(o,k);
function unavailable(self:MEKernelLike,path:SemanticPath):boolean {
 const p=path.join('.');
 for(const scope of self.protectedScopeKeys)if(scope===''||p===scope||p.startsWith(scope+'.'))return true;
 return unavailablePublicDeclaration(self,path)||!!(self as any).isStealthBlocked?.(path,null);
}
function put(o:any,k:string,v:any){Object.defineProperty(o,k,{value:v,writable:true,configurable:true,enumerable:true});}
function filtered(self:MEKernelLike,value:any,path:SemanticPath):any {
 if(unavailable(self,path))return undefined;
 if(value===null||typeof value!=='object')return cloneValue(value);
 const out:any=Array.isArray(value)?[]:{};
 for(const k of Object.keys(value)){
  const next=[...path,k];if(unavailable(self,next))continue;
  const v=filtered(self,value[k],next);if(v!==undefined)put(out,k,v);
 }
 return out;
}
/** Always the public caller, even when invoked through an owner handle. */
export function projectPublic(self:MEKernelLike,input:string=''):any {
 const previous=(self as any)._currentCallerScope;(self as any)._currentCallerScope=null;
 try {
  const path=normalizeSelectorPath(String(input).split('.').filter(Boolean)),prefix=path.join('.');
  if(unavailable(self,path))return undefined;
  const exact=self.readPath(path);
  if(exact!==undefined)return filtered(self,exact,path);
  const out:any={};let found=false;
  for(const k of Object.keys(self.index)) {
   if(prefix&& !k.startsWith(prefix+'.'))continue;
   const parts=k.split('.').filter(Boolean);if(parts.length<=path.length||unavailable(self,parts))continue;
   const value=filtered(self,self.readPath(parts),parts);if(value===undefined)continue;
   const tail=parts.slice(path.length);let cursor=out;
   for(let i=0;i<tail.length-1;i++){
    if(!owns(cursor,tail[i])||cursor[tail[i]]===null||typeof cursor[tail[i]]!=='object')put(cursor,tail[i],{});
    cursor=cursor[tail[i]];
   }
   put(cursor,tail[tail.length-1],value);found=true;
  }
  return found?out:undefined;
 } finally {(self as any)._currentCallerScope=previous;}
}
