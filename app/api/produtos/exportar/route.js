import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { negocioDaSessao, naoAutorizado } from '@/lib/auth'
import { gerarCsvModelo, gerarCsvProdutos } from '@/lib/planilha'

export async function GET(request) {
    const negocioId = await negocioDaSessao()
    if (!negocioId) return naoAutorizado()

    const { searchParams } = new URL(request.url)
    const ehModelo = searchParams.get('modelo') === '1'

    if (ehModelo) {
        const csvModelo = gerarCsvModelo()
        return new NextResponse(csvModelo, {
            status: 200,
            headers: {
                'Content-Type': 'text/csv; charset=utf-8',
                'Content-Disposition': 'attachment; filename="modelo-produtos-stockflow.csv"',
                'Cache-Control': 'no-store'
            }
        })
    }

    const produtos = await prisma.produto.findMany({
        where: { negocioId },
        include: { variantes: { orderBy: { id: 'asc' } } },
        orderBy: [{ categoria: 'asc' }, { nome: 'asc' }]
    })

    const csv = gerarCsvProdutos(produtos)

    return new NextResponse(csv, {
        status: 200,
        headers: {
            'Content-Type': 'text/csv; charset=utf-8',
            'Content-Disposition': 'attachment; filename="estoque-stockflow.csv"',
            'Cache-Control': 'no-store'
        }
    })
}
