const ORDEM_LETRAS = {
    RN: 1,
    PP: 2,
    P: 3,
    M: 4,
    G: 5,
    GG: 6,
    XG: 7,
    XGG: 8,
    EG: 9,
    EGG: 10,
    EXG: 11,
    U: 90,
    UNICO: 90,
    ÚNICO: 90
}

function classificarTamanho(bruto) {
    const texto = String(bruto ?? '').trim()
    const maiusculo = texto.toUpperCase()

    // plus size G1, G2, ..., G10, G12...
    const matchPlus = maiusculo.match(/^G(\d+)(?:\b|[^A-Z0-9])(.*)$/)
    if (matchPlus) {
        return {
            grupo: 1,
            ordem: 12 + Number(matchPlus[1]),
            complemento: matchPlus[2].trim(),
            original: texto
        }
    }

    // tamanhos por letra (PP, P, M, G, GG, XG, U...), mesmo com complemento como "P (Sakaonda)" ou "GG malha"
    const matchLetra = maiusculo.match(/^(RN|PP|P|M|G|GG|XG|XGG|EG|EGG|EXG|U|UNICO|ÚNICO)(?:\b|[^A-Z0-9])(.*)$/)
    if (matchLetra && ORDEM_LETRAS[matchLetra[1]] !== undefined) {
        return {
            grupo: 1,
            ordem: ORDEM_LETRAS[matchLetra[1]],
            complemento: matchLetra[2].trim(),
            original: texto
        }
    }

    // tamanhos numéricos (36, 38, ..., 90), mesmo com complemento como "40 - Brim" ou "50 (Sakaonda)"
    const matchNumero = texto.match(/^(\d+)(?:\b|\D)(.*)$/)
    if (matchNumero) {
        return {
            grupo: 2,
            ordem: Number(matchNumero[1]),
            complemento: matchNumero[2].trim(),
            original: texto
        }
    }

    return {
        grupo: 3,
        ordem: 0,
        complemento: texto,
        original: texto
    }
}

export function compararTamanhos(a, b) {
    const ca = classificarTamanho(a)
    const cb = classificarTamanho(b)

    if (ca.grupo !== cb.grupo) return ca.grupo - cb.grupo
    if (ca.ordem !== cb.ordem) return ca.ordem - cb.ordem
    if (ca.complemento !== cb.complemento) {
        return ca.complemento.localeCompare(cb.complemento, 'pt-BR', { numeric: true })
    }
    return ca.original.localeCompare(cb.original, 'pt-BR', { numeric: true })
}

export function ordenarTamanhos(lista) {
    return [...lista].sort(compararTamanhos)
}
