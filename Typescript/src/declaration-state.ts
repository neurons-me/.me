/** Formula declarations are separate from disclosed value facts. No session key is persisted. */
import type { MEKernelLike, SemanticPath, MEIteratorRule, KernelMemory } from './types.ts';
import { refreshPublicMemberFormulas } from './aggregate.ts';
import { asciiToBytes, deriveBlobV4Keys, encryptBlobV4WithDerivedKeys, decryptBlobV4WithDerivedKeys } from './crypto.ts';
import { extractExpressionRefs, extractAggregateRefs, refCandidatePaths, resolveRefPath, registerDerivation, unregisterDerivation, computeDerivation, setIteratorRule, snapshotDerivationRefVersions } from './derivation.ts';
import { pointerReadTrajectory, compareLWW } from './core-index.ts';
import { normalizeSelectorPath, substituteIteratorInPath, substituteIteratorInExpression } from './utils.ts';
import { collectIteratorIndices } from './core-read.ts';
import { commitMemoryOnly, projectFormulaValue } from './core-write.ts';
import { aggregateKey, noteIndexChange, flushAggregateChanges } from './aggregate-index.ts';
export const DECLARATION_OPERATOR = '=declare';
type Formula = {
    version: 1;
    kind: 'formula';
    target: SemanticPath;
    evalScope: SemanticPath;
    expression: string;
};
type Template = {
    version: 1;
    kind: 'iterator';
    rule: MEIteratorRule;
};
type Literal={version:1;kind:'literal';target:SemanticPath};
type Source = Formula | Template | Literal;
type Header = {
    format: 'this.me/declaration/v1';
    kind: Source['kind'];
    rootId: string;
    pattern: Array<string | null>;
};
type Sealed = Header & {
    ciphertext: string;
};
export type DeclarationStatus = {
    status: 'blocked' | 'pending' | 'ready' | 'historical';
    reason?: string;
    private: boolean;
};
const under = (p: string, k: string) => k === '' || p === k || p.startsWith(k + '.');
const key = (p: SemanticPath) => p.join('.');
function isProtected(self: MEKernelLike, path: string): boolean {
    return [...self.protectedScopeKeys, ...Object.keys(self.localSecrets)].some(k => under(path, k));
}
export function formulaNeedsOwner(self: MEKernelLike, target: SemanticPath, scope: SemanticPath, expression: string): boolean {
    const paths = [key(target)];
    for (const ref of extractExpressionRefs(expression))
        for (const p of refCandidatePaths(ref, scope))
            paths.push(p, ...pointerReadTrajectory(self, p.split('.')));
    for (const a of extractAggregateRefs(expression))
        paths.push(key(a.collection));
    return paths.some(p => isProtected(self, p));
}
function templatePattern(rule: MEIteratorRule): Array<string | null> {
    const p = normalizeSelectorPath(rule.targetPath.map(x => x.replace(/\[i\]/g, '[__ME_ITERATOR__]')));
    return [...p.map(x => x === '__ME_ITERATOR__' ? null : x), rule.name];
}
function sourcePattern(source: Source): Array<string | null> { return source.kind === 'iterator' ? templatePattern(source.rule) : [...source.target]; }
function keys(self: MEKernelLike, header: Header, path: SemanticPath) {
    if (!self.identityRootUnwrapped || self.identityRootId !== header.rootId)
        throw new Error('DECLARATION_IDENTITY_LOCKED');
    const context = JSON.stringify(header);
    return deriveBlobV4Keys([asciiToBytes('this.me/declaration/v1'), asciiToBytes(header.rootId), asciiToBytes(header.kind), asciiToBytes(JSON.stringify(path)), asciiToBytes(context)], 'value', ['$declaration', ...path], self.identityRootUnwrapped);
}
function wipe(k: {
    encKey: Uint8Array;
    macKey: Uint8Array;
    pathContext: Uint8Array;
}) { k.encKey.fill(0); k.macKey.fill(0); k.pathContext.fill(0); }
function persist(self: MEKernelLike, path: SemanticPath, source: Source, privateSource: boolean): void {
    let stored: any = source;
    if (privateSource) {
        if (!self.identityRootUnwrapped || !self.identityRootId)
            throw new Error('DECLARATION_IDENTITY_REQUIRED');
        const header: Header = { format: 'this.me/declaration/v1', kind: source.kind, rootId: self.identityRootId, pattern: sourcePattern(source) };
        const k = keys(self, header, path);
        try {
            stored = { ...header, ciphertext: encryptBlobV4WithDerivedKeys(source, k) };
        }
        finally {
            wipe(k);
        }
    }
    commitMemoryOnly(self, path, DECLARATION_OPERATOR, privateSource ? '***' : null, stored);
}
export function requireFormulaIdentity(self: MEKernelLike, target: SemanticPath, evalScope: SemanticPath, expression: string): boolean {
    const privateSource = formulaNeedsOwner(self, target, evalScope, expression);
    if (privateSource && (!self.identityRootUnwrapped || !self.identityRootId))
        throw new Error('DECLARATION_IDENTITY_REQUIRED');
    return privateSource;
}
export function persistFormula(self: MEKernelLike, target: SemanticPath, evalScope: SemanticPath, expression: string): boolean {
    const privateSource = requireFormulaIdentity(self, target, evalScope, expression);
    persist(self, target, { version: 1, kind: 'formula', target: [...target], evalScope: [...evalScope], expression }, privateSource);
    return privateSource;
}
export function persistLiteral(self:MEKernelLike,target:SemanticPath):void {
 persist(self,target,{version:1,kind:'literal',target:[...target]},false);
 self.declarationStatus[target.join('.') ]={status:'ready',private:false};
 delete self.historicalValues[target.join('.')];
}
export function persistTemplate(self: MEKernelLike, rule: MEIteratorRule): void {
    persist(self, rule.prefix, { version: 1, kind: 'iterator', rule }, formulaNeedsOwner(self, rule.prefix, rule.prefix, rule.expr));
}
function validSource(s: any): s is Source {
    const path = (x: any) => Array.isArray(x) && x.every(p => typeof p === 'string');
    return s?.version === 1 && (s.kind === 'literal' ? path(s.target) : s.kind === 'formula' ? path(s.target) && path(s.evalScope) && typeof s.expression === 'string' :
        s.kind === 'iterator' && path(s.rule?.targetPath) && path(s.rule?.prefix) && typeof s.rule?.name === 'string' && typeof s.rule?.expr === 'string');
}
function sourceMatchesPath(s: Source, path: string): boolean {
    return key(s.kind === 'iterator' ? s.rule.prefix : s.target) === path;
}
function decode(self: MEKernelLike, m: KernelMemory): {
    source?: Source;
    sealed?: Sealed;
    reason?: string;
} {
    const v: any = m.value;
    if (v?.format === 'this.me/declaration/v1') {
        if (!Array.isArray(v.pattern) || !v.pattern.every((x: any) => x === null || typeof x === 'string') || !['formula', 'iterator'].includes(v.kind) || typeof v.rootId !== 'string' || typeof v.ciphertext !== 'string')
            return { reason: 'invalid-declaration' };
        const header: Header = { format: v.format, kind: v.kind, rootId: v.rootId, pattern: v.pattern };
        if (!self.identityRootUnwrapped)
            return { sealed: v, reason: 'identity-root-locked' };
        if (self.identityRootId !== v.rootId)
            return { sealed: v, reason: 'identity-root-mismatch' };
        try {
            const k = keys(self, header, m.path.split('.').filter(Boolean));
            try {
                const s = decryptBlobV4WithDerivedKeys(v.ciphertext, k);
                if (s === undefined || s === null)
                    return { sealed: v, reason: 'declaration-authentication-failed' };
                if (!validSource(s) || !sourceMatchesPath(s, m.path) || s.kind !== v.kind || JSON.stringify(sourcePattern(s)) !== JSON.stringify(v.pattern))
                    return { sealed: v, reason: 'invalid-declaration' };
                return { sealed: v, source: s };
            }
            finally {
                wipe(k);
            }
        }
        catch {
            return { sealed: v, reason: 'declaration-authentication-failed' };
        }
    }
    return validSource(v) && sourceMatchesPath(v, m.path) ? { source: v } : { reason: 'invalid-declaration' };
}
function clearValue(self: MEKernelLike, path: string): void {
    if (isProtected(self, path)) delete self.index[path];
    else self.index[path] = undefined;
    delete self.declarationValues[path];
    noteIndexChange(self, path);
}
/** Rebuild definition/subscription state and its view caches, never mint replay events. */
export function restoreDeclarations(self: MEKernelLike): void {
    reconstructDeclarations(self);
}
/** A supplied scope key resumes blocked definitions without refreshing unrelated public views. */
export function resumeDeclarations(self: MEKernelLike): void {
    const affected = new Set(Object.keys(self.declarationStatus).filter(p => self.declarationStatus[p].status !== 'ready'));
    if (!affected.size && !self.declarationBarriers.length)
        return;
    reconstructDeclarations(self, affected);
}
function includeDependents(self: MEKernelLike, affected: Set<string>): void {
    for (const p of affected) {
        for (const next of self.refSubscribers[p] ?? []) affected.add(next);
        if (isProtected(self, p)) continue;
        // A public derived value can also feed a collection subscription.
        for (let dot = p.indexOf('.'); dot !== -1; dot = p.indexOf('.', dot + 1))
            for (const next of self.refSubscribers[aggregateKey(p.slice(0, dot))] ?? []) affected.add(next);
    }
}
function reconstructDeclarations(self: MEKernelLike, affected?: Set<string>): void {
    const desired = new Map<string, {
        source?: Formula;
        private: boolean;
        reason?: string;
    }>();
    const literals=new Set<string>();
    const legacyResults=new Map<string,KernelMemory>();
    self.declarationValues={}; self.historicalValues={};
    const templates = new Map<string, {
        path: string;
        source?: Template;
        sealed?: Sealed;
        reason?: string;
    }>();
    for (const m of self._memories.slice().sort(compareLWW)) {
        if(m.operator==='=')legacyResults.set(m.path,m);
        else if(![DECLARATION_OPERATOR,'+','_','~'].includes(m.operator??''))legacyResults.delete(m.path);
        if (m.operator === '-') {
            for(const p of legacyResults.keys())if(under(p,m.path))legacyResults.delete(p);
            for(const p of literals)if(under(p,m.path))literals.delete(p);
            for (const p of desired.keys())
                if (under(p, m.path))
                    desired.delete(p);
            for (const [p, t] of templates)
                if (under(t.path, m.path))
                    templates.delete(p);
        }
        if (m.operator !== DECLARATION_OPERATOR)
            continue;
        const d = decode(self, m);
        if(d.source?.kind==='literal'){desired.delete(m.path);literals.add(m.path);continue;}
        literals.delete(m.path);
        if (d.source?.kind === 'iterator' || d.sealed?.kind === 'iterator')
            templates.set(JSON.stringify(d.source ? sourcePattern(d.source) : d.sealed?.pattern), { path: m.path, source: d.source?.kind === 'iterator' ? d.source : undefined, sealed: d.sealed, reason: d.reason });
        else
            desired.set(m.path, { source: d.source?.kind === 'formula' ? d.source : undefined, private: !!d.sealed, reason: d.reason });
    }
    self.declarationStatus = {};
    self.declarationBarriers = [];
    self.iteratorRules = {};
    for (const [p, t] of templates) {
        if (t.source) {
            const r = t.source.rule;
            setIteratorRule(self, `${r.targetPath.join('.')}::${r.name}`, r);
            // A child may have arrived while the template was locked. The
            // existing template declares its view; restoration authors no
            // additional mutation just to instantiate that view.
            for (const index of collectIteratorIndices(self, r.targetPath)) {
                const scope = normalizeSelectorPath(substituteIteratorInPath(r.targetPath, index));
                const target = [...scope, r.name];
                const p = key(target);
                if (!desired.has(p)) {
                    desired.set(p, {source: {version: 1, kind: 'formula', target,
                        evalScope: scope, expression: substituteIteratorInExpression(r.expr, index)}, private: !!t.sealed});
                    affected?.add(p);
                }
            }
        }
        else if (t.sealed)
            self.declarationBarriers.push({ pattern: t.sealed.pattern, reason: t.reason ?? 'declaration-blocked' });
    }
    for (const p of Object.keys(self.derivations))
        if (!desired.get(p)?.source)
            unregisterDerivation(self, p);
    for (const [p, d] of desired) {
        if (!d.source) {
            self.declarationStatus[p] = { status: 'blocked', private: d.private, reason: d.reason };
            clearValue(self, p);
            continue;
        }
        const old = self.derivations[p], s = d.source;
        if (old?.expression !== s.expression || JSON.stringify(old.evalScope) !== JSON.stringify(s.evalScope))
            registerDerivation(self, s.target, s.evalScope, s.expression);
        self.derivations[p].privateDeclaration = d.private;
        self.declarationStatus[p] = { status: 'ready', private: d.private };
    }
    for (const b of self.declarationBarriers)
        for (const p of Object.keys(self.index))
            if (!desired.get(p)?.source && b.pattern.length === p.split('.').length && b.pattern.every((x, i) => x === null || x === p.split('.')[i]))
                clearValue(self, p);
    if (affected) includeDependents(self, affected);
    for(const [p,m] of legacyResults)if(!desired.has(p)&&!literals.has(p)){
      self.declarationStatus[p]={status:'historical',private:false,reason:'definition-unavailable'};
      self.historicalValues[p]=m.value;clearValue(self,p);
    }
    const active: string[] = [], done = new Set<string>();
    const refresh = (p: string) => {
        if (done.has(p) || !self.derivations[p])
            return;
        const cycleAt = active.indexOf(p);
        if (cycleAt >= 0) {
            for (const c of active.slice(cycleAt)) {
                const d = self.derivations[c];
                d.unresolved = { reason: 'cycle', cycle: active.slice(cycleAt).sort() };
                d.lastValue = undefined;
                projectFormulaValue(self, c.split('.'), undefined);
                done.add(c);
            }
            return;
        }
        active.push(p);
        const d = self.derivations[p];
        for (const r of d.refs) {
            // Refresh relative resolution first. An unused root fallback is
            // not a dependency and must never create a false cycle.
            if (r.candidates[0]) refresh(r.candidates[0]);
            const selected = resolveRefPath(self, r.label, d.evalScope);
            if (selected) {
                refresh(selected);
                for (const k of pointerReadTrajectory(self, selected.split('.'))) refresh(k);
            }
        }
        for (const a of d.aggregates ?? [])
            refreshPublicMemberFormulas(self, key(a.collection), p, refresh);
        active.pop();
        if (done.has(p))
            return;
        const result = computeDerivation(self, d, p);
        d.unresolved = result.unresolved;
        d.lastValue = result.value;
        projectFormulaValue(self, p.split('.'), result.value);
        flushAggregateChanges(self);
        snapshotDerivationRefVersions(self, p);
        self.staleDerivations.delete(p);
        if (d.privateDeclaration && result.unresolved)
            self.declarationStatus[p] = { status: 'pending', private: true, reason: 'inputs-unavailable' };
        done.add(p);
    };
    for (const p of desired.keys())
        if (!affected || affected.has(p))
            refresh(p);
}


export {blockedDeclaration,unavailablePublicDeclaration} from "./declaration-visibility.ts";
