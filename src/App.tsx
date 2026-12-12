import { useEffect, useState } from 'react'
import { supabase } from './lib/supabase'

type Produit = { id: string; nom: string; prix: number }
type Boutique = { id: string; nom: string; adresse: string | null; produits: Produit[] }
type LignePanier = {
  produit: Produit
  boutique_id: string
  boutique_nom: string
  quantite: number
}

function totalLignes(lignes: LignePanier[]) {
  return lignes.reduce((somme, l) => somme + Number(l.produit.prix) * l.quantite, 0)
}

function grouperParBoutique(panier: LignePanier[]) {
  const groupes: Record<string, { id: string; nom: string; lignes: LignePanier[] }> = {}
  for (const l of panier) {
    if (!groupes[l.boutique_id]) {
      groupes[l.boutique_id] = { id: l.boutique_id, nom: l.boutique_nom, lignes: [] }
    }
    groupes[l.boutique_id].lignes.push(l)
  }
  return Object.values(groupes)
}

function slugDeBoutique(nom: string) {
  const correspondances: Record<string, string> = {
    'Superette Moh Prom': 'superette-moh-prom',
    'Superette Sido': 'superette-sido',
    'Quanquerie 01': 'quanquerie-01',
    'Bolangier Baraka': 'bolangier-baraka',
  }
  return correspondances[nom]
}

export default function App() {
  const slugActuel = window.location.pathname.replace(/^\//, '').replace(/\/$/, '')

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
        if (error) return setErreur(error.message)
        const tous = (data as Boutique[]) ?? []
        const choisi = tous.filter(b => slugDeBoutique(b.nom) === slugActuel)
        setBoutiques(choisi)
      })
  }, [])

  function ajouter(p: Produit, b: Boutique) {
    setPanier(actuel => {
      const existe = actuel.find(l =>