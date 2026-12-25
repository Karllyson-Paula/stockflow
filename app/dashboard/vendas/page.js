import { getServerSession } from 'next-auth'
import { redirect } from 'next/navigation'
import { authOptions } from '@/lib/auth'
import Link from 'next/link'
import CartaoVenda from '@/components/CartaoVenda'
import {
    PERIODOS_RAPIDOS,
    buscarRelatorioVendas
} from '@/lib/relatorioVendas'
import {
    BotoesExportarRelatorio,
    FiltroPeriodoPersonalizado
} from '@/components/ControlesRelatorioVendas'

const reais = valor => valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

function hrefVendas(aba, infoPeriodo, periodoRapido) {
    const params = new URLSearchParams()
    if (aba === 'relatorios') params.set('aba', 'relatorios')

    if (periodoRapido) {
        params.set('periodo', periodoRapido)
    } else if (infoPeriodo.personalizado) {
        params.set('de', infoPeriodo.deIso)
        params.set('ate', infoPeriodo.ateIso)
    } else {
        params.set('periodo', infoPeriodo.chave)
    }

    return `/dashboard/vendas?${params.toString()}`
}

function queryPeriodo(infoPeriodo) {
    const params = new URLSearchParams()
    if (infoPeriodo.personalizado) {
        params.set('de', infoPeriodo.deIso)
        params.set('ate', infoPeriodo.ateIso)
    } else {
        params.set('periodo', infoPeriodo.chave)
    }
    return params.toString()
}

export default async function Vendas({ searchParams }) {
    const session = await getServerSession(authOptions)
    if (!session) redirect('/login')

    const params = await searchParams
    const aba = params?.aba === 'relatorios' ? 'relatorios' : 'historico'

    const relatorio = await buscarRelatorioVendas(session.user.negocioId, params)
    const {
        periodo,
        totalVendas,
        totalPecas,
        totalVendido,
        custoTotal,
        lucroBruto,
        margemPct,
        ticketMedio,
        dias,
        maiorDia,
        listaPagamentos,
        topItens,
        listaCategorias
    } = relatorio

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
                {PERIODOS_RAPIDOS.map(([chave, rotulo]) => (
                    <Link
                        key={chave}
                        href={hrefVendas(aba, periodo, chave)}
                        className={`text-sm px-3.5 py-1.5 rounded-lg border ${
                            !periodo.personalizado && periodo.chave === chave
                                ? 'bg-gray-900 text-white border-gray-900'
                                : 'border-gray-300 text-gray-700 hover:bg-gray-100'
                        }`}
                    >
                        {rotulo}
                    </Link>
                ))}
                <FiltroPeriodoPersonalizado
                    key={`${aba}:${periodo.personalizado}:${periodo.deIso}:${periodo.ateIso}`}
                    aba={aba}
                    ativo={periodo.personalizado}
                    deInicial={periodo.deIso}
                    ateInicial={periodo.ateIso}
                />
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
                            <p className="text-xl font-medium text-gray-900">{totalVendas}</p>
                        </div>
                        <div className="bg-gray-50 rounded-xl p-3">
                            <p className="text-sm text-gray-500">Peças</p>
                            <p className="text-xl font-medium text-gray-900">{totalPecas}</p>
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
                                        <CartaoVenda
                                            key={venda.id}
                                            venda={{ ...venda, total: reais(venda.totalNumero) }}
                                        />
                                    ))}
                                </div>
                            </section>
                        ))
                    )}
                </>
            ) : (
                <div className="flex flex-col gap-5">
                    <BotoesExportarRelatorio
                        queryExportacao={queryPeriodo(periodo)}
                        rotuloPeriodo={periodo.rotuloPeriodo}
                        temVendas={totalVendas > 0}
                    />

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        <div className="bg-gray-50 rounded-xl p-3">
                            <p className="text-xs text-gray-500">Faturamento</p>
                            <p className="text-lg font-medium text-gray-900 mt-0.5">{reais(totalVendido)}</p>
                            <p className="text-xs text-gray-400 mt-0.5">
                                {totalVendas} {totalVendas === 1 ? 'venda' : 'vendas'} · {totalPecas} {totalPecas === 1 ? 'peça' : 'peças'}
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

                    {totalVendas === 0 ? (
                        <p className="text-base text-gray-500">
                            Nenhuma venda registrada neste período para gerar gráficos, rankings ou exportação.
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
