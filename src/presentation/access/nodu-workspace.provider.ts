/**
 * Provider do workspace da agência no login central, lido do ambiente.
 *
 * @module nodu-workspace.provider
 * @author presencia.com.br
 */
import { NODU_WORKSPACE } from '@/application/access/nodu-product.js';
import type { Env } from '@/config/env.schema.js';
import type { Provider } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

/** `NODU_WORKSPACE` a partir de `NODU_WORKSPACE_ID`. */
export const noduWorkspaceProvider: Provider = {
    provide: NODU_WORKSPACE,
    useFactory: (config: ConfigService<Env, true>): string =>
        config.get<Env['NODU_WORKSPACE_ID']>('NODU_WORKSPACE_ID'),
    inject: [ConfigService],
};
