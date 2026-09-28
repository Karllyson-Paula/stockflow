import prisma from '@/lib/prisma'
import { NextResponse } from 'next/server'
import { negocioDaSessao, naoAutorizado } from '@/lib/auth'

export async function DELETE(request, { params }) {
    const negocioId = await negocioDaSessao()
    if (!negocioId) return naoAutorizado()

    const { varianteId } = await params

    const variante = await prisma.variante.findFirst({
        where: { id: Number(varianteId), produto: { negocioId } }
    })

    if (!variante) {
        return NextResponse.json({ erro: 'Variante não encontrada'}, { status: 404 })
    }

    await prisma.variante.delete({ where: {id: variante.id}})

    return new NextResponse(null, {status: 204})
}
