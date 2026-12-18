/**
 * Alteração auditada de uma linha travada na transação do chamador.
 *
 * @module commit-locked-change
 * @author presencia.com.br
 */
/** Executa decisão, escrita e auditoria com a linha travada; decisão nula preserva o estado. */
export async function commitLockedChange<T, C>(options: {
    lock: () => Promise<T | null>;
    notFound: () => Error;
    decide: (before: T) => Promise<C | null>;
    write: (before: T, changes: C) => Promise<T>;
    audit: (before: T, after: T) => Promise<void>;
}): Promise<T> {
    const before = await options.lock();
    if (!before) throw options.notFound();
    const changes = await options.decide(before);
    if (changes === null) return before;
    const after = await options.write(before, changes);
    await options.audit(before, after);
    return after;
}
