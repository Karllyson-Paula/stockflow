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
        return NextResponse.json({ erro: 'Produto não encontrado' }, { status: 404})
    }

    return NextResponse.json(produto)
}

export async function PUT(request, { params }) {
    const negocioId = await negocioDaSessao()
    if (!negocioId) return naoAutorizado()

    const { id } = await params
    const produto = await buscarProduto(id, negocioId)

    if (!produto) {
        return NextResponse.json({ erro: 'produto não encontrado'}, { status: 404})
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

    const produtoAtualizado = await prisma.produto.update({
        where: { id: produto.id },
        data: {
            ...(nome && { nome: nome.trim() }),
            ...(categoriaFinal && { categoria: categoriaFinal }),
            ...(marca && { marca }),
            ...(descricao !== undefined && { descricao: descricao === null ? null : String(descricao) }),
            ...(noCatalogo !== undefined && { noCatalogo: Boolean(noCatalogo) })
        }
    })

    // atualiza cada variante individualmente (apenas as que são deste produto)
    if (variantes) {
        const idsDoProduto = new Set(produto.variantes.map(v => v.id))

        for (const v of variantes) {
            if (!idsDoProduto.has(v.id)) continue

            await prisma.variante.update({
                where: { id: v.id },
                data: {
                    tamanho: v.tamanho,
                    cor: v.cor,
                    genero: v.genero,
                    tecido: v.tecido,
                    precoCusto: parseFloat(v.precoCusto),
                    precoVenda: v.precoVenda ? parseFloat(v.precoVenda) : null,
                    quantidade: Number(v.quantidade)
                }
            })
        }
    }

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
