import prisma from '@/lib/prisma'
import { NextResponse } from 'next/server'
import { negocioDaSessao, naoAutorizado } from '@/lib/auth'

async function buscarVarianteDoNegocio(produtoId, varianteId, negocioId) {
    return prisma.variante.findFirst({
        where: {
            id: Number(varianteId),
            produtoId: Number(produtoId),
            produto: { negocioId }
        }
    })
}

export async function PATCH(request, { params }) {
    const negocioId = await negocioDaSessao()
    if (!negocioId) return naoAutorizado()

    const { id, varianteId } = await params
    const variante = await buscarVarianteDoNegocio(id, varianteId, negocioId)

    if (!variante) {
        return NextResponse.json({ erro: 'Variante não encontrada' }, { status: 404 })
    }

    const corpo = await request.json().catch(() => null)
    if (!corpo || typeof corpo !== 'object') {
        return NextResponse.json({ erro: 'Dados inválidos' }, { status: 400 })
    }

    let novaQuantidade
    if (corpo.delta !== undefined) {
        const delta = Number(corpo.delta)
        if (!Number.isInteger(delta) || delta === 0) {
            return NextResponse.json({ erro: 'Ajuste de quantidade inválido' }, { status: 400 })
        }
        novaQuantidade = Math.max(0, variante.quantidade + delta)
    } else if (corpo.quantidade !== undefined) {
        const qtd = Number(corpo.quantidade)
        if (!Number.isInteger(qtd) || qtd < 0) {
            return NextResponse.json({ erro: 'Quantidade inválida' }, { status: 400 })
        }
        novaQuantidade = qtd
    } else {
        return NextResponse.json({ erro: 'Informe delta ou quantidade' }, { status: 400 })
    }

    const atualizada = await prisma.variante.update({
        where: { id: variante.id },
        data: { quantidade: novaQuantidade },
        select: { id: true, quantidade: true }
    })

    return NextResponse.json(atualizada)
}

export async function DELETE(request, { params }) {
    const negocioId = await negocioDaSessao()
    if (!negocioId) return naoAutorizado()

    const { id, varianteId } = await params
    const variante = await buscarVarianteDoNegocio(id, varianteId, negocioId)

    if (!variante) {
        return NextResponse.json({ erro: 'Variante não encontrada' }, { status: 404 })
    }

    await prisma.variante.delete({ where: { id: variante.id } })

    return new NextResponse(null, { status: 204 })
}
