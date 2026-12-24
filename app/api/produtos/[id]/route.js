import { NextResponse } from 'next/server'
import { del } from '@vercel/blob'
import prisma from '@/lib/prisma'
import { negocioDaSessao, naoAutorizado } from '@/lib/auth'

// busca o produto só se ele pertencer ao negócio do usuário logado
async function buscarProduto(id, negocioId) {
    return prisma.produto.findFirst({
        where: { id: Number(id), negocioId },
        include: { variantes: { orderBy: { id: 'asc' } } }
    })
}

export async function GET(request, { params }) {
    const negocioId = await negocioDaSessao()
    if (!negocioId) return naoAutorizado()

    const { id } = await params
    const produto = await buscarProduto(id, negocioId)

    if (!produto) {
        return NextResponse.json({ erro: 'Produto não encontrado' }, { status: 404 })
    }

    return NextResponse.json(produto)
}

export async function PUT(request, { params }) {
    const negocioId = await negocioDaSessao()
    if (!negocioId) return naoAutorizado()

    const { id } = await params
    const produto = await buscarProduto(id, negocioId)

    if (!produto) {
        return NextResponse.json({ erro: 'Produto não encontrado' }, { status: 404 })
    }

    const dados = await request.json()
    const { nome, categoria: categoriaBruta, marca, descricao, noCatalogo, variantes } = dados

    let categoriaFinal
    if (typeof categoriaBruta === 'string' && categoriaBruta.trim()) {
        const digitada = categoriaBruta.trim()
        const existente = await prisma.produto.findFirst({
            where: {
                negocioId,
                id: { not: produto.id },
                categoria: { equals: digitada, mode: 'insensitive' }
            },
            select: { categoria: true }
        })
        categoriaFinal = existente?.categoria ?? digitada
    }

    // valida as variantes antes de gravar para evitar valores NaN
    const operacoesVariantes = []
    if (Array.isArray(variantes)) {
        const idsDoProduto = new Set(produto.variantes.map(v => v.id))

        for (const v of variantes) {
            const precoCusto = parseFloat(String(v.precoCusto ?? '').replace(',', '.'))
            const precoVenda =
                v.precoVenda !== null && v.precoVenda !== undefined && String(v.precoVenda).trim() !== ''
                    ? parseFloat(String(v.precoVenda).replace(',', '.'))
                    : null
            const quantidade = Number(v.quantidade)

            if (Number.isNaN(precoCusto) || precoCusto < 0) {
                return NextResponse.json({ erro: 'Preço de custo inválido em uma das variantes' }, { status: 400 })
            }
            if (precoVenda !== null && (Number.isNaN(precoVenda) || precoVenda < 0)) {
                return NextResponse.json({ erro: 'Preço de venda inválido em uma das variantes' }, { status: 400 })
            }
            if (!Number.isInteger(quantidade) || quantidade < 0) {
                return NextResponse.json({ erro: 'Quantidade inválida em uma das variantes' }, { status: 400 })
            }

            const dadosVariante = {
                tamanho: v.tamanho ?? '',
                cor: v.cor ?? '',
                genero: v.genero ?? '',
                tecido: v.tecido ?? '',
                precoCusto,
                precoVenda,
                quantidade
            }

            if (v.id) {
                if (!idsDoProduto.has(v.id)) continue
                operacoesVariantes.push({ tipo: 'atualizar', id: v.id, data: dadosVariante })
            } else {
                operacoesVariantes.push({ tipo: 'criar', data: dadosVariante })
            }
        }
    }

    const produtoAtualizado = await prisma.$transaction(async (tx) => {
        const atualizado = await tx.produto.update({
            where: { id: produto.id },
            data: {
                ...(nome && { nome: nome.trim() }),
                ...(categoriaFinal && { categoria: categoriaFinal }),
                ...(marca !== undefined && { marca: marca ? String(marca).trim() : null }),
                ...(descricao !== undefined && { descricao: descricao === null ? null : String(descricao) }),
                ...(noCatalogo !== undefined && { noCatalogo: Boolean(noCatalogo) })
            }
        })

        for (const op of operacoesVariantes) {
            if (op.tipo === 'atualizar') {
                await tx.variante.update({
                    where: { id: op.id },
                    data: op.data
                })
            } else {
                await tx.variante.create({
                    data: { ...op.data, produtoId: produto.id }
                })
            }
        }

        return atualizado
    })

    return NextResponse.json(produtoAtualizado)
}

export async function DELETE(request, { params }) {
    const negocioId = await negocioDaSessao()
    if (!negocioId) return naoAutorizado()

    const { id } = await params
    const produto = await buscarProduto(id, negocioId)

    if (!produto) {
        return NextResponse.json({ erro: 'Produto não encontrado' }, { status: 404 })
    }

    // variantes são apagadas junto (onDelete: Cascade)
    await prisma.produto.delete({ where: { id: produto.id } })

    if (produto.fotoUrl) {
        await del(produto.fotoUrl).catch(() => {})
    }

    return new NextResponse(null, { status: 204 })
}
