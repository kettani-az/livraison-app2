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
  refusee: 'مرفوضة',
}

const RAISONS = [
  'رفض الزبون الزيادة',
  'رفض الزبون الطلبية',
  'زبون غير دافع',
  'سبب آخر',
]

const NUMERO_ADMIN = '213659286651'

function notifierAdmin(texte: string) {
  window.open(`https://wa.me/${NUMERO_ADMIN}?text=${encodeURIComponent(texte)}`, '_blank')
}

export default function Livreur() {
  const token = window.location.pathname.replace(/^\/livreur\//, '').replace(/\/$/, '')
  const [info, setInfo] = useState<Info | null>(null)
  const [erreur, setErreur] = useState<string | null>(null)
  const [occupe, setOccupe] = useState(false)
  const [surplus, setSurplus] = useState('0')
  const [raison, setRaison] = useState(RAISONS[0])
  const [note, setNote] = useState('')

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

  async function livrer() {
    setOccupe(true)
    const { error } = await supabase.rpc('livrer_par_token', {
      t: token,
      surplus: Number(surplus) || 0,
    })
    setOccupe(false)
    if (error) return setErreur(error.message)
    notifierAdmin(
      `تم توصيل الطلبية رقم ${info?.numero}\n` +
      `المبلغ المستلم: ${(info?.total ?? 0) + (Number(surplus) || 0)} DA\n` +
      `الزيادة: ${Number(surplus) || 0} DA`
    )
    charger()
  }

  async function refuser() {
    setOccupe(true)
    const { error } = await supabase.rpc('refuser_par_token', {
      t: token,
      raison,
      note,
    })
    setOccupe(false)
    if (error) return setErreur(error.message)
    notifierAdmin(
      `طلبية رقم ${info?.numero} مرفوضة\n` +
      `السبب: ${raison}\n` +
      `ملاحظة: ${note || '—'}`
    )
    charger()
  }

  if (erreur) return <p style={{ color: 'red', padding: 16 }}>{erreur}</p>
  if (!info) return <p style={{ padding: 16 }}>جاري التحميل...</p>

  const termine = info.statut === 'livree' || info.statut === 'refusee' || info.statut === 'annulee'

  return (
    <main style={{ padding: 16, maxWidth: 480, margin: '0 auto' }}>
      <h1>طلبية رقم {info.numero}</h1>
      <p><strong>المحل:</strong> {info.boutique_nom ?? '—'}</p>
      <p><strong>العنوان:</strong> {info.adresse_livraison}</p>