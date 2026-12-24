'use client'

import { signOut } from 'next-auth/react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

const ABAS = [
    { href: '/dashboard', rotulo: 'Estoque' },
    { href: '/dashboard/vendas', rotulo: 'Vendas' },
    { href: '/dashboard/catalogo', rotulo: 'Catálogo' }
]

export default function Navbar({ nome }) {
    const pathname = usePathname()

    // "Vendas" e "Catálogo" ficam ativas só nas próprias páginas; "Estoque" cobre o resto do painel
    const ativa = pathname.startsWith('/dashboard/vendas')
        ? '/dashboard/vendas'
        : pathname.startsWith('/dashboard/catalogo')
            ? '/dashboard/catalogo'
            : '/dashboard'

    return (
        <div className="border-b border-gray-200 px-4 h-14 flex items-center justify-between">
            <div className="flex items-center gap-6">
                <span className="text-sm font-medium text-gray-900"> {nome} </span>
                <nav className="flex gap-4">
                    {ABAS.map(aba => (
                        <Link
                            key={aba.href}
                            href={aba.href}
                            className={`text-base py-1 border-b-2 ${ativa === aba.href ? 'text-gray-900 border-gray-900' : 'text-gray-500 border-transparent hover:text-gray-800'}`}
                        >
                            {aba.rotulo}
                        </Link>
                    ))}
                </nav>
            </div>
            <button
                onClick={() => signOut({ callbackUrl: '/login' })}
                className="text-sm text-gray-400 hover:text-gray-600"
            >
                Sair
            </button>
        </div>
    )
}
