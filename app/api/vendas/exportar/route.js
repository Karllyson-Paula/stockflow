import React from 'react'
import { NextResponse } from 'next/server'
import { renderToBuffer } from '@react-pdf/renderer'
import { negocioDaSessao, naoAutorizado } from '@/lib/auth'
import {
    FUSO_BRASILIA,
    buscarRelatorioVendas,
    gerarCsvRelatorioVendas
} from '@/lib/relatorioVendas'
import RelatorioVendasPDF from '@/components/RelatorioVendasPDF'

export async function GET(request) {
    const negocioId = await negocioDaSessao()
    if (!negocioId) return naoAutorizado()

    const { searchParams } = new URL(request.url)
    const formato = (searchParams.get('formato') || 'pdf').toLowerCase()

    if (formato !== 'pdf' && formato !== 'csv') {
        return NextResponse.json(
            { erro: 'Formato inválido. Use "pdf" ou "csv".' },
            { status: 400 }
        )
    }

    const params = {
        periodo: searchParams.get('periodo') || undefined,
        de: searchParams.get('de') || undefined,
        ate: searchParams.get('ate') || undefined
    }

    const relatorio = await buscarRelatorioVendas(negocioId, params)
    const sufixoData =
        relatorio.periodo.deIso === relatorio.periodo.ateIso
            ? relatorio.periodo.deIso
            : `${relatorio.periodo.deIso}_a_${relatorio.periodo.ateIso}`

    if (formato === 'csv') {
        const csv = gerarCsvRelatorioVendas(relatorio)
        return new NextResponse(csv, {
            status: 200,
            headers: {
                'Content-Type': 'text/csv; charset=utf-8',
                'Content-Disposition': `attachment; filename="relatorio-vendas-${sufixoData}.csv"`,
                'Cache-Control': 'no-store'
            }
        })
    }

    const geradoEm = new Intl.DateTimeFormat('pt-BR', {
        timeZone: FUSO_BRASILIA,
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    }).format(new Date())

    const buffer = await renderToBuffer(
        <RelatorioVendasPDF relatorio={relatorio} geradoEm={geradoEm} />
    )

    return new NextResponse(buffer, {
        status: 200,
        headers: {
            'Content-Type': 'application/pdf',
            'Content-Disposition': `attachment; filename="relatorio-vendas-${sufixoData}.pdf"`,
            'Cache-Control': 'no-store'
        }
    })
}
