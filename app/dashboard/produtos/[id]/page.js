import prisma from '@/lib/prisma'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import FormEditarProduto from '@/components/FormEditarProduto'

export default async function EditarProduto({ params }) {
    const { id } = await params
    const session = await getServerSession(authOptions)

    const produto = await prisma.produto.findFirst({
        where: { id: Number(id), negocioId: session.user.negocioId },
        include: { variantes: { orderBy: { id: 'asc' } } }
    })
    
    if (!produto) {
        return <p> Produto não encontrado </p>
    } 

    return (
        <div>
            <FormEditarProduto produto={produto} />
        </div>
    )
}