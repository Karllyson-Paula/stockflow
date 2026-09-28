import bcrypt from 'bcryptjs'
import prisma from '@/lib/prisma'
import { NextResponse } from 'next/server'

// Configuração inicial: só funciona enquanto o banco não tem nenhum usuário.
// Depois do primeiro acesso, novos usuários são criados com `npm run criar-usuario`.

export async function GET() {
    const total = await prisma.usuario.count()
    return NextResponse.json({ disponivel: total === 0 })
}

export async function POST(request) {
    const { nomeNegocio, segmento, nome, email, senha } = await request.json()

    if (!nomeNegocio || !nome || !email || !senha) {
        return NextResponse.json({ erro: 'Preencha todos os campos' }, { status: 400 })
    }

    if (senha.length < 8) {
        return NextResponse.json({ erro: 'A senha precisa ter pelo menos 8 caracteres' }, { status: 400 })
    }

    const senhaCriptografada = await bcrypt.hash(senha, 10)

    try {
        // Serializable: dois envios simultâneos não criam dois "primeiros" usuários
        await prisma.$transaction(async (tx) => {
            if (await tx.usuario.count() > 0) {
                throw new Error('JA_CONFIGURADO')
            }

            await tx.usuario.create({
                data: {
                    nome,
                    email: email.trim().toLowerCase(),
                    senha: senhaCriptografada,
                    role: 'admin',
                    negocio: { create: { nome: nomeNegocio, segmento: segmento || 'vestuário' } }
                }
            })
        }, { isolationLevel: 'Serializable' })
    } catch {
        return NextResponse.json({ erro: 'O sistema já foi configurado. Faça login.' }, { status: 403 })
    }

    return NextResponse.json({ mensagem: 'Acesso criado' }, { status: 201 })
}
