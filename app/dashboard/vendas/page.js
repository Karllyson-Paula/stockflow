import { getServerSession } from 'next-auth'
import { redirect } from 'next/navigation'
import { authOptions } from '@/lib/auth'
import prisma from '@/lib/prisma'
import Link from 'next/link'
import CartaoVenda from '@/components/CartaoVenda'

const FUSO = 'America/Sao_Paulo'

// lista (e não objeto) para manter a ordem: chaves numéricas como '7' iriam para o início
const PERIODOS = [
    ['hoje', 'Hoje'],
    ['7', '7 dias'],
    ['mes', 'Este mês']
]

// data (ano, mês, dia) de agora no horário de Brasília
function hojeEmBrasilia() {
    const partes = new Intl.DateTimeFormat('en-CA', { timeZone: FUSO, year: 'numeric', month: '2-digit', day: '2-digit' })
        .format(new Date())
        .split('-')
        .map(Number)
    return { ano: partes[0], mes: partes[1], dia: partes[2] }
}

// meia-noite de Brasília em UTC (Brasília é UTC-3, sem horário de verão desde 2019)
function meiaNoite(ano, mes, dia) {
    return new Date(Date.UTC(ano, mes - 1, dia, 3))
}

function inicioDoPeriodo(periodo) {
    const { ano, mes, dia } = hojeEmBrasilia()
    if (periodo === 'hoje') return meiaNoite(ano, mes, dia)
    if (periodo === 'mes') return meiaNoite(ano, mes, 1)
    return meiaNoite(ano, mes, dia - 6)
}

function rotuloDoDia(data) {
    const chave = d => new Intl.DateTimeFormat('pt-BR', { timeZone: FUSO, dateStyle: 'short' }).format(d)
    const agora = new Date()
    const ontem = new Date(agora.getTime() - 24 * 60 * 60 * 1000)

    const diaMes = new Intl.DateTimeFormat('pt-BR', { timeZone: FUSO, day: '2-digit', month: '2-digit' }).format(data)
    if (chave(data) === chave(agora)) return `Hoje, ${diaMes}`
    if (chave(data) === chave(ontem)) return `Ontem, ${diaMes}`

    const semana = new Intl.DateTimeFormat('pt-BR', { timeZone: FUSO, weekday: 'long' }).format(data)
    return `${semana.charAt(0).toUpperCase()}${semana.slice(1)}, ${diaMes}`
}

const reais = valor => valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

export default async function Vendas({ searchParams }) {
    const session = await getServerSession(authOptions)
    if (!session) redirect('/login')
    const { periodo: periodoParam } = await searchParams
    const periodo = PERIODOS.some(([chave]) => chave === periodoParam) ? periodoParam : '7'

    const vendas = await prisma.venda.findMany({
        where: {
            negocioId: session.user.negocioId,
            criadoEm: { gte: inicioDoPeriodo(periodo) }
        },
        include: { itens: true },
        orderBy: { criadoEm: 'desc' }
    })

    const totalVendido = vendas.reduce((acc, v) => acc + v.total, 0)
    const pecas = vendas.reduce((acc, v) => acc + v.itens.reduce((a, i) => a + i.quantidade, 0), 0)

    // agrupa por dia, mantendo a ordem (mais recente primeiro)
    const dias = []
    for (const venda of vendas) {
        const rotulo = rotuloDoDia(venda.criadoEm)
        if (dias.at(-1)?.rotulo !== rotulo) dias.push({ rotulo, vendas: [] })
        dias.at(-1).vendas.push({
            id: venda.id,
            hora: new Intl.DateTimeFormat('pt-BR', { timeZone: FUSO, hour: '2-digit', minute: '2-digit' }).format(venda.criadoEm),
            total: reais(venda.total),
            itens: venda.itens.map(i => `${i.quantidade}× ${i.descricao}`)
        })
    }

    return (
        <div className="max-w-2xl mx-auto px-4 py-6">
            <h1 className="text-xl font-medium text-gray-900 mb-4">Vendas</h1>

            <div className="flex gap-2 mb-4">
                {PERIODOS.map(([chave, rotulo]) => (
                    <Link
                     key={chave}
                     href={`/dashboard/vendas?periodo=${chave}`}
                     className={`text-base px-4 py-2 rounded-lg border ${periodo === chave ? 'bg-gray-900 text-white border-gray-900' : 'border-gray-300 text-gray-700 hover:bg-gray-100'}`}
                    >
                        {rotulo}
                    </Link>
                ))}
            </div>

            <div className="grid grid-cols-3 gap-3 mb-6">
                <div className="bg-gray-50 rounded-xl p-3">
                    <p className="text-sm text-gray-500">Total vendido</p>
                    <p className="text-xl font-medium text-gray-900">{reais(totalVendido)}</p>
                </div>
                <div className="bg-gray-50 rounded-xl p-3">
                    <p className="text-sm text-gray-500">Vendas</p>
                    <p className="text-xl font-medium text-gray-900">{vendas.length}</p>
                </div>
                <div className="bg-gray-50 rounded-xl p-3">
                    <p className="text-sm text-gray-500">Peças</p>
                    <p className="text-xl font-medium text-gray-900">{pecas}</p>
                </div>
            </div>

            {dias.length === 0 ? (
                <p className="text-base text-gray-500">Nenhuma venda neste período.</p>
            ) : (
                dias.map(dia => (
                    <section key={dia.rotulo} className="mb-6">
                        <h2 className="text-sm font-medium text-gray-500 mb-2">{dia.rotulo}</h2>
                        <div className="flex flex-col gap-2">
                            {dia.vendas.map(venda => (
                                <CartaoVenda key={venda.id} venda={venda} />
                            ))}
                        </div>
                    </section>
                ))
            )}
        </div>
    )
}
