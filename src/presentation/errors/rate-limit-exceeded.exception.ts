/**
 * Exceção do limite de tentativas, com os segundos até a janela abrir.
 *
 * @module rate-limit-exceeded.exception
 * @author presencia.com.br
 */
import { HttpException, HttpStatus } from '@nestjs/common';

/** Pedido recusado por excesso de tentativas: 429, classificado como `TOO_MANY_REQUESTS`. */
export class RateLimitExceededException extends HttpException {
    constructor(readonly retryAfterSeconds: number) {
        super('Too Many Requests', HttpStatus.TOO_MANY_REQUESTS);
    }
}
