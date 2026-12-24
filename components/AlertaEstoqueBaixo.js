'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'

export default function AlertaEstoqueBaixo({ alertaMin, itens }) {
    const router = useRouter()
    const [aberto, setAberto] = useState(false)
    const [editandoLimite, setEditandoLimite] = useState(false)
    const [novoLimite, setNovoLimite] = useState(String(alertaMin))
    const [salvando, setSalvando] = useState(false)

    const salvarLimite = async (e) => {
        e.preventDefault()
        const numero = Number(novoLimite)
        if (!Number.isInteger(numero) || numero < 0 || numero > 999) return

        setSalvando(true)
        try {
            const res = await fetch('/api/negocio', {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ alertaMin: numero })
            })
            if (res.ok) {
                setEditandoLimite(false)
                router.refresh()
            }
        } finally {
            setSalvando(false)
        }
    }

    if (!itens || itens.length === 0) {
        return (
            <div className="mb-3 flex items-center justify-end text-xs text-gray-400">
                {editandoLimite ? (
                    <form onSubmit={salvarLimite} className="flex items-center gap-1.5">
                        <span>Avisar estoque até</span>
                        <input
                            type="number"
                            min={0}
                            max={999}
                            value={novoLimite}
                            onChange={e => setNovoLimite(e.target.value)}
                            className="w-14 px-2 py-0.5 border border-gray-300 rounded text-gray-700 text-xs"
                        />
                        <span>un.</span>
                        <button
                            type="submit"
                            disabled={salvando}
                            className="text-gray-700 underline hover:no-underline ml-1"
                        >
                            {salvando ? '...' : 'Salvar'}
                        </button>
                        <button
                            type="button"
                            onClick={() => setEditandoLimite(false)}
                            className="text-gray-400 hover:text-gray-600 ml-1"
                        >
                            Cancelar
                        </button>
                    </form>
                ) : (
                    <button
                        type="button"
                        onClick={() => {
                            setNovoLimite(String(alertaMin))
                            setEditandoLimite(true)
                        }}
                        className="hover:text-gray-600"
                    >
                        Alerta de estoque: até {alertaMin} un. (alterar)
                    </button>
                )}
            </div>
        )
    }

    const esgotados = itens.filter(i => i.quantidade === 0)
    const baixoEstoque = itens.filter(i => i.quantidade > 0)

    const partesResumo = []
    if (esgotados.length > 0) {
        partesResumo.push(`${esgotados.length} ${esgotados.length === 1 ? 'esgotado' : 'esgotados'}`)
    }
    if (baixoEstoque.length > 0) {
        partesResumo.push(
            `${baixoEstoque.length} com estoque até ${alertaMin} un.`
        )
    }

    return (
        <div className="mb-4 bg-yellow-50 border border-yellow-200 rounded-lg text-yellow-800">
            <button
                type="button"
                onClick={() => setAberto(atual => !atual)}
                aria-expanded={aberto}
                className="w-full p-3 flex items-center justify-between gap-2 text-left"
            >
                <span className="text-base font-medium">
                    ⚠️ {partesResumo.join(' · ')}
                </span>
                <span className="text-sm text-yellow-700 flex-shrink-0">
                    {aberto ? 'Ocultar ▴' : 'Ver ▾'}
                </span>
            </button>

            {aberto && (
                <div className="px-3 pb-3 pt-2 border-t border-yellow-200 flex flex-col gap-2">
                    <form
                        onSubmit={salvarLimite}
                        className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-yellow-200/70 text-xs text-yellow-900"
                    >
                        <div className="flex items-center gap-1.5">
                            <span>Avisar quando tiver até</span>
                            <input
                                type="number"
                                min={0}
                                max={999}
                                value={novoLimite}
                                onChange={e => setNovoLimite(e.target.value)}
                                className="w-14 px-2 py-1 bg-white border border-yellow-300 rounded text-gray-900 text-xs"
                            />
                            <span>unidades</span>
                        </div>
                        <button
                            type="submit"
                            disabled={salvando || Number(novoLimite) === alertaMin}
                            className="px-2.5 py-1 bg-yellow-800 text-white rounded hover:bg-yellow-900 disabled:opacity-40"
                        >
                            {salvando ? 'Salvando...' : 'Atualizar limite'}
                        </button>
                    </form>

                    {baixoEstoque.length > 0 && (
                        <div className="flex flex-col gap-1">
                            {esgotados.length > 0 && (
                                <p className="text-xs font-medium text-yellow-900 uppercase tracking-wide mt-0.5">
                                    Estoque baixo ({baixoEstoque.length})
                                </p>
                            )}
                            {baixoEstoque.map(item => (
                                <div key={item.id} className="flex items-center justify-between gap-2 text-sm">
                                    <span>
                                        • {item.nome}
                                        {[item.tamanho, item.cor].filter(Boolean).length > 0
                                            ? ` — ${[item.tamanho, item.cor].filter(Boolean).join(' · ')}`
                                            : ''}
                                        {' · '}Qtd: {item.quantidade}
                                    </span>
                                    <Link
                                        href={`/dashboard/produtos/${item.produtoId}`}
                                        className="text-xs text-yellow-900 underline hover:no-underline flex-shrink-0"
                                    >
                                        Editar
                                    </Link>
                                </div>
                            ))}
                        </div>
                    )}

                    {esgotados.length > 0 && (
                        <div className="flex flex-col gap-1">
                            {baixoEstoque.length > 0 && (
                                <p className="text-xs font-medium text-red-700 uppercase tracking-wide mt-1">
                                    Esgotados ({esgotados.length})
                                </p>
                            )}
                            {esgotados.map(item => (
                                <div key={item.id} className="flex items-center justify-between gap-2 text-sm text-red-800">
                                    <span>
                                        • {item.nome}
                                        {[item.tamanho, item.cor].filter(Boolean).length > 0
                                            ? ` — ${[item.tamanho, item.cor].filter(Boolean).join(' · ')}`
                                            : ''}
                                        {' · '}0 un.
                                    </span>
                                    <Link
                                        href={`/dashboard/produtos/${item.produtoId}`}
                                        className="text-xs text-red-800 underline hover:no-underline flex-shrink-0"
                                    >
                                        Editar
                                    </Link>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}
        </div>
    )
}
