import React from 'react'
import { Document, Page, View, Text, Image, StyleSheet } from '@react-pdf/renderer'

// espaço simples no lugar de NBSP para evitar glifo ausente na fonte Helvetica padrão do PDF
const reais = valor =>
    valor
        .toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
        .replace(/\s+/g, ' ')

function descricaoCurta(texto, limite = 120) {
    if (!texto) return null
    const limpo = texto.replace(/\s+/g, ' ').trim()
    if (!limpo) return null
    if (limpo.length <= limite) return limpo
    return `${limpo.slice(0, limite - 3).trimEnd()}...`
}

function formatarPrecoProduto(variantes) {
    const comPreco = variantes.filter(v => v.precoVenda != null)
    if (comPreco.length === 0) {
        return { unico: 'Sob consulta', porTamanho: null }
    }

    const precosUnicos = [...new Set(comPreco.map(v => v.precoVenda))]
    if (precosUnicos.length === 1 && comPreco.length === variantes.length) {
        return { unico: reais(precosUnicos[0]), porTamanho: null }
    }

    // preços diferentes entre variantes: agrupa tamanhos que têm o mesmo preço na mesma linha
    const porTamanho = new Map()
    for (const v of variantes) {
        const chave = v.tamanho?.trim() || v.cor?.trim() || 'Padrão'
        const precoTexto = v.precoVenda != null ? reais(v.precoVenda) : 'Sob consulta'
        if (!porTamanho.has(chave)) porTamanho.set(chave, new Set())
        porTamanho.get(chave).add(precoTexto)
    }

    const porFaixaDePreco = new Map()
    for (const [tamanho, valores] of porTamanho.entries()) {
        const precoFinal = [...valores].join(' / ')
        if (!porFaixaDePreco.has(precoFinal)) porFaixaDePreco.set(precoFinal, [])
        porFaixaDePreco.get(precoFinal).push(tamanho)
    }

    const lista = [...porFaixaDePreco.entries()].map(([preco, tamanhos]) => ({
        tamanho: tamanhos.join(', '),
        preco
    }))

    return { unico: null, porTamanho: lista }
}

function agruparPorCategoria(produtos) {
    const secoes = []
    for (const produto of produtos) {
        const categoria = produto.categoria || 'Outros'
        if (secoes.at(-1)?.categoria !== categoria) {
            secoes.push({ categoria, produtos: [] })
        }
        secoes.at(-1).produtos.push(produto)
    }
    return secoes
}

function emPares(lista) {
    const pares = []
    for (let i = 0; i < lista.length; i += 2) {
        pares.push([lista[i], lista[i + 1] ?? null])
    }
    return pares
}

const estilos = StyleSheet.create({
    pagina: {
        paddingTop: 32,
        paddingBottom: 40,
        paddingHorizontal: 32,
        fontFamily: 'Helvetica',
        backgroundColor: '#ffffff',
        color: '#111827'
    },
    cabecalho: {
        borderBottomWidth: 1,
        borderBottomColor: '#e5e7eb',
        paddingBottom: 12,
        marginBottom: 16
    },
    titulo: {
        fontSize: 20,
        fontFamily: 'Helvetica-Bold',
        color: '#111827'
    },
    secao: {
        marginBottom: 14
    },
    tituloCategoria: {
        fontSize: 13,
        fontFamily: 'Helvetica-Bold',
        color: '#374151',
        marginBottom: 8,
        paddingBottom: 4,
        borderBottomWidth: 0.5,
        borderBottomColor: '#e5e7eb'
    },
    linhaGrade: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginBottom: 12
    },
    card: {
        width: '48.5%',
        borderWidth: 1,
        borderColor: '#e5e7eb',
        borderRadius: 6,
        overflow: 'hidden',
        backgroundColor: '#ffffff'
    },
    colunaVazia: {
        width: '48.5%'
    },
    foto: {
        width: '100%',
        height: 140,
        objectFit: 'cover',
        backgroundColor: '#f9fafb'
    },
    semFoto: {
        width: '100%',
        height: 140,
        backgroundColor: '#f3f4f6',
        alignItems: 'center',
        justifyContent: 'center'
    },
    semFotoTexto: {
        fontSize: 9,
        color: '#9ca3af'
    },
    corpoCard: {
        padding: 10
    },
    nomeProduto: {
        fontSize: 11,
        fontFamily: 'Helvetica-Bold',
        color: '#111827',
        marginBottom: 2
    },
    marca: {
        fontSize: 8.5,
        color: '#6b7280',
        marginBottom: 4
    },
    descricao: {
        fontSize: 8.5,
        color: '#4b5563',
        lineHeight: 1.35,
        marginBottom: 6
    },
    atributo: {
        fontSize: 8.5,
        color: '#374151',
        marginBottom: 2
    },
    atributoRotulo: {
        fontFamily: 'Helvetica-Bold',
        color: '#4b5563'
    },
    blocoPreco: {
        marginTop: 6,
        paddingTop: 6,
        borderTopWidth: 0.5,
        borderTopColor: '#f3f4f6'
    },
    precoUnico: {
        fontSize: 11,
        fontFamily: 'Helvetica-Bold',
        color: '#111827'
    },
    precoPorTamanhoLinha: {
        fontSize: 8.5,
        color: '#111827',
        marginBottom: 1.5
    },
    precoTamanhoRotulo: {
        fontFamily: 'Helvetica-Bold'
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

function CardProduto({ produto, mostrarPreco }) {
    const tamanhos = [...new Set(produto.variantes.map(v => v.tamanho?.trim()).filter(Boolean))]
    const cores = [...new Set(produto.variantes.map(v => v.cor?.trim()).filter(Boolean))]
    const textoDescricao = descricaoCurta(produto.descricao)
    const preco = mostrarPreco ? formatarPrecoProduto(produto.variantes) : null
    const fonteImagem = produto.fotoSrc ?? produto.fotoUrl ?? null

    return (
        <View style={estilos.card} wrap={false}>
            {fonteImagem ? (
                /* eslint-disable-next-line jsx-a11y/alt-text */
                <Image src={fonteImagem} style={estilos.foto} />
            ) : (
                <View style={estilos.semFoto}>
                    <Text style={estilos.semFotoTexto}>Sem foto</Text>
                </View>
            )}

            <View style={estilos.corpoCard}>
                <Text style={estilos.nomeProduto}>{produto.nome}</Text>

                {produto.marca ? (
                    <Text style={estilos.marca}>{produto.marca}</Text>
                ) : null}

                {textoDescricao ? (
                    <Text style={estilos.descricao}>{textoDescricao}</Text>
                ) : null}

                {tamanhos.length > 0 ? (
                    <Text style={estilos.atributo}>
                        <Text style={estilos.atributoRotulo}>Tamanhos: </Text>
                        {tamanhos.join(', ')}
                    </Text>
                ) : null}

                {cores.length > 0 ? (
                    <Text style={estilos.atributo}>
                        <Text style={estilos.atributoRotulo}>Cores: </Text>
                        {cores.join(', ')}
                    </Text>
                ) : null}

                {mostrarPreco && preco ? (
                    <View style={estilos.blocoPreco}>
                        {preco.unico ? (
                            <Text style={estilos.precoUnico}>{preco.unico}</Text>
                        ) : (
                            preco.porTamanho.map(item => (
                                <Text key={item.tamanho} style={estilos.precoPorTamanhoLinha}>
                                    <Text style={estilos.precoTamanhoRotulo}>{item.tamanho}: </Text>
                                    {item.preco}
                                </Text>
                            ))
                        )}
                    </View>
                ) : null}
            </View>
        </View>
    )
}

export default function CatalogoPDF({ titulo, produtos, mostrarPreco = true }) {
    const secoes = agruparPorCategoria(produtos)

    return (
        <Document title={titulo}>
            <Page size="A4" style={estilos.pagina}>
                <View style={estilos.cabecalho}>
                    <Text style={estilos.titulo}>{titulo}</Text>
                </View>

                {secoes.map(secao => {
                    const [primeiraLinha, ...demaisLinhas] = emPares(secao.produtos)

                    return (
                        <View key={secao.categoria} style={estilos.secao}>
                            {primeiraLinha ? (
                                <View wrap={false}>
                                    <Text style={estilos.tituloCategoria}>
                                        {secao.categoria}
                                    </Text>
                                    <View style={estilos.linhaGrade}>
                                        <CardProduto produto={primeiraLinha[0]} mostrarPreco={mostrarPreco} />
                                        {primeiraLinha[1] ? (
                                            <CardProduto produto={primeiraLinha[1]} mostrarPreco={mostrarPreco} />
                                        ) : (
                                            <View style={estilos.colunaVazia} />
                                        )}
                                    </View>
                                </View>
                            ) : null}

                            {demaisLinhas.map(([primeiro, segundo]) => (
                                <View key={primeiro.id} style={estilos.linhaGrade} wrap={false}>
                                    <CardProduto produto={primeiro} mostrarPreco={mostrarPreco} />
                                    {segundo ? (
                                        <CardProduto produto={segundo} mostrarPreco={mostrarPreco} />
                                    ) : (
                                        <View style={estilos.colunaVazia} />
                                    )}
                                </View>
                            ))}
                        </View>
                    )
                })}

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
