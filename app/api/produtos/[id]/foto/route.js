import { NextResponse } from 'next/server'
import { put, del } from '@vercel/blob'
import sharp from 'sharp'
import prisma from '@/lib/prisma'
import { negocioDaSessao, naoAutorizado } from '@/lib/auth'

const LIMITE_BYTES = 4 * 1024 * 1024 // 4 MB
const LARGURA_MAX_PX = 800
const QUALIDADE_JPEG = 82

async function buscarProduto(id, negocioId) {
    const produtoId = Number(id)
    if (!Number.isInteger(produtoId) || produtoId <= 0) return null

    return prisma.produto.findFirst({
        where: { id: produtoId, negocioId }
    })
}

// confere os bytes iniciais (magic bytes) para aceitar apenas JPG ou PNG reais
function detectarFormato(buffer) {
    const ehJpg =
        buffer.length >= 3 &&
        buffer[0] === 0xff &&
        buffer[1] === 0xd8 &&
        buffer[2] === 0xff

    if (ehJpg) return 'jpg'

    const ehPng =
        buffer.length >= 8 &&
        buffer[0] === 0x89 &&
        buffer[1] === 0x50 &&
        buffer[2] === 0x4e &&
        buffer[3] === 0x47 &&
        buffer[4] === 0x0d &&
        buffer[5] === 0x0a &&
        buffer[6] === 0x1a &&
        buffer[7] === 0x0a

    if (ehPng) return 'png'

    return null
}

export async function POST(request, { params }) {
    const negocioId = await negocioDaSessao()
    if (!negocioId) return naoAutorizado()

    const { id } = await params
    const produto = await buscarProduto(id, negocioId)

    if (!produto) {
        return NextResponse.json({ erro: 'Produto não encontrado' }, { status: 404 })
    }

    let formData
    try {
        formData = await request.formData()
    } catch {
        return NextResponse.json({ erro: 'Envio inválido' }, { status: 400 })
    }

    const arquivo = formData.get('foto')
    if (!arquivo || typeof arquivo.arrayBuffer !== 'function' || arquivo.size === 0) {
        return NextResponse.json({ erro: 'Envie uma imagem no campo foto' }, { status: 400 })
    }

    if (arquivo.size > LIMITE_BYTES) {
        return NextResponse.json({ erro: 'A foto deve ter no máximo 4 MB' }, { status: 400 })
    }

    const bufferOriginal = Buffer.from(await arquivo.arrayBuffer())
    const formato = detectarFormato(bufferOriginal)

    if (!formato) {
        return NextResponse.json({ erro: 'Formato inválido. Envie apenas JPG ou PNG' }, { status: 400 })
    }

    // redimensiona e comprime para manter o PDF leve (abaixo do limite de 4,5 MB da Vercel)
    let bufferOtimizado
    try {
        bufferOtimizado = await sharp(bufferOriginal)
            .rotate()
            .flatten({ background: '#ffffff' })
            .resize(LARGURA_MAX_PX, LARGURA_MAX_PX, {
                fit: 'inside',
                withoutEnlargement: true
            })
            .jpeg({ quality: QUALIDADE_JPEG, mozjpeg: true })
            .toBuffer()
    } catch {
        return NextResponse.json({ erro: 'Imagem corrompida ou inválida' }, { status: 400 })
    }

    if (!process.env.BLOB_READ_WRITE_TOKEN) {
        return NextResponse.json(
            { erro: 'Armazenamento de fotos não configurado (falta BLOB_READ_WRITE_TOKEN na Vercel)' },
            { status: 500 }
        )
    }

    let blob
    try {
        blob = await put(`produtos/${produto.id}.jpg`, bufferOtimizado, {
            access: 'public',
            addRandomSuffix: true,
            contentType: 'image/jpeg'
        })
    } catch (e) {
        const msg = String(e?.message || '').toLowerCase()
        if (msg.includes('private') || msg.includes('public access')) {
            return NextResponse.json(
                { erro: 'O Blob store na Vercel precisa ser criado como Public (público)' },
                { status: 500 }
            )
        }
        return NextResponse.json({ erro: 'Erro ao enviar foto para o armazenamento' }, { status: 500 })
    }

    await prisma.produto.update({
        where: { id: produto.id },
        data: { fotoUrl: blob.url }
    })

    // apaga a foto anterior depois de salvar a nova
    if (produto.fotoUrl) {
        await del(produto.fotoUrl).catch(() => {})
    }

    return NextResponse.json({ fotoUrl: blob.url })
}

export async function DELETE(request, { params }) {
    const negocioId = await negocioDaSessao()
    if (!negocioId) return naoAutorizado()

    const { id } = await params
    const produto = await buscarProduto(id, negocioId)

    if (!produto) {
        return NextResponse.json({ erro: 'Produto não encontrado' }, { status: 404 })
    }

    if (produto.fotoUrl) {
        await del(produto.fotoUrl).catch(() => {})
        await prisma.produto.update({
            where: { id: produto.id },
            data: { fotoUrl: null }
        })
    }

    return new NextResponse(null, { status: 204 })
}
