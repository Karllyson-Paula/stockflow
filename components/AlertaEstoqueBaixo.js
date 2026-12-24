'use client'

import { useState } from 'react'
import Link from 'next/link'

export default function AlertaEstoqueBaixo({ alertaMin, itens }) {
    const [aberto, setAberto] = useState(false)

    if (!itens || itens.length === 0) return null

    return (
        <div className="mb-4 bg-yellow-50 border border-yellow-200 rounded-lg text-yellow-800">
            <button
                type="button"
                onClick={() => setAberto(atual => !atual)}
                aria-expanded={aberto}
                className="w-full p-3 flex items-center justify-between gap-2 text-left"
            >
                <span className="text-base font-medium">
                    ⚠️ {itens.length} {itens.length === 1 ? 'item' : 'itens'} com estoque abaixo de {alertaMin} unidades
                </span>
                <span className="text-sm text-yellow-700 flex-shrink-0">
                    {aberto ? 'Ocultar ▴' : 'Ver ▾'}
                </span>
            </button>

            {aberto && (
                <div className="px-3 pb-3 pt-1 border-t border-yellow-200 flex flex-col gap-1.5">
                    {itens.map(item => (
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
        </div>
    )
}
