'use client'

import { useRef, useState } from 'react'
import { useRouter } from 'next/navigation'

export default function BotaoPlanilha({
    rotulo = 'Planilha',
    temProdutos = true,
    aoImportar,
    className = 'text-base text-gray-700 border border-gray-300 rounded-lg px-4 py-2 hover:bg-gray-100'
}) {
    const router = useRouter()
    const inputArquivoRef = useRef(null)
    const [aberto, setAberto] = useState(false)
    const [importando, setImportando] = useState(false)
    const [unificando, setUnificando] = useState(false)
    const [resultado, setResultado] = useState(null)
    const [mensagemUnificacao, setMensagemUnificacao] = useState(null)
    const [erro, setErro] = useState(null)
    const [detalhesErro, setDetalhesErro] = useState([])

    const fechar = () => {
        if (importando || unificando) return
        setAberto(false)
        setErro(null)
        setDetalhesErro([])
    }

    const handleUnificar = async () => {
        setErro(null)
        setDetalhesErro([])
        setResultado(null)
        setMensagemUnificacao(null)
        setUnificando(true)

        try {
            const res = await fetch('/api/produtos/unificar', { method: 'POST' })
            const dados = await res.json().catch(() => ({}))
            if (!res.ok) {
                setErro(dados.erro || 'Erro ao organizar produtos.')
                return
            }

            if (dados.produtosUnificados === 0 && dados.textosAjustados === 0) {
                setMensagemUnificacao('Nenhum produto duplicado ou espaço extra encontrado.')
            } else {
                setMensagemUnificacao(
                    `${dados.produtosUnificados} produto(s) duplicado(s) unificado(s) e ${dados.textosAjustados} nome(s) ajustado(s).`
                )
                router.refresh()
            }
        } catch {
            setErro('Erro de conexão ao organizar produtos.')
        } finally {
            setUnificando(false)
        }
    }

    const handleArquivo = async (e) => {
        const arquivo = e.target.files?.[0]
        e.target.value = ''
        if (!arquivo) return

        setErro(null)
        setDetalhesErro([])
        setResultado(null)
        setImportando(true)

        const formData = new FormData()
        formData.append('arquivo', arquivo)

        try {
            const res = await fetch('/api/produtos/importar', {
                method: 'POST',
                body: formData
            })
            const dados = await res.json().catch(() => ({}))

            if (!res.ok) {
                setErro(dados.erro || 'Não foi possível importar a planilha.')
                setDetalhesErro(Array.isArray(dados.detalhes) ? dados.detalhes : [])
                return
            }

            setResultado(dados)
            router.refresh()
            if (aoImportar) aoImportar(dados)
        } catch {
            setErro('Erro de conexão ao enviar a planilha.')
        } finally {
            setImportando(false)
        }
    }

    return (
        <>
            <button
                type="button"
                onClick={() => {
                    setResultado(null)
                    setMensagemUnificacao(null)
                    setErro(null)
                    setDetalhesErro([])
                    setAberto(true)
                }}
                className={className}
            >
                {rotulo}
            </button>

            {aberto && (
                <div className="fixed inset-0 bg-black/30 flex items-center justify-center p-4 z-50">
                    <div className="bg-white rounded-xl border border-gray-200 max-w-md w-full p-5 flex flex-col gap-4">
                        <div className="flex items-center justify-between">
                            <h2 className="text-lg font-medium text-gray-900">Importar e exportar produtos</h2>
                            <button
                                type="button"
                                onClick={fechar}
                                className="text-sm text-gray-400 hover:text-gray-700 px-1"
                            >
                                ✕
                            </button>
                        </div>

                        <p className="text-sm text-gray-500">
                            Use uma planilha CSV (abre no Excel e Google Sheets) para cadastrar vários produtos de uma vez ou fazer backup do estoque completo.
                        </p>

                        <div className="flex flex-col gap-2">
                            <input
                                ref={inputArquivoRef}
                                type="file"
                                accept=".csv,text/csv"
                                onChange={handleArquivo}
                                className="hidden"
                            />
                            <button
                                type="button"
                                disabled={importando}
                                onClick={() => inputArquivoRef.current?.click()}
                                className="w-full text-sm bg-gray-900 text-white rounded-lg px-4 py-2.5 hover:bg-gray-700 disabled:opacity-50"
                            >
                                {importando ? 'Importando planilha...' : 'Importar planilha (.csv)'}
                            </button>

                            <a
                                href="/api/produtos/exportar?modelo=1"
                                download="modelo-produtos-stockflow.csv"
                                className="w-full text-center text-sm text-gray-700 border border-gray-300 rounded-lg px-4 py-2 hover:bg-gray-100"
                            >
                                Baixar planilha-modelo (.csv)
                            </a>

                            {temProdutos && (
                                <>
                                    <a
                                        href="/api/produtos/exportar"
                                        download="estoque-stockflow.csv"
                                        className="w-full text-center text-sm text-gray-700 border border-gray-300 rounded-lg px-4 py-2 hover:bg-gray-100"
                                    >
                                        Exportar estoque atual (.csv)
                                    </a>
                                    <button
                                        type="button"
                                        disabled={unificando || importando}
                                        onClick={handleUnificar}
                                        className="w-full text-sm text-gray-600 border border-gray-200 rounded-lg px-4 py-2 hover:bg-gray-50 disabled:opacity-50"
                                    >
                                        {unificando ? 'Organizando...' : 'Unificar produtos duplicados'}
                                    </button>
                                </>
                            )}
                        </div>

                        {resultado && (
                            <div className="p-3 bg-green-50 border border-green-200 rounded-lg text-sm text-green-800">
                                <p className="font-medium mb-1">Importação concluída!</p>
                                <p>
                                    • {resultado.produtosCriados} produto(s) criado(s) e {resultado.produtosAtualizados} atualizado(s)
                                </p>
                                <p>
                                    • {resultado.variantesCriadas} variante(s) nova(s) e {resultado.variantesSomadas} somada(s) ao estoque
                                </p>
                            </div>
                        )}

                        {mensagemUnificacao && (
                            <div className="p-3 bg-green-50 border border-green-200 rounded-lg text-sm text-green-800">
                                {mensagemUnificacao}
                            </div>
                        )}

                        {erro && (
                            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700 max-h-48 overflow-y-auto">
                                <p className="font-medium">{erro}</p>
                                {detalhesErro.length > 0 && (
                                    <ul className="mt-1.5 flex flex-col gap-0.5 text-xs">
                                        {detalhesErro.map((item, idx) => (
                                            <li key={idx}>• {item}</li>
                                        ))}
                                    </ul>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            )}
        </>
    )
}
