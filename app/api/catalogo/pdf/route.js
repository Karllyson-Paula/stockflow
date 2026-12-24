import React from 'react'
import { NextResponse } from 'next/server'
import { renderToBuffer } from '@react-pdf/renderer'
import prisma from '@/lib/prisma'
import { negocioDaSessao, naoAutorizado } from '@/lib/auth'
import { buscarCatalogo, LIMITE_PRODUTOS_PDF } from '@/lib/catalogo'
import CatalogoPDF from '@/components/CatalogoPDF'

// margem abaixo do teto de 4,5 MB das funções da Vercel
const LIMITE_RESPOSTA_BYTES = Math.floor(4.4 * 1024 * 1024)

function detectarFormatoImagem(buffer) {
    if (
        buffer.length >= 3 &&
        buffer[0] === 0xff &&
        buffer[1] === 0xd8 &&
        buffer[2] === 0xff
    ) {
        return 'jpg'
    }

    if (
        buffer.length >= 8 &&
        buffer[0] === 0x89 &&
        buffer[1] === 0x50 &&
        buffer[2] === 0x4e &&
        buffer[3] === 0x47 &&
        buffer[4] === 0x0d &&
        buffer[5] === 0x0a &&
        buffer[6] === 0x1a &&
        buffer[7] === 0x0a
    ) {
        return 'png'
    }

    return null
}

// baixa a foto antes de montar o PDF; se a URL falhar, o card cai em "Sem foto" sem derrubar a exportação
async function carregarFotoSegura(fotoUrl) {
    if (!fotoUrl || typeof fotoUrl !== 'string') return null
    if (!fotoUrl.startsWith('https://')) return null

    try {
        const res = await fetch(fotoUrl, { signal: AbortSignal.timeout(8000) })
        if (!res.ok) return null

        const buffer = Buffer.from(await res.arrayBuffer())
        const format = detectarFormatoImagem(buffer)
        if (!format) return null

        return { data: buffer, format }
    } catch {
        return null
    }
}

export async function POST(request) {
    const negocioId = await negocioDaSessao()
    if (!negocioId) return naoAutorizado()

    const corpo = await request.json().catch(() => null)
    if (!corpo || typeof corpo !== 'object') {
        return NextResponse.json({ erro: 'Corpo da requisição inválido' }, { status: 400 })
    }

    const { titulo, contato, produtoIds, mostrarPreco } = corpo

    if (!Array.isArray(produtoIds) || produtoIds.length === 0) {
        return NextResponse.json({ erro: 'Selecione ao menos um produto' }, { status: 400 })
    }

    const idsUnicos = [
        ...new Set(produtoIds.map(Number).filter(id => Number.isInteger(id) && id > 0))
    ]

    if (idsUnicos.length === 0) {
        return NextResponse.json({ erro: 'Selecione ao menos um produto válido' }, { status: 400 })
    }

    if (idsUnicos.length > LIMITE_PRODUTOS_PDF) {
        return NextResponse.json(
            { erro: `Selecione no máximo ${LIMITE_PRODUTOS_PDF} produtos por PDF` },
            { status: 400 }
        )
    }

    if (mostrarPreco !== undefined && typeof mostrarPreco !== 'boolean') {
        return NextResponse.json({ erro: 'Campo mostrarPreco inválido' }, { status: 400 })
    }

    if (titulo !== undefined && typeof titulo !== 'string') {
        return NextResponse.json({ erro: 'Título inválido' }, { status: 400 })
    }

    if (contato !== undefined && typeof contato !== 'string') {
        return NextResponse.json({ erro: 'Contato inválido' }, { status: 400 })
    }

    const produtos = await buscarCatalogo(negocioId, idsUnicos)
    if (produtos.length === 0) {
        return NextResponse.json(
            { erro: 'Nenhum produto disponível para exportar no catálogo' },
            { status: 400 }
        )
    }

    let tituloFinal = typeof titulo === 'string' ? titulo.trim().slice(0, 120) : ''
    const contatoFinal = typeof contato === 'string' ? contato.trim().slice(0, 160) : ''

    if (contato !== undefined) {
        await prisma.negocio.update({
            where: { id: negocioId },
            data: { contatoCatalogo: contatoFinal || null }
        })
    }

    if (!tituloFinal) {
        const negocio = await prisma.negocio.findUnique({
            where: { id: negocioId },
            select: { nome: true }
        })
        tituloFinal = negocio?.nome ?? 'Catálogo'
    }

    const produtosComFoto = await Promise.all(
        produtos.map(async (produto) => ({
            ...produto,
            fotoSrc: await carregarFotoSegura(produto.fotoUrl),
            fotoUrl: null
        }))
    )

    const exibirPreco = mostrarPreco ?? true

    const buffer = await renderToBuffer(
        <CatalogoPDF
            titulo={tituloFinal}
            contato={contatoFinal}
            produtos={produtosComFoto}
            mostrarPreco={exibirPreco}
        />
    )

    if (buffer.byteLength > LIMITE_RESPOSTA_BYTES) {
        return NextResponse.json(
            { erro: 'O PDF excedeu o limite de tamanho. Selecione menos produtos.' },
            { status: 400 }
        )
    }

    return new NextResponse(buffer, {
        status: 200,
        headers: {
            'Content-Type': 'application/pdf',
            'Content-Disposition': 'attachment; filename="catalogo.pdf"',
            'Cache-Control': 'no-store'
        }
    })
}
