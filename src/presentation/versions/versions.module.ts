/**
 * Módulo do histórico de versões e da restauração.
 *
 * @module versions.module
 * @author presencia.com.br
 */
import { DEADLINE_RULE_RESOURCE } from '@/application/deadline-rules/deadline-rule-resource.js';
import { PRODUCT_RESOURCE } from '@/application/products/product-resource.js';
import { SETTING_RESOURCE } from '@/application/settings/setting-resource.js';
import { ListVersionsService } from '@/application/versions/list-versions.service.js';
import { RestoreVersionService } from '@/application/versions/restore-version.service.js';
import {
    VERSIONED_RESOURCES,
    type VersionedResources,
} from '@/application/versions/versioned-subject.js';
import { VersionedAccessGuard } from '@/presentation/versions/versioned-access.guard.js';
import { VersionsController } from '@/presentation/versions/versions.controller.js';
import { Global, Module } from '@nestjs/common';

/** Recurso de cada tipo de assunto versionado; cada contexto registra aqui o seu. */
const RESOURCES: VersionedResources = {
    config: SETTING_RESOURCE,
    product: PRODUCT_RESOURCE,
    deadline_rule: DEADLINE_RULE_RESOURCE,
};

/** Registra o `VersionsController`, os casos de uso e o mapa de recursos versionados. */
@Global()
@Module({
    exports: [VERSIONED_RESOURCES, VersionedAccessGuard],
    controllers: [VersionsController],
    providers: [
        VersionedAccessGuard,
        ListVersionsService,
        RestoreVersionService,
        { provide: VERSIONED_RESOURCES, useValue: RESOURCES },
    ],
})
export class VersionsModule {}
