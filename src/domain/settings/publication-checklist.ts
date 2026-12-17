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

/** Garante que nenhum item existente trocou de código: código que saiu não volta com o mesmo nome e código novo. */
export function assertStableCodes(
    previous: readonly ChecklistItem[],
    next: readonly ChecklistItem[],
): void {
    const previousCodes = new Set(previous.map(item => item.id));
    const nextCodes = new Set(next.map(item => item.id));
    const newNames = new Set(
        next.filter(item => !previousCodes.has(item.id)).map(item => item.name),
    );
    for (const item of previous) {
        if (!nextCodes.has(item.id) && newNames.has(item.name)) {
            throw settingInvalid(`O código de "${item.name}" não pode mudar.`);
        }
    }
}
