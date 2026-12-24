import { getServerSession } from 'next-auth'
import { redirect } from 'next/navigation'
import { authOptions } from '@/lib/auth'
import prisma from '@/lib/prisma'
import Link from 'next/link'
import ListaProdutos from '@/components/ListaProdutos'
import AlertaEstoqueBaixo from '@/components/AlertaEstoqueBaixo'
import BotaoPlanilha from '@/components/BotaoPlanilha'

export default async function Dashboard() {
    const session = await getServerSession(authOptions)
    if (!session) redirect('/login')

    const [produtos, negocio] = await Promise.all([
        prisma.produto.findMany({
            where: { negocioId: session.user.negocioId },
            include: { variantes: { orderBy: { id: 'asc' } } },
            orderBy: { nome: 'asc' }
        }),
        prisma.negocio.findUnique({
            where: { id: session.user.negocioId }
        })
    ])

    const itensEstoqueBaixo = produtos.flatMap(p =>
        p.variantes
            .filter(v => v.quantidade <= negocio.alertaMin)
            .map(v => ({
                id: v.id,
                produtoId: p.id,
                nome: p.nome,
                tamanho: v.tamanho,
                cor: v.cor,
                quantidade: v.quantidade
            }))
    )

    return (
        <div className="max-w-2xl mx-auto px-4 py-6">
            <AlertaEstoqueBaixo alertaMin={negocio.alertaMin} itens={itensEstoqueBaixo} />

            <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
                <h1 className="text-xl font-medium text-gray-900">
                    Olá, {session.user.name}
                </h1>
                <div className="flex items-center gap-2">
                    <BotaoPlanilha temProdutos={produtos.length > 0} />
                    <Link
                        href="/dashboard/produtos/novo"
                        className="text-base text-gray-700 border border-gray-300 rounded-lg px-4 py-2 hover:bg-gray-100"
                    >
                        + Novo produto
                    </Link>
                </div>
            </div>

            {produtos.length === 0 ? (
                <p className="text-base text-gray-500">Nenhum produto cadastrado</p>
            ) : (
                <ListaProdutos
                    key={produtos.map(p => `${p.id}:${p.variantes.length}:${p.variantes.reduce((a, v) => a + v.quantidade, 0)}`).join(',')}
                    produtos={produtos}
                />
            )}
        </div>
    )
}
