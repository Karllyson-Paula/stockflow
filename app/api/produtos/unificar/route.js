import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { negocioDaSessao, naoAutorizado } from '@/lib/auth'

const limparTexto = valor => (typeof valor === 'string' ? valor.trim() : valor)

// unifica produtos duplicados (mesmo nome + categoria, ignorando espaços extras e caixa)
// preservando variantes, estoque, fotos e histórico de vendas (ItemVenda)
export async function POST() {
    const negocioId = await negocioDaSessao()
    if (!negocioId) return naoAutorizado()

    const resultado = await prisma.$transaction(async (tx) => {
        const produtos = await tx.produto.findMany({
            where: { negocioId },
            include: { variantes: { orderBy: { id: 'asc' } } },
            orderBy: { id: 'asc' }
        })

        const mapaCategorias = new Map()
        const gruposProdutos = new Map()

        let produtosUnificados = 0
        let textosAjustados = 0
        let variantesMescladas = 0

        for (const produto of produtos) {
            const nomeLimpo = produto.nome.trim()
            const catLimpa = produto.categoria.trim()
            const catChave = catLimpa.toLowerCase()

            if (!mapaCategorias.has(catChave)) {
                mapaCategorias.set(catChave, catLimpa)
            }
            const categoriaCanon = mapaCategorias.get(catChave)
            const marcaLimpa = produto.marca ? produto.marca.trim() || null : null

            // limpa espaços finais/iniciais nas variantes deste produto
            for (const v of produto.variantes) {
                const tamLimpo = limparTexto(v.tamanho)
                const corLimpa = limparTexto(v.cor)
                const genLimpo = limparTexto(v.genero)
                const tecLimpo = limparTexto(v.tecido)

                if (
                    tamLimpo !== v.tamanho ||
                    corLimpa !== v.cor ||
                    genLimpo !== v.genero ||
                    tecLimpo !== v.tecido
                ) {
                    await tx.variante.update({
                        where: { id: v.id },
                        data: {
                            tamanho: tamLimpo,
                            cor: corLimpa,
                            genero: genLimpo,
                            tecido: tecLimpo
                        }
                    })
                    v.tamanho = tamLimpo
                    v.cor = corLimpa
                    v.genero = genLimpo
                    v.tecido = tecLimpo
                    textosAjustados++
                }
            }

            const chaveGrupo = `${nomeLimpo.toLowerCase()}::${catChave}`
            const principal = gruposProdutos.get(chaveGrupo)

            if (!principal) {
                if (
                    produto.nome !== nomeLimpo ||
                    produto.categoria !== categoriaCanon ||
                    produto.marca !== marcaLimpa
                ) {
                    await tx.produto.update({
                        where: { id: produto.id },
                        data: {
                            nome: nomeLimpo,
                            categoria: categoriaCanon,
                            marca: marcaLimpa
                        }
                    })
                    produto.nome = nomeLimpo
                    produto.categoria = categoriaCanon
                    produto.marca = marcaLimpa
                    textosAjustados++
                }
                gruposProdutos.set(chaveGrupo, produto)
                continue
            }

            // produto duplicado encontrado: preserva metadados se o principal ainda não tiver
            const complemento = {}
            if (!principal.marca && marcaLimpa) complemento.marca = marcaLimpa
            if (!principal.descricao && produto.descricao) complemento.descricao = produto.descricao
            if (!principal.fotoUrl && produto.fotoUrl) complemento.fotoUrl = produto.fotoUrl

            if (Object.keys(complemento).length > 0) {
                await tx.produto.update({
                    where: { id: principal.id },
                    data: complemento
                })
                Object.assign(principal, complemento)
            }

            // transfere ou soma cada variante do duplicado para o produto principal
            for (const vDup of produto.variantes) {
                const identica = principal.variantes.find(e =>
                    (e.tamanho ?? '') === (vDup.tamanho ?? '') &&
                    (e.cor ?? '') === (vDup.cor ?? '') &&
                    (e.genero ?? '') === (vDup.genero ?? '') &&
                    (e.tecido ?? '') === (vDup.tecido ?? '') &&
                    e.precoCusto === vDup.precoCusto &&
                    e.precoVenda === vDup.precoVenda
                )

                if (identica) {
                    // aponta histórico de vendas para a variante principal antes de somar e remover a duplicada
                    await tx.itemVenda.updateMany({
                        where: { varianteId: vDup.id },
                        data: { varianteId: identica.id }
                    })
                    const novaQtd = identica.quantidade + vDup.quantidade
                    await tx.variante.update({
                        where: { id: identica.id },
                        data: { quantidade: novaQtd }
                    })
                    await tx.variante.delete({ where: { id: vDup.id } })
                    identica.quantidade = novaQtd
                    variantesMescladas++
                } else {
                    await tx.variante.update({
                        where: { id: vDup.id },
                        data: { produtoId: principal.id }
                    })
                    principal.variantes.push(vDup)
                }
            }

            await tx.produto.delete({ where: { id: produto.id } })
            produtosUnificados++
        }

        return { produtosUnificados, textosAjustados, variantesMescladas }
    })

    return NextResponse.json(resultado)
}
