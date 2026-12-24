import prisma from '@/lib/prisma'
import { getServerSession } from 'next-auth'
import { redirect } from 'next/navigation'
import { authOptions } from '@/lib/auth'
import FormEditarProduto from '@/components/FormEditarProduto'

export default async function EditarProduto({ params }) {
    const { id } = await params
    const session = await getServerSession(authOptions)
    if (!session) redirect('/login')

    const [produto, registrosCategorias] = await Promise.all([
        prisma.produto.findFirst({
            where: { id: Number(id), negocioId: session.user.negocioId },
            include: { variantes: { orderBy: { id: 'asc' } } }
        }),
        prisma.produto.findMany({
            where: { negocioId: session.user.negocioId },
            select: { categoria: true },
            distinct: ['categoria'],
            orderBy: { categoria: 'asc' }
        })
    ])

    if (!produto) {
        return <p> Produto não encontrado </p>
    }

    const categorias = registrosCategorias.map(r => r.categoria)

    return (
        <div>
            <FormEditarProduto produto={produto} categorias={categorias} />
        </div>
    )
}
