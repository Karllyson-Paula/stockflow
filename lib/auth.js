import { getServerSession } from 'next-auth'
import { NextResponse } from 'next/server'
import { headers } from 'next/headers'
import CredentialsProvider from 'next-auth/providers/credentials'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import prisma from './prisma'

// hash de uma senha aleatória descartada: comparado quando o e-mail não existe,
// para a resposta levar o mesmo tempo e não revelar quais e-mails têm conta
const HASH_FALSO = '$2b$10$ewATLMLz.gubJkDm5FP7n.Cgq6k8JpROm/cH6jKYAmi5uZpjbjGUG'

// confere e-mail e senha; usado pelo login do site (NextAuth) e pelo login mobile
export async function verificarCredenciais(email, senha) {
    if (typeof email !== 'string' || typeof senha !== 'string' || !email || !senha) return null

    const usuario = await prisma.usuario.findUnique({
        where: { email: email.trim().toLowerCase() }
    })

    const senhaCorreta = await bcrypt.compare(senha, usuario?.senha ?? HASH_FALSO)
    return usuario && senhaCorreta ? usuario : null
}

export const authOptions = {
    providers: [
        CredentialsProvider({
            credentials: {
                email: { type: 'email' },
                password: { type: 'password' }
            },
            async authorize(credentials) {
                const usuario = await verificarCredenciais(credentials?.email, credentials?.password)
                if (!usuario) return null

                return {
                    id: usuario.id,
                    name: usuario.nome,
                    email: usuario.email,
                    role: usuario.role,
                    negocioId: usuario.negocioId
                }
            }
        })
    ],

    callbacks: {
            async jwt({ token, user }) {
        if (user) {
            token.id = user.id
            token.role = user.role
            token.negocioId = user.negocioId
            token.nome = user.name
        }
        return token
    },

    async session({ session, token }) {
        session.user.id = token.id
        session.user.role = token.role
        session.user.negocioId = token.negocioId
        session.user.nome = token.name
        return session
    }
    },

    pages: {
        signIn: '/login'
    }

}

// --- Token do app mobile ---
// O site usa a sessão do NextAuth (cookie); o app mobile usa um JWT enviado em
// "Authorization: Bearer <token>". Os dois são assinados com o NEXTAUTH_SECRET.

const AUDIENCIA_MOBILE = 'stockflow-mobile'
const VALIDADE_TOKEN_MOBILE = '30d'

export function gerarTokenMobile(usuario) {
    return jwt.sign(
        { negocioId: usuario.negocioId },
        process.env.NEXTAUTH_SECRET,
        {
            subject: String(usuario.id),
            audience: AUDIENCIA_MOBILE,
            expiresIn: VALIDADE_TOKEN_MOBILE,
            algorithm: 'HS256'
        }
    )
}

async function negocioDoTokenMobile(token) {
    try {
        const dados = jwt.verify(token, process.env.NEXTAUTH_SECRET, {
            audience: AUDIENCIA_MOBILE,
            algorithms: ['HS256']
        })

        // usuário apagado depois de gerar o token perde o acesso na hora
        const usuario = await prisma.usuario.findUnique({
            where: { id: Number(dados.sub) },
            select: { negocioId: true }
        })
        return usuario?.negocioId ?? null
    } catch {
        // token inválido, adulterado ou expirado
        return null
    }
}

// retorna o negocioId de quem fez a requisição (app mobile via token, ou site via sessão),
// ou null se não estiver autenticado
export async function negocioDaSessao() {
    const authorization = (await headers()).get('authorization')
    if (authorization?.startsWith('Bearer ')) {
        return negocioDoTokenMobile(authorization.slice('Bearer '.length).trim())
    }

    const session = await getServerSession(authOptions)
    return session?.user?.negocioId ?? null
}

export function naoAutorizado() {
    return NextResponse.json({ erro: 'Não autorizado' }, { status: 401 })
}
