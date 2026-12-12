import { useEffect, useState } from 'react'
import { supabase } from './lib/supabase'

const ADMIN_KEY = 'oussamaKIN2011?'

type Ligne = {
  quantite: number
  prix_unitaire: number
  produits: { nom: string } | null
}

type Commande = {
  id: string
  adresse_livraison: string
  total: number
  statut: string
  created_at: string
  commande_items: Ligne[]
}

const STATUTS = ['en_attente', 'acceptee', 'en_route', 'livree', 'annulee']

export default function Admin() {
  const [ok, setOk] = useState(sessionStorage.getItem('admin_ok') === '1')
  const [saisie, setSaisie] = useState('')
  const [mauvaise, setMauvaise] = useState(false)
  const [commandes, setCommandes] = useState<Commande[]>([])
  const [erreur, setErreur] = useState<string | null>(null)

  async function charger() {
    const { data, error } = await supabase
      .from('commandes')
      .select('id, adresse_livraison, total, statut, created_at, commande_items(quantite, prix_unitaire, produits(nom))')
      .order('created_at', { ascending: false })

    if (error) setErreur(error.message)
    else setCommandes((data as unknown as Commande[]) ?? [])
  }

  useEffect(() => {
    if (ok) charger()
  }, [ok])

  async function changerStatut(id: string, statut: string) {
    const { error } = await supabase.from('commandes').update({ statut }).eq('id', id)
    if (error) setErreur(error.message)
    else charger()
  }

  function connecter() {
    if (saisie === ADMIN_KEY) {
      sessionStorage.setItem('admin_ok', '1')
      setOk(true)
    } else {
      setMauvaise(true)
    }
  }

  if (!ok) {
    return (
      <main style={{ padding: 16 }}>
        <h1>دخول الأدمين</h1>
        <input
          type="password"
          placeholder="كلمة السر"
          value={saisie}
          onChange={e => setSaisie(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && connecter()}
        />{' '}
        <button onClick={connecter}>دخول</button>
        {mauvaise && <p style={{ color: 'red' }}>كلمة السر غالطة.</p>}
      </main>
    )
  }

  if (erreur) return <p style={{ color: 'red', padding: 16 }}>خطأ: {erreur}</p>

  return (
    <main style={{ padding: 16 }}>
      <h1>الطلبيات</h1>
      {commandes.length === 0 && <p>ما كاينش طلبيات.</p>}

      {commandes.map(c => (
        <section key={c.id} style={{ border: '1px solid #ccc', padding: 12, marginBottom: 16 }}>
          <p>
            <strong>{new Date(c.created_at).toLocaleString('fr-DZ')}</strong>
          </p>
          <p>العنوان: {c.adresse_livraison}</p>
          <p>المجموع: {c.total} DA</p>

          <ul>
            {c.commande_items.map((l, i) => (
              <li key={i}>
                {l.produits?.nom} × {l.quantite} ({l.prix_unitaire} DA)
              </li>
            ))}
          </ul>

          <label>
            الحالة:{' '}
            <select value={c.statut} onChange={e => changerStatut(c.id, e.target.value)}>
              {STATUTS.map(s => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </label>
        </section>
      ))}
    </main>
  )
}