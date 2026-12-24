import prisma from './prisma'

export const LIMITE_PRODUTOS_PDF = 60

// busca apenas produtos visíveis no catálogo e com estoque disponível,
// selecionando somente campos públicos (sem precoCusto e sem quantidade)
export async function buscarCatalogo(negocioId, produtoIds) {
    let filtroIds
    if (produtoIds !== undefined) {
        if (!Array.isArray(produtoIds)) return []
        const ids = produtoIds.map(Number).filter(id => Number.isInteger(id) && id > 0)
        if (ids.length === 0) return []
        filtroIds = { in: ids }
    }

    return prisma.produto.findMany({
        where: {
            negocioId,
            noCatalogo: true,
            ...(filtroIds && { id: filtroIds }),
            variantes: {
                some: { quantidade: { gt: 0 } }
            }
        },
        select: {
            id: true,
            nome: true,
            categoria: true,
            marca: true,
            descricao: true,
            fotoUrl: true,
            variantes: {
                where: { quantidade: { gt: 0 } },
                orderBy: { id: 'asc' },
                select: {
                    id: true,
                    tamanho: true,
                    cor: true,
                    tecido: true,
                    genero: true,
                    precoVenda: true
                }
            }
        },
        orderBy: [
            { categoria: 'asc' },
            { nome: 'asc' }
        ]
    })
}
