import { NextResponse } from 'next/server'
import prisma from "@/lib/prisma"
import { negocioDaSessao, naoAutorizado } from '@/lib/auth'

export async function POST(request) {
    const negocioId = await negocioDaSessao()
    if (!negocioId) return naoAutorizado()

    const { itens } = await request.json()

    if (!Array.isArray(itens) || itens.length === 0) {
        return NextResponse.json({ erro: 'Carrinho vazio' }, { status: 400 })
    }

    // tudo numa transação: se algum item faltar, nenhuma baixa é feita
    try {
        await prisma.$transaction(async (tx) => {
            for (const item of itens) {
                const quantidade = Number(item.quantidade)
                if (!Number.isInteger(quantidade) || quantidade <= 0) {
                    throw new Error('Quantidade inválida')
                }

                // decrementa só se a variante é do negócio e tem estoque suficiente
                const { count } = await tx.variante.updateMany({
                    where: {
                        id: Number(item.varianteId),
                        produto: { negocioId },
                        quantidade: { gte: quantidade }
                    },
                    data: { quantidade: { decrement: quantidade } }
                })

                if (count === 0) {
                    throw new Error('Estoque insuficiente')
                }
            }
        })
    } catch (e) {
        return NextResponse.json({ erro: e.message }, { status: 400 })
    }

    return NextResponse.json({ mensagem: 'Venda registrada' }, { status: 201 })
}
