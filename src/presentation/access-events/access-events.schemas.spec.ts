/**
 * Regras e operações de perfis e autenticação.
 * @module access-events.schemas.spec
 * @author presencia.com.br
 */
import { WS } from '@test/support/workspaces.js';
import { accessEventSchema } from './access-events.schemas.js';
/** Compatibilidade de eventos legados sem depender de Firebase. */
describe('accessEventSchema', () => {
    it('descarta firebaseUid legado mesmo com valor inválido', () => {
        const event = accessEventSchema.parse({
            id: '11111111-1111-4111-8111-111111111111',
            type: 'access.granted',
            occurredAt: '2026-12-17T12:00:00Z',
            productId: 'nodu',
            workspaceId: WS,
            firebaseUid: { invalid: true },
        });
        expect(event).not.toHaveProperty('firebaseUid');
    });
});
