import { NextResponse } from 'next/server'
import { verificarCredenciais, gerarTokenMobile } from '@/lib/auth'

// Login do app mobile: devolve um JWT para ser enviado em "Authorization: Bearer <token>"
export async function POST(request) {
    const { email, senha } = await request.json().catch(() => ({}))

    if (!email || !senha) {
        return NextResponse.json({ erro: 'Email e senha são obrigatórios' }, { status: 400 })
    }

    const usuario = await verificarCredenciais(email, senha)
    if (!usuario) {
        return NextResponse.json({ erro: 'Credenciais inválidas' }, { status: 401 })
    }

    return NextResponse.json({
        token: gerarTokenMobile(usuario),
        usuario: {
            id: usuario.id,
            nome: usuario.nome,
            email: usuario.email,
            negocioId: usuario.negocioId
        }
    })
}
