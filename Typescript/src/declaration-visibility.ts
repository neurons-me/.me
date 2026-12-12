/** Read-side declaration availability; no crypto, persistence or runtime dependency. */
import type {MEKernelLike,SemanticPath} from './types.ts';
import type {DeclarationStatus} from './declaration-state.ts';
export function blockedDeclaration(self: MEKernelLike, path: SemanticPath): DeclarationStatus | undefined {
    const direct = self.declarationStatus?.[path.join('.')];
    if (direct)
        return direct.status === 'ready' ? undefined : direct;
    for (const b of (self.declarationBarriers??[]))
        if (b.pattern.length === path.length && b.pattern.every((x, i) => x === null || x === path[i]))
            return { status: 'blocked', private: true, reason: b.reason };
    return undefined;
}

export function unavailablePublicDeclaration(self:MEKernelLike,path:SemanticPath):boolean {
 const p=path.join('.'),d=self.derivations?.[p];
 return !!blockedDeclaration(self,path)||!!(d?.privateDeclaration&&self.recomputeMode==='lazy'&&(self.staleDerivations.has(p)||self.isDerivationVersionStale(p)));
}
