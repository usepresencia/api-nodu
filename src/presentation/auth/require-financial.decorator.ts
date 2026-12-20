/**
 * Exigência de acesso ao financeiro para acessar a rota.
 *
 * @module require-financial.decorator
 * @author presencia.com.br
 */
import { type CustomDecorator, SetMetadata } from '@nestjs/common';

/** Chave de metadado da exigência de financeiro. */
export const REQUIRED_FINANCIAL_KEY = 'requiredFinancial';

/** Exige que a pessoa veja contrato, cobrança e valores. */
export const RequireFinancial = (): CustomDecorator<string> =>
    SetMetadata(REQUIRED_FINANCIAL_KEY, true);
