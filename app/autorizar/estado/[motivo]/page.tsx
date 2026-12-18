import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Autorizar pedido',
  robots: { index: false, follow: false },
}

const TEXTOS = {
  usado: {
    titulo: 'Pedido ya resuelto',
    texto: 'Este pedido ya fue autorizado o rechazado, así que el enlace del mail ya no sirve.',
  },
  vencido: {
    titulo: 'Enlace vencido',
    texto: 'Este mail ya no sirve. Entrá al sistema y resolvé el pedido desde la sección Autorizaciones.',
  },
  invalido: {
    titulo: 'Enlace no válido',
    texto: 'Revisá que hayas abierto el enlace completo del mail.',
  },
} as const

export default async function EstadoAutorizacion({ params }: { params: Promise<{ motivo: string }> }) {
  const { motivo } = await params
  const t = TEXTOS[motivo as keyof typeof TEXTOS] ?? TEXTOS.invalido
  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-navy-950 via-navy-900 to-navy-800 px-4 py-8">
      <div className="w-full max-w-md rounded-2xl bg-white p-8 shadow-xl">
        <h1 className="border-l-4 border-red-600 pl-3 text-2xl font-bold leading-tight text-slate-900">{t.titulo}</h1>
        <p className="mt-4 text-sm text-slate-600">{t.texto}</p>
      </div>
    </div>
  )
}
