import { useMemo } from 'react'
import qrcode from 'qrcode-generator'

/** QR code noir sur blanc (lisible dans les deux thèmes), généré sur l'appareil. */
export function QrCode({ text, label }: { text: string; label: string }) {
  const svg = useMemo(() => {
    const qr = qrcode(0, 'M')
    qr.addData(text)
    qr.make()
    return qr.createSvgTag({ cellSize: 4, margin: 3, scalable: true })
  }, [text])
  // Contenu produit localement à partir du lien de l'appareil : aucune donnée extérieure.
  return <div role="img" aria-label={label} className="mx-auto w-56 max-w-full rounded-xl bg-white p-1 [&_svg]:h-auto [&_svg]:w-full" dangerouslySetInnerHTML={{ __html: svg }} />
}
