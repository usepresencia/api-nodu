/**
 * Caso de uso: registrar o login de uma pessoa da equipe.
 *
 * @module record-login.service
 * @author presencia.com.br
 */
import { describeDevice, truncateIp } from '@/domain/access-log/access-environment.js';
import { CLOCK, type IClock } from '@/domain/clock.js';
import { describeError } from '@/domain/errors/describe-error.js';
import {
    ACCESS_LOG_REPOSITORY,
    type IAccessLogRepository,
} from '@/domain/repositories/access-log.repository.interface.js';
import { Inject, Injectable, Logger } from '@nestjs/common';

const WINDOW_MS = 30 * 60 * 1000;

/** Grava o login; logins iguais em 30 minutos contam uma vez e nenhuma falha chega ao chamador. */
@Injectable()
export class RecordLoginService {
    private readonly logger = new Logger(RecordLoginService.name);

    constructor(
        @Inject(ACCESS_LOG_REPOSITORY) private readonly accessLog: IAccessLogRepository,
        @Inject(CLOCK) private readonly clock: IClock,
    ) {}

    /** Registra o login (RN-036); qualquer erro só vai para o log, sem dados pessoais. */
    async execute(
        workspaceId: string,
        profileId: string,
        input: { ip?: string; userAgent?: string },
    ): Promise<void> {
        try {
            const since = new Date(this.clock.now().getTime() - WINDOW_MS);
            await this.accessLog.recordUnlessRecent(
                workspaceId,
                {
                    kind: 'login',
                    who: 'team',
                    profileId,
                    device: describeDevice(input.userAgent ?? ''),
                    ipPrefix: truncateIp(input.ip ?? ''),
                    city: null,
                    region: null,
                    country: null,
                },
                since,
            );
        } catch (error) {
            this.logger.error(`Falha ao registrar o login: ${describeError(error)}`);
        }
    }
}
