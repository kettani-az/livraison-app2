import { useEffect, useState } from 'react'
import { supabase } from './lib/supabase'

type Produit = { id: string; nom: string; prix: number }
type Boutique = { id: string; nom: string; adresse: string | null; produits: Produit[] }
type LignePanier = { produit: Produit; quantite: number }

export default function App() {
  const [boutiques, setBoutiques] = useState<Boutique[]>([])
  const [erreur, setErreur] = useState<string | null>(null)
  const [panier, setPanier] = useState<LignePanier[]>([])
  const [adresse, setAdresse] = useState('')
  const [message, setMessage] = useState<string | null>(null)

  useEffect(() => {
    supabase
      .from('boutiques')
      .select('id, nom, adresse, produits(id, nom, prix)')
      .then(({ data, error }) => {
        if (error) setErreur(error.message)
        else setBoutiques((data as Boutique[]) ?? [])
      })
  }, [])

  function ajouter(p: Produit) {
    setPanier(actuel => {
      const existe = actuel.find(l => l.produit.id === p.id)
      if (existe) {
        return actuel.map(l =>
          l.produit.id === p.id ? { ...l, quantite: l.quantite + 1 } : l
        )
      }
      return [...actuel, { produit: p, quantite: 1 }]
    })
  }

  function retirer(id: string) {
    setPanier(actuel =>
      actuel
        .map(l => (l.produit.id === id ? { ...l, quantite: l.quantite - 1 } : l))
        .filter(l => l.quantite > 0)
    )
  }

  const total = panier.reduce(
    (somme, l) => somme + Number(l.produit.prix) * l.quantite,
    0
  )

  async function confirmer() {
    setMessage(null)
    if (panier.length === 0) return setMessage('السلة خاوية.')
    if (!adresse.trim()) return setMessage('دخل عنوان التوصيل.')

    const boutiqueId = boutiques[0]?.id
    if (!boutiqueId) return setMessage('ما كاينش محل.')

    const commandeId = crypto.randomUUID()

    const { error } = await supabase
      .from('commandes')
      .insert({ id: commandeId, boutique_id: boutiqueId, adresse_livraison: adresse, total })

    if (error) return setMessage('خطأ: ' + error.message)

    const items = panier.map(l => ({
      commande_id: commandeId,
      produit_id: l.produit.id,
      quantite: l.quantite,
      prix_unitaire: l.produit.prix,
    }))

    const { error: errItems } = await supabase.from('commande_items').insert(items)
    if (errItems) return setMessage('خطأ: ' + errItems.message)

    setPanier([])
    setAdresse('')
    setMessage('تسجلات الطلبية. شكرا!')
  }

  if (erreur) return <p style={{ color: 'red', padding: 16 }}>خطأ: {erreur}</p>

  return (
    <main style={{ padding: 16, display: 'flex', gap: 24, alignItems: 'flex-start' }}>
      <div style={{ flex: 1 }}>
        <h1>المحلات</h1>
        {boutiques.map(b => (
          <section key={b.id} style={{ border: '1px solid #ccc', padding: 12, marginBottom: 16 }}>
            <h2>{b.nom}</h2>
            <p>{b.adresse}</p>
            <ul>
              {b.produits.map(p => (
                <li key={p.id} style={{ marginBottom: 6 }}>
                  {p.nom} — {p.prix} DA{' '}
                  <button onClick={() => ajouter(p)}>Ajouter</button>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      <aside style={{ width: 300, border: '1px solid #ccc', padding: 12, position: 'sticky', top: 16 }}>
        <h2>السلة</h2>
        {panier.length === 0 && <p>السلة خاوية.</p>}
        <ul>
          {panier.map(l => (
            <li key={l.produit.id} style={{ marginBottom: 8 }}>
              {l.produit.nom} × {l.quantite}{' '}
              <button onClick={() => retirer(l.produit.id)}>−</button>
            </li>
          ))}
        </ul>
        <p><strong>المجموع: {total} DA</strong></p>

        <input
          placeholder="عنوان التوصيل"
          value={adresse}
          onChange={e => setAdresse(e.target.value)}
          style={{ width: '100%', padding: 6, marginTop: 8, boxSizing: 'border-box' }}
        />
        <button onClick={confirmer} style={{ width: '100%', marginTop: 8, padding: 8 }}>
          تأكيد الطلبية
        </button>
        {message && <p style={{ marginTop: 8 }}>{message}</p>}
      </aside>
    </main>
  )
}