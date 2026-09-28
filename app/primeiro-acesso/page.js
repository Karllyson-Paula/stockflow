'use client'

import { useEffect, useState } from 'react'
import { signIn } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'

const inputClass = "text-sm px-3 py-2 border border-gray-200 rounded focus:outline-none focus:border-gray-400"

export default function PrimeiroAcesso() {
    const router = useRouter()
    const [disponivel, setDisponivel] = useState(null)
    const [form, setForm] = useState({ nomeNegocio: '', segmento: 'vestuário', nome: '', email: '', senha: '' })
    const [erro, setErro] = useState('')
    const [loading, setLoading] = useState(false)

    useEffect(() => {
        fetch('/api/primeiro-acesso')
            .then(r => r.json())
            .then(d => setDisponivel(d.disponivel))
            .catch(() => setDisponivel(false))
    }, [])

    const campo = (chave) => ({
        value: form[chave],
        onChange: e => setForm({ ...form, [chave]: e.target.value }),
        className: inputClass
    })

    const handleSubmit = async (e) => {
        e.preventDefault()
        setLoading(true)
        setErro('')

        const res = await fetch('/api/primeiro-acesso', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(form)
        })
        const dados = await res.json()

        if (!res.ok) {
            setErro(dados.erro || 'Erro ao criar acesso')
            setLoading(false)
            return
        }

        const login = await signIn('credentials', {
            email: form.email,
            password: form.senha,
            redirect: false
        })

        router.push(login?.error ? '/login' : '/dashboard')
    }

    return (
        <div className="min-h-screen flex items-center justify-center bg-white px-4">
            <div className="w-full max-w-sm">
                <h1 className="text-xl font-medium text-gray-900 mb-1">StockFlow</h1>
                <p className="text-sm text-gray-400 mb-6">Primeiro acesso</p>

                {disponivel === null && <p className="text-sm text-gray-400">Carregando...</p>}

                {disponivel === false && (
                    <p className="text-sm text-gray-600">
                        O sistema já está configurado. <Link href="/login" className="underline">Fazer login</Link>
                    </p>
                )}

                {disponivel && (
                    <form onSubmit={handleSubmit} className="flex flex-col gap-3">
                        <input type="text" placeholder="Nome da loja" required {...campo('nomeNegocio')} />
                        <input type="text" placeholder="Segmento" {...campo('segmento')} />
                        <input type="text" placeholder="Seu nome" required {...campo('nome')} />
                        <input type="email" placeholder="E-mail" required {...campo('email')} />
                        <input type="password" placeholder="Senha (mín. 8 caracteres)" required minLength={8} {...campo('senha')} />
                        {erro && <p className="text-xs text-red-400">{erro}</p>}
                        <button
                         type="submit"
                         disabled={loading}
                         className="text-sm bg-gray-900 text-white py-2 rounded hover:bg-gray-700 disabled:opacity-50"
                        >
                            {loading ? 'Aguarde...' : 'Criar acesso'}
                        </button>
                    </form>
                )}
            </div>
        </div>
    )
}
