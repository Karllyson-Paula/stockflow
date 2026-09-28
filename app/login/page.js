'use client'

import { useEffect, useState } from 'react'
import { signIn } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'


export default function Login() {
    const router = useRouter()
    const [email, setEmail] = useState('')
    const [senha, setSenha] = useState('')
    const [erro, setErro] = useState('')
    const [loading, setLoading] = useState(false)
    const [primeiroAcesso, setPrimeiroAcesso] = useState(false)

    // sistema recém-instalado (sem usuários): oferece a configuração inicial
    useEffect(() => {
        fetch('/api/primeiro-acesso')
            .then(r => r.json())
            .then(d => setPrimeiroAcesso(d.disponivel))
            .catch(() => {})
    }, [])

    const handleLogin = async (e) => {
        e.preventDefault()
        setLoading(true)
        setErro('')

        const res = await signIn('credentials', {
            email,
            password: senha,
            redirect: false
        })

        if (res?.error) {
            setErro('Credenciais inválidas')
            setLoading(false)
        } else {
            router.push('/dashboard')
        }
    }

    return (
        <div className="min-h-screen flex items-center justify-center bg-white px-4">
            <div className="w-full max-w-sm">
                <h1 className="text-xl font-medium text-gray-900 mb-1">StockFlow</h1>
                <p className="text-sm text-gray-400 mb-6">Projeto Neves</p>

                <form onSubmit={handleLogin} className="flex flex-col gap-3">
                    <input
                    type="email"
                    placeholder="E-mail"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    className="text-sm px-3 py-2 border border-gray-200 rounded focus:outline-none focus:border-gray-400"
                    />
                    <input
                    type="password"
                    placeholder="Senha"
                    value={senha}
                    onChange={e => setSenha(e.target.value)}
                    className="text-sm px-3 py-2 border border-gray-200 rounded focus:outline-none focus:border-gray-400"
                    />
                    {erro && <p className="text-xs text-red-400">{erro}</p>}
                    <button
                     type="submit"
                     disabled={loading}
                     className="text-sm bg-gray-900 text-white py-2 rounded hover:bg-gray-700 disabled:opacity-50"
                    >
                        {loading ? 'Aguarde...' : 'Entrar'}
                    </button>
                </form>
                {primeiroAcesso && (
                    <p className="text-sm text-gray-500 mt-4">
                        Primeira vez aqui? <Link href="/primeiro-acesso" className="underline">Criar o acesso da loja</Link>
                    </p>
                )}
            </div>
        </div>
    )
}