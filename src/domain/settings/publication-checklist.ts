/**
 * Checklist de publicação: texto editável, um item por linha, com código estável.
 *
 * @module publication-checklist
 * @author presencia.com.br
 */
import { settingInvalid } from '@/domain/settings/settings.errors.js';

/** Item do checklist; o código nunca muda depois de criado. */
export type ChecklistItem = { id: string; name: string };

/** Tamanho máximo do código de um item. */
export const MAX_CODE_LENGTH = 40;

const toCode = (text: string): string =>
    text
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_|_$/g, '')
        .slice(0, MAX_CODE_LENGTH);

const parseLine = (line: string): ChecklistItem => {
    const [rawCode, name] = line.includes('|')
        ? line.split('|').map(part => part.trim())
        : [null, line];
    const id = toCode(rawCode || name);
    if (!name || !id) {
        throw settingInvalid(`Linha inválida: "${line}".`);
    }
    return { id, name };
};

/** Lê o texto "código | nome" (ou só o nome), uma linha por item. */
export function parseChecklist(text: string): ChecklistItem[] {
    const items: ChecklistItem[] = [];
    const seen = new Set<string>();
    const lines = text
        .split('\n')
        .map(line => line.trim())
        .filter(Boolean);
    for (const line of lines) {
        const item = parseLine(line);
        if (seen.has(item.id)) {
            throw settingInvalid(`Item repetido: "${item.name}".`);
        }
        seen.add(item.id);
        items.push(item);
    }
    if (items.length === 0) {
        throw settingInvalid('Deixe ao menos um item no checklist.');
    }
    return items;
}

/** Escreve os itens como texto "código | nome", uma linha por item. */
export const checklistAsText = (items: readonly ChecklistItem[]): string =>
    items.map(item => `${item.id} | ${item.name}`).join('\n');

/** Garante que nenhum item existente trocou de código. */
export function assertStableCodes(
    previous: readonly ChecklistItem[],
    next: readonly ChecklistItem[],
): void {
    const codesByName = new Map<string, Set<string>>();
    for (const item of next) {
        codesByName.set(item.name, (codesByName.get(item.name) ?? new Set()).add(item.id));
    }
    for (const item of previous) {
        const codes = codesByName.get(item.name);
        if (codes !== undefined && !codes.has(item.id)) {
            throw settingInvalid(`O código de "${item.name}" não pode mudar.`);
        }
    }
}
