/**
 * Guard global que aplica as exigências de painel e de financeiro das rotas.
 *
 * @module panel-access.guard
 * @author presencia.com.br
 */
import { canSeeFinancial, meetsLevel, panelLevel } from '@/domain/access/access.policy.js';
import { ErrorCode } from '@/domain/errors/error-codes.js';
import type { Profile } from '@/domain/profiles/profile.entity.js';
import type { AuthenticatedRequest } from '@/infrastructure/auth/auth-request.types.js';
import { REQUIRED_FINANCIAL_KEY } from '@/infrastructure/auth/require-financial.decorator.js';
import {
    type PanelRequirement,
    REQUIRED_PANEL_KEY,
} from '@/infrastructure/auth/require-panel.decorator.js';
import { CodedHttpException } from '@/presentation/errors/exception-classifier.js';
import { type CanActivate, type ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';

const DENIED = 'Você não tem acesso a esta funcionalidade.';

/** Nega com 403 quem não tem o nível no painel ou o acesso ao financeiro exigidos. */
@Injectable()
export class PanelAccessGuard implements CanActivate {
    constructor(private readonly reflector: Reflector) {}

    canActivate(context: ExecutionContext): boolean {
        const targets = [context.getHandler(), context.getClass()];
        const panel = this.reflector.getAllAndOverride<PanelRequirement | undefined>(
            REQUIRED_PANEL_KEY,
            targets,
        );
        const financial = this.reflector.getAllAndOverride<boolean | undefined>(
            REQUIRED_FINANCIAL_KEY,
            targets,
        );
        if (!panel && !financial) return true;

        const profile = context.switchToHttp().getRequest<AuthenticatedRequest>().profile;
        if (panel && !this.hasPanel(profile, panel)) {
            throw new CodedHttpException(403, ErrorCode.PANEL_FORBIDDEN, DENIED);
        }
        if (financial && !(profile && canSeeFinancial(profile.roles, profile.hiddenScreens))) {
            throw new CodedHttpException(403, ErrorCode.FINANCIAL_FORBIDDEN, DENIED);
        }
        return true;
    }

    private hasPanel(profile: Profile | undefined, required: PanelRequirement): boolean {
        if (!profile) return false;
        const level = panelLevel(profile.roles, required.panel, profile.hiddenScreens);
        return meetsLevel(level, required.level);
    }
}
