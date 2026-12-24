'use client'

import { useState } from 'react'
import Link from 'next/link'
import { compararTamanhos, ordenarTamanhos } from '@/lib/tamanhos'

const reais = valor => valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

function resumirPreco(variantes) {
    const comPreco = variantes.filter(v => v.precoVenda != null)
    if (comPreco.length === 0) return 'Sob consulta'

    const precosUnicos = [...new Set(comPreco.map(v => v.precoVenda))]
    if (precosUnicos.length === 1 && comPreco.length === variantes.length) {
        return reais(precosUnicos[0])
    }

    // ordena as chaves de tamanho na ordem natural de vestuário antes de agrupar por preço
    const porTamanho = new Map()
    for (const v of variantes) {
        const chave = v.tamanho?.trim() || v.cor?.trim() || 'Padrão'
        const texto = v.precoVenda != null ? reais(v.precoVenda) : 'Sob consulta'
        if (!porTamanho.has(chave)) porTamanho.set(chave, new Set())
        porTamanho.get(chave).add(texto)
    }

    const chavesOrdenadas = [...porTamanho.keys()].sort(compararTamanhos)
    const porFaixa = new Map()
    for (const tam of chavesOrdenadas) {
        const precoTexto = [...porTamanho.get(tam)].join(' / ')
        if (!porFaixa.has(precoTexto)) porFaixa.set(precoTexto, [])
        porFaixa.get(precoTexto).push(tam)
    }

    return [...porFaixa.entries()]
        .map(([precoTexto, tams]) => `${tams.join(', ')}: ${precoTexto}`)
        .join(' · ')
}

export default function GeradorCatalogo({ tituloPadrao, contatoPadrao = '', produtos, limitePdf = 60 }) {
    const [titulo, setTitulo] = useState(tituloPadrao)
    const [contato, setContato] = useState(contatoPadrao)
    const [categoria, setCategoria] = useState('')
    const [mostrarPreco, setMostrarPreco] = useState(true)
    const [selecionados, setSelecionados] = useState(
        () => new Set(produtos.slice(0, limitePdf).map(p => p.id))
    )
    const [gerando, setGerando] = useState(false)
    const [erro, setErro] = useState(null)

    if (produtos.length === 0) {
        return (
            <div className="text-base text-gray-500">
                <p className="mb-3">
                    Nenhum produto disponível para o catálogo. Aparecem aqui os produtos marcados como
                    {' '}&ldquo;Mostrar no catálogo&rdquo; e com estoque maior que zero.
                </p>
                <Link
                    href="/dashboard"
                    className="text-sm text-gray-700 border border-gray-300 rounded-lg px-3 py-1.5 hover:bg-gray-100 inline-block"
                >
                    Ir para o estoque
                </Link>
            </div>
        )
    }

    const categorias = [...new Set(produtos.map(p => p.categoria))]

    const produtosFiltrados = categoria
        ? produtos.filter(p => p.categoria === categoria)
        : produtos

    const todosFiltradosMarcados =
        produtosFiltrados.length > 0 &&
        produtosFiltrados.every(p => selecionados.has(p.id))

    const alternarProduto = (id) => {
        setErro(null)
        setSelecionados(atual => {
            const proximo = new Set(atual)
            if (proximo.has(id)) {
                proximo.delete(id)
            } else {
                proximo.add(id)
            }
            return proximo
        })
    }

    const alternarTodosFiltrados = () => {
        setErro(null)
        setSelecionados(atual => {
            const proximo = new Set(atual)
            if (todosFiltradosMarcados) {
                for (const p of produtosFiltrados) proximo.delete(p.id)
            } else {
                for (const p of produtosFiltrados) proximo.add(p.id)
            }
            return proximo
        })
    }

    const baixarPdf = async () => {
        if (selecionados.size === 0) {
            setErro('Selecione ao menos um produto para gerar o catálogo.')
            return
        }

        if (selecionados.size > limitePdf) {
            setErro(`Selecione no máximo ${limitePdf} produtos por PDF.`)
            return
        }

        setErro(null)
        setGerando(true)

        try {
            const res = await fetch('/api/catalogo/pdf', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    titulo: titulo.trim() || tituloPadrao,
                    contato: contato.trim(),
                    produtoIds: [...selecionados],
                    mostrarPreco
                })
            })

            if (!res.ok) {
                const dados = await res.json().catch(() => ({}))
                setErro(dados.erro || 'Não foi possível gerar o PDF.')
                return
            }

            const blob = await res.blob()
            const url = URL.createObjectURL(blob)
            const link = document.createElement('a')
            link.href = url
            link.download = 'catalogo.pdf'
            document.body.appendChild(link)
            link.click()
            link.remove()
            URL.revokeObjectURL(url)
        } catch {
            setErro('Erro de conexão ao gerar o PDF.')
        } finally {
            setGerando(false)
        }
    }

    return (
        <div className="flex flex-col gap-4">
            <div className="grid grid-cols-1 gap-3">
                <div className="flex flex-col gap-1">
                    <label htmlFor="titulo-catalogo" className="text-sm text-gray-600">
                        Título do catálogo
                    </label>
                    <input
                        id="titulo-catalogo"
                        value={titulo}
                        onChange={e => setTitulo(e.target.value)}
                        placeholder={tituloPadrao}
                        className="text-base px-3 py-2 border border-gray-300 rounded-lg bg-transparent text-gray-900 focus:outline-none focus:border-gray-500"
                    />
                </div>

                <div className="flex flex-col gap-1">
                    <label htmlFor="contato-catalogo" className="text-sm text-gray-600">
                        Contato / informações no PDF (opcional)
                    </label>
                    <input
                        id="contato-catalogo"
                        value={contato}
                        onChange={e => setContato(e.target.value)}
                        placeholder="Ex.: WhatsApp (81) 99999-9999 · @loja · Aceitamos Pix e cartão"
                        className="text-sm px-3 py-2 border border-gray-300 rounded-lg bg-transparent text-gray-900 focus:outline-none focus:border-gray-500"
                    />
                </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="flex items-center gap-2 text-base text-gray-700 cursor-pointer">
                    <input
                        type="checkbox"
                        checked={mostrarPreco}
                        onChange={e => setMostrarPreco(e.target.checked)}
                        className="rounded border-gray-300"
                    />
                    Mostrar preços
                </label>

                <button
                    type="button"
                    onClick={baixarPdf}
                    disabled={gerando || selecionados.size === 0}
                    className="text-base bg-gray-900 text-white rounded-lg px-4 py-2 hover:bg-gray-700 disabled:opacity-50"
                >
                    {gerando ? 'Gerando PDF...' : 'Baixar PDF'}
                </button>
            </div>

            {erro && (
                <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                    {erro}
                </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-gray-200">
                <div className="flex items-center gap-3">
                    <label className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
                        <input
                            type="checkbox"
                            checked={todosFiltradosMarcados}
                            onChange={alternarTodosFiltrados}
                            className="rounded border-gray-300"
                        />
                        Marcar todos
                    </label>
                    <span className="text-sm text-gray-500">
                        ({selecionados.size} de {produtos.length} selecionados
                        {produtos.length > limitePdf ? ` · máx. ${limitePdf}` : ''})
                    </span>
                </div>

                <select
                    value={categoria}
                    onChange={e => setCategoria(e.target.value)}
                    className="text-sm px-3 py-1.5 border border-gray-300 rounded-lg bg-transparent text-gray-700 focus:outline-none focus:border-gray-500"
                >
                    <option value="">Todas as categorias</option>
                    {categorias.map(cat => (
                        <option key={cat} value={cat}>{cat}</option>
                    ))}
                </select>
            </div>

            <div className="divide-y divide-gray-200">
                {produtosFiltrados.map(produto => {
                    const tamanhos = ordenarTamanhos(
                        [...new Set(produto.variantes.map(v => v.tamanho?.trim()).filter(Boolean))]
                    )
                    const cores = [...new Set(produto.variantes.map(v => v.cor?.trim()).filter(Boolean))]
                    const marcado = selecionados.has(produto.id)

                    return (
                        <label
                            key={produto.id}
                            className="flex items-center gap-3 py-3 cursor-pointer"
                        >
                            <input
                                type="checkbox"
                                checked={marcado}
                                onChange={() => alternarProduto(produto.id)}
                                className="rounded border-gray-300 flex-shrink-0"
                            />

                            {produto.fotoUrl ? (
                                /* eslint-disable-next-line @next/next/no-img-element */
                                <img
                                    src={produto.fotoUrl}
                                    alt={produto.nome}
                                    className="w-12 h-12 object-cover rounded-lg border border-gray-200 flex-shrink-0"
                                />
                            ) : (
                                <div className="w-12 h-12 rounded-lg border border-dashed border-gray-300 flex items-center justify-center text-[10px] text-gray-400 flex-shrink-0">
                                    Sem foto
                                </div>
                            )}

                            <div className="flex-1 min-w-0">
                                <div className="flex items-baseline gap-2 flex-wrap">
                                    <span className="text-base font-medium text-gray-900">{produto.nome}</span>
                                    <span className="text-xs text-gray-500">{produto.categoria}</span>
                                    {produto.marca && (
                                        <span className="text-xs text-gray-400">· {produto.marca}</span>
                                    )}
                                </div>
                                {(tamanhos.length > 0 || cores.length > 0) && (
                                    <p className="text-xs text-gray-500 truncate">
                                        {[
                                            tamanhos.length > 0 ? `Tam: ${tamanhos.join(', ')}` : null,
                                            cores.length > 0 ? `Cores: ${cores.join(', ')}` : null
                                        ].filter(Boolean).join(' · ')}
                                    </p>
                                )}
                                {mostrarPreco && (
                                    <p className="text-sm text-gray-800 mt-0.5">
                                        {resumirPreco(produto.variantes)}
                                    </p>
                                )}
                            </div>
                        </label>
                    )
                })}
            </div>
        </div>
    )
}
