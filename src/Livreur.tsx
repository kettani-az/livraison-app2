import { useEffect, useState } from 'react'
import { supabase } from './lib/supabase'

type Info = {
  numero: number
  adresse_livraison: string
  telephone_client: string | null
  total: number
  statut: string
  boutique_nom: string | null
  produits: string | null
}

const LIBELLES: Record<string, string> = {
  en_attente: 'في الانتظار',
  acceptee: 'مقبولة',
  en_route: 'في الطريق',
  livree: 'تم التوصيل',
  annulee: 'ملغاة',
}

export default function Livreur() {
  const token = window.location.pathname.replace(/^\/livreur\//, '').replace(/\/$/, '')
  const [info, setInfo] = useState<Info | null>(null)
  const [erreur, setErreur] = useState<string | null>(null)
  const [occupe, setOccupe] = useState(false)

  async function charger() {
    const { data, error } = await supabase.rpc('get_commande_par_token', { t: token })
    if (error) return setErreur(error.message)
    const ligne = (data as Info[])?.[0]
    if (!ligne) return setErreur('هذا الرابط غير صالح.')
    setInfo(ligne)
  }

  useEffect(() => {
    charger()
  }, [])

  async function changer(nouveau: string) {
    setOccupe(true)
    const { error } = await supabase.rpc('changer_statut_par_token', { t: token, nouveau })
    setOccupe(false)
    if (error) return setErreur(error.message)
    charger()
  }

  if (erreur) return <p style={{ color: 'red', padding: 16 }}>{erreur}</p>
  if (!info) return <p style={{ padding: 16 }}>جاري التحميل...</p>

  return (
    <main style={{ padding: 16, maxWidth: 480, margin: '0 auto' }}>
      <h1>طلبية رقم {info.numero}</h1>
      <p><strong>المحل:</strong> {info.boutique_nom ?? '—'}</p>
      <p><strong>العنوان:</strong> {info.adresse_livraison}</p>
      <p><strong>الهاتف:</strong> {info.telephone_client ?? '—'}</p>
      <p><strong>المنتجات:</strong> {info.produits}</p>
      <p><strong>المجموع:</strong> {info.total} DA</p>
      <p><strong>الحالة الحالية:</strong> {LIBELLES[info.statut] ?? info.statut}</p>

      {info.statut === 'en_attente' && (
        <button
          onClick={() => changer('acceptee')}
          disabled={occupe}
          style={{ width: '100%', padding: 12, marginTop: 12 }}
        >
          قبول الطلبية
        </button>
      )}

      <button
        onClick={() => changer('en_route')}
        disabled={occupe || info.statut === 'en_route' || info.statut === 'livree' || info.statut === 'en_attente'}
        style={{ width: '100%', padding: 12, marginTop: 12 }}
      >
        في الطريق
      </button>
      <button
        onClick={() => changer('livree')}
        disabled={occupe || info.statut === 'livree' || info.statut === 'en_attente'}
        style={{ width: '100%', padding: 12, marginTop: 8 }}
      >
        تم التوصيل
      </button>
    </main>
  )
}