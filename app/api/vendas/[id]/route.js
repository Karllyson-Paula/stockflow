import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { negocioDaSessao, naoAutorizado } from '@/lib/auth'

// desfaz uma venda: devolve as peças ao estoque e apaga o registro
export async function DELETE(request, { params }) {
    const negocioId = await negocioDaSessao()
    if (!negocioId) return naoAutorizado()

    const { id } = await params

    const venda = await prisma.venda.findFirst({
        where: { id: Number(id), negocioId },
        include: { itens: true }
    })

    if (!venda) {
        return NextResponse.json({ erro: 'Venda não encontrada' }, { status: 404 })
    }

    await prisma.$transaction(async (tx) => {
        for (const item of venda.itens) {
            // variante apagada depois da venda (varianteId null): não há para onde devolver
            if (!item.varianteId) continue

            await tx.variante.update({
                where: { id: item.varianteId },
                data: { quantidade: { increment: item.quantidade } }
            })
        }

        await tx.venda.delete({ where: { id: venda.id } })
    })

    return new NextResponse(null, { status: 204 })
}
