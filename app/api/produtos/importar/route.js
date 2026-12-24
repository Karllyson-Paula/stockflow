import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { negocioDaSessao, naoAutorizado } from '@/lib/auth'
import { lerCsvProdutos } from '@/lib/planilha'

const LIMITE_ARQUIVO_BYTES = 2 * 1024 * 1024 // 2 MB

const textoIgual = (a, b) => (a ?? '') === (b ?? '')

export async function POST(request) {
    const negocioId = await negocioDaSessao()
    if (!negocioId) return naoAutorizado()

    let textoCsv = ''
    const contentType = request.headers.get('content-type') || ''

    if (contentType.includes('multipart/form-data')) {
        let formData
        try {
            formData = await request.formData()
        } catch {
            return NextResponse.json({ erro: 'Envio de arquivo inválido' }, { status: 400 })
        }

        const arquivo = formData.get('arquivo')
        if (!arquivo || typeof arquivo.text !== 'function' || arquivo.size === 0) {
            return NextResponse.json({ erro: 'Selecione um arquivo CSV para importar' }, { status: 400 })
        }

        if (arquivo.size > LIMITE_ARQUIVO_BYTES) {
            return NextResponse.json({ erro: 'A planilha deve ter no máximo 2 MB' }, { status: 400 })
        }

        textoCsv = await arquivo.text()
    } else {
        textoCsv = await request.text()
    }

    const { itens, erros } = lerCsvProdutos(textoCsv)

    if (erros.length > 0) {
        return NextResponse.json(
            {
                erro: 'Corrija os erros na planilha antes de importar.',
                detalhes: erros.slice(0, 25)
            },
            { status: 400 }
        )
    }

    const resumo = await prisma.$transaction(async (tx) => {
        const existentes = await tx.produto.findMany({
            where: { negocioId },
            include: { variantes: true }
        })

        // mapa de categorias já usadas no negócio para reaproveitar grafia existente
        const mapaCategorias = new Map()
        // mapa de produtos por "nome_lower::categoria_lower"
        const mapaProdutos = new Map()

        for (const p of existentes) {
            const catLimpa = p.categoria.trim()
            const catChave = catLimpa.toLowerCase()
            if (!mapaCategorias.has(catChave)) mapaCategorias.set(catChave, catLimpa)

            const chaveProd = `${p.nome.trim().toLowerCase()}::${catChave}`
            if (!mapaProdutos.has(chaveProd)) {
                mapaProdutos.set(chaveProd, p)
            }
        }

        let produtosCriados = 0
        let produtosAtualizados = 0
        let variantesCriadas = 0
        let variantesSomadas = 0
        const produtosTocaram = new Set()

        for (const item of itens) {
            const catChave = item.categoria.trim().toLowerCase()
            const categoriaFinal = mapaCategorias.get(catChave) ?? item.categoria.trim()
            if (!mapaCategorias.has(catChave)) {
                mapaCategorias.set(catChave, categoriaFinal)
            }

            const nomeFinal = item.nome.trim()
            const chaveProd = `${nomeFinal.toLowerCase()}::${catChave}`
            let produto = mapaProdutos.get(chaveProd)

            if (!produto) {
                produto = await tx.produto.create({
                    data: {
                        nome: nomeFinal,
                        categoria: categoriaFinal,
                        marca: item.marca,
                        ...(item.descricao !== undefined && { descricao: item.descricao }),
                        ...(item.noCatalogo !== undefined && { noCatalogo: item.noCatalogo }),
                        negocioId,
                        variantes: {
                            create: [item.variante]
                        }
                    },
                    include: { variantes: true }
                })
                mapaProdutos.set(chaveProd, produto)
                produtosCriados++
                variantesCriadas++
                continue
            }

            // atualiza metadados opcionais do produto existente quando preenchidos na planilha
            const atualizacaoProduto = {}
            if (item.marca && item.marca !== produto.marca) atualizacaoProduto.marca = item.marca
            if (item.descricao !== undefined && item.descricao !== null && item.descricao !== produto.descricao) {
                atualizacaoProduto.descricao = item.descricao
            }
            if (item.noCatalogo !== undefined && item.noCatalogo !== produto.noCatalogo) {
                atualizacaoProduto.noCatalogo = item.noCatalogo
            }

            if (Object.keys(atualizacaoProduto).length > 0) {
                await tx.produto.update({
                    where: { id: produto.id },
                    data: atualizacaoProduto
                })
                Object.assign(produto, atualizacaoProduto)
            }

            if (!produtosTocaram.has(produto.id)) {
                produtosTocaram.add(produto.id)
                produtosAtualizados++
            }

            const v = item.variante
            const duplicada = produto.variantes.find(e =>
                textoIgual(e.tamanho, v.tamanho) &&
                textoIgual(e.cor, v.cor) &&
                textoIgual(e.genero, v.genero) &&
                textoIgual(e.tecido, v.tecido) &&
                e.precoCusto === v.precoCusto &&
                e.precoVenda === v.precoVenda
            )

            if (duplicada) {
                const novaQtd = duplicada.quantidade + v.quantidade
                await tx.variante.update({
                    where: { id: duplicada.id },
                    data: { quantidade: novaQtd }
                })
                duplicada.quantidade = novaQtd
                variantesSomadas++
            } else {
                const criada = await tx.variante.create({
                    data: { ...v, produtoId: produto.id }
                })
                produto.variantes.push(criada)
                variantesCriadas++
            }
        }

        return {
            produtosCriados,
            produtosAtualizados,
            variantesCriadas,
            variantesSomadas,
            totalLinhas: itens.length
        }
    })

    return NextResponse.json(resumo, { status: 201 })
}
