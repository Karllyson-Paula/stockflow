'use client'

import { useEffect, useRef, useState } from 'react'

const VALOR_NOVA = '__nova_categoria__'

function extrairCategoriasUnicas(lista, extra) {
    const mapa = new Map()
    for (const item of [...lista, extra]) {
        const limpo = typeof item === 'string' ? item.trim() : ''
        if (!limpo) continue
        const chave = limpo.toLowerCase()
        if (!mapa.has(chave)) mapa.set(chave, limpo)
    }
    return [...mapa.values()].sort((a, b) => a.localeCompare(b, 'pt-BR'))
}

export default function CampoCategoria({
    valor,
    onChange,
    categoriasIniciais,
    className = 'text-sm px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-gray-500'
}) {
    const inputNovaRef = useRef(null)
    const [opcoes, setOpcoes] = useState(() =>
        Array.isArray(categoriasIniciais)
            ? extrairCategoriasUnicas(categoriasIniciais, valor)
            : extrairCategoriasUnicas([], valor)
    )
    const [carregado, setCarregado] = useState(() => Array.isArray(categoriasIniciais))
    const [modoNova, setModoNova] = useState(false)

    useEffect(() => {
        if (Array.isArray(categoriasIniciais)) return

        let ativo = true
        fetch('/api/produtos')
            .then(res => (res.ok ? res.json() : []))
            .then(produtos => {
                if (!ativo || !Array.isArray(produtos)) return
                const cats = extrairCategoriasUnicas(
                    produtos.map(p => p.categoria),
                    valor
                )
                setOpcoes(cats)
                setCarregado(true)
            })
            .catch(() => {
                if (ativo) setCarregado(true)
            })

        return () => {
            ativo = false
        }
        // busca apenas na montagem quando categoriasIniciais não foi passado
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [categoriasIniciais])

    // se a loja ainda não tem nenhuma categoria cadastrada, mostra o campo de texto direto
    const semCategoriasExistentes = carregado && opcoes.length === 0
    const exibindoInputNovo = modoNova || semCategoriasExistentes

    const handleSelecionar = (e) => {
        const escolhido = e.target.value
        if (escolhido === VALOR_NOVA) {
            setModoNova(true)
            onChange('')
            setTimeout(() => inputNovaRef.current?.focus(), 0)
            return
        }
        onChange(escolhido)
    }

    const voltarParaLista = () => {
        setModoNova(false)
        const correspondente = opcoes.find(
            c => c.toLowerCase() === (valor || '').trim().toLowerCase()
        )
        onChange(correspondente ?? opcoes[0] ?? '')
    }

    if (exibindoInputNovo) {
        return (
            <div className="flex gap-2 items-center">
                <input
                    ref={inputNovaRef}
                    placeholder="Nome da nova categoria"
                    value={valor}
                    onChange={e => onChange(e.target.value)}
                    className={`flex-1 ${className}`}
                />
                {opcoes.length > 0 && (
                    <button
                        type="button"
                        onClick={voltarParaLista}
                        className="text-xs text-gray-500 border border-gray-300 rounded px-2.5 py-2 hover:bg-gray-100 flex-shrink-0"
                    >
                        Usar existente
                    </button>
                )}
            </div>
        )
    }

    // garante que o valor atual case com a opção da lista mesmo se diferir em maiúsculas
    const valorSelecionado =
        opcoes.find(c => c.toLowerCase() === (valor || '').trim().toLowerCase()) ?? ''

    return (
        <select
            value={valorSelecionado}
            onChange={handleSelecionar}
            className={`bg-transparent ${className}`}
        >
            <option value="">Selecione uma categoria...</option>
            {opcoes.map(cat => (
                <option key={cat} value={cat}>{cat}</option>
            ))}
            <option value={VALOR_NOVA}>+ Nova categoria...</option>
        </select>
    )
}
