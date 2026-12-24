import { getServerSession } from 'next-auth'
import { redirect } from 'next/navigation'
import { authOptions } from '@/lib/auth'
import prisma from '@/lib/prisma'
import Link from 'next/link'
import CartaoVenda from '@/components/CartaoVenda'

const FUSO = 'America/Sao_Paulo'

// lista (e não objeto) para manter a ordem: chaves numéricas iriam para o início
const PERIODOS = [
    ['hoje', 'Hoje'],
    ['7', '7 dias'],
    ['mes', 'Este mês'],
    ['30', '30 dias']
]

const ROTULOS_PAGAMENTO = {
    pix: 'Pix',
    cartao: 'Cartão',
    dinheiro: 'Dinheiro',
    outros: 'Não informado'
}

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
    if (periodo === '30') return meiaNoite(ano, mes, dia - 29)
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

function hrefVendas(aba, periodo) {
    const params = new URLSearchParams()
    if (aba === 'relatorios') params.set('aba', 'relatorios')
    params.set('periodo', periodo)
    return `/dashboard/vendas?${params.toString()}`
}

export default async function Vendas({ searchParams }) {
    const session = await getServerSession(authOptions)
    if (!session) redirect('/login')

    const params = await searchParams
    const aba = params?.aba === 'relatorios' ? 'relatorios' : 'historico'
    const periodo = PERIODOS.some(([chave]) => chave === params?.periodo) ? params.periodo : '7'

    const vendas = await prisma.venda.findMany({
        where: {
            negocioId: session.user.negocioId,
            criadoEm: { gte: inicioDoPeriodo(periodo) }
        },
        include: {
            itens: {
                include: {
                    variante: {
                        select: {
                            precoCusto: true,
                            produto: { select: { nome: true, categoria: true } }
                        }
                    }
                }
            }
        },
        orderBy: { criadoEm: 'desc' }
    })

    const totalVendido = vendas.reduce((acc, v) => acc + v.total, 0)
    const pecas = vendas.reduce((acc, v) => acc + v.itens.reduce((a, i) => a + i.quantidade, 0), 0)

    // agrupa por dia, mantendo a ordem (mais recente primeiro)
    const dias = []
    for (const venda of vendas) {
        const rotulo = rotuloDoDia(venda.criadoEm)
        if (dias.at(-1)?.rotulo !== rotulo) dias.push({ rotulo, totalDia: 0, pecasDia: 0, vendas: [] })
        const pecasVenda = venda.itens.reduce((a, i) => a + i.quantidade, 0)
        dias.at(-1).totalDia += venda.total
        dias.at(-1).pecasDia += pecasVenda
        dias.at(-1).vendas.push({
            id: venda.id,
            hora: new Intl.DateTimeFormat('pt-BR', { timeZone: FUSO, hour: '2-digit', minute: '2-digit' }).format(venda.criadoEm),
            total: reais(venda.total),
            formaPagamento: venda.formaPagamento ? ROTULOS_PAGAMENTO[venda.formaPagamento] ?? venda.formaPagamento : null,
            itens: venda.itens.map(i => `${i.quantidade}× ${i.descricao}`)
        })
    }

    // métricas da sub-aba de Relatórios
    let custoTotal = 0
    const mapaPagamentos = new Map([
        ['pix', { chave: 'pix', rotulo: 'Pix', vendas: 0, total: 0 }],
        ['cartao', { chave: 'cartao', rotulo: 'Cartão', vendas: 0, total: 0 }],
        ['dinheiro', { chave: 'dinheiro', rotulo: 'Dinheiro', vendas: 0, total: 0 }]
    ])
    const mapaItens = new Map()
    const mapaCategorias = new Map()

    for (const venda of vendas) {
        const chavePag = venda.formaPagamento && ROTULOS_PAGAMENTO[venda.formaPagamento]
            ? venda.formaPagamento
            : 'outros'

        if (!mapaPagamentos.has(chavePag)) {
            mapaPagamentos.set(chavePag, {
                chave: chavePag,
                rotulo: ROTULOS_PAGAMENTO[chavePag] ?? chavePag,
                vendas: 0,
                total: 0
            })
        }
        const regPag = mapaPagamentos.get(chavePag)
        regPag.vendas += 1
        regPag.total += venda.total

        for (const item of venda.itens) {
            const custoUnit = item.custoUnitario ?? item.variante?.precoCusto ?? 0
            const receitaItem = item.quantidade * item.precoUnitario
            const custoItem = item.quantidade * custoUnit
            custoTotal += custoItem

            const regItem = mapaItens.get(item.descricao) ?? {
                descricao: item.descricao,
                quantidade: 0,
                receita: 0,
                lucro: 0
            }
            regItem.quantidade += item.quantidade
            regItem.receita += receitaItem
            regItem.lucro += receitaItem - custoItem
            mapaItens.set(item.descricao, regItem)

            const nomeCat = item.variante?.produto?.categoria?.trim() || 'Outros'
            const chaveCat = nomeCat.toLowerCase()
            const regCat = mapaCategorias.get(chaveCat) ?? {
                categoria: nomeCat,
                pecas: 0,
                receita: 0
            }
            regCat.pecas += item.quantidade
            regCat.receita += receitaItem
            mapaCategorias.set(chaveCat, regCat)
        }
    }

    const lucroBruto = totalVendido - custoTotal
    const margemPct = totalVendido > 0 ? Math.round((lucroBruto / totalVendido) * 100) : 0
    const ticketMedio = vendas.length > 0 ? totalVendido / vendas.length : 0

    const listaPagamentos = [...mapaPagamentos.values()].filter(
        p => p.chave !== 'outros' || p.vendas > 0
    )
    const topItens = [...mapaItens.values()]
        .sort((a, b) => b.quantidade - a.quantidade || b.receita - a.receita)
        .slice(0, 10)
    const listaCategorias = [...mapaCategorias.values()].sort((a, b) => b.receita - a.receita)
    const maiorDia = dias.reduce((max, d) => Math.max(max, d.totalDia), 0)

    return (
        <div className="max-w-2xl mx-auto px-4 py-6">
            <div className="flex items-baseline justify-between mb-3">
                <h1 className="text-xl font-medium text-gray-900">Vendas</h1>
            </div>

            <div className="flex gap-5 border-b border-gray-200 mb-4">
                <Link
                    href={hrefVendas('historico', periodo)}
                    className={`text-sm font-medium pb-2 border-b-2 ${
                        aba === 'historico'
                            ? 'text-gray-900 border-gray-900'
                            : 'text-gray-500 border-transparent hover:text-gray-800'
                    }`}
                >
                    Histórico
                </Link>
                <Link
                    href={hrefVendas('relatorios', periodo)}
                    className={`text-sm font-medium pb-2 border-b-2 ${
                        aba === 'relatorios'
                            ? 'text-gray-900 border-gray-900'
                            : 'text-gray-500 border-transparent hover:text-gray-800'
                    }`}
                >
                    Relatórios
                </Link>
            </div>

            <div className="flex flex-wrap gap-2 mb-5">
                {PERIODOS.map(([chave, rotulo]) => (
                    <Link
                        key={chave}
                        href={hrefVendas(aba, chave)}
                        className={`text-sm px-3.5 py-1.5 rounded-lg border ${
                            periodo === chave
                                ? 'bg-gray-900 text-white border-gray-900'
                                : 'border-gray-300 text-gray-700 hover:bg-gray-100'
                        }`}
                    >
                        {rotulo}
                    </Link>
                ))}
            </div>

            {aba === 'historico' ? (
                <>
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
                </>
            ) : (
                <div className="flex flex-col gap-6">
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        <div className="bg-gray-50 rounded-xl p-3">
                            <p className="text-xs text-gray-500">Faturamento</p>
                            <p className="text-lg font-medium text-gray-900 mt-0.5">{reais(totalVendido)}</p>
                            <p className="text-xs text-gray-400 mt-0.5">
                                {vendas.length} {vendas.length === 1 ? 'venda' : 'vendas'} · {pecas} {pecas === 1 ? 'peça' : 'peças'}
                            </p>
                        </div>
                        <div className="bg-gray-50 rounded-xl p-3">
                            <p className="text-xs text-gray-500">Custo das peças</p>
                            <p className="text-lg font-medium text-gray-900 mt-0.5">{reais(custoTotal)}</p>
                            <p className="text-xs text-gray-400 mt-0.5">custo unitário registrado</p>
                        </div>
                        <div className="bg-gray-50 rounded-xl p-3">
                            <p className="text-xs text-gray-500">Lucro bruto</p>
                            <p className={`text-lg font-medium mt-0.5 ${lucroBruto >= 0 ? 'text-gray-900' : 'text-red-600'}`}>
                                {reais(lucroBruto)}
                            </p>
                            <p className="text-xs text-gray-400 mt-0.5">margem de {margemPct}%</p>
                        </div>
                        <div className="bg-gray-50 rounded-xl p-3">
                            <p className="text-xs text-gray-500">Ticket médio</p>
                            <p className="text-lg font-medium text-gray-900 mt-0.5">{reais(ticketMedio)}</p>
                            <p className="text-xs text-gray-400 mt-0.5">por venda realizada</p>
                        </div>
                    </div>

                    {vendas.length === 0 ? (
                        <p className="text-base text-gray-500">
                            Nenhuma venda registrada neste período para gerar gráficos e rankings.
                        </p>
                    ) : (
                        <>
                            <section className="border border-gray-200 rounded-xl p-4">
                                <h2 className="text-sm font-medium text-gray-900 mb-3">Por forma de pagamento</h2>
                                <div className="flex flex-col gap-3">
                                    {listaPagamentos.map(pag => {
                                        const pct = totalVendido > 0 ? Math.round((pag.total / totalVendido) * 100) : 0
                                        return (
                                            <div key={pag.chave}>
                                                <div className="flex items-baseline justify-between text-sm mb-1">
                                                    <span className="text-gray-800 font-medium">
                                                        {pag.rotulo}
                                                        <span className="text-xs text-gray-400 font-normal ml-2">
                                                            {pag.vendas} {pag.vendas === 1 ? 'venda' : 'vendas'} · {pct}%
                                                        </span>
                                                    </span>
                                                    <span className="text-gray-900 font-medium">{reais(pag.total)}</span>
                                                </div>
                                                <div className="w-full h-2 bg-gray-100 rounded-full overflow-hidden">
                                                    <div
                                                        className="h-full bg-gray-900 rounded-full"
                                                        style={{ width: `${Math.max(pag.total > 0 ? 3 : 0, pct)}%` }}
                                                    />
                                                </div>
                                            </div>
                                        )
                                    })}
                                </div>
                            </section>

                            <section className="border border-gray-200 rounded-xl p-4">
                                <h2 className="text-sm font-medium text-gray-900 mb-3">Itens mais vendidos</h2>
                                <div className="divide-y divide-gray-100">
                                    {topItens.map((item, idx) => (
                                        <div key={item.descricao} className="py-2 first:pt-0 last:pb-0 flex items-baseline justify-between gap-3">
                                            <div className="min-w-0 flex-1">
                                                <span className="text-xs text-gray-400 mr-2">{idx + 1}.</span>
                                                <span className="text-sm text-gray-900">{item.descricao}</span>
                                                <span className="text-xs text-gray-500 ml-2">{item.quantidade} un.</span>
                                            </div>
                                            <div className="text-right flex-shrink-0">
                                                <span className="text-sm font-medium text-gray-900">{reais(item.receita)}</span>
                                                <span className="block text-xs text-gray-400">
                                                    lucro {reais(item.lucro)}
                                                </span>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </section>

                            <section className="border border-gray-200 rounded-xl p-4">
                                <h2 className="text-sm font-medium text-gray-900 mb-3">Por categoria</h2>
                                <div className="flex flex-col gap-3">
                                    {listaCategorias.map(cat => {
                                        const pct = totalVendido > 0 ? Math.round((cat.receita / totalVendido) * 100) : 0
                                        return (
                                            <div key={cat.categoria}>
                                                <div className="flex items-baseline justify-between text-sm mb-1">
                                                    <span className="text-gray-800">
                                                        {cat.categoria}
                                                        <span className="text-xs text-gray-400 ml-2">
                                                            {cat.pecas} {cat.pecas === 1 ? 'peça' : 'peças'} · {pct}%
                                                        </span>
                                                    </span>
                                                    <span className="text-gray-900 font-medium">{reais(cat.receita)}</span>
                                                </div>
                                                <div className="w-full h-1.5 bg-gray-100 rounded-full overflow-hidden">
                                                    <div
                                                        className="h-full bg-gray-700 rounded-full"
                                                        style={{ width: `${Math.max(cat.receita > 0 ? 3 : 0, pct)}%` }}
                                                    />
                                                </div>
                                            </div>
                                        )
                                    })}
                                </div>
                            </section>

                            <section className="border border-gray-200 rounded-xl p-4">
                                <h2 className="text-sm font-medium text-gray-900 mb-3">Faturamento por dia</h2>
                                <div className="flex flex-col gap-2.5">
                                    {dias.map(dia => {
                                        const largura = maiorDia > 0 ? Math.round((dia.totalDia / maiorDia) * 100) : 0
                                        return (
                                            <div key={dia.rotulo}>
                                                <div className="flex items-baseline justify-between text-sm mb-1">
                                                    <span className="text-gray-700">
                                                        {dia.rotulo}
                                                        <span className="text-xs text-gray-400 ml-2">
                                                            {dia.vendas.length} {dia.vendas.length === 1 ? 'venda' : 'vendas'} · {dia.pecasDia} {dia.pecasDia === 1 ? 'peça' : 'peças'}
                                                        </span>
                                                    </span>
                                                    <span className="text-gray-900 font-medium">{reais(dia.totalDia)}</span>
                                                </div>
                                                <div className="w-full h-1.5 bg-gray-100 rounded-full overflow-hidden">
                                                    <div
                                                        className="h-full bg-gray-500 rounded-full"
                                                        style={{ width: `${Math.max(dia.totalDia > 0 ? 3 : 0, largura)}%` }}
                                                    />
                                                </div>
                                            </div>
                                        )
                                    })}
                                </div>
                            </section>
                        </>
                    )}
                </div>
            )}
        </div>
    )
}
