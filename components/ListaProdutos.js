'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import CarrinhoSaida from './CarrinhoSaida'

const reais = valor => valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

function resumirPrecosProduto(variantes) {
    // prioriza variantes com estoque ativo para que itens zerados com preço simbólico (ex.: R$ 1,00)
    // não distorçam a faixa de preço exibida no resumo do produto
    const precosComEstoque = variantes
        .filter(v => v.quantidade > 0 && v.precoVenda != null)
        .map(v => v.precoVenda)

    const precos =
        precosComEstoque.length > 0
            ? precosComEstoque
            : variantes.map(v => v.precoVenda).filter(p => p != null)

    if (precos.length === 0) return 'sem preço'

    const menor = Math.min(...precos)
    const maior = Math.max(...precos)
    return menor === maior ? reais(menor) : `${reais(menor)} – ${reais(maior)}`
}

export default function ListaProdutos({ produtos }) {
    const router = useRouter()
    const [busca, setBusca] = useState('')
    const [categoria, setCategoria] = useState('')
    const [listaProdutos, setListaProdutos] = useState(produtos)
    const [abertos, setAbertos] = useState(() => new Set())
    const [carrinhoAberto, setCarrinhoAberto] = useState(false)

    const produtosFiltrados = listaProdutos.filter(produto => {
        const matchBusca = produto.nome.toLowerCase().includes(busca.toLowerCase())
        const matchCategoria = categoria
            ? produto.categoria.trim().toLowerCase() === categoria.trim().toLowerCase()
            : true
        return matchBusca && matchCategoria
    })

    const alternarProduto = (id) => {
        setAbertos(atual => {
            const proximo = new Set(atual)
            if (proximo.has(id)) {
                proximo.delete(id)
            } else {
                proximo.add(id)
            }
            return proximo
        })
    }

    const todosVisiveisAbertos =
        produtosFiltrados.length > 0 &&
        produtosFiltrados.every(p => abertos.has(p.id))

    const alternarTodosVisiveis = () => {
        setAbertos(atual => {
            const proximo = new Set(atual)
            if (todosVisiveisAbertos) {
                for (const p of produtosFiltrados) proximo.delete(p.id)
            } else {
                for (const p of produtosFiltrados) proximo.add(p.id)
            }
            return proximo
        })
    }

    const deleter = async (id) => {
        const confirmado = confirm('Deseja apagar esse produto e todas as suas variantes?')
        if (!confirmado) return

        const res = await fetch(`/api/produtos/${id}`, {
            method: 'DELETE'
        })
        if (!res.ok) return alert('Erro ao apagar produto')
        setListaProdutos(listaProdutos.filter(p => p.id !== id))
    }

    const deletarVariante = async (produtoId, varianteId) => {
        const confirmado = confirm('Deseja apagar a variante desse produto?')
        if (!confirmado) return

        const res = await fetch(`/api/produtos/${produtoId}/variantes/${varianteId}`, {
            method: 'DELETE'
        })
        if (!res.ok) return alert('Erro ao apagar variante')

        setListaProdutos(listaProdutos.map(p =>
            p.id === produtoId
                ? { ...p, variantes: p.variantes.filter(v => v.id !== varianteId) }
                : p
        ))
    }

    const ajustarQuantidade = async (produtoId, variante, delta) => {
        const anterior = variante.quantidade
        const otimista = Math.max(0, anterior + delta)
        if (otimista === anterior) return

        setListaProdutos(atual =>
            atual.map(p =>
                p.id === produtoId
                    ? {
                        ...p,
                        variantes: p.variantes.map(v =>
                            v.id === variante.id ? { ...v, quantidade: otimista } : v
                        )
                    }
                    : p
            )
        )

        const res = await fetch(`/api/produtos/${produtoId}/variantes/${variante.id}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ delta })
        })

        if (!res.ok) {
            setListaProdutos(atual =>
                atual.map(p =>
                    p.id === produtoId
                        ? {
                            ...p,
                            variantes: p.variantes.map(v =>
                                v.id === variante.id ? { ...v, quantidade: anterior } : v
                            )
                        }
                        : p
                )
            )
            alert('Erro ao atualizar quantidade')
            return
        }

        const dados = await res.json().catch(() => null)
        if (dados && typeof dados.quantidade === 'number') {
            setListaProdutos(atual =>
                atual.map(p =>
                    p.id === produtoId
                        ? {
                            ...p,
                            variantes: p.variantes.map(v =>
                                v.id === variante.id ? { ...v, quantidade: dados.quantidade } : v
                            )
                        }
                        : p
                )
            )
        }
        router.refresh()
    }

    // deduplica categorias sem diferenciar maiúsculas/minúsculas
    const mapaCategorias = new Map()
    for (const p of listaProdutos) {
        const limpo = p.categoria.trim()
        const chave = limpo.toLowerCase()
        if (limpo && !mapaCategorias.has(chave)) {
            mapaCategorias.set(chave, limpo)
        }
    }
    const categorias = [...mapaCategorias.values()].sort((a, b) => a.localeCompare(b, 'pt-BR'))

    const aoConfirmar = () => {
        setCarrinhoAberto(false)
        window.location.reload()
    }

    return (
        <div className="py-4">
            <div className="flex justify-between items-center mb-4 gap-2">
                <div className="flex items-center gap-3">
                    <span className="text-base text-gray-600">
                        {produtosFiltrados.length} {produtosFiltrados.length === 1 ? 'produto' : 'produtos'}
                    </span>
                    {produtosFiltrados.length > 0 && (
                        <button
                            type="button"
                            onClick={alternarTodosVisiveis}
                            className="text-sm text-gray-500 hover:text-gray-800 underline"
                        >
                            {todosVisiveisAbertos ? 'Recolher todos' : 'Expandir todos'}
                        </button>
                    )}
                </div>

                <button
                    onClick={() => setCarrinhoAberto(true)}
                    className="text-base bg-gray-900 text-white rounded-lg px-4 py-2 hover:bg-gray-700"
                >
                    Registrar venda
                </button>
            </div>

            {carrinhoAberto && (
                <CarrinhoSaida
                    produtos={listaProdutos}
                    onFechar={() => setCarrinhoAberto(false)}
                    onConfirmar={aoConfirmar}
                />
            )}

            <div className="flex flex-wrap gap-2 mb-4">
                <input
                    placeholder="Pesquisar..."
                    value={busca}
                    onChange={e => setBusca(e.target.value)}
                    className="flex-1 min-w-40 text-base px-3 py-2 border border-gray-300 rounded-lg bg-transparent text-gray-800 placeholder-gray-500 focus:outline-none focus:border-gray-500"
                />
                <select
                    value={categoria}
                    onChange={e => setCategoria(e.target.value)}
                    className="text-base px-3 py-2 border border-gray-300 rounded-lg bg-transparent text-gray-700 focus:outline-none focus:border-gray-500"
                >
                    <option value="">Todas as categorias</option>
                    {categorias.map(cat => (
                        <option key={cat} value={cat}>{cat}</option>
                    ))}
                </select>
            </div>

            {produtosFiltrados.map(produto => {
                const aberto = abertos.has(produto.id)
                const qtdVariantes = produto.variantes.length
                const totalUnidades = produto.variantes.reduce((acc, v) => acc + v.quantidade, 0)
                const resumoPreco = resumirPrecosProduto(produto.variantes)

                return (
                    <div key={produto.id} className="border-b border-gray-200 py-3.5">
                        <div className="flex items-start justify-between gap-2">
                            <button
                                type="button"
                                onClick={() => alternarProduto(produto.id)}
                                aria-expanded={aberto}
                                className="flex-1 text-left group"
                            >
                                <div className="flex items-baseline gap-2 flex-wrap">
                                    <span className="text-sm text-gray-400 group-hover:text-gray-700 w-3 inline-block">
                                        {aberto ? '▾' : '▸'}
                                    </span>
                                    <span className="text-lg font-medium text-gray-900 group-hover:text-gray-700">
                                        {produto.nome}
                                    </span>
                                </div>
                                <p className="text-sm text-gray-500 pl-5 mt-0.5">
                                    {produto.categoria}
                                    {' · '}
                                    {qtdVariantes} {qtdVariantes === 1 ? 'variante' : 'variantes'}
                                    {' · '}
                                    {totalUnidades} un.
                                    {' · '}
                                    {resumoPreco}
                                </p>
                            </button>

                            <div className="flex gap-2 flex-shrink-0 pt-0.5">
                                <Link
                                    href={`/dashboard/produtos/${produto.id}`}
                                    className="text-sm text-gray-700 border border-gray-300 rounded-lg px-3 py-1.5 hover:bg-gray-100"
                                >
                                    Editar
                                </Link>
                                <button
                                    type="button"
                                    onClick={() => deleter(produto.id)}
                                    className="text-sm text-gray-700 border border-gray-300 rounded-lg px-3 py-1.5 hover:bg-red-50 hover:text-red-600 hover:border-red-300"
                                >
                                    Apagar
                                </button>
                            </div>
                        </div>

                        {aberto && (
                            <div className="pl-5 mt-2 pt-2 border-t border-gray-100">
                                {produto.variantes.length === 0 ? (
                                    <p className="text-sm text-gray-400 py-1">Nenhuma variante cadastrada</p>
                                ) : (
                                    produto.variantes.map(variante => (
                                        <div key={variante.id} className="flex items-center gap-2 sm:gap-3 py-1.5 text-base text-gray-700">
                                            <span className="flex-1 min-w-0 truncate">
                                                {[variante.tamanho, variante.cor, variante.genero].filter(Boolean).join(' · ') || 'Padrão'}
                                            </span>
                                            <div className="flex items-center gap-1.5 flex-shrink-0">
                                                <button
                                                    type="button"
                                                    onClick={() => ajustarQuantidade(produto.id, variante, -1)}
                                                    disabled={variante.quantidade <= 0}
                                                    aria-label="Diminuir estoque"
                                                    title="Diminuir 1 unidade"
                                                    className="w-7 h-7 text-sm border border-gray-300 rounded-md hover:bg-gray-100 active:bg-gray-200 disabled:opacity-30"
                                                >
                                                    -
                                                </button>
                                                <span className="text-sm text-gray-700 w-12 text-center tabular-nums">
                                                    {variante.quantidade} un.
                                                </span>
                                                <button
                                                    type="button"
                                                    onClick={() => ajustarQuantidade(produto.id, variante, 1)}
                                                    aria-label="Aumentar estoque"
                                                    title="Adicionar 1 unidade"
                                                    className="w-7 h-7 text-sm border border-gray-300 rounded-md hover:bg-gray-100 active:bg-gray-200"
                                                >
                                                    +
                                                </button>
                                            </div>
                                            <span className="font-medium text-gray-900 w-24 text-right flex-shrink-0">
                                                {variante.precoVenda != null
                                                    ? reais(variante.precoVenda)
                                                    : 'sem preço'}
                                            </span>
                                            <button
                                                type="button"
                                                onClick={() => deletarVariante(produto.id, variante.id)}
                                                aria-label="Apagar variante"
                                                title="Apagar variante"
                                                className="text-lg px-1.5 py-1 rounded-lg hover:bg-red-50 flex-shrink-0"
                                            >
                                                🗑️
                                            </button>
                                        </div>
                                    ))
                                )}
                            </div>
                        )}
                    </div>
                )
            })}
        </div>
    )
}
