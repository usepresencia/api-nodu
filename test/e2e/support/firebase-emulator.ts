/**
 * Funções de apoio para os Firebase Emulators nos testes e2e.
 *
 * @module firebase-emulator
 * @author presencia.com.br
 */

const projectId = () => process.env.GCLOUD_PROJECT ?? 'demo-nodu';

async function deleteOrFail(url: string): Promise<void> {
    const response = await fetch(url, { method: 'DELETE' });
    if (!response.ok) throw new Error(`Falha ao limpar o emulador: ${response.status} ${url}`);
}

/** Apaga todos os usuários do emulador de Auth e todos os documentos do emulador de Firestore. */
export async function clearEmulators(): Promise<void> {
    const auth = process.env.FIREBASE_AUTH_EMULATOR_HOST;
    const firestore = process.env.FIRESTORE_EMULATOR_HOST;
    await Promise.all([
        deleteOrFail(`http://${auth}/emulator/v1/projects/${projectId()}/accounts`),
        deleteOrFail(
            `http://${firestore}/emulator/v1/projects/${projectId()}/databases/(default)/documents`,
        ),
    ]);
}
