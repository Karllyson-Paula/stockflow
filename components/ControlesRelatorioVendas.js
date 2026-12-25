'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

export function FiltroPeriodoPersonalizado({ aba, ativo, deInicial, ateInicial }) {
    const router = useRouter()
    const [aberto, setAberto] = useState(ativo)
    const [de, setDe] = useState(deInicial)
    const [ate, setAte] = useState(ateInicial)

    const aplicar = (e) => {
        e.preventDefault()
        if (!de || !ate) return
        const params = new URLSearchParams()
        if (aba === 'relatorios') params.set('aba', 'relatorios')
        params.set('de', de)
        params.set('ate', ate)
        router.push(`/dashboard/vendas?${params.toString()}`)
    }

    return (
        <>
            <button
                type="button"
                onClick={() => setAberto(v => !v)}
                className={`text-sm px-3.5 py-1.5 rounded-lg border ${
                    ativo || aberto
                        ? 'bg-gray-900 text-white border-gray-900'
                        : 'border-gray-300 text-gray-700 hover:bg-gray-100'
                }`}
            >
                Personalizado
            </button>

            {(aberto || ativo) && (
                <form
                    onSubmit={aplicar}
                    className="w-full mt-1 p-3 bg-gray-50 border border-gray-200 rounded-xl flex flex-wrap items-end gap-2.5"
                >
                    <label className="flex flex-col gap-1">
                        <span className="text-xs text-gray-500">De</span>
                        <input
                            type="date"
                            value={de}
                            onChange={e => setDe(e.target.value)}
                            className="text-sm px-2.5 py-1.5 bg-white border border-gray-300 rounded-lg text-gray-800 focus:outline-none focus:border-gray-500"
                        />
                    </label>
                    <label className="flex flex-col gap-1">
                        <span className="text-xs text-gray-500">Até</span>
                        <input
                            type="date"
                            value={ate}
                            onChange={e => setAte(e.target.value)}
                            className="text-sm px-2.5 py-1.5 bg-white border border-gray-300 rounded-lg text-gray-800 focus:outline-none focus:border-gray-500"
                        />
                    </label>
                    <button
                        type="submit"
                        className="text-sm bg-gray-900 text-white rounded-lg px-4 py-1.5 hover:bg-gray-700"
                    >
                        Aplicar
                    </button>
                </form>
            )}
        </>
    )
}

export function BotoesExportarRelatorio({ queryExportacao, rotuloPeriodo, temVendas }) {
    const [baixando, setBaixando] = useState(null)
    const [erro, setErro] = useState(null)

    const baixar = async (formato) => {
        setErro(null)
        setBaixando(formato)

        try {
            const res = await fetch(`/api/vendas/exportar?formato=${formato}&${queryExportacao}`)
            if (!res.ok) {
                const dados = await res.json().catch(() => ({}))
                setErro(dados.erro || 'Não foi possível exportar o relatório.')
                return
            }

            const blob = await res.blob()
            const disp = res.headers.get('content-disposition') || ''
            const matchNome = disp.match(/filename="([^"]+)"/)
            const nomeArquivo = matchNome?.[1] || `relatorio-vendas.${formato}`

            const url = URL.createObjectURL(blob)
            const link = document.createElement('a')
            link.href = url
            link.download = nomeArquivo
            document.body.appendChild(link)
            link.click()
            link.remove()
            URL.revokeObjectURL(url)
        } catch {
            setErro('Erro de conexão ao exportar o relatório.')
        } finally {
            setBaixando(null)
        }
    }

    return (
        <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs text-gray-500">
                    Período: {rotuloPeriodo}
                </span>
                <div className="flex items-center gap-2">
                    <button
                        type="button"
                        disabled={!temVendas || baixando !== null}
                        onClick={() => baixar('csv')}
                        className="text-sm text-gray-700 border border-gray-300 rounded-lg px-3 py-1.5 hover:bg-gray-100 disabled:opacity-40"
                    >
                        {baixando === 'csv' ? 'Gerando CSV...' : 'Exportar CSV'}
                    </button>
                    <button
                        type="button"
                        disabled={!temVendas || baixando !== null}
                        onClick={() => baixar('pdf')}
                        className="text-sm bg-gray-900 text-white rounded-lg px-3.5 py-1.5 hover:bg-gray-700 disabled:opacity-40"
                    >
                        {baixando === 'pdf' ? 'Gerando PDF...' : 'Baixar PDF'}
                    </button>
                </div>
            </div>

            {erro && (
                <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                    {erro}
                </p>
            )}
        </div>
    )
}
