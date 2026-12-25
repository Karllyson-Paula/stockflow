import prisma from './prisma'

export const FUSO_BRASILIA = 'America/Sao_Paulo'

// lista (e não objeto) para manter a ordem: chaves numéricas iriam para o início
export const PERIODOS_RAPIDOS = [
    ['hoje', 'Hoje'],
    ['7', '7 dias'],
    ['mes', 'Este mês'],
    ['30', '30 dias']
]

export const ROTULOS_PAGAMENTO = {
    pix: 'Pix',
    cartao: 'Cartão',
    dinheiro: 'Dinheiro',
    outros: 'Não informado'
}

export function dataParaIsoBrasilia(data) {
    return new Intl.DateTimeFormat('en-CA', {
        timeZone: FUSO_BRASILIA,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
    }).format(data)
}

export function hojeEmBrasilia() {
    const iso = dataParaIsoBrasilia(new Date())
    const [ano, mes, dia] = iso.split('-').map(Number)
    return { ano, mes, dia, iso }
}

// meia-noite de Brasília em UTC (Brasília é UTC-3, sem horário de verão desde 2019)
export function meiaNoiteBrasilia(ano, mes, dia) {
    return new Date(Date.UTC(ano, mes - 1, dia, 3))
}

function parseIsoValida(texto) {
    if (typeof texto !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(texto)) return null
    const [ano, mes, dia] = texto.split('-').map(Number)
    const dt = new Date(Date.UTC(ano, mes - 1, dia))
    if (
        dt.getUTCFullYear() !== ano ||
        dt.getUTCMonth() + 1 !== mes ||
        dt.getUTCDate() !== dia
    ) {
        return null
    }
    return { ano, mes, dia, iso: texto }
}

export function isoParaBr(iso) {
    const [ano, mes, dia] = iso.split('-')
    return `${dia}/${mes}/${ano}`
}

export function resolverPeriodoVendas(params = {}) {
    const hoje = hojeEmBrasilia()
    const deParsed = parseIsoValida(params?.de)
    const ateParsed = parseIsoValida(params?.ate)

    if (deParsed || ateParsed) {
        let ini = deParsed ?? ateParsed
        let fim = ateParsed ?? hoje
        if (ini.iso > fim.iso) {
            const temp = ini
            ini = fim
            fim = temp
        }

        const inicio = meiaNoiteBrasilia(ini.ano, ini.mes, ini.dia)
        const fimExclusivo = meiaNoiteBrasilia(fim.ano, fim.mes, fim.dia + 1)
        const rotuloPeriodo =
            ini.iso === fim.iso
                ? isoParaBr(ini.iso)
                : `${isoParaBr(ini.iso)} a ${isoParaBr(fim.iso)}`

        return {
            chave: 'personalizado',
            personalizado: true,
            inicio,
            fimExclusivo,
            deIso: ini.iso,
            ateIso: fim.iso,
            rotuloPeriodo
        }
    }

    const periodo = PERIODOS_RAPIDOS.some(([c]) => c === params?.periodo) ? params.periodo : '7'
    const fimExclusivo = meiaNoiteBrasilia(hoje.ano, hoje.mes, hoje.dia + 1)

    let inicio
    let prefixo
    if (periodo === 'hoje') {
        inicio = meiaNoiteBrasilia(hoje.ano, hoje.mes, hoje.dia)
        prefixo = 'Hoje'
    } else if (periodo === 'mes') {
        inicio = meiaNoiteBrasilia(hoje.ano, hoje.mes, 1)
        prefixo = 'Este mês'
    } else if (periodo === '30') {
        inicio = meiaNoiteBrasilia(hoje.ano, hoje.mes, hoje.dia - 29)
        prefixo = 'Últimos 30 dias'
    } else {
        inicio = meiaNoiteBrasilia(hoje.ano, hoje.mes, hoje.dia - 6)
        prefixo = 'Últimos 7 dias'
    }

    const deIso = dataParaIsoBrasilia(inicio)
    const ateIso = hoje.iso
    const intervaloTexto = deIso === ateIso ? isoParaBr(deIso) : `${isoParaBr(deIso)} a ${isoParaBr(ateIso)}`

    return {
        chave: periodo,
        personalizado: false,
        inicio,
        fimExclusivo,
        deIso,
        ateIso,
        rotuloPeriodo: `${prefixo} (${intervaloTexto})`
    }
}

function rotuloDoDia(data) {
    const chave = d => new Intl.DateTimeFormat('pt-BR', { timeZone: FUSO_BRASILIA, dateStyle: 'short' }).format(d)
    const agora = new Date()
    const ontem = new Date(agora.getTime() - 24 * 60 * 60 * 1000)

    const diaMes = new Intl.DateTimeFormat('pt-BR', {
        timeZone: FUSO_BRASILIA,
        day: '2-digit',
        month: '2-digit'
    }).format(data)

    if (chave(data) === chave(agora)) return `Hoje, ${diaMes}`
    if (chave(data) === chave(ontem)) return `Ontem, ${diaMes}`

    const semana = new Intl.DateTimeFormat('pt-BR', {
        timeZone: FUSO_BRASILIA,
        weekday: 'long'
    }).format(data)
    return `${semana.charAt(0).toUpperCase()}${semana.slice(1)}, ${diaMes}`
}

export async function buscarRelatorioVendas(negocioId, params = {}) {
    const infoPeriodo = resolverPeriodoVendas(params)

    const [negocio, vendas] = await Promise.all([
        prisma.negocio.findUnique({
            where: { id: negocioId },
            select: { nome: true }
        }),
        prisma.venda.findMany({
            where: {
                negocioId,
                criadoEm: {
                    gte: infoPeriodo.inicio,
                    lt: infoPeriodo.fimExclusivo
                }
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
    ])

    const totalVendido = vendas.reduce((acc, v) => acc + v.total, 0)
    const totalPecas = vendas.reduce(
        (acc, v) => acc + v.itens.reduce((a, i) => a + i.quantidade, 0),
        0
    )

    const dias = []
    let custoTotal = 0
    const mapaPagamentos = new Map([
        ['pix', { chave: 'pix', rotulo: 'Pix', vendas: 0, total: 0 }],
        ['cartao', { chave: 'cartao', rotulo: 'Cartão', vendas: 0, total: 0 }],
        ['dinheiro', { chave: 'dinheiro', rotulo: 'Dinheiro', vendas: 0, total: 0 }]
    ])
    const mapaItens = new Map()
    const mapaCategorias = new Map()
    const linhasCsv = []

    for (const venda of vendas) {
        const rotulo = rotuloDoDia(venda.criadoEm)
        const dataBr = new Intl.DateTimeFormat('pt-BR', {
            timeZone: FUSO_BRASILIA,
            day: '2-digit',
            month: '2-digit',
            year: 'numeric'
        }).format(venda.criadoEm)
        const horaBr = new Intl.DateTimeFormat('pt-BR', {
            timeZone: FUSO_BRASILIA,
            hour: '2-digit',
            minute: '2-digit'
        }).format(venda.criadoEm)

        const formaRotulo = venda.formaPagamento
            ? ROTULOS_PAGAMENTO[venda.formaPagamento] ?? venda.formaPagamento
            : null

        if (dias.at(-1)?.rotulo !== rotulo) {
            dias.push({
                rotulo,
                dataBr,
                totalDia: 0,
                custoDia: 0,
                lucroDia: 0,
                pecasDia: 0,
                vendas: []
            })
        }

        const pecasVenda = venda.itens.reduce((a, i) => a + i.quantidade, 0)
        let custoVenda = 0

        const chavePag =
            venda.formaPagamento && ROTULOS_PAGAMENTO[venda.formaPagamento]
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
            const lucroItem = receitaItem - custoItem

            custoTotal += custoItem
            custoVenda += custoItem

            const regItem = mapaItens.get(item.descricao) ?? {
                descricao: item.descricao,
                quantidade: 0,
                receita: 0,
                lucro: 0
            }
            regItem.quantidade += item.quantidade
            regItem.receita += receitaItem
            regItem.lucro += lucroItem
            mapaItens.set(item.descricao, regItem)

            const nomeCat = item.variante?.produto?.categoria?.trim() || 'Outros'
            const chaveCat = nomeCat.toLowerCase()
            const regCat = mapaCategorias.get(chaveCat) ?? {
                categoria: nomeCat,
                pecas: 0,
                receita: 0,
                custo: 0,
                lucro: 0
            }
            regCat.pecas += item.quantidade
            regCat.receita += receitaItem
            regCat.custo += custoItem
            regCat.lucro += lucroItem
            mapaCategorias.set(chaveCat, regCat)

            linhasCsv.push({
                data: dataBr,
                hora: horaBr,
                vendaId: venda.id,
                formaPagamento: formaRotulo ?? 'Não informado',
                descricao: item.descricao,
                categoria: nomeCat,
                quantidade: item.quantidade,
                precoUnitario: item.precoUnitario,
                custoUnitario: custoUnit,
                receita: receitaItem,
                custoTotal: custoItem,
                lucro: lucroItem
            })
        }

        const diaAtual = dias.at(-1)
        diaAtual.totalDia += venda.total
        diaAtual.custoDia += custoVenda
        diaAtual.lucroDia += venda.total - custoVenda
        diaAtual.pecasDia += pecasVenda
        diaAtual.vendas.push({
            id: venda.id,
            hora: horaBr,
            totalNumero: venda.total,
            formaPagamento: formaRotulo,
            itens: venda.itens.map(i => `${i.quantidade}× ${i.descricao}`)
        })
    }

    const lucroBruto = totalVendido - custoTotal
    const margemPct = totalVendido > 0 ? Math.round((lucroBruto / totalVendido) * 100) : 0
    const ticketMedio = vendas.length > 0 ? totalVendido / vendas.length : 0

    const listaPagamentos = [...mapaPagamentos.values()].filter(
        p => p.chave !== 'outros' || p.vendas > 0
    )
    const todosItensOrdenados = [...mapaItens.values()].sort(
        (a, b) => b.quantidade - a.quantidade || b.receita - a.receita
    )
    const listaCategorias = [...mapaCategorias.values()].sort((a, b) => b.receita - a.receita)
    const maiorDia = dias.reduce((max, d) => Math.max(max, d.totalDia), 0)

    return {
        nomeNegocio: negocio?.nome ?? 'StockFlow',
        periodo: infoPeriodo,
        totalVendas: vendas.length,
        totalPecas,
        totalVendido,
        custoTotal,
        lucroBruto,
        margemPct,
        ticketMedio,
        dias,
        maiorDia,
        listaPagamentos,
        topItens: todosItensOrdenados.slice(0, 10),
        topItensPdf: todosItensOrdenados.slice(0, 15),
        listaCategorias,
        linhasCsv
    }
}

function escaparCelulaCsv(valor) {
    if (valor === null || valor === undefined) return ''
    const texto = String(valor).replace(/\r?\n+/g, ' ').trim()
    if (texto.includes(',') || texto.includes(';') || texto.includes('"')) {
        return `"${texto.replace(/"/g, '""')}"`
    }
    return texto
}

const decimalCsv = n => Number(n ?? 0).toFixed(2)

export function gerarCsvRelatorioVendas(relatorio) {
    const cabecalho = [
        'Data',
        'Hora',
        'Venda',
        'Forma de Pagamento',
        'Item',
        'Categoria',
        'Quantidade',
        'Preço Unitário',
        'Custo Unitário',
        'Receita',
        'Custo Total',
        'Lucro'
    ]

    const linhas = [cabecalho.map(escaparCelulaCsv).join(',')]

    for (const l of relatorio.linhasCsv) {
        linhas.push(
            [
                l.data,
                l.hora,
                l.vendaId,
                l.formaPagamento,
                l.descricao,
                l.categoria,
                l.quantidade,
                decimalCsv(l.precoUnitario),
                decimalCsv(l.custoUnitario),
                decimalCsv(l.receita),
                decimalCsv(l.custoTotal),
                decimalCsv(l.lucro)
            ]
                .map(escaparCelulaCsv)
                .join(',')
        )
    }

    return `\uFEFF${linhas.join('\r\n')}\r\n`
}
