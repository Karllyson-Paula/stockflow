'use client'

import { useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import CampoCategoria from './CampoCategoria'

const LIMITE_FOTO_BYTES = 4 * 1024 * 1024 // 4 MB

export default function FormEditarProduto({ produto, categorias }) {
    const router = useRouter()
    const inputFotoRef = useRef(null)

    const [nome, setNome] = useState(produto.nome)
    const [categoria, setCategoria] = useState(produto.categoria)
    const [marca, setMarca] = useState(produto.marca ?? '')
    const [descricao, setDescricao] = useState(produto.descricao ?? '')
    const [noCatalogo, setNoCatalogo] = useState(produto.noCatalogo ?? true)
    const [fotoUrl, setFotoUrl] = useState(produto.fotoUrl ?? null)
    const [enviandoFoto, setEnviandoFoto] = useState(false)
    const [erroFoto, setErroFoto] = useState(null)
    const [variantes, setVariantes] = useState(produto.variantes)
    const [erro, setErro] = useState(null)

    const atualizarVariante = (index, campo, valor) => {
        const novas = [...variantes]
        novas[index][campo] = valor
        setVariantes(novas)
    }

    const handleEnviarFoto = async (e) => {
        const arquivo = e.target.files?.[0]
        e.target.value = ''
        if (!arquivo) return

        if (arquivo.size > LIMITE_FOTO_BYTES) {
            setErroFoto('A foto deve ter no máximo 4 MB')
            return
        }

        setErroFoto(null)
        setEnviandoFoto(true)

        const formData = new FormData()
        formData.append('foto', arquivo)

        try {
            const res = await fetch(`/api/produtos/${produto.id}/foto`, {
                method: 'POST',
                body: formData
            })
            const dados = await res.json().catch(() => ({}))

            if (!res.ok) {
                setErroFoto(dados.erro || 'Erro ao enviar foto')
            } else {
                setFotoUrl(dados.fotoUrl)
            }
        } catch {
            setErroFoto('Erro ao enviar foto')
        } finally {
            setEnviandoFoto(false)
        }
    }

    const handleRemoverFoto = async () => {
        setErroFoto(null)
        setEnviandoFoto(true)

        try {
            const res = await fetch(`/api/produtos/${produto.id}/foto`, {
                method: 'DELETE'
            })

            if (!res.ok) {
                setErroFoto('Erro ao remover foto')
            } else {
                setFotoUrl(null)
            }
        } catch {
            setErroFoto('Erro ao remover foto')
        } finally {
            setEnviandoFoto(false)
        }
    }

    const handleAtualizar = async (e) => {
        e.preventDefault()

        const res = await fetch(`/api/produtos/${produto.id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ nome, categoria, marca, descricao, noCatalogo, variantes })
        })

        const dados = await res.json()
        if (dados.id) {
            router.push('/dashboard')
        } else {
            setErro('Produto não atualizado')
        }
    }

    return (
        <div className="max-w-2xl mx-auto px-4 py-6">
            <div className="flex items-center justify-between mb-6">
                <h2 className="text-lg font-medium text-gray-900">Editar produto</h2>
                <button
                    type="button"
                    onClick={() => router.push('/dashboard')}
                    className="text-sm text-gray-400 hover:text-gray-600"
                >
                    Cancelar
                </button>
            </div>

            <form onSubmit={handleAtualizar} className="flex flex-col gap-3">
                <div className="flex items-center gap-4 py-1">
                    {fotoUrl ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                            src={fotoUrl}
                            alt={nome || 'Foto do produto'}
                            className="w-24 h-24 object-cover rounded-lg border border-gray-200 flex-shrink-0"
                        />
                    ) : (
                        <div className="w-24 h-24 rounded-lg border border-dashed border-gray-300 flex items-center justify-center text-xs text-gray-400 flex-shrink-0">
                            Sem foto
                        </div>
                    )}

                    <div className="flex flex-col gap-1.5">
                        <input
                            ref={inputFotoRef}
                            type="file"
                            accept="image/jpeg,image/png"
                            onChange={handleEnviarFoto}
                            className="hidden"
                        />
                        <div className="flex flex-wrap gap-2">
                            <button
                                type="button"
                                disabled={enviandoFoto}
                                onClick={() => inputFotoRef.current?.click()}
                                className="text-sm text-gray-700 border border-gray-300 rounded-lg px-3 py-1.5 hover:bg-gray-100 disabled:opacity-50"
                            >
                                {enviandoFoto ? 'Enviando...' : fotoUrl ? 'Trocar foto' : 'Escolher foto'}
                            </button>
                            {fotoUrl && (
                                <button
                                    type="button"
                                    disabled={enviandoFoto}
                                    onClick={handleRemoverFoto}
                                    className="text-sm text-gray-700 border border-gray-300 rounded-lg px-3 py-1.5 hover:bg-red-50 hover:text-red-600 hover:border-red-300 disabled:opacity-50"
                                >
                                    Remover
                                </button>
                            )}
                        </div>
                        <span className="text-xs text-gray-400">JPG ou PNG, até 4 MB</span>
                        {erroFoto && <span className="text-xs text-red-500">{erroFoto}</span>}
                    </div>
                </div>

                <input
                    placeholder="Nome do produto"
                    value={nome}
                    onChange={(e) => setNome(e.target.value)}
                    className="border border-gray-300 rounded px-3 py-2"
                />
                <CampoCategoria
                    valor={categoria}
                    onChange={setCategoria}
                    categoriasIniciais={categorias}
                    className="border border-gray-300 rounded px-3 py-2"
                />
                <input
                    placeholder="Marca"
                    value={marca}
                    onChange={(e) => setMarca(e.target.value)}
                    className="border border-gray-300 rounded px-3 py-2"
                />
                <textarea
                    placeholder="Descrição (opcional)"
                    value={descricao}
                    onChange={(e) => setDescricao(e.target.value)}
                    rows={3}
                    className="border border-gray-300 rounded px-3 py-2"
                />

                <label className="flex items-center gap-2 text-sm text-gray-700 py-1 cursor-pointer">
                    <input
                        type="checkbox"
                        checked={noCatalogo}
                        onChange={(e) => setNoCatalogo(e.target.checked)}
                        className="rounded border-gray-300"
                    />
                    Mostrar no catálogo
                </label>

                {variantes.map((variante, index) => (
                    <div key={variante.id ?? index} className="border border-gray-300 rounded px-3 py-2 flex flex-col gap-2">
                        <input
                            value={variante.tamanho ?? ''}
                            placeholder="Tamanho"
                            onChange={(e) => atualizarVariante(index, 'tamanho', e.target.value)}
                            className="border border-gray-300 rounded px-3 py-2"
                        />
                        <input
                            value={variante.cor ?? ''}
                            placeholder="Cor"
                            onChange={(e) => atualizarVariante(index, 'cor', e.target.value)}
                            className="border border-gray-300 rounded px-3 py-2"
                        />
                        <input
                            value={variante.genero ?? ''}
                            placeholder="Gênero"
                            onChange={(e) => atualizarVariante(index, 'genero', e.target.value)}
                            className="border border-gray-300 rounded px-3 py-2"
                        />
                        <input
                            value={variante.tecido ?? ''}
                            placeholder="Tecido"
                            onChange={(e) => atualizarVariante(index, 'tecido', e.target.value)}
                            className="border border-gray-300 rounded px-3 py-2"
                        />
                        <input
                            value={variante.precoCusto ?? ''}
                            placeholder="Preço de custo"
                            onChange={(e) => atualizarVariante(index, 'precoCusto', e.target.value)}
                            className="border border-gray-300 rounded px-3 py-2"
                        />
                        <input
                            value={variante.precoVenda ?? ''}
                            placeholder="Preço de venda"
                            onChange={(e) => atualizarVariante(index, 'precoVenda', e.target.value)}
                            className="border border-gray-300 rounded px-3 py-2"
                        />
                        <input
                            value={variante.quantidade ?? 0}
                            placeholder="Quantidade"
                            onChange={(e) => atualizarVariante(index, 'quantidade', e.target.value)}
                            className="border border-gray-300 rounded px-3 py-2"
                        />
                    </div>
                ))}
                {erro && <p className="text-sm text-red-500">{erro}</p>}
                <button
                    type="submit"
                    disabled={enviandoFoto}
                    className="text-sm bg-gray-900 text-white py-2.5 rounded-lg hover:bg-gray-700 disabled:opacity-50"
                >
                    Salvar
                </button>
            </form>
        </div>
    )
}
