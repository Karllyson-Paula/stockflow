'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

export default function CartaoVenda({ venda }) {
    const router = useRouter()
    const [desfazendo, setDesfazendo] = useState(false)

    const desfazer = async () => {
        const confirmado = confirm('Desfazer esta venda? As peças voltam para o estoque.')
        if (!confirmado) return

        setDesfazendo(true)
        const res = await fetch(`/api/vendas/${venda.id}`, { method: 'DELETE' })

        if (!res.ok) {
            alert('Erro ao desfazer venda')
            setDesfazendo(false)
            return
        }

        router.refresh()
    }

    return (
        <div className="border border-gray-200 rounded-xl p-4">
            <div className="flex items-baseline justify-between mb-1">
                <div className="flex items-center gap-2">
                    <span className="text-sm text-gray-500">{venda.hora}</span>
                    {venda.formaPagamento && (
                        <span className="text-xs text-gray-600 bg-gray-100 rounded px-2 py-0.5">
                            {venda.formaPagamento}
                        </span>
                    )}
                </div>
                <span className="text-lg font-medium text-gray-900">{venda.total}</span>
            </div>
            {venda.itens.map((item, i) => (
                <p key={i} className="text-base text-gray-700">{item}</p>
            ))}
            <button
             onClick={desfazer}
             disabled={desfazendo}
             className="mt-3 text-sm text-gray-500 border border-gray-300 rounded-lg px-3 py-1.5 hover:bg-gray-100 disabled:opacity-50"
            >
                {desfazendo ? 'Desfazendo...' : 'Desfazer venda'}
            </button>
        </div>
    )
}
