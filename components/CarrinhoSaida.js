'use client'

import { useState } from 'react'

const reais = valor => valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

const FORMAS_PAGAMENTO = [
    ['pix', 'Pix'],
    ['cartao', 'Cartão'],
    ['dinheiro', 'Dinheiro']
]

export default function CarrinhoSaida({ produtos, onFechar, onConfirmar }) {
    const [carrinho, setCarrinho] = useState({})
    const [busca, setBusca] = useState('')
    const [formaPagamento, setFormaPagamento] = useState('pix')
    const [salvando, setSalvando] = useState(false)

    // índice rápido de todas as variantes para calcular o total da venda mesmo quando a busca está filtrada
    const mapaVariantes = new Map()
    for (const produto of produtos) {
        for (const variante of produto.variantes) {
            mapaVariantes.set(variante.id, { variante, produto })
        }
    }

    const termos = busca.trim().toLowerCase().split(/\s+/).filter(Boolean)

    // agrupa apenas variantes com estoque disponível (quantidade > 0) e que batem com a busca
    const grupos = {}
    for (const produto of produtos) {
        const variantesDisponiveis = produto.variantes.filter(v => {
            if (v.quantidade <= 0) return false
            if (termos.length === 0) return true

            const textoAlvo = [
                produto.nome,
                produto.categoria,
                produto.marca,
                v.tamanho,
                v.cor,
                v.tecido
            ]
                .filter(Boolean)
                .join(' ')
                .toLowerCase()

            return termos.every(termo => textoAlvo.includes(termo))
        })

        if (variantesDisponiveis.length === 0) continue

        const chave = produto.categoria.trim().toLowerCase()
        grupos[chave] ??= { nome: produto.categoria.trim(), produtos: [] }
        grupos[chave].produtos.push({ ...produto, variantes: variantesDisponiveis })
    }
    const categorias = Object.values(grupos).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))

    const adicionar = (varianteId, estoqueMax) => {
        const atual = carrinho[varianteId] || 0
        if (atual >= estoqueMax) return
        setCarrinho({ ...carrinho, [varianteId]: atual + 1 })
    }

    const remover = (varianteId) => {
        const atual = carrinho[varianteId] || 0
        if (atual <= 0) return
        setCarrinho({ ...carrinho, [varianteId]: atual - 1 })
    }

    let totalPecas = 0
    let valorTotal = 0
    for (const [idStr, qtd] of Object.entries(carrinho)) {
        if (qtd <= 0) continue
        totalPecas += qtd
        const registro = mapaVariantes.get(Number(idStr))
        valorTotal += qtd * (registro?.variante.precoVenda ?? 0)
    }

    const confirmar = async () => {
        const itens = Object.entries(carrinho)
            .filter(([, qtd]) => qtd > 0)
            .map(([varianteId, quantidade]) => ({
                varianteId: Number(varianteId),
                quantidade
            }))

        if (itens.length === 0) return

        setSalvando(true)
        try {
            const res = await fetch('/api/vendas', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ itens, formaPagamento })
            })

            if (res.ok) {
                onConfirmar()
            } else {
                const dados = await res.json().catch(() => ({}))
                alert(dados.erro || 'Erro ao registrar venda')
            }
        } finally {
            setSalvando(false)
        }
    }

    return (
        <div className="fixed inset-0 bg-black/30 flex justify-end z-50">
            <div className="bg-white w-full max-w-sm flex flex-col">
                <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200">
                    <span className="text-base font-medium text-gray-900">Registrar venda</span>
                    <button
                        type="button"
                        onClick={onFechar}
                        disabled={salvando}
                        className="text-sm text-gray-400 hover:text-gray-700 px-1"
                    >
                        ✕
                    </button>
                </div>

                <div className="px-4 py-2.5 border-b border-gray-100">
                    <input
                        placeholder="Buscar produto, tamanho ou cor..."
                        value={busca}
                        onChange={e => setBusca(e.target.value)}
                        className="w-full text-sm px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-gray-500"
                    />
                </div>

                <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-3">
                    {categorias.length === 0 ? (
                        <p className="text-sm text-gray-500 text-center py-6">
                            {busca.trim()
                                ? 'Nenhum item com estoque encontrado para essa busca.'
                                : 'Nenhum item com estoque disponível para venda.'}
                        </p>
                    ) : (
                        categorias.map(({ nome, produtos: produtosDaCategoria }) => (
                            <section key={nome} className="border border-gray-200 rounded-xl p-3">
                                <h3 className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-2">
                                    {nome}
                                </h3>
                                {produtosDaCategoria.map(produto => (
                                    <div key={produto.id} className="py-1">
                                        <p className="font-medium text-gray-900 text-sm mb-1">{produto.nome}</p>
                                        {produto.variantes.map(variante => {
                                            const qtdNoCarrinho = carrinho[variante.id] || 0
                                            const descricaoVariante =
                                                [variante.tamanho, variante.cor].filter(Boolean).join(' · ') || 'Padrão'

                                            return (
                                                <div
                                                    key={variante.id}
                                                    className="flex items-center justify-between gap-2 py-1.5 border-t border-gray-100 first:border-t-0"
                                                >
                                                    <div className="min-w-0 flex-1">
                                                        <p className="text-sm text-gray-800 truncate">
                                                            {descricaoVariante}
                                                        </p>
                                                        <p className="text-xs text-gray-500">
                                                            {variante.precoVenda != null ? reais(variante.precoVenda) : 'sem preço'}
                                                            {' · '}disp: {variante.quantidade}
                                                        </p>
                                                    </div>

                                                    <div className="flex items-center gap-1.5 flex-shrink-0">
                                                        <button
                                                            type="button"
                                                            onClick={() => remover(variante.id)}
                                                            aria-label="Diminuir"
                                                            disabled={qtdNoCarrinho <= 0}
                                                            className="w-9 h-9 text-lg border border-gray-300 rounded-lg hover:bg-gray-100 active:bg-gray-200 disabled:opacity-40"
                                                        >
                                                            -
                                                        </button>
                                                        <span className="w-7 text-center text-base font-medium">
                                                            {qtdNoCarrinho}
                                                        </span>
                                                        <button
                                                            type="button"
                                                            onClick={() => adicionar(variante.id, variante.quantidade)}
                                                            aria-label="Aumentar"
                                                            disabled={qtdNoCarrinho >= variante.quantidade}
                                                            className="w-9 h-9 text-lg border border-gray-300 rounded-lg hover:bg-gray-100 active:bg-gray-200 disabled:opacity-40"
                                                        >
                                                            +
                                                        </button>
                                                    </div>
                                                </div>
                                            )
                                        })}
                                    </div>
                                ))}
                            </section>
                        ))
                    )}
                </div>

                <div className="p-4 border-t border-gray-200">
                    <div className="mb-3">
                        <span className="text-xs text-gray-500 block mb-1.5">Forma de pagamento</span>
                        <div className="grid grid-cols-3 gap-1.5">
                            {FORMAS_PAGAMENTO.map(([chave, rotulo]) => (
                                <button
                                    key={chave}
                                    type="button"
                                    onClick={() => setFormaPagamento(chave)}
                                    className={`text-xs py-1.5 rounded-lg border ${
                                        formaPagamento === chave
                                            ? 'bg-gray-900 text-white border-gray-900'
                                            : 'border-gray-300 text-gray-700 hover:bg-gray-100'
                                    }`}
                                >
                                    {rotulo}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="flex items-baseline justify-between mb-3">
                        <span className="text-sm text-gray-500">
                            {totalPecas} {totalPecas === 1 ? 'peça selecionada' : 'peças selecionadas'}
                        </span>
                        <span className="text-base font-medium text-gray-900">
                            {reais(valorTotal)}
                        </span>
                    </div>
                    <button
                        type="button"
                        onClick={confirmar}
                        disabled={totalPecas === 0 || salvando}
                        className="w-full bg-gray-900 text-white text-sm py-2.5 rounded-lg hover:bg-gray-700 disabled:opacity-50"
                    >
                        {salvando ? 'Registrando venda...' : 'Confirmar saída'}
                    </button>
                </div>
            </div>
        </div>
    )
}
