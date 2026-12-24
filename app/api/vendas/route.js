import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { negocioDaSessao, naoAutorizado } from '@/lib/auth'

const FORMAS_PAGAMENTO = ['pix', 'cartao', 'dinheiro']

export async function POST(request) {
    const negocioId = await negocioDaSessao()
    if (!negocioId) return naoAutorizado()

    const { itens, formaPagamento } = await request.json()

    if (!Array.isArray(itens) || itens.length === 0) {
        return NextResponse.json({ erro: 'Carrinho vazio' }, { status: 400 })
    }

    if (
        formaPagamento !== undefined &&
        formaPagamento !== null &&
        !FORMAS_PAGAMENTO.includes(formaPagamento)
    ) {
        return NextResponse.json({ erro: 'Forma de pagamento inválida' }, { status: 400 })
    }

    // tudo numa transação: se algum item faltar, nenhuma baixa é feita e a venda não é registrada
    try {
        const venda = await prisma.$transaction(async (tx) => {
            const itensVenda = []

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

                const variante = await tx.variante.findUnique({
                    where: { id: Number(item.varianteId) },
                    include: { produto: true }
                })

                itensVenda.push({
                    varianteId: variante.id,
                    descricao: [variante.produto.nome, variante.tamanho, variante.cor].filter(Boolean).join(' · '),
                    quantidade,
                    precoUnitario: variante.precoVenda ?? 0,
                    custoUnitario: variante.precoCusto ?? 0
                })
            }

            const total = itensVenda.reduce((acc, i) => acc + i.quantidade * i.precoUnitario, 0)

            return tx.venda.create({
                data: {
                    negocioId,
                    total,
                    formaPagamento: formaPagamento ?? null,
                    itens: { create: itensVenda }
                }
            })
        })

        return NextResponse.json({ mensagem: 'Venda registrada', id: venda.id }, { status: 201 })
    } catch (e) {
        return NextResponse.json({ erro: e.message }, { status: 400 })
    }
}
