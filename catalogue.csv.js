// TAÏF Marchand : flux de produits pour le catalogue Meta (Facebook).
// Adresse du flux une fois en ligne : https://taifmarchand.com/catalogue.csv
// À placer dans le dépôt taifmarchand-site, dossier « functions », fichier « catalogue.csv.js ».

const SB = "https://kqfhbxzcixcdcjcsvkla.supabase.co";
const CLE = "sb_publishable_gmcnPJ8EOrK0pcEnSZIH8w_FY_65XvF";
const SITE = "https://taifmarchand.com";

const cellule = v =>
  '"' + String(v == null ? "" : v).replace(/"/g, '""').replace(/\r?\n/g, " ").trim() + '"';

async function lirePage(n) {
  const r = await fetch(SB + "/rest/v1/rpc/marche_recherche", {
    method: "POST",
    headers: { "Content-Type": "application/json", apikey: CLE, Authorization: "Bearer " + CLE },
    body: JSON.stringify({
      p_q: "", p_categorie: "", p_ville: "", p_page: n, p_tri: "",
      p_boutique: "", p_gros: false, p_livraison: false, p_fabricant: false
    })
  });
  if (!r.ok) throw new Error("Supabase " + r.status);
  return r.json();
}

export async function onRequest() {
  const produits = new Map();
  try {
    for (let n = 0; n < 30; n++) {
      const liste = await lirePage(n);
      if (!Array.isArray(liste) || !liste.length) break;
      let nouveaux = 0;
      for (const p of liste) {
        if (p && p.id != null && !produits.has(String(p.id))) { produits.set(String(p.id), p); nouveaux++; }
      }
      if (!nouveaux) break;
    }
  } catch (e) {
    if (!produits.size) return new Response("Erreur : " + e.message, { status: 502 });
  }

  const lignes = [[
    "id", "title", "description", "availability", "condition", "price",
    "link", "image_link", "brand", "item_group_id", "color", "size"
  ]];

  for (const p of produits.values()) {
    const titre = String(p.nom || "").trim().slice(0, 150);
    const prix = Math.round(+p.prix || 0);
    const photo = String(p.photo || "")
      .split(SB + "/storage/v1/object/public/").join("https://img.taifmarchand.com/");
    // On saute : sans photo, sans titre, « prix sur demande » (1 à 5 F), indisponible ou bloqué
    if (!titre || !photo || prix <= 5 || p.dispo === false || p.bloque) continue;

    const boutique = String(p.boutique || "").trim() || "TAÏF Marchand";
    const description = (String(p.description || "").trim() ||
      titre + " – " + boutique + " sur le Marché TAÏF. Commande sur WhatsApp.").slice(0, 1000);

    lignes.push([
      String(p.id),
      titre,
      description,
      "in stock",
      "new",
      prix + " XOF",
      SITE + "/marche?p=" + encodeURIComponent(p.id),
      photo,
      boutique,
      p.modele ? (p.lien || "") + "|" + p.modele : "",
      p.couleur || "",
      p.taille || ""
    ]);
  }

  return new Response(lignes.map(l => l.map(cellule).join(",")).join("\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Cache-Control": "public, max-age=1800"
    }
  });
}
