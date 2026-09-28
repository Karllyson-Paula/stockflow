// Cria um negócio e o usuário dono dele (não há cadastro público no app).
// Uso: npm run criar-usuario
// O banco usado é o do DATABASE_URL (do .env ou da linha de comando).

import { createInterface } from 'node:readline/promises'
import { stdin, stdout } from 'node:process'
import bcrypt from 'bcryptjs'
import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()
const rl = createInterface({ input: stdin })
const linhas = rl[Symbol.asyncIterator]()

async function perguntar(texto, padrao) {
    stdout.write(padrao ? `${texto} [${padrao}]: ` : `${texto}: `)
    const { value = '' } = await linhas.next()
    return value.trim() || padrao || ''
}

try {
    const nomeNegocio = await perguntar('Nome do negócio')
    const segmento = await perguntar('Segmento', 'vestuário')
    const nome = await perguntar('Nome da pessoa')
    const email = (await perguntar('E-mail de login')).toLowerCase()
    const senha = await perguntar('Senha (mín. 8 caracteres)')

    if (!nomeNegocio || !nome || !email || senha.length < 8) {
        throw new Error('Preencha todos os campos; a senha precisa de 8+ caracteres.')
    }

    if (await prisma.usuario.findUnique({ where: { email } })) {
        throw new Error(`O e-mail ${email} já está cadastrado.`)
    }

    const usuario = await prisma.usuario.create({
        data: {
            nome,
            email,
            senha: await bcrypt.hash(senha, 10),
            role: 'admin',
            negocio: { create: { nome: nomeNegocio, segmento } }
        }
    })

    console.log(`\nPronto! ${nome} pode entrar com ${email} (negócio #${usuario.negocioId}).`)
} catch (e) {
    console.error(`\nErro: ${e.message}`)
    process.exitCode = 1
} finally {
    rl.close()
    await prisma.$disconnect()
}
