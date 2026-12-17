/**
 * Teste de integração do repositório de holiday com o PostgreSQL.
 *
 * @module holiday-repository.e2e-spec
 * @author presencia.com.br
 */

import { AppModule } from '@/app.module.js';
import type { CompanyHoliday } from '@/domain/holidays/company-holiday.js';
import {
    HOLIDAY_REPOSITORY,
    type IHolidayRepository,
} from '@/domain/repositories/holiday.repository.interface.js';
import { type IUnitOfWork, UNIT_OF_WORK } from '@/domain/repositories/unit-of-work.interface.js';
import { PrismaService } from '@/infrastructure/persistence/prisma.service.js';
import { Test, type TestingModule } from '@nestjs/testing';
import { OTHER_WS, WS } from '@test/support/workspaces.js';
import { randomUUID } from 'node:crypto';
import { resetDatabase } from './support/database.js';

const now = new Date('2026-12-17T12:00:00.000Z');

const holiday = (date: string, name: string): CompanyHoliday => ({
    id: randomUUID(),
    date,
    name,
    archivedAt: null,
    createdAt: now,
});

/** Comandos de uma migração depois do marcador, um por vez. */

describe('repositório de feriados', () => {
    let moduleRef: TestingModule;
    let prisma: PrismaService;
    let holidays: IHolidayRepository;
    let unitOfWork: IUnitOfWork;

    beforeAll(async () => {
        moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
        await moduleRef.init();
        prisma = moduleRef.get(PrismaService);
        holidays = moduleRef.get(HOLIDAY_REPOSITORY);
        unitOfWork = moduleRef.get(UNIT_OF_WORK);
    });

    beforeEach(async () => {
        await resetDatabase(prisma);
    });

    afterAll(async () => {
        await moduleRef.close();
    });

    describe('feriados', () => {
        it('recusa dois feriados ativos na mesma data e aceita um arquivado e um ativo', async () => {
            const archived = holiday('2026-12-24', 'Véspera');
            await holidays.insert(WS, archived);
            await expect(holidays.insert(WS, holiday('2026-12-24', 'Outro'))).rejects.toThrow(
                'Já existe um feriado nesta data.',
            );

            await holidays.update(WS, archived.id, { archivedAt: now });
            const active = holiday('2026-12-24', 'Véspera de Natal');
            await holidays.insert(WS, active);

            expect(await holidays.findByDate(WS, '2026-12-24')).toEqual(active);
            expect(
                await holidays.list(WS, { from: '2026-01-01', to: '2026-12-31', archived: true }),
            ).toEqual([{ ...archived, archivedAt: now }]);
        });

        it('lista por intervalo e arquivamento, em ordem de data, só na empresa', async () => {
            const dec = holiday('2026-12-24', 'Véspera');
            const jan = holiday('2026-01-20', 'São Sebastião');
            const next = holiday('2027-01-20', 'São Sebastião');
            for (const h of [dec, jan, next]) await holidays.insert(WS, h);
            await holidays.update(WS, dec.id, { name: 'Véspera de Natal' });

            expect(
                await holidays.list(WS, { from: '2026-01-01', to: '2026-12-31', archived: false }),
            ).toEqual([jan, { ...dec, name: 'Véspera de Natal' }]);
            expect(await holidays.findById(WS, jan.id)).toEqual(jan);
            expect(await holidays.findById(OTHER_WS, jan.id)).toBeNull();
            expect(await holidays.findByDate(OTHER_WS, '2026-01-20')).toBeNull();
            expect(
                await holidays.list(OTHER_WS, {
                    from: '2026-01-01',
                    to: '2027-12-31',
                    archived: false,
                }),
            ).toEqual([]);
        });

        it('lock trava o feriado até o fim da transação: outra gravação espera', async () => {
            const h = holiday('2026-01-20', 'São Sebastião');
            await holidays.insert(WS, h);
            const order: string[] = [];
            let locked!: () => void;
            const isLocked = new Promise<void>(resolve => (locked = resolve));
            const holder = unitOfWork.run(async repos => {
                expect(await repos.holidays.lock(WS, h.id)).toEqual(h);
                locked();
                await new Promise(resolve => setTimeout(resolve, 200));
                order.push('lock');
            });
            await isLocked;
            await prisma.holiday.update({ where: { id: h.id }, data: { name: 'Outro' } });
            order.push('update');
            await holder;
            expect(order).toEqual(['lock', 'update']);
            expect(await holidays.lock(OTHER_WS, h.id)).toBeNull();
        });

        it('não grava feriado de outra empresa', async () => {
            const h = holiday('2026-01-20', 'São Sebastião');
            await holidays.insert(WS, h);
            await expect(holidays.update(OTHER_WS, h.id, { name: 'Outro' })).rejects.toThrow(
                'O feriado não pertence à empresa informada.',
            );
            expect((await holidays.findById(WS, h.id))?.name).toBe('São Sebastião');
        });
    });
});
