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
    const v4 = /^(?:::ffff:)?(\d+\.\d+\.\d+)\.\d+$/i.exec(ip);
    if (v4) return `${v4[1]}.x`;
    const [head = '', tail, ...extra] = ip.split('::');
    if (extra.length > 0) return null;
    const groups = head === '' ? [] : head.split(':');
    const rest = tail === undefined || tail === '' ? [] : tail.split(':');
    // Sem `::` são os 8 grupos escritos; com `::` os grupos que faltam são zeros.
    const all = tail === undefined ? groups : [...groups, ...Array<string>(8).fill('0'), ...rest];
    if (tail === undefined ? all.length !== 8 : groups.length + rest.length > 7) return null;
    const prefix = all.slice(0, 3);
    if (!prefix.every(group => /^[0-9a-f]{1,4}$/i.test(group))) return null;
    return prefix.every(group => /^0+$/.test(group)) ? null : `${prefix.join(':')}::x`;
}
