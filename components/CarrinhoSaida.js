'use client'

import { useState } from 'react'
import ListaProdutos from './ListaProdutos';

export default function CarrinhoSaida({ produtos, onFechar, onConfirmar }) {
    const [carrinho, setCarrinho] = useState({})

    // agrupa os produtos por categoria (sem diferenciar maiúsculas), em ordem alfabética
    const grupos = {}
    for (const produto of produtos) {
        const chave = produto.categoria.trim().toLowerCase()
        grupos[chave] ??= { nome: produto.categoria.trim(), produtos: [] }
        grupos[chave].produtos.push(produto)
    }
    const categorias = Object.values(grupos).sort((a, b) => a.nome.localeCompare(b.nome))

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

    const confirmar = async () => {
        const itens = Object.entries(carrinho)
            .filter(([_, qtd]) => qtd > 0)
            .map(([varianteId, quantidade]) => ({
                varianteId: Number(varianteId),
                quantidade
            }))

            if (itens.length === 0) return

            const res = await fetch('/api/vendas', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json'},
                body: JSON.stringify({ itens })
            })

            if (res.ok) {
                onConfirmar()
            } else {
                const dados = await res.json()
                alert(dados.erro || 'Erro ao registrar venda')
            }
    }

    return (
        <div className="fixed inset-0 bg-black/30 flex justify-end z-50">
            <div className="bg-white w-80 flex flex-col">
                <div className="flex justify-between p-4 border-b">
                    <span>Carrinho</span>
                    <button onClick={onFechar}>x</button>
                </div>

                <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-4">
                    {categorias.map(({ nome, produtos: produtosDaCategoria }) => (
                        <section key={nome} className="border border-gray-200 rounded-xl p-3">
                            <h3 className="text-sm font-medium text-gray-500 uppercase tracking-wide mb-2">{nome}</h3>
                            {produtosDaCategoria.map(produto => (
                                <div key={produto.id} className="py-1">
                                    <p className="font-medium">{produto.nome}</p>
                                    {produto.variantes.map(variante => (
                                        <div key={variante.id} className="flex items-center justify-between gap-2 py-2">
                                            <span>{variante.tamanho} . {variante.cor}</span>
                                            <div className="flex items-center gap-2">
                                                <button
                                                 onClick={() => remover(variante.id)}
                                                 aria-label="Diminuir"
                                                 className="w-10 h-10 text-xl border border-gray-300 rounded-lg hover:bg-gray-100 active:bg-gray-200"
                                                >
                                                    -
                                                </button>
                                                <span className="w-8 text-center text-lg">{carrinho[variante.id] || 0}</span>
                                                <button
                                                 onClick={() => adicionar(variante.id, variante.quantidade)}
                                                 aria-label="Aumentar"
                                                 className="w-10 h-10 text-xl border border-gray-300 rounded-lg hover:bg-gray-100 active:bg-gray-200"
                                                >
                                                    +
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            ))}
                        </section>
                    ))}
                </div>

                <div className="p-4 border-t">
                    <p className="text-xs text-gray-400 mb-3">
                        {Object.values(carrinho).reduce((acc, q) => acc + q, 0)} itens selecionados
                    </p>
                    <button 
                    onClick={confirmar}
                    className="w-full bg-gray-900 text-white text-sm py-2 rounded"
                    >

                        Confirmar saída
                    </button>
                </div>
            </div>
        </div>
    )
}