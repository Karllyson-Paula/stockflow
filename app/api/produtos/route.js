import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { negocioDaSessao, naoAutorizado } from '@/lib/auth'

// GET api/produtos
export async function GET() {
    const negocioId = await negocioDaSessao()
    if (!negocioId) return naoAutorizado()

    const produtos = await prisma.produto.findMany({
        where: { negocioId },
        include: { variantes: { orderBy: { id: 'asc' } } },
        orderBy: { criadoEm: 'desc' }
    })

    return NextResponse.json(produtos)
}

// POST api/produtos
export async function POST(request) {
    const negocioId = await negocioDaSessao()
    if (!negocioId) return naoAutorizado()

    const dados = await request.json()
    const { nome: nomeBruto, categoria: categoriaBruta, marca, variantes = [] } = dados
    const nome = typeof nomeBruto === 'string' ? nomeBruto.trim() : ''
    const categoriaDigitada = typeof categoriaBruta === 'string' ? categoriaBruta.trim() : ''

    if (!nome || !categoriaDigitada) {
        return NextResponse.json({ erro: 'Nome e categoria são obrigatórios' }, { status: 400 })
    }

    // reaproveita a grafia de categoria já existente no negócio (ex.: "camisetas" -> "Camisetas")
    const categoriaExistente = await prisma.produto.findFirst({
        where: {
            negocioId,
            categoria: { equals: categoriaDigitada, mode: 'insensitive' }
        },
        select: { categoria: true }
    })
    const categoria = categoriaExistente?.categoria ?? categoriaDigitada

    const variantesConvertidas = variantes.map(v => ({
        ...v,
        quantidade: Number(v.quantidade),
        precoCusto: parseFloat(v.precoCusto),
        precoVenda: v.precoVenda ? parseFloat(v.precoVenda) : null
    }))

    const produtoExistente = await prisma.produto.findFirst({
        where: {
            nome: { equals: nome, mode: 'insensitive' },
            categoria: { equals: categoria, mode: 'insensitive' },
            negocioId
        }
    })

    if (produtoExistente) {
        const variantesExistentes = await prisma.variante.findMany({
            where: { produtoId: produtoExistente.id }
        })

        for (const v of variantesConvertidas) {
            const duplicada = variantesExistentes.find(e =>
                e.tamanho === v.tamanho &&
                e.cor === v.cor &&
                e.genero === v.genero &&
                e.tecido === v.tecido &&
                e.precoCusto === v.precoCusto &&
                e.precoVenda === v.precoVenda
            )

            if (duplicada) {
                await prisma.variante.update({
                    where: { id: duplicada.id },
                    data: { quantidade: duplicada.quantidade + v.quantidade }
                })
            } else {
                await prisma.variante.create({
                    data: { ...v, produtoId: produtoExistente.id }
                })
            }
        }

        return NextResponse.json(produtoExistente, { status: 201 })
    } else {
        const produto = await prisma.produto.create({
            data: {
                nome,
                categoria,
                marca,
                negocioId,
                variantes: {
                    create: variantesConvertidas
                }
            },
            include: { variantes: { orderBy: { id: 'asc' } } }
        })
        return NextResponse.json(produto, { status: 201 })
    }
}