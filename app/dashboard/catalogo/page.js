import { getServerSession } from 'next-auth'
import { redirect } from 'next/navigation'
import { authOptions } from '@/lib/auth'
import prisma from '@/lib/prisma'
import { buscarCatalogo, LIMITE_PRODUTOS_PDF } from '@/lib/catalogo'
import GeradorCatalogo from '@/components/GeradorCatalogo'

export default async function CatalogoPage() {
    const session = await getServerSession(authOptions)
    if (!session) {
        redirect('/login')
    }

    const [negocio, produtos] = await Promise.all([
        prisma.negocio.findUnique({
            where: { id: session.user.negocioId },
            select: { nome: true, contatoCatalogo: true }
        }),
        buscarCatalogo(session.user.negocioId)
    ])

    return (
        <div className="max-w-2xl mx-auto px-4 py-6">
            <h1 className="text-xl font-medium text-gray-900 mb-4">Catálogo</h1>
            <GeradorCatalogo
                tituloPadrao={negocio?.nome ?? 'Catálogo'}
                contatoPadrao={negocio?.contatoCatalogo ?? ''}
                produtos={produtos}
                limitePdf={LIMITE_PRODUTOS_PDF}
            />
        </div>
    )
}
