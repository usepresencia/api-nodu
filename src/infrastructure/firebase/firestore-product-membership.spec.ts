/**
 * Testes dos membros do produto NODU com um Firestore falso.
 *
 * @module firestore-product-membership.spec
 * @author presencia.com.br
 */
import { FirestoreProductMembership } from '@/infrastructure/firebase/firestore-product-membership.js';
import { Logger } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { Firestore } from 'firebase-admin/firestore';

type FakeRef = {
    path: string;
    create: ReturnType<typeof vi.fn>;
    set: ReturnType<typeof vi.fn>;
    delete: ReturnType<typeof vi.fn>;
    collection: (name: string) => { doc: (id: string) => FakeRef };
};

function fakeFirestore() {
    const refs = new Map<string, FakeRef>();
    const ref = (path: string): FakeRef => {
        const existing = refs.get(path);
        if (existing) return existing;
        const created: FakeRef = {
            path,
            create: vi.fn().mockResolvedValue(undefined),
            set: vi.fn().mockResolvedValue(undefined),
            delete: vi.fn().mockResolvedValue(undefined),
            collection: name => ({ doc: id => ref(`${path}/${name}/${id}`) }),
        };
        refs.set(path, created);
        return created;
    };
    const db = { collection: (name: string) => ({ doc: (id: string) => ref(`${name}/${id}`) }) };
    return { db: db as unknown as Firestore, ref };
}

const config = {
    get: (key: string) => ({ NODU_WORKSPACE_ID: 'agencia', NODU_WORKSPACE_NAME: 'Presencia' })[key],
} as unknown as ConfigService<never, true>;

const WORKSPACE = 'workspaces/agencia';
const PRODUCT = `${WORKSPACE}/products/nodu`;

describe('FirestoreProductMembership', () => {
    let errors: ReturnType<typeof vi.spyOn>;

    beforeEach(() => {
        errors = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('cria o workspace da agência e o produto nodu no boot', async () => {
        const { db, ref } = fakeFirestore();
        await new FirestoreProductMembership(db, config).onApplicationBootstrap();
        expect(ref(WORKSPACE).create).toHaveBeenCalledWith(
            expect.objectContaining({ name: 'Presencia', status: 'active' }),
        );
        expect(ref(PRODUCT).create).toHaveBeenCalledWith(
            expect.objectContaining({ status: 'active' }),
        );
    });

    it('não sobrescreve o workspace que já existe', async () => {
        const { db, ref } = fakeFirestore();
        ref(WORKSPACE).create.mockRejectedValue(Object.assign(new Error('existe'), { code: 6 }));
        await new FirestoreProductMembership(db, config).onApplicationBootstrap();
        expect(ref(PRODUCT).create).toHaveBeenCalled();
        expect(errors).not.toHaveBeenCalled();
    });

    it('falha no boot fica no log, sem derrubar a API', async () => {
        const { db, ref } = fakeFirestore();
        ref(WORKSPACE).create.mockRejectedValue(new Error('sem rede'));
        await expect(
            new FirestoreProductMembership(db, config).onApplicationBootstrap(),
        ).resolves.toBeUndefined();
        expect(errors).toHaveBeenCalledOnce();
    });

    it('grava o membro com o uid e o papel', async () => {
        const { db, ref } = fakeFirestore();
        await new FirestoreProductMembership(db, config).sync('fb-1', 'strategy');
        expect(ref(`${PRODUCT}/members/fb-1`).set).toHaveBeenCalledWith(
            expect.objectContaining({ uid: 'fb-1', role: 'strategy' }),
            { merge: true },
        );
    });

    it('papel nulo tira a pessoa da lista de membros', async () => {
        const { db, ref } = fakeFirestore();
        await new FirestoreProductMembership(db, config).sync('fb-1', null);
        expect(ref(`${PRODUCT}/members/fb-1`).delete).toHaveBeenCalled();
    });

    it('falha ao gravar o membro fica no log, sem interromper o login', async () => {
        const { db, ref } = fakeFirestore();
        ref(`${PRODUCT}/members/fb-1`).set.mockRejectedValue(new Error('sem rede'));
        await expect(
            new FirestoreProductMembership(db, config).sync('fb-1', 'owner'),
        ).resolves.toBeUndefined();
        expect(errors).toHaveBeenCalledOnce();
    });
});
