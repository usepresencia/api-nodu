/**
 * Conversão entre o cadastro de métodos e as linhas Prisma.
 *
 * @module product-method.prisma.mapper
 * @author presencia.com.br
 */
import type { ProductMethod } from '@/domain/products/product-method.js';
import type { ProductMethod as ProductMethodRow } from '@prisma/client';
/** Converte a linha sem expor o identificador da empresa. */
export const toDomain = ({ id, code, name, active }: ProductMethodRow): ProductMethod => ({
    id,
    code,
    name,
    active,
});
/** Dados de inserção do método na empresa. */
export const toPersistence = (workspaceId: string, method: ProductMethod) => ({
    workspaceId,
    ...method,
});
