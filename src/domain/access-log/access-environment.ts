/**
 * Descrição do aparelho e IP truncado do registro de acessos (RN-037).
 *
 * @module access-environment
 * @author presencia.com.br
 */

/** "Mozilla/5.0 (iPhone…) Chrome" vira "Celular · Chrome"; só para a equipe reconhecer o aparelho. */
export function describeDevice(userAgent = ''): string {
    const kind = /iPad|Tablet/i.test(userAgent)
        ? 'Tablet'
        : /Mobi|iPhone|Android/i.test(userAgent)
          ? 'Celular'
          : 'Computador';
    const browser = /Edg\//.test(userAgent)
        ? 'Edge'
        : /OPR\/|Opera/.test(userAgent)
          ? 'Opera'
          : /Firefox\//.test(userAgent)
            ? 'Firefox'
            : /Chrome\/|CriOS/.test(userAgent)
              ? 'Chrome'
              : /Safari\//.test(userAgent)
                ? 'Safari'
                : 'Navegador';
    const system = /iPhone|iPad|iOS/.test(userAgent)
        ? 'iPhone/iPad'
        : /Android/.test(userAgent)
          ? 'Android'
          : /Windows/.test(userAgent)
            ? 'Windows'
            : /Mac OS/.test(userAgent)
              ? 'Mac'
              : '';
    return `${kind} · ${browser}${system ? ` · ${system}` : ''}`;
}

/** Guarda só o começo do IP (ex.: 177.10.20.x); IP ausente ou malformado vira nulo. */
export function truncateIp(ip = ''): string | null {
    const v4 = /^(\d+\.\d+\.\d+)\.\d+$/.exec(ip);
    if (v4) return `${v4[1]}.x`;
    const parts = ip.split(':');
    return parts.length > 3 ? `${parts.slice(0, 3).join(':')}::x` : null;
}
