import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { negocioDaSessao, naoAutorizado } from '@/lib/auth'

export async function PATCH(request) {
    const negocioId = await negocioDaSessao()
    if (!negocioId) return naoAutorizado()

    const corpo = await request.json().catch(() => null)
    const valor = Number(corpo?.alertaMin)

    if (!Number.isInteger(valor) || valor < 0 || valor > 999) {
        return NextResponse.json(
            { erro: 'Informe um limite inteiro entre 0 e 999 unidades' },
            { status: 400 }
        )
    }

    const negocio = await prisma.negocio.update({
        where: { id: negocioId },
        data: { alertaMin: valor },
        select: { id: true, alertaMin: true }
    })

    return NextResponse.json(negocio)
}
