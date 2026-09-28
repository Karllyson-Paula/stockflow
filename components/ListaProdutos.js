'use client'

import { useState } from "react"
import CarrinhoSaida from './CarrinhoSaida'
import Link from "next/link"

export default function ListaProdutos({ produtos }) {
    const [busca, setBusca] = useState('')
    const [categoria, setCategoria] = useState('')
    const [listaProdutos, setListaProdutos] = useState(produtos)
    const [carrinhoAberto, setCarrinhoAberto] = useState(false)

    const produtosFiltrados = listaProdutos.filter(produto => {
        const matchBusca = produto.nome.toLowerCase().includes(busca.toLowerCase())
        const matchCategoria = categoria ? produto.categoria.toLowerCase() === categoria.toLocaleLowerCase() : true
        return matchBusca && matchCategoria
    })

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

    const todasCategorias = listaProdutos.map(p => p.categoria)
    
    const categorias = [...new Set(todasCategorias)]

    const aoConfirmar = () => {
      setCarrinhoAberto(false)
      window.location.reload()
    }

    return (
  <div className="py-4">
    <div className="flex justify-between items-center mb-4">
      <span className="text-base text-gray-600">{listaProdutos.length} produtos</span>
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

    {produtosFiltrados.map(produto => (
      <div key={produto.id} className="border-b border-gray-200 py-4">
        <div className="flex items-center justify-between gap-2 mb-2">
          <div>
            <span className="text-lg font-medium text-gray-900">{produto.nome}</span>
            <span className="text-sm text-gray-500 ml-2">{produto.categoria}</span>
          </div>
          <div className="flex gap-2 flex-shrink-0">
            <Link href={`/dashboard/produtos/${produto.id}`}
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

        {produto.variantes.map(variante => (
          <div key={variante.id} className="flex items-center gap-3 py-1.5 text-base text-gray-700">
            <span className="flex-1">
              {[variante.tamanho, variante.cor, variante.genero].filter(Boolean).join(' · ')}
            </span>
            <span className="text-gray-600">{variante.quantidade} un.</span>
            <span className="font-medium text-gray-900 w-24 text-right">
              {variante.precoVenda != null
                ? variante.precoVenda.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
                : 'sem preço'}
            </span>
            <button
              type="button"
              onClick={() => deletarVariante(produto.id, variante.id)}
              aria-label="Apagar variante"
              title="Apagar variante"
              className="text-lg px-2 py-1 rounded-lg hover:bg-red-50"
            >
              🗑️
            </button>
          </div>
        ))}
      </div>
    ))}
  </div>
)
}
