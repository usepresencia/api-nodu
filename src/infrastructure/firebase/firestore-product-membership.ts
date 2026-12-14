/**
 * Membros do produto NODU no Firestore, lidos pelo login central para a tela de produtos.
 *
 * @module firestore-product-membership
 * @author presencia.com.br
 */
import type { Env } from '@/config/env.schema.js';
import type { Role } from '@/domain/access/role.js';
import { describeError } from '@/domain/errors/describe-error.js';
import type { IProductMembership } from '@/domain/workspaces/product-membership.gateway.js';
import { FIRESTORE } from '@/infrastructure/firebase/firebase.tokens.js';
import { Inject, Injectable, Logger, type OnApplicationBootstrap } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
    type DocumentData,
    type DocumentReference,
    FieldValue,
    type Firestore,
} from 'firebase-admin/firestore';

/** Id do produto NODU nos documentos de `workspaces`. */
const NODU_PRODUCT = 'nodu';

const ALREADY_EXISTS = 6;

/**
 * Grava `workspaces/{empresa}`, `workspaces/{empresa}/products/nodu` e os membros em
 * `.../members/{uid}`. Falhas ficam no log e não interrompem o login.
 */
@Injectable()
export class FirestoreProductMembership implements IProductMembership, OnApplicationBootstrap {
    private readonly logger = new Logger(FirestoreProductMembership.name);
    private readonly workspaceId: string;
    private readonly workspaceName: string;

    constructor(
        @Inject(FIRESTORE) private readonly db: Firestore,
        config: ConfigService<Env, true>,
    ) {
        this.workspaceId = config.get('NODU_WORKSPACE_ID', { infer: true });
        this.workspaceName = config.get('NODU_WORKSPACE_NAME', { infer: true });
    }

    /** Garante o workspace da agência e o produto NODU nele. */
    async onApplicationBootstrap(): Promise<void> {
        const now = FieldValue.serverTimestamp();
        try {
            await this.createIfAbsent(this.workspace(), {
                name: this.workspaceName,
                status: 'active',
                createdAt: now,
            });
            await this.createIfAbsent(this.product(), { status: 'active', createdAt: now });
        } catch (error) {
            this.logger.error(`Falha ao registrar o workspace da NODU: ${describeError(error)}`);
        }
    }

    async sync(firebaseUid: string, role: Role | null): Promise<void> {
        const ref = this.product().collection('members').doc(firebaseUid);
        try {
            if (role === null) {
                await ref.delete();
                return;
            }
            const now = FieldValue.serverTimestamp();
            await ref.set({ uid: firebaseUid, role, updatedAt: now }, { merge: true });
        } catch (error) {
            this.logger.error(`Falha ao gravar o membro da NODU: ${describeError(error)}`);
        }
    }

    private workspace() {
        return this.db.collection('workspaces').doc(this.workspaceId);
    }

    private product() {
        return this.workspace().collection('products').doc(NODU_PRODUCT);
    }

    private async createIfAbsent(ref: DocumentReference, data: DocumentData): Promise<void> {
        try {
            await ref.create(data);
        } catch (error) {
            if ((error as { code?: number }).code !== ALREADY_EXISTS) throw error;
        }
    }
}
