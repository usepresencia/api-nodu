/**
 * Testes do registro das chaves de configuração.
 *
 * @module setting-key.spec
 * @author presencia.com.br
 */
import { parseSettingKey, SETTINGS } from '@/domain/settings/setting-key.js';

describe('SETTINGS.brand', () => {
    it('recusa agência com 1 ou 61 caracteres e contato com 61', () => {
        const { schema } = SETTINGS.brand;
        expect(schema.safeParse({ agency: 'A', contact: '' }).success).toBe(false);
        expect(schema.safeParse({ agency: 'A'.repeat(61), contact: '' }).success).toBe(false);
        expect(schema.safeParse({ agency: 'Ab', contact: 'c'.repeat(61) }).success).toBe(false);
        expect(schema.safeParse({ agency: 'Ab', contact: 'c'.repeat(60) }).success).toBe(true);
    });

    it('apara os espaços antes de conferir o tamanho', () => {
        const { schema } = SETTINGS.brand;
        expect(schema.safeParse({ agency: '   ', contact: '' }).success).toBe(false);
        expect(schema.safeParse({ agency: ' A ', contact: '' }).success).toBe(false);
        expect(schema.parse({ agency: '  Aurora  ', contact: ' Ana ' })).toEqual({
            agency: 'Aurora',
            contact: 'Ana',
        });
    });

    it('usa o nome do workspace como padrão', () => {
        expect(SETTINGS.brand.defaultValue({ workspaceName: 'Clínica Aurora' })).toEqual({
            agency: 'Clínica Aurora',
            contact: '',
        });
    });
});

describe('SETTINGS.business_hours', () => {
    const { schema } = SETTINGS.business_hours;

    it('aceita expediente válido', () => {
        expect(schema.safeParse({ start: '08:00', end: '18:00' }).success).toBe(true);
    });

    it('recusa fim antes do início', () => {
        expect(schema.safeParse({ start: '18:00', end: '08:00' }).success).toBe(false);
    });

    it('recusa hora sem zero à esquerda e 24:00', () => {
        expect(schema.safeParse({ start: '8:00', end: '18:00' }).success).toBe(false);
        expect(schema.safeParse({ start: '08:00', end: '24:00' }).success).toBe(false);
    });
});

describe('SETTINGS.publication_checklist', () => {
    it('traz os 7 itens padrão do legado, na ordem', () => {
        expect(SETTINGS.publication_checklist.defaultValue({ workspaceName: 'X' })).toEqual([
            { id: 'dominio', name: 'Domínio apontado e site no ar' },
            { id: 'ssl', name: 'SSL ativo (cadeado)' },
            { id: 'whatsapp', name: 'WhatsApp visível no topo' },
            { id: 'servicos', name: 'Serviços e endereço visíveis' },
            { id: 'formulario', name: 'Formulário testado e chegando' },
            { id: 'pixel', name: 'Pixel e analytics instalados (Performance confere)' },
            { id: 'velocidade', name: 'Abre rápido no celular' },
        ]);
    });

    it('recusa código repetido e código com mais de 40 caracteres', () => {
        const { schema } = SETTINGS.publication_checklist;
        expect(
            schema.safeParse([
                { id: 'ssl', name: 'SSL ativo' },
                { id: 'ssl', name: 'Cadeado' },
            ]).success,
        ).toBe(false);
        expect(schema.safeParse([{ id: 'a'.repeat(41), name: 'Nome' }]).success).toBe(false);
        expect(schema.safeParse([{ id: 'a'.repeat(40), name: 'Nome' }]).success).toBe(true);
    });
});

describe('SETTINGS', () => {
    it('só o owner escreve', () => {
        for (const entry of Object.values(SETTINGS)) {
            expect(entry.writers).toEqual(['owner']);
        }
    });
});

describe('parseSettingKey', () => {
    it('reconhece chaves registradas e recusa as demais', () => {
        expect(parseSettingKey('brand')).toBe('brand');
        expect(parseSettingKey('meta_semana')).toBeNull();
    });
});
