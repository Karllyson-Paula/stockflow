import React from 'react'
import { Document, Page, View, Text, StyleSheet } from '@react-pdf/renderer'

// espaço ASCII para não gerar glifo ausente na fonte Helvetica padrão
const reais = valor =>
    Number(valor ?? 0)
        .toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
        .replace(/\s+/g, ' ')

const estilos = StyleSheet.create({
    pagina: {
        paddingTop: 32,
        paddingBottom: 42,
        paddingHorizontal: 32,
        fontFamily: 'Helvetica',
        backgroundColor: '#ffffff',
        color: '#111827',
        fontSize: 9.5
    },
    cabecalho: {
        borderBottomWidth: 1,
        borderBottomColor: '#e5e7eb',
        paddingBottom: 12,
        marginBottom: 16
    },
    titulo: {
        fontSize: 18,
        fontFamily: 'Helvetica-Bold',
        color: '#111827'
    },
    subtitulo: {
        fontSize: 9.5,
        color: '#6b7280',
        marginTop: 4
    },
    gradeCards: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginBottom: 18
    },
    cardResumo: {
        width: '23.8%',
        backgroundColor: '#f9fafb',
        borderWidth: 1,
        borderColor: '#e5e7eb',
        borderRadius: 6,
        padding: 9
    },
    cardRotulo: {
        fontSize: 8,
        color: '#6b7280',
        marginBottom: 3
    },
    cardValor: {
        fontSize: 12,
        fontFamily: 'Helvetica-Bold',
        color: '#111827'
    },
    cardDetalhe: {
        fontSize: 7.5,
        color: '#6b7280',
        marginTop: 2
    },
    secao: {
        marginBottom: 16
    },
    tituloSecao: {
        fontSize: 11.5,
        fontFamily: 'Helvetica-Bold',
        color: '#111827',
        marginBottom: 6,
        paddingBottom: 4,
        borderBottomWidth: 0.75,
        borderBottomColor: '#e5e7eb'
    },
    cabecalhoTabela: {
        flexDirection: 'row',
        paddingVertical: 5,
        paddingHorizontal: 6,
        backgroundColor: '#f3f4f6',
        borderRadius: 4,
        marginBottom: 2
    },
    textoCabecalhoTabela: {
        fontSize: 8,
        fontFamily: 'Helvetica-Bold',
        color: '#4b5563'
    },
    linhaTabela: {
        flexDirection: 'row',
        paddingVertical: 5,
        paddingHorizontal: 6,
        borderBottomWidth: 0.5,
        borderBottomColor: '#f3f4f6'
    },
    celulaTexto: {
        fontSize: 9,
        color: '#111827'
    },
    celulaSecundaria: {
        fontSize: 9,
        color: '#4b5563'
    },
    celulaNegrito: {
        fontSize: 9,
        fontFamily: 'Helvetica-Bold',
        color: '#111827'
    },
    vazio: {
        fontSize: 10,
        color: '#6b7280',
        marginTop: 8
    },
    rodape: {
        position: 'absolute',
        bottom: 16,
        left: 32,
        right: 32,
        textAlign: 'right',
        fontSize: 8,
        color: '#9ca3af'
    }
})

export default function RelatorioVendasPDF({ relatorio, geradoEm }) {
    const {
        nomeNegocio,
        periodo,
        totalVendas,
        totalPecas,
        totalVendido,
        custoTotal,
        lucroBruto,
        margemPct,
        ticketMedio,
        listaPagamentos,
        topItensPdf,
        listaCategorias,
        dias
    } = relatorio

    return (
        <Document title={`${nomeNegocio} - Relatório de Vendas`}>
            <Page size="A4" style={estilos.pagina}>
                <View style={estilos.cabecalho}>
                    <Text style={estilos.titulo}>{nomeNegocio} — Relatório de Vendas</Text>
                    <Text style={estilos.subtitulo}>
                        Período: {periodo.rotuloPeriodo} · Gerado em {geradoEm}
                    </Text>
                </View>

                <View style={estilos.gradeCards} wrap={false}>
                    <View style={estilos.cardResumo}>
                        <Text style={estilos.cardRotulo}>Faturamento</Text>
                        <Text style={estilos.cardValor}>{reais(totalVendido)}</Text>
                        <Text style={estilos.cardDetalhe}>
                            {totalVendas} {totalVendas === 1 ? 'venda' : 'vendas'} · {totalPecas}{' '}
                            {totalPecas === 1 ? 'peça' : 'peças'}
                        </Text>
                    </View>
                    <View style={estilos.cardResumo}>
                        <Text style={estilos.cardRotulo}>Custo das peças</Text>
                        <Text style={estilos.cardValor}>{reais(custoTotal)}</Text>
                        <Text style={estilos.cardDetalhe}>CMV do período</Text>
                    </View>
                    <View style={estilos.cardResumo}>
                        <Text style={estilos.cardRotulo}>Lucro bruto</Text>
                        <Text style={estilos.cardValor}>{reais(lucroBruto)}</Text>
                        <Text style={estilos.cardDetalhe}>Margem de {margemPct}%</Text>
                    </View>
                    <View style={estilos.cardResumo}>
                        <Text style={estilos.cardRotulo}>Ticket médio</Text>
                        <Text style={estilos.cardValor}>{reais(ticketMedio)}</Text>
                        <Text style={estilos.cardDetalhe}>Por venda</Text>
                    </View>
                </View>

                {totalVendas === 0 ? (
                    <Text style={estilos.vazio}>
                        Nenhuma venda registrada neste período.
                    </Text>
                ) : (
                    <>
                        <View style={estilos.secao} wrap={false}>
                            <Text style={estilos.tituloSecao}>Por forma de pagamento</Text>
                            <View style={estilos.cabecalhoTabela}>
                                <Text style={[estilos.textoCabecalhoTabela, { width: '40%' }]}>Forma</Text>
                                <Text style={[estilos.textoCabecalhoTabela, { width: '20%', textAlign: 'right' }]}>Vendas</Text>
                                <Text style={[estilos.textoCabecalhoTabela, { width: '20%', textAlign: 'right' }]}>Part. %</Text>
                                <Text style={[estilos.textoCabecalhoTabela, { width: '20%', textAlign: 'right' }]}>Receita</Text>
                            </View>
                            {listaPagamentos.map(pag => {
                                const pct = totalVendido > 0 ? Math.round((pag.total / totalVendido) * 100) : 0
                                return (
                                    <View key={pag.chave} style={estilos.linhaTabela}>
                                        <Text style={[estilos.celulaTexto, { width: '40%' }]}>{pag.rotulo}</Text>
                                        <Text style={[estilos.celulaSecundaria, { width: '20%', textAlign: 'right' }]}>{pag.vendas}</Text>
                                        <Text style={[estilos.celulaSecundaria, { width: '20%', textAlign: 'right' }]}>{pct}%</Text>
                                        <Text style={[estilos.celulaNegrito, { width: '20%', textAlign: 'right' }]}>{reais(pag.total)}</Text>
                                    </View>
                                )
                            })}
                        </View>

                        <View style={estilos.secao}>
                            <View wrap={false}>
                                <Text style={estilos.tituloSecao}>Itens mais vendidos</Text>
                                <View style={estilos.cabecalhoTabela}>
                                    <Text style={[estilos.textoCabecalhoTabela, { width: '49%' }]}>Item</Text>
                                    <Text style={[estilos.textoCabecalhoTabela, { width: '13%', textAlign: 'right' }]}>Qtd.</Text>
                                    <Text style={[estilos.textoCabecalhoTabela, { width: '19%', textAlign: 'right' }]}>Receita</Text>
                                    <Text style={[estilos.textoCabecalhoTabela, { width: '19%', textAlign: 'right' }]}>Lucro</Text>
                                </View>
                            </View>
                            {topItensPdf.map((item, idx) => (
                                <View key={item.descricao} style={estilos.linhaTabela} wrap={false}>
                                    <Text style={[estilos.celulaTexto, { width: '49%' }]}>
                                        {idx + 1}. {item.descricao}
                                    </Text>
                                    <Text style={[estilos.celulaSecundaria, { width: '13%', textAlign: 'right' }]}>
                                        {item.quantidade}
                                    </Text>
                                    <Text style={[estilos.celulaNegrito, { width: '19%', textAlign: 'right' }]}>
                                        {reais(item.receita)}
                                    </Text>
                                    <Text style={[estilos.celulaSecundaria, { width: '19%', textAlign: 'right' }]}>
                                        {reais(item.lucro)}
                                    </Text>
                                </View>
                            ))}
                        </View>

                        <View style={estilos.secao}>
                            <View wrap={false}>
                                <Text style={estilos.tituloSecao}>Por categoria</Text>
                                <View style={estilos.cabecalhoTabela}>
                                    <Text style={[estilos.textoCabecalhoTabela, { width: '37%' }]}>Categoria</Text>
                                    <Text style={[estilos.textoCabecalhoTabela, { width: '13%', textAlign: 'right' }]}>Peças</Text>
                                    <Text style={[estilos.textoCabecalhoTabela, { width: '14%', textAlign: 'right' }]}>Part. %</Text>
                                    <Text style={[estilos.textoCabecalhoTabela, { width: '18%', textAlign: 'right' }]}>Receita</Text>
                                    <Text style={[estilos.textoCabecalhoTabela, { width: '18%', textAlign: 'right' }]}>Lucro</Text>
                                </View>
                            </View>
                            {listaCategorias.map(cat => {
                                const pct = totalVendido > 0 ? Math.round((cat.receita / totalVendido) * 100) : 0
                                return (
                                    <View key={cat.categoria} style={estilos.linhaTabela} wrap={false}>
                                        <Text style={[estilos.celulaTexto, { width: '37%' }]}>{cat.categoria}</Text>
                                        <Text style={[estilos.celulaSecundaria, { width: '13%', textAlign: 'right' }]}>{cat.pecas}</Text>
                                        <Text style={[estilos.celulaSecundaria, { width: '14%', textAlign: 'right' }]}>{pct}%</Text>
                                        <Text style={[estilos.celulaNegrito, { width: '18%', textAlign: 'right' }]}>{reais(cat.receita)}</Text>
                                        <Text style={[estilos.celulaSecundaria, { width: '18%', textAlign: 'right' }]}>{reais(cat.lucro)}</Text>
                                    </View>
                                )
                            })}
                        </View>

                        <View style={estilos.secao}>
                            <View wrap={false}>
                                <Text style={estilos.tituloSecao}>Faturamento por dia</Text>
                                <View style={estilos.cabecalhoTabela}>
                                    <Text style={[estilos.textoCabecalhoTabela, { width: '36%' }]}>Dia</Text>
                                    <Text style={[estilos.textoCabecalhoTabela, { width: '14%', textAlign: 'right' }]}>Vendas</Text>
                                    <Text style={[estilos.textoCabecalhoTabela, { width: '14%', textAlign: 'right' }]}>Peças</Text>
                                    <Text style={[estilos.textoCabecalhoTabela, { width: '18%', textAlign: 'right' }]}>Receita</Text>
                                    <Text style={[estilos.textoCabecalhoTabela, { width: '18%', textAlign: 'right' }]}>Lucro</Text>
                                </View>
                            </View>
                            {dias.map(dia => (
                                <View key={dia.rotulo} style={estilos.linhaTabela} wrap={false}>
                                    <Text style={[estilos.celulaTexto, { width: '36%' }]}>{dia.rotulo}</Text>
                                    <Text style={[estilos.celulaSecundaria, { width: '14%', textAlign: 'right' }]}>{dia.vendas.length}</Text>
                                    <Text style={[estilos.celulaSecundaria, { width: '14%', textAlign: 'right' }]}>{dia.pecasDia}</Text>
                                    <Text style={[estilos.celulaNegrito, { width: '18%', textAlign: 'right' }]}>{reais(dia.totalDia)}</Text>
                                    <Text style={[estilos.celulaSecundaria, { width: '18%', textAlign: 'right' }]}>{reais(dia.lucroDia)}</Text>
                                </View>
                            ))}
                        </View>
                    </>
                )}

                <Text
                    style={estilos.rodape}
                    render={({ pageNumber, totalPages }) =>
                        totalPages > 1 ? `${pageNumber} / ${totalPages}` : ''
                    }
                    fixed
                />
            </Page>
        </Document>
    )
}
